/**
 * data/season.ts
 * ─────────────────────────────────────────────────────────────────────────
 * 🎄 SEASON SWITCH — one place to turn the seasonal skin on/off.
 *
 * The skin is a pure visual overlay (no logic, no copy changes):
 *   • <html data-season="christmas">          set in app/layout.tsx
 *   • app/season-christmas.css                all rules scoped to that attribute
 *   • components/season/SeasonLayer.tsx       decorative snow (aria-hidden)
 *
 * Turn off : enabled = false (or let it expire after `endsOn`).
 * Remove   : delete the 3 files above + the lines in layout.tsx marked "SEASON" (and the data-season attribute).
 * Replace  : add app/season-<name>.css scoped to html[data-season="<name>"],
 *            import it in layout.tsx and set `theme` here (e.g. 'tet').
 */
export type SeasonTheme = 'christmas';

export const SEASON = {
  enabled: false,
  theme: 'christmas' as SeasonTheme,
  startsOn: null as string | null,      // YYYY-MM-DD (VN) — null = from now
  endsOn: '2027-01-05' as string | null, // YYYY-MM-DD (VN) — skin switches itself off after this day
};

/** The active theme id, or null when the skin is off / outside its window. */
export function activeSeason(now: Date = new Date()): SeasonTheme | null {
  if (!SEASON.enabled) return null;
  if (SEASON.startsOn && now < new Date(SEASON.startsOn + 'T00:00:00+07:00')) return null;
  if (SEASON.endsOn && now > new Date(SEASON.endsOn + 'T23:59:59+07:00')) return null;
  return SEASON.theme;
}
