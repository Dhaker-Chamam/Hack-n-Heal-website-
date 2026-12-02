"use client";

import { useEffect, useState, useTransition, type FormEvent } from "react";
import type { AnnexState } from "@/app/(public)/moi/annexes/actions";
import { ANNEXES, AXIS_LETTERS, TRACKS, rowCount, trackOf, type AnnexData, type AnnexField, type AnnexKey } from "@/lib/cahier";
import { Alert } from "../ui/alert";
import { Button } from "../ui/button";
import { Field } from "../ui/field";

/**
 * An annex of the cahier des charges, saved as a whole. The submit is handled by hand (no form action) so that
 * React never resets the fields: after a failed save, a conflict or an expired session, the answers stay on screen.
 * It posts to a fixed URL, not a Server Action, so a page opened before a deploy can still save.
 */
export function AnnexForm({
  annex,
  defaults,
  version: initialVersion,
}: {
  annex: AnnexKey;
  defaults: AnnexData;
  version: string;
}) {
  const [state, setState] = useState<AnnexState>({ ok: false, version: initialVersion });
  const [pending, startTransition] = useTransition();
  const [dirty, setDirty] = useState(false);
  const [track, setTrack] = useState(String(defaults.track ?? ""));

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
    fd.set("version", state.version);
    startTransition(async () => {
      try {
        const res = await fetch(`/moi/annexes/${annex.toLowerCase()}/enregistrer`, { method: "POST", body: fd });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const next: AnnexState = await res.json();
        setState(next);
        if (next.ok) setDirty(false);
      } catch {
        // network or server failure: say so here, the answers stay on screen
        setState((s) => ({
          ok: false,
          version: s.version,
          message: "L'enregistrement n'a pas abouti (connexion ou serveur). Tes réponses sont toujours à l'écran : réessaie dans un instant.",
        }));
      }
    });
  }

  const text = (key: string) => String(defaults[key] ?? "");

  function render(f: AnnexField) {
    if (f.kind === "line" || f.kind === "text") {
      return (
        <div key={f.key} className={f.kind === "line" ? "sm:col-span-2" : ""}>
          <Field id={`a-${f.key}`} label={f.label} hint={f.hint}>
            {f.kind === "line" ? (
              <input id={`a-${f.key}`} name={f.key} defaultValue={text(f.key)} maxLength={300} className="control" />
            ) : (
              <textarea id={`a-${f.key}`} name={f.key} defaultValue={text(f.key)} maxLength={3000} rows={4} className="control" />
            )}
          </Field>
        </div>
      );
    }
    if (f.kind === "track") {
      const chosen = trackOf(track);
      const axes = (defaults.axes as string[] | undefined) ?? [];
      return (
        <div key="track" className="grid gap-4 sm:col-span-2">
          <Field id="a-track" label={f.label} hint="Un seul track.">
            <select id="a-track" name="track" value={track} onChange={(e) => setTrack(e.currentTarget.value)} className="control">
              <option value="">Choisir…</option>
              {TRACKS.map((t, i) => (
                <option key={t.value} value={t.value}>
                  {String(i + 1).padStart(2, "0")} · {t.label}
                </option>
              ))}
            </select>
          </Field>
          {f.axes && chosen && (
            <fieldset>
              <legend className="font-semibold text-ink">Axes</legend>
              <p className="mt-0.5 text-small text-graphite">Un ou plusieurs axes de ce track.</p>
              <div className="mt-2 grid gap-1">
                {chosen.axes.map((label, i) => (
                  <label key={`${chosen.value}-${i}`} className="flex cursor-pointer items-start gap-3 py-1 text-ink">
                    <input
                      type="checkbox"
                      name="axes"
                      value={AXIS_LETTERS[i]}
                      defaultChecked={chosen.value === defaults.track && axes.includes(AXIS_LETTERS[i])}
                      className="mt-1 size-5 shrink-0 cursor-pointer"
                    />
                    {AXIS_LETTERS[i]} · {label}
                  </label>
                ))}
              </div>
            </fieldset>
          )}
        </div>
      );
    }
    const cells = (defaults[f.key] as string[][] | undefined) ?? [];
    const rowLabels = typeof f.rows === "number" ? null : f.rows;
    return (
      <div key={f.key} className="sm:col-span-2">
        {f.label && <p className="font-semibold text-ink">{f.label}</p>}
        {f.hint && <p className="mt-0.5 text-small text-graphite">{f.hint}</p>}
        <div className="mt-2 overflow-x-auto">
          <table className="w-full min-w-[44rem] border-collapse text-left">
            <thead>
              <tr className="bg-abyss text-mist">
                {rowLabels && <td className="w-36 p-2" />}
                {f.columns.map((col) => (
                  <th key={col.label} scope="col" className="p-2 text-small font-semibold">
                    {col.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: rowCount(f.rows) }, (_, r) => (
                <tr key={r} className="border-b border-jade/15">
                  {rowLabels && (
                    <th scope="row" className="bg-abyss p-2 align-top text-small font-semibold text-mist">
                      {rowLabels[r]}
                    </th>
                  )}
                  {f.columns.map((col, c) => {
                    const name = `${f.key}.${r}.${c}`;
                    const label = `${rowLabels ? rowLabels[r] : `Ligne ${r + 1}`}, ${col.label}`;
                    const value = cells[r]?.[c] ?? "";
                    return (
                      <td key={c} className="p-1 align-top">
                        {col.options ? (
                          <select name={name} aria-label={label} defaultValue={value} className="control min-h-10! py-2!">
                            <option value="">—</option>
                            {col.options.map((o) => (
                              <option key={o}>{o}</option>
                            ))}
                          </select>
                        ) : (
                          <textarea name={name} aria-label={label} defaultValue={value} maxLength={1000} rows={rowLabels ? 3 : 1} className="control min-h-10! py-2!" />
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} onChange={() => setDirty(true)} noValidate>
      <div className="grid grid-cols-1 gap-14">
        {ANNEXES[annex].sections.map((s) => (
          <section key={s.title} aria-label={s.title} className="border-t border-jade/15 pt-8">
            <h2 className="t-subhead">{s.title}</h2>
            {s.intro && <p className="mt-1 max-w-measure text-graphite">{s.intro}</p>}
            <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2">{s.fields.map(render)}</div>
          </section>
        ))}
      </div>

      <div className="sticky bottom-0 z-10 mt-12 border-t border-jade/15 bg-white/95 py-4 backdrop-blur">
        <div aria-live="polite">
          {state.message && (
            <div className="mb-3">
              <Alert tone={state.ok ? "success" : "error"} title={state.message} role={state.ok ? "status" : "alert"}>
                {state.conflict &&
                  "Ouvre cette page dans un nouvel onglet pour voir sa version, puis garde l'une des deux : « Écraser » remplace toute l'annexe par tes réponses."}
              </Alert>
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={pending}>
            {pending ? "Enregistrement…" : "Enregistrer l'annexe"}
          </Button>
          {state.conflict && (
            <Button type="submit" name="force" value="1" variant="danger" disabled={pending}>
              Écraser avec mes réponses
            </Button>
          )}
          <span className="text-small text-graphite">{dirty ? "Modifications non enregistrées" : state.version ? "Tout est enregistré" : ""}</span>
        </div>
      </div>
    </form>
  );
}
