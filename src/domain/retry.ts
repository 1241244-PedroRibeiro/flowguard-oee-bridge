export const MAX_ATTEMPTS = 48;

export function retryDelay(attempt: number): number | null {
  if (attempt >= MAX_ATTEMPTS) return null;
  return Math.min(3600, 30 * 2 ** Math.max(0, attempt - 1));
}
