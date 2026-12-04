import "server-only";
import { db } from "./db";
import { formatDeadline, formatMoment } from "./time";

export type WindowKey =
  | "reg_medical"
  | "teams_medical"
  | "reg_bioinfo"
  | "challenge_publish"
  | "submit_idea"
  | "submit_medical"
  | "agora_post"
  | "agora_vote"
  | "games"
  | "bioinfo_reveal"
  | "checkin"
  | "jury_scoring";

export type TimeWindow = {
  key: WindowKey;
  label: string;
  opens_at: Date | null;
  closes_at: Date | null;
  manual_state: "auto" | "open" | "closed";
  is_open: boolean;
};

export async function getWindows(): Promise<Record<WindowKey, TimeWindow>> {
  const rows = await db()<TimeWindow[]>`
    select key, label, opens_at, closes_at, manual_state, hnh.window_is_open(key) as is_open
    from hnh.time_window order by key`;
  return Object.fromEntries(rows.map((r) => [r.key, r])) as Record<WindowKey, TimeWindow>;
}

export async function getWindow(key: WindowKey): Promise<TimeWindow> {
  const [row] = await db()<TimeWindow[]>`
    select key, label, opens_at, closes_at, manual_state, hnh.window_is_open(key) as is_open
    from hnh.time_window where key = ${key}`;
  return row;
}

/** True when the window has not opened yet (and is not forced open). */
export function notYetOpen(w: TimeWindow): boolean {
  return !w.is_open && w.manual_state === "auto" && w.opens_at !== null && w.opens_at.getTime() > Date.now();
}

/** True when the window was open and no longer is. */
export function hasClosed(w: TimeWindow): boolean {
  return !w.is_open && !notYetOpen(w);
}

/**
 * " depuis le jeudi 3 décembre à 20:00" once the closing time has passed.
 * Empty when an organiser closed the window by hand before that time: the date would be wrong.
 */
export function closedSince(w: TimeWindow): string {
  return w.closes_at && w.closes_at.getTime() <= Date.now() ? ` depuis le ${formatDeadline(w.closes_at)}` : "";
}

/**
 * Closed by hand while its closing time is still ahead: a pause that an organiser can lift
 * in /admin/calendrier, not the deadline. The pages then say "pour le moment".
 */
export function isPaused(w: TimeWindow): boolean {
  return !w.is_open && w.manual_state === "closed" && (w.closes_at === null || w.closes_at.getTime() > Date.now());
}

const MEDICAL_SOFT = new Date("2026-12-04T22:00:00+01:00");

/**
 * Official deadlines that do not close the window (its closes_at is null): past them, late entries are
 * still accepted until an organiser closes the window by hand. shortcut: a constant, so moving it needs a deploy.
 */
export const SOFT_CLOSE: Partial<Record<WindowKey, Date>> = {
  reg_bioinfo: new Date("2026-12-05T02:00:00+01:00"), // moved from Fri 23:59 at the user's request, 4 Dec 2026
  // organisers' decision on 2 Dec 2026
  reg_medical: MEDICAL_SOFT,
  teams_medical: MEDICAL_SOFT,
  submit_idea: MEDICAL_SOFT,
  submit_medical: MEDICAL_SOFT,
};

/** The deadline the pages show: the window's own closing time, or else its official soft deadline. */
export const officialClose = (w: TimeWindow): Date | null => w.closes_at ?? SOFT_CLOSE[w.key] ?? null;

/** Registration state in words, after "Inscriptions" : "jusqu'au …", "fermées pour le moment", "closes"… */
export function regStatus(w: TimeWindow, now = Date.now()): string {
  const soft = SOFT_CLOSE[w.key];
  if (w.is_open) {
    if (w.closes_at) return `jusqu'au ${formatDeadline(w.closes_at)}`;
    if (soft) return soft.getTime() > now ? `jusqu'au ${formatDeadline(soft)}` : "tardives encore acceptées";
    return "ouvertes";
  }
  if (isPaused(w)) return "fermées pour le moment";
  if (notYetOpen(w)) return `dès le ${formatMoment(w.opens_at!)}`;
  return "closes";
}
