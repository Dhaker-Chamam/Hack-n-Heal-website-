"use server";

import { revalidatePath } from "next/cache";
import type { FormState } from "@/app/(public)/moi/actions";
import { audit } from "@/lib/audit";
import { requireStaff } from "@/lib/admin";
import { UserError } from "@/lib/db";
import { sendPaymentReminders } from "@/lib/participant";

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
