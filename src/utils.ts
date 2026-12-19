export const DEFAULT_API_URL = "http://localhost:8000";
export const STORAGE_KEY = "walking_routes_api_url";

export function normalizeApiUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return DEFAULT_API_URL;
  }
  return trimmed.replace(/\/+$/, "");
}

export function formatDuration(minutes: number): string {
  if (minutes <= 0) return "0 мин";
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hours === 0) return `${mins} мин`;
  if (mins === 0) return `${hours} ч`;
  return `${hours} ч ${mins} мин`;
}

export function getRemainingMinutes(
  totalMin: number,
  visitedMin: number,
): number {
  const diff = totalMin - visitedMin;
  return diff > 0 ? diff : 0;
}
