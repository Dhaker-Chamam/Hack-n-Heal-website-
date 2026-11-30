import type { Metadata } from "next";
import Link from "next/link";
import { Download } from "lucide-react";
import { PageHero } from "@/components/page-hero";
import { buttonClass } from "@/components/ui/button";
import { Facts } from "@/components/ui/facts";
import { AXIS_LETTERS, CAHIER_PDF, TRACKS } from "@/lib/cahier";
import { MEDICAL_TUESDAY_NOTE } from "@/lib/constants";
import { formatDeadline } from "@/lib/time";
import { getWindows, isPaused, regStatus } from "@/lib/windows";

export const metadata: Metadata = { title: "Défi médical" };

const CRITERIA: [string, number][] = [
  ["Pertinence médicale", 20],
  ["Conception centrée utilisateur", 15],
  ["Qualité technique", 15],
  ["Intégration de l'IA", 15],
  ["Sécurité et validation", 10],
  ["Faisabilité et scalabilité", 10],
  ["Pitch et démonstration", 10],
  ["Innovation et impact", 5],
];

export default async function ChallengePage() {
  const w = await getWindows();
  const due = (d: Date | null) => (d ? formatDeadline(d) : "à annoncer");
  return (
    <>
      <PageHero
        title="Défi médical"
        intro="Trois défis de santé, des solutions à imaginer ensemble. Comprenez d'abord ce que vivent les utilisateurs, puis développez une solution dont la pertinence médicale et la fonctionnalité peuvent être vérifiées."
      >
        <div className="mt-8 flex flex-wrap gap-3">
          <a href={CAHIER_PDF} className={buttonClass("on-dark")}>
            <Download aria-hidden className="size-4" strokeWidth={1.75} /> Cahier des charges (PDF)
          </a>
          <Link href="/moi/annexes/a" className={buttonClass("outline-dark")}>
            Remplir l&apos;Annexe A
          </Link>
        </div>
      </PageHero>

      <div className="mx-auto grid max-w-6xl gap-12 px-5 py-12 md:py-16 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="grid min-w-0 content-start gap-14">
          <section aria-labelledby="tracks-title">
            <h2 id="tracks-title" className="t-headline">
              Les tracks
            </h2>
            <p className="mt-2 max-w-measure text-graphite">
              Choisissez un seul track. Vous pouvez traiter un ou plusieurs de ses axes, à condition de garder un besoin prioritaire
              et un projet cohérent. Les situations détaillées sont dans le cahier des charges.
            </p>
            <ol className="mt-6 grid gap-4">
              {TRACKS.map((t, i) => (
                <li key={t.value} className="border border-jade/15 bg-white p-5 md:p-6">
                  <p className="t-label text-emerald">Track {String(i + 1).padStart(2, "0")}</p>
                  <h3 className="t-subhead mt-1">{t.label}</h3>
                  <p className="mt-3 bg-mist p-3 font-semibold text-ink">{t.question}</p>
                  <ul className="mt-3 grid gap-1 text-ink">
                    {t.axes.map((a, j) => (
                      <li key={a}>
                        <span className="font-semibold text-jade">{AXIS_LETTERS[j]}</span> · {a}
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ol>
          </section>

          <section aria-labelledby="phases-title" className="grid gap-4 text-lg text-ink">
            <h2 id="phases-title" className="t-headline">
              Deux soumissions, un pitch
            </h2>
            <p>
              <strong>Phase 1, idéation à distance.</strong> L&apos;équipe remplit l&apos;Annexe A sur le site avant le{" "}
              {due(w.submit_idea.closes_at)} : le problème en 5W, l&apos;arbre à problèmes, la carte d&apos;empathie, le parcours
              usager et la proposition de valeur. Aucun développement n&apos;est exigé.
            </p>
            <p>
              <strong>Phase 2, développement à distance.</strong> Avant le {due(w.submit_medical.closes_at)}, l&apos;équipe remplit
              l&apos;Annexe B, la fiche projet, avec les liens de ses livrables : support de pitch, dépôt GitHub accessible au jury,
              documentation de l&apos;architecture et démonstration de 4 à 5 minutes.
            </p>
            <p>
              <strong>Pitch et démonstration à l&apos;INSAT,</strong> le vendredi 4 ou le samedi 5 décembre, le jour de passage de
              l&apos;équipe. Son ami d&apos;équipe lui communique l&apos;horaire.
            </p>
            <p className="flex flex-wrap gap-3">
              <Link href="/moi/annexes/a" className={buttonClass("secondary", "sm")}>
                Annexe A · idées
              </Link>
              <Link href="/moi/annexes/b" className={buttonClass("secondary", "sm")}>
                Annexe B · fiche projet
              </Link>
            </p>
            <p className="text-base text-graphite">
              Chaque membre de l&apos;équipe peut remplir les annexes depuis son espace ; la dernière version enregistrée avant
              l&apos;échéance est celle que lit le jury. Aucune donnée patient identifiable.
            </p>
          </section>

          <section aria-labelledby="eval-title">
            <h2 id="eval-title" className="t-headline">
              Évaluation sur 100 points
            </h2>
            <p className="mt-2 max-w-measure text-graphite">
              Les huit critères s&apos;appliquent aux trois tracks. Le jury s&apos;appuie sur l&apos;Annexe B, les livrables,
              l&apos;investigation et le pitch. Une solution simple qui répond bien aux besoins médicaux vaut mieux qu&apos;une
              solution impressionnante qui y répond mal.
            </p>
            <dl className="mt-6 grid gap-x-8 sm:grid-cols-2">
              {CRITERIA.map(([label, pct]) => (
                <div key={label} className="flex items-baseline justify-between gap-4 border-t border-jade/15 py-3">
                  <dt className="text-ink">{label}</dt>
                  <dd className="tabular font-semibold text-jade">{pct} %</dd>
                </div>
              ))}
            </dl>
          </section>
        </div>

        <aside>
          <Facts
            items={[
              ["Publication des sujets", "mercredi 25 novembre"],
              [
                "Inscriptions",
                <>
                  {regStatus(w.reg_medical)}
                  {(w.reg_medical.is_open || isPaused(w.reg_medical)) && (
                    <span className="block text-small font-normal text-graphite">{MEDICAL_TUESDAY_NOTE}</span>
                  )}
                </>,
              ],
              ["Annexe A, idées", due(w.submit_idea.closes_at)],
              ["Annexe B et livrables", due(w.submit_medical.closes_at)],
              ["Pitch à l'INSAT", "vendredi 4 ou samedi 5 décembre"],
              ["Équipes", "4 à 7 membres"],
            ]}
          />
          <p className="mt-4 text-small text-graphite">Heure de Tunis (UTC+1).</p>
          <p className="mt-6 border-t border-jade/15 pt-4 text-small text-graphite">
            Pas encore inscrit·e ?{" "}
            <Link href="/inscription" className="font-semibold text-emerald underline">
              S&apos;inscrire
            </Link>
          </p>
        </aside>
      </div>
    </>
  );
}
