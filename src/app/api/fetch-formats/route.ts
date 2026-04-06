import { NextResponse } from 'next/server';
import { execFile } from 'child_process';
import { promisify } from 'util';

const execFileAsync = promisify(execFile);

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

    // Get video info with all formats
    const { stdout } = await execFileAsync('yt-dlp', [
      '--dump-json',
      '--no-download',
      url,
    ], { timeout: 20000 });

    const info = JSON.parse(stdout);

    const title = info.title || 'Unknown Title';
    const thumbnail = info.thumbnail || '';
    const duration = info.duration || 0;
    const uploader = info.uploader || '';

    // Build format list from available formats
    const formats: Array<{
      formatId: string;
      label: string;
      quality: string;
      ext: string;
      filesize: number | null;
      type: 'video' | 'audio';
    }> = [];

    // Collect unique video resolutions (with audio, i.e. merged)
    const seenVideoQualities = new Set<string>();
    const videoFormats = (info.formats || [])
      .filter((f: any) => f.vcodec !== 'none' && f.acodec !== 'none' && f.height)
      .sort((a: any, b: any) => (b.height || 0) - (a.height || 0));

    for (const f of videoFormats) {
      const key = `${f.height}p`;
      if (!seenVideoQualities.has(key)) {
        seenVideoQualities.add(key);
        formats.push({
          formatId: f.format_id,
          label: `${key} Video`,
          quality: key,
          ext: f.ext || 'mp4',
          filesize: f.filesize || f.filesize_approx || null,
          type: 'video',
        });
      }
    }

    // If no combined formats, offer video-only resolutions (yt-dlp will merge)
    if (formats.filter(f => f.type === 'video').length === 0) {
      const videoOnly = (info.formats || [])
        .filter((f: any) => f.vcodec !== 'none' && f.height)
        .sort((a: any, b: any) => (b.height || 0) - (a.height || 0));

      for (const f of videoOnly) {
        const key = `${f.height}p`;
        if (!seenVideoQualities.has(key)) {
          seenVideoQualities.add(key);
          formats.push({
            formatId: `bestvideo[height<=${f.height}]+bestaudio/best[height<=${f.height}]`,
            label: `${key} Video`,
            quality: key,
            ext: 'mp4',
            filesize: f.filesize || f.filesize_approx || null,
            type: 'video',
          });
        }
      }
    }

    // Audio formats
    const audioFormats = (info.formats || [])
      .filter((f: any) => f.vcodec === 'none' && f.acodec !== 'none')
      .sort((a: any, b: any) => (b.abr || 0) - (a.abr || 0));

    const seenAudioQualities = new Set<string>();
    for (const f of audioFormats) {
      const abr = f.abr ? `${Math.round(f.abr)}kbps` : 'default';
      if (!seenAudioQualities.has(abr)) {
        seenAudioQualities.add(abr);
        formats.push({
          formatId: f.format_id,
          label: `MP3 Audio (${abr})`,
          quality: abr,
          ext: 'mp3',
          filesize: f.filesize || f.filesize_approx || null,
          type: 'audio',
        });
        if (seenAudioQualities.size >= 3) break; // Limit to 3 audio options
      }
    }

    // Always offer a "best audio" MP3 option
    if (formats.filter(f => f.type === 'audio').length === 0) {
      formats.push({
        formatId: 'bestaudio',
        label: 'MP3 Audio (Best)',
        quality: 'best',
        ext: 'mp3',
        filesize: null,
        type: 'audio',
      });
    }

    return NextResponse.json({
      title,
      thumbnail,
      duration,
      uploader,
      formats,
    });
  } catch (error: any) {
    console.error("Fetch formats error:", error.stderr || error.message);
    return NextResponse.json({
      error: 'Failed to access video. It may be private, age-restricted, or unavailable.'
    }, { status: 400 });
  }
}
