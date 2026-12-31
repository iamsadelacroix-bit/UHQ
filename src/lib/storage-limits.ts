export const STORAGE_FILE_LIMIT_BYTES = 10_000_000;
export const STORAGE_USER_LIMIT_BYTES_DEFAULT = 50_000_000;

export function storageUserLimitBytes(raw = process.env.STORAGE_USER_LIMIT_BYTES): number {
  const value = Number(raw ?? STORAGE_USER_LIMIT_BYTES_DEFAULT);
  if (!Number.isFinite(value) || value < STORAGE_FILE_LIMIT_BYTES) return STORAGE_USER_LIMIT_BYTES_DEFAULT;
  return Math.floor(value);
}
