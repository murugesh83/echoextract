import { NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';
import os from 'os';
import {
  cleanupTempFiles,
  getAudioExtension,
  getErrorDetails,
  getTrimError,
  isSupportedAudioFile,
  normalizeTrimInfo,
  runFfmpeg,
  TrimInfo,
} from '@/lib/server/audio-processing';

export const runtime = 'nodejs';
export const maxDuration = 120;

const MAX_FILES = 20;
const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50MB per file

export async function POST(req: Request) {
  const tmpFiles: string[] = [];

  try {
    const formData = await req.formData();
    const files = formData.getAll('files') as File[];
    const orderStr = formData.get('order') as string | null;
    const trimsStr = formData.get('trims') as string | null;
    const outputFormat = (formData.get('format') as string) || 'mp3';

    if (!files || files.length < 2) {
      return NextResponse.json(
        { error: 'Please upload at least 2 audio files to merge.' },
        { status: 400 }
      );
    }

    if (files.length > MAX_FILES) {
      return NextResponse.json(
        { error: `Maximum ${MAX_FILES} files allowed.` },
        { status: 400 }
      );
    }

    // Parse order
    let order: number[];
    if (orderStr) {
      try { order = JSON.parse(orderStr); } catch { order = files.map((_, i) => i); }
    } else {
      order = files.map((_, i) => i);
    }

    // Parse trims
    let trims: TrimInfo[] = [];
    if (trimsStr) {
      try { trims = JSON.parse(trimsStr); } catch { trims = []; }
    }

    const tmpDir = os.tmpdir();
    const sessionId = Math.random().toString(36).substring(2, 10);

    // Save uploaded files to tmp and trim if needed
    const processedPaths: string[] = [];
    let fileIdx = 0;

    for (const idx of order) {
      const file = files[idx];
      if (!file || !(file instanceof File)) continue;

      if (file.size > MAX_FILE_SIZE) {
        return NextResponse.json(
          { error: `File "${file.name}" exceeds the 50MB size limit.` },
          { status: 400 }
        );
      }

      // Validate type
      if (!isSupportedAudioFile(file)) {
        return NextResponse.json(
          { error: `File "${file.name}" is not a supported audio format.` },
          { status: 400 }
        );
      }

      const buffer = Buffer.from(await file.arrayBuffer());
      const ext = getAudioExtension(file.name);
      const rawPath = path.join(tmpDir, `merge-${sessionId}-raw-${fileIdx}.${ext}`);
      await fs.writeFile(rawPath, buffer);
      tmpFiles.push(rawPath);

      // Check if this file needs trimming
      const trim = normalizeTrimInfo(trims[fileIdx]);
      const trimError = getTrimError(trim, file.name);
      if (trimError) {
        return NextResponse.json(
          { error: trimError },
          { status: 400 }
        );
      }

      const needsTrim = trim && (trim.start !== null || trim.end !== null);

      if (needsTrim) {
        // Trim with ffmpeg
        const trimmedPath = path.join(tmpDir, `merge-${sessionId}-trimmed-${fileIdx}.wav`);
        tmpFiles.push(trimmedPath);

        const trimArgs: string[] = ['-i', rawPath];

        if (trim.start !== null && trim.start > 0) {
          trimArgs.push('-ss', trim.start.toString());
        }
        if (trim.end !== null) {
          if (trim.start !== null && trim.start > 0) {
            // Duration from start point
            trimArgs.push('-t', (trim.end - trim.start).toString());
          } else {
            trimArgs.push('-t', trim.end.toString());
          }
        }

        trimArgs.push(
          '-acodec', 'pcm_s16le',  // Convert to WAV for uniform concat
          '-ar', '44100',
          '-ac', '2',
          '-y',
          trimmedPath
        );

        try {
          await runFfmpeg(trimArgs, 30000);
        } catch (error: unknown) {
          console.error(`FFmpeg trim error for file ${fileIdx}:`, getErrorDetails(error));
          return NextResponse.json(
            { error: `Failed to trim "${file.name}". Check your start/end times.` },
            { status: 500 }
          );
        }

        processedPaths.push(trimmedPath);
      } else {
        // No trim — still normalize to WAV for uniform concat
        const normalizedPath = path.join(tmpDir, `merge-${sessionId}-norm-${fileIdx}.wav`);
        tmpFiles.push(normalizedPath);

        try {
          await runFfmpeg([
            '-i', rawPath,
            '-acodec', 'pcm_s16le',
            '-ar', '44100',
            '-ac', '2',
            '-y',
            normalizedPath,
          ], 30000);
        } catch (error: unknown) {
          console.error(`FFmpeg normalize error for file ${fileIdx}:`, getErrorDetails(error));
          return NextResponse.json(
            { error: `Failed to process "${file.name}". It may be a corrupted audio file.` },
            { status: 500 }
          );
        }

        processedPaths.push(normalizedPath);
      }

      fileIdx++;
    }

    if (processedPaths.length < 2) {
      return NextResponse.json(
        { error: 'At least 2 valid audio files are required.' },
        { status: 400 }
      );
    }

    // Create ffmpeg concat file list
    const concatListPath = path.join(tmpDir, `merge-${sessionId}-list.txt`);
    const concatContent = processedPaths.map(p => `file '${p}'`).join('\n');
    await fs.writeFile(concatListPath, concatContent);
    tmpFiles.push(concatListPath);

    const outputPath = path.join(tmpDir, `merge-${sessionId}-output.${outputFormat}`);
    tmpFiles.push(outputPath);

    // Merge using ffmpeg concat demuxer
    try {
      await runFfmpeg([
        '-f', 'concat',
        '-safe', '0',
        '-i', concatListPath,
        '-acodec', outputFormat === 'mp3' ? 'libmp3lame' : 'aac',
        '-b:a', '192k',
        '-y',
        outputPath,
      ], 120000);
    } catch (error: unknown) {
      console.error('FFmpeg merge error:', getErrorDetails(error));
      return NextResponse.json(
        { error: 'Failed to merge audio files. Ensure all files are valid audio.' },
        { status: 500 }
      );
    }

    const fileBuffer = await fs.readFile(outputPath);

    // Clean up all temp files
    await cleanupTempFiles(tmpFiles);

    const contentType = outputFormat === 'mp3' ? 'audio/mpeg' : 'audio/mp4';

    return new NextResponse(fileBuffer, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Content-Disposition': `attachment; filename="merged-audio.${outputFormat}"`,
        'Cache-Control': 'no-store, max-age=0',
      },
    });
  } catch (error: unknown) {
    await cleanupTempFiles(tmpFiles);
    console.error('Merge API error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal Server Error' },
      { status: 500 }
    );
  }
}
