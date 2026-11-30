import type { Metadata } from "next";
import { AnnexView } from "@/components/annex-view";
import { StatusMarker } from "@/components/ui/markers";
import { requireStaff } from "@/lib/admin";
import { medicalTeamsWithAnnexes } from "@/lib/annexes";
import { ANNEXES, annexProgress, CAHIER_PDF, trackOf, type AnnexKey } from "@/lib/cahier";
import { formatShort } from "@/lib/time";

export const metadata: Metadata = { title: "Annexes" };

export default async function AnnexesPage() {
  await requireStaff("admin", "moderator");
  const teams = await medicalTeamsWithAnnexes();
  const count = (k: AnnexKey) => teams.filter((t) => t.annexes.some((a) => a.annex === k)).length;

  return (
    <div>
      <h1 className="t-headline">Annexes du cahier des charges</h1>
      <p className="mt-2 max-w-measure text-graphite">
        Ce que chaque équipe médicale a rempli sur le site : Annexe A ({count("A")} sur {teams.length}) et Annexe B ({count("B")} sur{" "}
        {teams.length}). Les équipes modifient leurs annexes jusqu&apos;à l&apos;échéance fixée dans le calendrier.{" "}
        <a href={CAHIER_PDF} className="font-semibold text-emerald underline">
          Cahier des charges (PDF)
        </a>
      </p>
      <ul className="mt-8 border-b border-jade/15">
        {teams.map((t) => (
          <li key={t.id} className="border-t border-jade/15 py-5">
            <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
              <p>
                <span className="t-subhead text-jade">{t.name}</span>{" "}
                <span className="tabular text-small text-graphite">{t.join_code}</span>
              </p>
              <p className="text-small text-graphite">{t.members.join(", ") || "Aucun membre"}</p>
            </div>
            <div className="mt-3 grid gap-2">
              {(["A", "B"] as AnnexKey[]).map((k) => {
                const a = t.annexes.find((x) => x.annex === k);
                return (
                  <details key={k} className="group">
                    <summary className="cursor-pointer list-none">
                      <StatusMarker done={!!a}>
                        <span className="font-semibold text-ink">{ANNEXES[k].title}</span>{" "}
                        <span className="text-small text-graphite">
                          {a
                            ? `${Math.round(annexProgress(k, a.data) * 100)} % rempli · ${trackOf(a.data.track)?.label ?? "track non choisi"} · ${formatShort(new Date(a.updated_at))}`
                            : "non remplie"}
                        </span>
                      </StatusMarker>
                    </summary>
                    {a && (
                      <div className="mt-4 border-l-4 border-mist pl-4">
                        <AnnexView annex={k} data={a.data} />
                      </div>
                    )}
                  </details>
                );
              })}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
