import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { SimpleActionForm } from "@/components/forms/simple-action-form";
import { Checkbox } from "@/components/ui/field";
import { requireStaff } from "@/lib/admin";
import { COMPETITIONS, INSTITUTIONS, MAX_SPECIALITIES, SPECIALITIES, STUDY_LEVELS } from "@/lib/constants";
import { addPerson } from "../actions";

export const metadata: Metadata = { title: "Ajouter un participant" };

const label = "block font-semibold text-ink";

export default async function NewPersonPage() {
  await requireStaff("admin");
  return (
    <div className="max-w-3xl">
      <Link href="/admin/inscriptions" className="inline-flex items-center gap-1.5 text-small font-semibold text-emerald underline underline-offset-4">
        <ArrowLeft aria-hidden className="size-4" strokeWidth={2} /> Inscriptions
      </Link>
      <h1 className="t-headline mt-4">Ajouter un participant</h1>
      <p className="mt-2 max-w-measure text-graphite">
        L&apos;inscription est confirmée tout de suite, quel que soit le calendrier, et la personne reçoit l&apos;email de
        bienvenue avec son lien personnel et son QR code. Elle n&apos;a pas d&apos;équipe : place-la depuis la page Équipes. Les
        frais se notent ensuite sur sa fiche.
      </p>

      <div className="mt-8">
        <SimpleActionForm action={addPerson} keepValues submitLabel="Ajouter et envoyer l'email de bienvenue" pendingLabel="Ajout en cours…">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="first_name" className={label}>Prénom</label>
              <input id="first_name" name="first_name" required maxLength={60} autoComplete="off" className="control mt-2" />
            </div>
            <div>
              <label htmlFor="last_name" className={label}>Nom</label>
              <input id="last_name" name="last_name" required maxLength={60} autoComplete="off" className="control mt-2" />
            </div>
            <div>
              <label htmlFor="email" className={label}>Email</label>
              <input id="email" name="email" type="email" required maxLength={160} autoComplete="off" className="control mt-2" />
            </div>
            <div>
              <label htmlFor="phone" className={label}>
                Téléphone <span className="ml-2 text-small font-normal text-graphite">facultatif</span>
              </label>
              <input id="phone" name="phone" type="tel" maxLength={30} autoComplete="off" className="control mt-2" />
            </div>
            <div>
              <label htmlFor="institution" className={label}>Établissement</label>
              <input id="institution" name="institution" required maxLength={120} list="institutions" autoComplete="off" className="control mt-2" />
              <datalist id="institutions">
                {INSTITUTIONS.filter((i) => i !== "Autre établissement").map((i) => (
                  <option key={i} value={i} />
                ))}
              </datalist>
            </div>
            <div>
              <label htmlFor="study_level" className={label}>
                Niveau d&apos;études <span className="ml-2 text-small font-normal text-graphite">facultatif</span>
              </label>
              <select id="study_level" name="study_level" defaultValue="" className="control mt-2">
                <option value="">Non précisé</option>
                {STUDY_LEVELS.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </div>
          </div>

          <fieldset>
            <legend className={label}>Compétition</legend>
            <div className="mt-1 flex flex-wrap gap-x-8">
              {(Object.keys(COMPETITIONS) as (keyof typeof COMPETITIONS)[]).map((c) => (
                <Checkbox key={c} name="competitions" id={`comp-${c}`} value={c}>
                  {COMPETITIONS[c].label}
                </Checkbox>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend className={label}>
              Spécialités <span className="ml-2 text-small font-normal text-graphite">1 à {MAX_SPECIALITIES} ; elles font l&apos;équilibre santé / tech des équipes</span>
            </legend>
            <div className="mt-1 grid gap-x-6 sm:grid-cols-2">
              {SPECIALITIES.map((s) => (
                <Checkbox key={s.value} name="specialities" id={`spec-${s.value}`} value={s.value}>
                  {s.label}
                </Checkbox>
              ))}
            </div>
          </fieldset>

          <div className="max-w-sm">
            <label htmlFor="kaggle_username" className={label}>
              Nom d&apos;utilisateur Kaggle <span className="ml-2 text-small font-normal text-graphite">bioinformatique, facultatif</span>
            </label>
            <input id="kaggle_username" name="kaggle_username" maxLength={60} autoComplete="off" className="control mt-2" />
          </div>
        </SimpleActionForm>
      </div>
    </div>
  );
}
