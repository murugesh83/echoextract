import { execFile } from "child_process";
import { promises as fs } from "fs";
import ffmpegStatic from "ffmpeg-static";
import { promisify } from "util";

const execFileAsync = promisify(execFile);
const ffmpegPath = ffmpegStatic || "ffmpeg";

export const ALLOWED_AUDIO_TYPES = new Set([
  "audio/mpeg",
  "audio/mp3",
  "audio/wav",
  "audio/wave",
  "audio/x-wav",
  "audio/ogg",
  "audio/flac",
  "audio/aac",
  "audio/mp4",
  "audio/x-m4a",
  "audio/webm",
  "audio/x-aiff",
  "audio/aiff",
]);

export const AUDIO_EXTENSIONS = [
  "mp3",
  "wav",
  "ogg",
  "flac",
  "aac",
  "m4a",
  "webm",
  "aiff",
  "wma",
] as const;

export interface TrimInfo {
  start: number | null;
  end: number | null;
}

export function getAudioExtension(fileName: string): string {
  return fileName.split(".").pop()?.toLowerCase() || "mp3";
}

export function isSupportedAudioFile(file: File): boolean {
  if (!file.type || ALLOWED_AUDIO_TYPES.has(file.type)) {
    return true;
  }

  return AUDIO_EXTENSIONS.includes(getAudioExtension(file.name) as (typeof AUDIO_EXTENSIONS)[number]);
}

export function normalizeTrimValue(value: number | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  if (!Number.isFinite(value)) return null;
  return Math.max(0, value);
}

export function normalizeTrimInfo(value: Partial<TrimInfo> | null | undefined): TrimInfo {
  return {
    start: normalizeTrimValue(value?.start),
    end: normalizeTrimValue(value?.end),
  };
}

export function getTrimError(trim: TrimInfo, fileName: string): string | null {
  if (trim.start === null && trim.end === null) return null;

  if (trim.end !== null && trim.end <= 0) {
    return `Trim selection for "${fileName}" must end after 0 seconds.`;
  }

  if (trim.start !== null && trim.end !== null && trim.end <= trim.start) {
    return `Trim selection for "${fileName}" must end after it starts.`;
  }

  return null;
}

export function getErrorDetails(error: unknown): string {
  if (
    typeof error === "object" &&
    error !== null &&
    "stderr" in error &&
    typeof error.stderr === "string"
  ) {
    return error.stderr;
  }

  if (error instanceof Error) {
    return error.message;
  }

  return "Unknown error";
}

export async function runFfmpeg(args: string[], timeout: number) {
  return execFileAsync(ffmpegPath, ["-hide_banner", "-loglevel", "error", ...args], {
    timeout,
  });
}

export async function cleanupTempFiles(files: string[]) {
  await Promise.all(files.map((filePath) => fs.unlink(filePath).catch(() => {})));
}
