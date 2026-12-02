"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { FormState } from "@/app/(public)/moi/actions";
import { audit } from "@/lib/audit";
import { requireStaff } from "@/lib/admin";
import { MAX_SPECIALITIES, SPECIALITY_VALUES, STUDY_LEVELS } from "@/lib/constants";
import { newToken, tokenHash } from "@/lib/crypto";
import { db, UserError } from "@/lib/db";
import { sendMail } from "@/lib/email";
import { welcomeEmail } from "@/lib/emails";
import { sendPaymentReminders } from "@/lib/participant";
import { newParticipantCode } from "@/lib/registration";
import { profileKindOf } from "@/lib/teams";

const personSchema = z.object({
  first_name: z.string().trim().min(1, "Indique le prénom.").max(60),
  last_name: z.string().trim().min(1, "Indique le nom.").max(60),
  email: z.email("Adresse email invalide.").trim().toLowerCase().max(160),
  phone: z.string().trim().max(30),
  institution: z.string().trim().min(2, "Indique l'établissement.").max(120),
  study_level: z.union([z.literal(""), z.enum(STUDY_LEVELS)]),
  specialities: z
    .array(z.enum(SPECIALITY_VALUES as [string, ...string[]]))
    .min(1, "Choisis au moins une spécialité.")
    .max(MAX_SPECIALITIES, `${MAX_SPECIALITIES} spécialités maximum.`),
  competitions: z.array(z.enum(["medical", "bioinfo"])).min(1, "Choisis au moins une compétition."),
  kaggle_username: z.string().trim().max(60),
});

/**
 * Adds a participant by hand: confirmed at once, without a team (placed from /admin/equipes), whatever the
 * calendar says. They get the welcome email with their personal link and QR code, and complete their profile from it.
 */
export async function addPerson(_prev: FormState, form: FormData): Promise<FormState> {
  const staff = await requireStaff("admin");
  const parsed = personSchema.safeParse({
    first_name: form.get("first_name"),
    last_name: form.get("last_name"),
    email: form.get("email"),
    phone: form.get("phone") ?? "",
    institution: form.get("institution"),
    study_level: form.get("study_level") ?? "",
    specialities: form.getAll("specialities").map(String),
    competitions: form.getAll("competitions").map(String),
    kaggle_username: form.get("kaggle_username") ?? "",
  });
  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const i of parsed.error.issues) errors[i.path.join("_")] ??= i.message;
    return { ok: false, errors };
  }
  const v = parsed.data;
  const token = newToken();
  const personId = crypto.randomUUID();
  try {
    await db().begin(async (tx) => {
      const code = await newParticipantCode(tx);
      await tx`
        insert into hnh.person (id, email, first_name, last_name, phone, institution, study_level, specialities,
          profile_kind, status, access_token_hash, participant_code)
        values (${personId}, ${v.email}, ${v.first_name}, ${v.last_name}, ${v.phone || null}, ${v.institution},
          ${v.study_level || null}, ${v.specialities}, ${profileKindOf(v.specialities)}, 'confirmed', ${tokenHash(token)}, ${code})`;
      for (const c of v.competitions) {
        await tx`
          insert into hnh.participation (person_id, competition, seeking_team, kaggle_username)
          values (${personId}, ${c}, true, ${c === "bioinfo" ? v.kaggle_username || null : null})`;
      }
    });
  } catch (e) {
    if (typeof e === "object" && e && "code" in e && (e as { code: string }).code === "23505") {
      return { ok: false, errors: { email: "Cette adresse est déjà inscrite : retrouve-la avec la recherche des inscriptions." } };
    }
    throw e;
  }
  await audit("staff", staff.id, "person.create", "person", personId, { competitions: v.competitions });
  const teams = v.competitions.map((c) => ({ competition: c, teamName: null, code: null, seeking: true }));
  after(() => sendMail({ personId, to: v.email, template: "welcome", withQr: true, ...welcomeEmail(v.first_name, token, teams) }));
  revalidatePath("/admin/inscriptions");
  redirect(`/admin/inscriptions/${personId}`);
}

/** Emails the payment reminder to every confirmed person who still owes a fee. */
export async function sendPaymentEmails(_prev: FormState, form: FormData): Promise<FormState> {
  const staff = await requireStaff("admin");
  if (form.get("confirm") !== "on") return { ok: false, errors: { confirm: "Coche la case pour confirmer." } };
  let result: { sent: number; failed: number };
  try {
    result = await sendPaymentReminders();
  } catch (e) {
    if (e instanceof UserError) return { ok: false, errors: {}, message: e.message };
    throw e;
  }
  await audit("staff", staff.id, "payment.reminders_sent", undefined, undefined, result);
  revalidatePath("/admin/emails");
  const { sent, failed } = result;
  return failed
    ? { ok: false, errors: {}, message: `${sent} rappel(s) envoyé(s), ${failed} en échec : renvoie-les depuis la page Emails.` }
    : { ok: true, errors: {}, message: sent ? `${sent} rappel(s) envoyé(s).` : "Personne n'a de frais en attente." };
}
