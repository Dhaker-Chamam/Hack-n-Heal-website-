import type { Metadata } from "next";
import Link from "next/link";
import { Download, Search, UserPlus } from "lucide-react";
import { SimpleActionForm } from "@/components/forms/simple-action-form";
import { buttonClass } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/field";
import { listRegistrations, tagFilter, type RegistrationFilters } from "@/lib/admin-queries";
import { requireStaff } from "@/lib/admin";
import { PROFILE_KIND_LABEL, SPECIALITIES, specialityLabel } from "@/lib/constants";
import { countOwing } from "@/lib/participant";
import { formatShort } from "@/lib/time";
import { setPaid } from "./[id]/actions";
import { sendPaymentEmails } from "./actions";

export const metadata: Metadata = { title: "Inscriptions" };

const STATUS_LABEL: Record<string, string> = {
  pending: "En attente",
  confirmed: "Confirmée",
  cancelled: "Annulée",
  rejected: "Refusée",
};

const PAGE = 200;

export default async function RegistrationsPage({ searchParams }: { searchParams: Promise<RegistrationFilters & { page?: string }> }) {
  await requireStaff("admin");
  const f = await searchParams;
  const [all, owing] = await Promise.all([listRegistrations(f), countOwing()]);
  const page = Math.max(1, Number(f.page) || 1);
  const rows = all.slice((page - 1) * PAGE, page * PAGE);
  const qs = new URLSearchParams(Object.entries(f).filter(([k, v]) => v && k !== "page") as [string, string][]);
  const tags = tagFilter(f.tag);

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="t-headline">Inscriptions</h1>
          <p className="tabular mt-1 text-graphite">
            {all.length} résultat{all.length > 1 ? "s" : ""}
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link href="/admin/inscriptions/nouvelle" className={buttonClass("primary", "sm")}>
            <UserPlus aria-hidden className="size-4" strokeWidth={1.75} /> Ajouter un participant
          </Link>
          <a href={`/admin/inscriptions/export?${qs}`} className={buttonClass("secondary", "sm")}>
            <Download aria-hidden className="size-4" strokeWidth={1.75} /> Exporter en CSV
          </a>
        </div>
      </div>

      <section aria-labelledby="payment-title" className="mt-6 border border-jade/15 bg-white p-5">
        <h2 id="payment-title" className="t-subhead">
          Rappel de paiement
        </h2>
        <p className="mt-1 max-w-measure text-small text-graphite">
          {owing} personne{owing > 1 ? "s confirmées ont" : " confirmée a"} des frais non enregistrés. Le rappel leur donne le
          montant dû, le numéro D17 et le local de l&apos;INSAT Android Club. Il part à toutes ces personnes : enregistre
          d&apos;abord les paiements reçus.
        </p>
        {owing > 0 && (
          <SimpleActionForm action={sendPaymentEmails} submitLabel={`Envoyer le rappel (${owing})`} pendingLabel="Envoi en cours…" size="sm" className="mt-4" inline>
            <Checkbox name="confirm" id="confirm-payment">
              Les paiements reçus sont enregistrés.
            </Checkbox>
          </SimpleActionForm>
        )}
      </section>

      <form className="mt-6 grid gap-4 border-y border-jade/15 py-4" role="search">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_repeat(4,minmax(0,1fr))_auto] lg:items-end">
          <div>
            <label htmlFor="q" className="block text-small font-semibold text-ink">
              Recherche
            </label>
            <input id="q" name="q" defaultValue={f.q} placeholder="Nom, email, code, établissement" className="control mt-1 min-h-10! py-2!" />
          </div>
          <Select name="competition" label="Compétition" value={f.competition} options={[["", "Toutes"], ["medical", "Médical"], ["bioinfo", "Bioinformatique"]]} />
          <Select name="status" label="Statut" value={f.status} options={[["", "Tous"], ...Object.entries(STATUS_LABEL)]} />
          <Select name="profile" label="Profil" value={f.profile} options={[["", "Tous"], ...Object.entries(PROFILE_KIND_LABEL)]} />
          <Select name="paiement" label="Frais" value={f.paiement} options={[["", "Tous"], ["paye", "Tout payé"], ["non_paye", "Reste à payer"]]} />
          <label className="flex min-h-10 items-center gap-2 text-small font-semibold text-ink">
            <input type="checkbox" name="sans_equipe" value="1" defaultChecked={f.sans_equipe === "1"} className="size-4" />
            Sans équipe
          </label>
        </div>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <fieldset>
            <legend className="text-small font-semibold text-ink">
              Spécialités <span className="font-normal text-graphite">(au moins une de celles cochées)</span>
            </legend>
            <div className="mt-1 flex flex-wrap gap-2">
              {SPECIALITIES.map((s) => (
                <label
                  key={s.value}
                  className="cursor-pointer border border-jade/30 bg-white px-3 py-1.5 text-small text-ink transition-colors duration-150 hover:border-jade has-checked:border-emerald has-checked:bg-mist has-checked:font-semibold has-checked:text-jade has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-emerald"
                >
                  <input type="checkbox" name="tag" value={s.value} defaultChecked={tags.includes(s.value)} className="sr-only" />
                  {s.label}
                </label>
              ))}
            </div>
          </fieldset>
          <button type="submit" className={buttonClass("primary", "sm")}>
            <Search aria-hidden className="size-4" strokeWidth={2} /> Filtrer
          </button>
        </div>
      </form>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[64rem] border-collapse text-left text-small">
          <thead>
            <tr className="border-b border-jade/30 text-graphite">
              <th scope="col" className="py-2 pr-3 font-semibold">Nom</th>
              <th scope="col" className="py-2 pr-3 font-semibold">Établissement</th>
              <th scope="col" className="py-2 pr-3 font-semibold">Profil</th>
              <th scope="col" className="py-2 pr-3 font-semibold">Médical</th>
              <th scope="col" className="py-2 pr-3 font-semibold">Bioinformatique</th>
              <th scope="col" className="py-2 pr-3 font-semibold">Statut</th>
              <th scope="col" className="py-2 font-semibold">Inscription</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-b border-jade/10 even:bg-mist/60">
                <td className="py-2.5 pr-3">
                  <Link href={`/admin/inscriptions/${r.id}`} className="font-semibold text-emerald underline underline-offset-2">
                    {r.first_name} {r.last_name}
                  </Link>
                  <span className="block text-graphite">{r.email}</span>
                </td>
                <td className="py-2.5 pr-3 text-ink">{r.institution}</td>
                <td className="py-2.5 pr-3 text-ink">
                  {r.specialities.map(specialityLabel).join(", ")}
                  <span className="block text-graphite">{PROFILE_KIND_LABEL[r.profile_kind]}</span>
                </td>
                <td className="py-2.5 pr-3">
                  <TeamCell team={r.medical_team} code={r.medical_code} pid={r.medical_pid} paid={r.medical_paid_at !== null} />
                </td>
                <td className="py-2.5 pr-3">
                  <TeamCell team={r.bioinfo_team} code={r.bioinfo_code} pid={r.bioinfo_pid} paid={r.bioinfo_paid_at !== null} />
                </td>
                <td className={`py-2.5 pr-3 ${r.status === "confirmed" ? "font-semibold text-ink" : r.status === "pending" ? "text-graphite" : "font-semibold text-danger"}`}>
                  {STATUS_LABEL[r.status]}
                </td>
                <td className="tabular py-2.5 text-graphite">{formatShort(r.created_at)}</td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={7} className="py-10 text-center text-graphite">
                  Aucune inscription ne correspond à ces filtres.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {all.length > PAGE && (
        <nav aria-label="Pages" className="mt-6 flex flex-wrap gap-2">
          {Array.from({ length: Math.ceil(all.length / PAGE) }, (_, i) => i + 1).map((n) => (
            <Link
              key={n}
              href={`/admin/inscriptions?${new URLSearchParams([...qs, ["page", String(n)]])}`}
              aria-current={n === page ? "page" : undefined}
              className={`tabular px-3 py-1.5 text-small font-semibold ${n === page ? "bg-jade text-white" : "border border-jade/30 text-jade hover:bg-mist"}`}
            >
              {n}
            </Link>
          ))}
        </nav>
      )}
    </div>
  );
}

/** The person's team in one competition, and whether its fee is paid, with the button that records or cancels the payment. */
function TeamCell({ team, code, pid, paid }: { team: string | null; code: string | null; pid: string | null; paid: boolean }) {
  if (!pid) return <span className="text-graphite">Non</span>;
  return (
    <>
      {team ? (
        <span className="text-ink">
          {team}
          <span className="tabular block text-graphite">{code}</span>
        </span>
      ) : (
        <span className="font-semibold text-jade">Sans équipe</span>
      )}
      <form action={setPaid.bind(null, pid, !paid)} className="mt-1 flex flex-wrap items-center gap-x-2">
        <span className={`font-semibold ${paid ? "text-emerald" : "text-danger"}`}>{paid ? "Payé" : "Non payé"}</span>
        <button type="submit" className="py-1 text-graphite underline underline-offset-2 hover:text-jade">
          {paid ? "annuler" : "marquer payé"}
        </button>
      </form>
    </>
  );
}

function Select({ name, label, value, options }: { name: string; label: string; value?: string; options: [string, string][] }) {
  return (
    <div>
      <label htmlFor={name} className="block text-small font-semibold text-ink">
        {label}
      </label>
      <select id={name} name={name} defaultValue={value ?? ""} className="control mt-1 min-h-10! py-2!">
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </div>
  );
}
