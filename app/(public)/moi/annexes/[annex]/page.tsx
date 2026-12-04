import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, Download } from "lucide-react";
import { AnnexView } from "@/components/annex-view";
import { AnnexForm } from "@/components/forms/annex-form";
import { Alert } from "@/components/ui/alert";
import { loadAnnexes } from "@/lib/annexes";
import { ANNEXES, CAHIER_PDF, type AnnexData, type AnnexKey } from "@/lib/cahier";
import { myParticipations } from "@/lib/participant";
import { currentPerson } from "@/lib/session";
import { incompleteTeamMessage } from "@/lib/teams";
import { formatDeadline, formatMoment } from "@/lib/time";
import { getWindow, isPaused, notYetOpen, officialClose } from "@/lib/windows";

export const metadata: Metadata = { title: "Annexe du cahier des charges" };

export default async function AnnexPage({ params }: { params: Promise<{ annex: string }> }) {
  const annex = (await params).annex.toUpperCase() as AnnexKey;
  if (annex !== "A" && annex !== "B") notFound();
  const person = await currentPerson();
  if (!person || person.status !== "confirmed") redirect("/lien?raison=session");

  const def = ANNEXES[annex];
  const [parts, window] = await Promise.all([myParticipations(person.id), getWindow(def.window)]);
  const team = parts.medical?.team ?? null;
  const saved = team ? (await loadAnnexes(team.id))[annex] : undefined;

  // Annexe B starts with the team's members, to complete with their role
  const defaults: AnnexData = saved?.data ?? (annex === "B" && team ? { membres: team.members.map((m) => [`${m.first_name} ${m.last_name}`, "", ""]) } : {});

  return (
    <div className="mx-auto max-w-5xl px-5 py-10 md:py-14">
      <Link href="/moi" className="inline-flex items-center gap-1.5 text-small font-semibold text-emerald underline underline-offset-4">
        <ArrowLeft aria-hidden className="size-4" strokeWidth={2} /> Mon espace
      </Link>
      {/* in memory of one of the challenge's authors, at the organisers' request (2 Dec 2026) */}
      <div lang="ar" dir="rtl" className="mt-6 border-s-4 border-jade ps-4 text-lg leading-relaxed text-ink">
        <p className="font-semibold">ترحّموا على خونا محمد المصمودي</p>
        <p>إِنَّا لِلَّٰهِ وَإِنَّا إِلَيْهِ رَاجِعُونَ</p>
      </div>
      <h1 className="t-headline mt-6">{def.title}</h1>
      <p className="mt-3 max-w-measure text-ink">{def.intro}</p>
      <p className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-small text-graphite">
        {team && <span>Équipe <span className="font-semibold text-ink">{team.name}</span></span>}
        {officialClose(window) && (
          <span>
            À enregistrer avant le <span className="font-semibold text-ink">{formatDeadline(officialClose(window)!)}</span> (heure de Tunis)
          </span>
        )}
        <a href={CAHIER_PDF} className="inline-flex items-center gap-1 font-semibold text-emerald underline underline-offset-4">
          <Download aria-hidden className="size-4" strokeWidth={1.75} /> Cahier des charges (PDF)
        </a>
      </p>

      <div className="mt-8">
        {!team ? (
          <Alert tone="info" title="Les annexes se remplissent en équipe.">
            Rejoins ou crée une équipe au hackathon médical depuis{" "}
            <Link href="/moi" className="font-semibold text-emerald underline">
              ton espace
            </Link>
            . Sans équipe, les organisateurs te placeront dans une équipe.
          </Alert>
        ) : window.is_open && (annex === "B" || team.balance.complete) ? (
          <>
            <p className="mb-8 max-w-measure text-small text-graphite">
              Chaque membre de l&apos;équipe peut remplir et modifier cette annexe jusqu&apos;à l&apos;échéance ; la dernière version
              enregistrée est celle que lit le jury.
              {saved && ` Dernier enregistrement le ${formatMoment(saved.updated_at)}${saved.updated_by_name ? ` par ${saved.updated_by_name}` : ""}.`}
            </p>
            <AnnexForm annex={annex} defaults={defaults} version={saved?.updated_at.toISOString() ?? ""} />
          </>
        ) : (
          <>
            <Alert
              tone="info"
              title={
                window.is_open
                  ? incompleteTeamMessage(team.balance)
                  : notYetOpen(window)
                    ? `Cette annexe s'ouvre le ${formatMoment(window.opens_at!)}.`
                    : isPaused(window)
                      ? "Le dépôt de cette annexe est fermé pour le moment."
                      : saved
                        ? "Le dépôt est clos. Voici la version que lit le jury."
                        : "Le dépôt est clos. Ton équipe n'a pas rempli cette annexe."
              }
            >
              {window.is_open && (
                <>
                  Complète ton équipe depuis{" "}
                  <Link href="/moi/equipe/medical" className="font-semibold text-emerald underline">
                    sa page
                  </Link>
                  {saved && " ; en attendant, voici la dernière version enregistrée"}.
                </>
              )}
            </Alert>
            {saved && (
              <div className="mt-10">
                <AnnexView annex={annex} data={saved.data} />
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
