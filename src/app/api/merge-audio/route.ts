import { NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';
import os from 'os';
import { execFile } from 'child_process';
import { promisify } from 'util';

const execFileAsync = promisify(execFile);

export const maxDuration = 120;

const ALLOWED_TYPES = new Set([
  'audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/wave', 'audio/x-wav',
  'audio/ogg', 'audio/flac', 'audio/aac', 'audio/mp4', 'audio/x-m4a',
  'audio/webm', 'audio/x-aiff', 'audio/aiff',
]);

const MAX_FILES = 20;
const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50MB per file

export async function POST(req: Request) {
  const tmpFiles: string[] = [];

  try {
    const formData = await req.formData();
    const files = formData.getAll('files') as File[];
    const orderStr = formData.get('order') as string | null;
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

    // Parse order if provided, otherwise use upload order
    let order: number[];
    if (orderStr) {
      try {
        order = JSON.parse(orderStr);
      } catch {
        order = files.map((_, i) => i);
      }
    } else {
      order = files.map((_, i) => i);
    }

    const tmpDir = os.tmpdir();
    const sessionId = Math.random().toString(36).substring(2, 10);

    // Save uploaded files to tmp
    const inputPaths: string[] = [];
    for (const idx of order) {
      const file = files[idx];
      if (!file || !(file instanceof File)) continue;

      if (file.size > MAX_FILE_SIZE) {
        return NextResponse.json(
          { error: `File "${file.name}" exceeds the 50MB size limit.` },
          { status: 400 }
        );
      }

      // Validate type (loose check - ffmpeg will handle actual format)
      if (file.type && !ALLOWED_TYPES.has(file.type)) {
        // Allow if extension looks like audio
        const ext = file.name.split('.').pop()?.toLowerCase();
        const audioExts = ['mp3', 'wav', 'ogg', 'flac', 'aac', 'm4a', 'webm', 'aiff', 'wma'];
        if (!ext || !audioExts.includes(ext)) {
          return NextResponse.json(
            { error: `File "${file.name}" is not a supported audio format.` },
            { status: 400 }
          );
        }
      }

      const buffer = Buffer.from(await file.arrayBuffer());
      const ext = file.name.split('.').pop() || 'mp3';
      const tmpPath = path.join(tmpDir, `merge-${sessionId}-${inputPaths.length}.${ext}`);
      await fs.writeFile(tmpPath, buffer);
      tmpFiles.push(tmpPath);
      inputPaths.push(tmpPath);
    }

    if (inputPaths.length < 2) {
      return NextResponse.json(
        { error: 'At least 2 valid audio files are required.' },
        { status: 400 }
      );
    }

    // Create ffmpeg concat file list
    const concatListPath = path.join(tmpDir, `merge-${sessionId}-list.txt`);
    const concatContent = inputPaths.map(p => `file '${p}'`).join('\n');
    await fs.writeFile(concatListPath, concatContent);
    tmpFiles.push(concatListPath);

    const outputPath = path.join(tmpDir, `merge-${sessionId}-output.${outputFormat}`);
    tmpFiles.push(outputPath);

    // Merge using ffmpeg concat demuxer
    try {
      await execFileAsync('ffmpeg', [
        '-f', 'concat',
        '-safe', '0',
        '-i', concatListPath,
        '-acodec', outputFormat === 'mp3' ? 'libmp3lame' : 'aac',
        '-b:a', '192k',
        '-y',
        outputPath,
      ], { timeout: 120000 });
    } catch (e: any) {
      console.error('FFmpeg merge error:', e.stderr || e.message);
      return NextResponse.json(
        { error: 'Failed to merge audio files. Ensure all files are valid audio.' },
        { status: 500 }
      );
    }

    const fileBuffer = await fs.readFile(outputPath);

    // Clean up all temp files
    for (const f of tmpFiles) {
      await fs.unlink(f).catch(() => {});
    }

    const contentType = outputFormat === 'mp3' ? 'audio/mpeg' : 'audio/mp4';

    return new NextResponse(fileBuffer, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Content-Disposition': `attachment; filename="merged-audio.${outputFormat}"`,
        'Cache-Control': 'no-store, max-age=0',
      },
    });
  } catch (error: any) {
    // Clean up on error
    for (const f of tmpFiles) {
      await fs.unlink(f).catch(() => {});
    }
    console.error('Merge API error:', error);
    return NextResponse.json(
      { error: error.message || 'Internal Server Error' },
      { status: 500 }
    );
  }
}
