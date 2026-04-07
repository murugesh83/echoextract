import { NextResponse } from "next/server";
import { promises as fs } from "fs";
import os from "os";
import path from "path";
import {
  cleanupTempFiles,
  getAudioExtension,
  getErrorDetails,
  getTrimError,
  isSupportedAudioFile,
  normalizeTrimInfo,
  runFfmpeg,
  TrimInfo,
} from "@/lib/server/audio-processing";

export const runtime = "nodejs";
export const maxDuration = 120;

const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50MB per file

export async function POST(req: Request) {
  const tmpFiles: string[] = [];

  try {
    const formData = await req.formData();
    const file = formData.get("file");
    const trimStr = formData.get("trim") as string | null;
    const outputFormat = (formData.get("format") as string) || "mp3";

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Please upload an audio file to cut." },
        { status: 400 }
      );
    }

    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: `File "${file.name}" exceeds the 50MB size limit.` },
        { status: 400 }
      );
    }

    if (!isSupportedAudioFile(file)) {
      return NextResponse.json(
        { error: `File "${file.name}" is not a supported audio format.` },
        { status: 400 }
      );
    }

    let parsedTrim: TrimInfo | undefined;
    if (trimStr) {
      try {
        parsedTrim = JSON.parse(trimStr) as TrimInfo;
      } catch {
        parsedTrim = undefined;
      }
    }

    const trim = normalizeTrimInfo(parsedTrim);
    const trimError = getTrimError(trim, file.name);
    if (trimError) {
      return NextResponse.json({ error: trimError }, { status: 400 });
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const extension = getAudioExtension(file.name);
    const tmpDir = os.tmpdir();
    const sessionId = Math.random().toString(36).substring(2, 10);
    const rawPath = path.join(tmpDir, `cut-${sessionId}-raw.${extension}`);
    const outputPath = path.join(tmpDir, `cut-${sessionId}-output.${outputFormat}`);

    await fs.writeFile(rawPath, buffer);
    tmpFiles.push(rawPath, outputPath);

    const ffmpegArgs: string[] = ["-i", rawPath];

    if (trim.start !== null && trim.start > 0) {
      ffmpegArgs.push("-ss", trim.start.toString());
    }

    if (trim.end !== null) {
      if (trim.start !== null && trim.start > 0) {
        ffmpegArgs.push("-t", (trim.end - trim.start).toString());
      } else {
        ffmpegArgs.push("-t", trim.end.toString());
      }
    }

    ffmpegArgs.push(
      "-acodec",
      outputFormat === "mp3" ? "libmp3lame" : "aac",
      "-b:a",
      "192k",
      "-y",
      outputPath
    );

    try {
      await runFfmpeg(ffmpegArgs, 60000);
    } catch (error: unknown) {
      console.error("FFmpeg cut error:", getErrorDetails(error));
      return NextResponse.json(
        { error: `Failed to cut "${file.name}". Check your trim times and try again.` },
        { status: 500 }
      );
    }

    const fileBuffer = await fs.readFile(outputPath);
    await cleanupTempFiles(tmpFiles);

    return new NextResponse(fileBuffer, {
      status: 200,
      headers: {
        "Content-Type": outputFormat === "mp3" ? "audio/mpeg" : "audio/mp4",
        "Content-Disposition": `attachment; filename="${file.name.replace(/\.[^.]+$/, "")}-clip.${outputFormat}"`,
        "Cache-Control": "no-store, max-age=0",
      },
    });
  } catch (error: unknown) {
    await cleanupTempFiles(tmpFiles);
    console.error("Cut API error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Internal Server Error" },
      { status: 500 }
    );
  }
}
