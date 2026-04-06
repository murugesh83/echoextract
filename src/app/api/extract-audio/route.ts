import { NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';
import os from 'os';
import { execFile } from 'child_process';
import { promisify } from 'util';

const execFileAsync = promisify(execFile);

export const maxDuration = 60;

// In-memory store for rate limiting (Note: clears on server restart)
const rateLimitMap = new Map<string, number[]>();
const RATE_LIMIT_WINDOW = 60 * 1000; // 1 minute window
const MAX_REQUESTS_PER_WINDOW = 5;

// YouTube URL validation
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

    const { url } = body;

    if (!url || !isValidYouTubeURL(url)) {
      return NextResponse.json({ error: 'Please provide a valid YouTube URL.' }, { status: 400 });
    }

    // Get video metadata via yt-dlp
    let metadata: { title: string; thumbnail: string; duration: number };
    try {
      const { stdout } = await execFileAsync('yt-dlp', [
        '--dump-json',
        '--no-download',
        url,
      ], { timeout: 20000 });

      const info = JSON.parse(stdout);
      metadata = {
        title: info.title || 'Unknown Title',
        thumbnail: info.thumbnail || '',
        duration: info.duration || 0,
      };
    } catch (e: any) {
      console.error("yt-dlp metadata error:", e.stderr || e.message);
      return NextResponse.json({
        error: 'Failed to access video. It may be private, age-restricted, or region-locked.'
      }, { status: 400 });
    }

    // Strictly limit very long videos to prevent server overload
    if (metadata.duration > 3600) {
      return NextResponse.json({
        error: 'Video is too long. The maximum allowed length is 1 hour.'
      }, { status: 400 });
    }

    const tmpId = Math.random().toString(36).substring(2, 10);
    const tmpDir = os.tmpdir();
    const tempOutputPath = path.join(tmpDir, `echoextract-${tmpId}.mp3`);

    // Download and convert to MP3 via yt-dlp (uses ffmpeg internally)
    try {
      await execFileAsync('yt-dlp', [
        '-x',                          // Extract audio
        '--audio-format', 'mp3',       // Convert to MP3
        '--audio-quality', '128K',     // 128kbps bitrate
        '-o', tempOutputPath,          // Output path
        '--no-playlist',               // Single video only
        '--no-overwrites',
        url,
      ], { timeout: 120000 });
    } catch (e: any) {
      console.error("yt-dlp download error:", e.stderr || e.message);
      // Clean up partial file if exists
      await fs.unlink(tempOutputPath).catch(() => {});
      return NextResponse.json({
        error: 'Audio extraction failed. Please try again or try a different video.'
      }, { status: 500 });
    }

    // yt-dlp may append .mp3 if the output path didn't already have it
    // Check both the exact path and with .mp3 appended
    let finalPath = tempOutputPath;
    try {
      await fs.access(finalPath);
    } catch {
      finalPath = tempOutputPath + '.mp3';
      try {
        await fs.access(finalPath);
      } catch {
        console.error("Output file not found at", tempOutputPath, "or", finalPath);
        return NextResponse.json({
          error: 'Audio extraction failed. Output file not found.'
        }, { status: 500 });
      }
    }

    // Read the finished MP3 to buffer
    const fileBuffer = await fs.readFile(finalPath);

    // ALWAYS clean up the temporary file
    await fs.unlink(finalPath).catch(e => console.error("Could not delete tmp file:", e));

    const response = new NextResponse(fileBuffer, {
      status: 200,
      headers: {
        'Content-Type': 'audio/mpeg',
        'Content-Disposition': `attachment; filename="${encodeURIComponent(metadata.title)}.mp3"`,
        'X-Video-Title': encodeURIComponent(metadata.title),
        'X-Video-Duration': metadata.duration.toString(),
        'X-Video-Thumbnail': encodeURIComponent(metadata.thumbnail),
        'Cache-Control': 'no-store, max-age=0'
      },
    });

    return response;
  } catch (error: any) {
    console.error("Internal API Error:", error);
    return NextResponse.json({ error: error.message || 'Internal Server Error' }, { status: 500 });
  }
}
