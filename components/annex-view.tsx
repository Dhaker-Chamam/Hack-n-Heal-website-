import { ANNEXES, AXIS_LETTERS, rowCount, trackOf, type AnnexData, type AnnexKey } from "@/lib/cahier";

/** An annex as filled in, read-only: for the organisers, and for the team once the deadline has passed. */
export function AnnexView({ annex, data }: { annex: AnnexKey; data: AnnexData }) {
  const empty = <span className="text-graphite">—</span>;
  return (
    <div className="grid grid-cols-1 gap-10">
      {ANNEXES[annex].sections.map((s) => (
        <section key={s.title} aria-label={s.title}>
          <h3 className="t-subhead">{s.title}</h3>
          <dl className="mt-3 grid grid-cols-1 gap-x-8 sm:grid-cols-2">
            {s.fields.map((f) => {
              if (f.kind === "table") {
                const cells = (data[f.key] as string[][] | undefined) ?? [];
                const rowLabels = typeof f.rows === "number" ? null : f.rows;
                const rows = Array.from({ length: rowCount(f.rows) }, (_, r) => r).filter((r) => rowLabels || cells[r]?.some(Boolean));
                return (
                  <div key={f.key} className="border-t border-jade/15 py-3 sm:col-span-2">
                    {f.label && <dt className="t-label text-graphite">{f.label}</dt>}
                    <dd className="mt-2 overflow-x-auto">
                      {rows.length ? (
                        <table className="w-full min-w-[36rem] border-collapse text-left text-small">
                          <thead>
                            <tr className="bg-mist">
                              {rowLabels && <td />}
                              {f.columns.map((c) => (
                                <th key={c.label} scope="col" className="p-2 font-semibold text-ink">
                                  {c.label}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {rows.map((r) => (
                              <tr key={r} className="border-b border-jade/15">
                                {rowLabels && (
                                  <th scope="row" className="p-2 align-top font-semibold text-ink">
                                    {rowLabels[r]}
                                  </th>
                                )}
                                {f.columns.map((_, c) => (
                                  <td key={c} className="whitespace-pre-wrap p-2 align-top text-ink">
                                    {cells[r]?.[c] || empty}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      ) : (
                        empty
                      )}
                    </dd>
                  </div>
                );
              }
              let value: React.ReactNode = (data[f.key] as string | undefined) || empty;
              if (f.kind === "track") {
                const t = trackOf(data.track);
                const axes = ((data.axes as string[] | undefined) ?? []).map((a) => `${a} · ${t?.axes[AXIS_LETTERS.indexOf(a as "A")] ?? ""}`);
                value = t ? [t.label, ...axes].join("\n") : empty;
              }
              return (
                <div key={f.key} className={`border-t border-jade/15 py-3 ${f.kind === "text" ? "" : "sm:col-span-2"}`}>
                  <dt className="t-label text-graphite">{f.label}</dt>
                  <dd className="mt-1 whitespace-pre-wrap text-ink">{value}</dd>
                </div>
              );
            })}
          </dl>
        </section>
      ))}
    </div>
  );
}
