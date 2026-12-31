export const COACH_USER_DAILY_LIMIT = 15;
export const COACH_GLOBAL_DAILY_CAP_DEFAULT = 300;
export const COACH_RESTING_MESSAGE = "The coach is resting. Try tomorrow.";

export function coachGlobalDailyCap(raw = process.env.COACH_GLOBAL_DAILY_CAP): number {
  const value = Number(raw ?? COACH_GLOBAL_DAILY_CAP_DEFAULT);
  if (!Number.isFinite(value) || value < 1) return COACH_GLOBAL_DAILY_CAP_DEFAULT;
  return Math.floor(value);
}
