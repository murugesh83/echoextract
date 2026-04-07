export interface TrimState {
  trimStart?: number;
  trimEnd?: number;
  duration?: number;
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = Math.floor(seconds % 60);
  return `${minutes}:${remainingSeconds.toString().padStart(2, "0")}`;
}

export function parseTime(value: string): number | undefined {
  const trimmedValue = value.trim();
  if (!trimmedValue) return undefined;

  if (trimmedValue.includes(":")) {
    const segments = trimmedValue.split(":").map((segment) => segment.trim());

    if (segments.some((segment) => segment === "")) {
      return undefined;
    }

    let totalSeconds = 0;

    for (const [index, segment] of segments.entries()) {
      const isLastSegment = index === segments.length - 1;
      const segmentValue = isLastSegment ? Number(segment) : Number.parseInt(segment, 10);

      if (!Number.isFinite(segmentValue) || segmentValue < 0) {
        return undefined;
      }

      totalSeconds = totalSeconds * 60 + segmentValue;
    }

    return totalSeconds;
  }

  const seconds = Number(trimmedValue);
  if (!Number.isFinite(seconds) || seconds < 0) return undefined;
  return seconds;
}

export function toTimeString(seconds: number | undefined): string {
  if (seconds === undefined) return "";
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = Math.floor(seconds % 60);
  return `${minutes}:${remainingSeconds.toString().padStart(2, "0")}`;
}

export function clampTrimValue(value: number | undefined, max?: number): number | undefined {
  if (value === undefined || !Number.isFinite(value)) return undefined;

  const normalizedValue = Math.max(0, value);
  if (max === undefined) return normalizedValue;

  return Math.min(normalizedValue, max);
}

export function hasTrim({ trimStart, trimEnd }: Pick<TrimState, "trimStart" | "trimEnd">): boolean {
  return trimStart !== undefined || trimEnd !== undefined;
}

export function getSelectionDuration({ trimStart, trimEnd, duration }: TrimState): number | undefined {
  const effectiveEnd = trimEnd ?? duration;
  if (effectiveEnd === undefined) return undefined;

  return effectiveEnd - (trimStart ?? 0);
}

export function getTrimValidationError(
  { trimStart, trimEnd, duration }: TrimState,
  fileName: string
): string | null {
  if (!hasTrim({ trimStart, trimEnd })) return null;

  const effectiveEnd = trimEnd ?? duration;
  if (effectiveEnd === undefined) return null;

  if (effectiveEnd <= 0) {
    return `Trim selection for "${fileName}" must end after 0 seconds.`;
  }

  const selectionDuration = effectiveEnd - (trimStart ?? 0);
  if (selectionDuration <= 0) {
    return `Trim selection for "${fileName}" must be longer than 0 seconds.`;
  }

  return null;
}
