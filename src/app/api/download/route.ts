import { NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';
import os from 'os';
import { execFile } from 'child_process';
import { promisify } from 'util';

const execFileAsync = promisify(execFile);

export const maxDuration = 120;

// In-memory store for rate limiting
const rateLimitMap = new Map<string, number[]>();
const RATE_LIMIT_WINDOW = 60 * 1000;
const MAX_REQUESTS_PER_WINDOW = 5;

function isValidYouTubeURL(url: string): boolean {
  try {
    const parsed = new URL(url);
    const validHosts = ['www.youtube.com', 'youtube.com', 'm.youtube.com', 'youtu.be', 'www.youtube-nocookie.com'];
    return validHosts.includes(parsed.hostname);
  } catch {
    return false;
  }
}

export async function POST(req: Request) {
  try {
    const ip = req.headers.get('x-forwarded-for') || 'unknown-ip';
    const now = Date.now();
    const userTimestamps = rateLimitMap.get(ip) || [];
    const validTimestamps = userTimestamps.filter(t => now - t < RATE_LIMIT_WINDOW);

    if (validTimestamps.length >= MAX_REQUESTS_PER_WINDOW) {
      return NextResponse.json({
        error: 'Too many requests. Please wait a moment and try again.'
      }, { status: 429 });
    }

    validTimestamps.push(now);
    rateLimitMap.set(ip, validTimestamps);

    let body;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
    }

    const { url, formatId, type, title } = body;

    if (!url || !isValidYouTubeURL(url)) {
      return NextResponse.json({ error: 'Please provide a valid YouTube URL.' }, { status: 400 });
    }

    if (!formatId || !type) {
      return NextResponse.json({ error: 'Please specify a format.' }, { status: 400 });
    }

    const tmpId = Math.random().toString(36).substring(2, 10);
    const tmpDir = os.tmpdir();
    const isAudio = type === 'audio';
    const ext = isAudio ? 'mp3' : 'mp4';
    const tempOutputPath = path.join(tmpDir, `echoextract-${tmpId}.${ext}`);

    try {
      const args: string[] = [];

      if (isAudio) {
        // Audio download
        args.push(
          '-x',
          '--audio-format', 'mp3',
          '--audio-quality', '128K',
        );
      } else {
        // Video download — use format selection string
        // If formatId looks like a yt-dlp format selector (contains + or [), use -f
        // Otherwise use format_id directly
        args.push(
          '-f', formatId.includes('+') || formatId.includes('[')
            ? formatId
            : `${formatId}+bestaudio/best`,
          '--merge-output-format', 'mp4',
        );
      }

      args.push(
        '-o', tempOutputPath,
        '--no-playlist',
        '--no-overwrites',
        url,
      );

      await execFileAsync('yt-dlp', args, {
        timeout: 180000,
        maxBuffer: 1024 * 1024 * 10,
      });
    } catch (e: any) {
      console.error("yt-dlp download error:", e.stderr || e.message);
      await fs.unlink(tempOutputPath).catch(() => {});
      return NextResponse.json({
        error: 'Download failed. Please try again or try a different format.'
      }, { status: 500 });
    }

    // Find the output file (yt-dlp may modify the extension)
    let finalPath = tempOutputPath;
    try {
      await fs.access(finalPath);
    } catch {
      // Try common extensions
      const extensions = isAudio ? ['.mp3', '.m4a', '.webm'] : ['.mp4', '.mkv', '.webm'];
      let found = false;
      for (const tryExt of extensions) {
        const tryPath = tempOutputPath + tryExt;
        try {
          await fs.access(tryPath);
          finalPath = tryPath;
          found = true;
          break;
        } catch { /* continue */ }
      }
      // Also try without double extension by replacing the ext
      if (!found) {
        const basePath = tempOutputPath.replace(/\.[^.]+$/, '');
        for (const tryExt of extensions) {
          const tryPath = basePath + tryExt;
          try {
            await fs.access(tryPath);
            finalPath = tryPath;
            found = true;
            break;
          } catch { /* continue */ }
        }
      }
      if (!found) {
        console.error("Output file not found for", tempOutputPath);
        return NextResponse.json({
          error: 'Download failed. Output file not found.'
        }, { status: 500 });
      }
    }

    const fileBuffer = await fs.readFile(finalPath);
    await fs.unlink(finalPath).catch(e => console.error("Could not delete tmp file:", e));

    const safeTitle = (title || 'download').replace(/[^a-zA-Z0-9 _-]/g, '_');
    const contentType = isAudio ? 'audio/mpeg' : 'video/mp4';

    return new NextResponse(fileBuffer, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Content-Disposition': `attachment; filename="${encodeURIComponent(safeTitle)}.${ext}"`,
        'Cache-Control': 'no-store, max-age=0',
      },
    });
  } catch (error: any) {
    console.error("Internal API Error:", error);
    return NextResponse.json({ error: error.message || 'Internal Server Error' }, { status: 500 });
  }
}
