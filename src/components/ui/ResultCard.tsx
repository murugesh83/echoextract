"use client";

import { Clock, ArrowLeft } from "lucide-react";
import { motion } from "framer-motion";
import Image from "next/image";
import { FormatCard, FormatOption } from "./FormatCard";

export interface VideoMetadata {
  title: string;
  thumbnail: string;
  duration: number;
  uploader: string;
  formats: FormatOption[];
}

interface ResultCardProps {
  metadata: VideoMetadata;
  videoUrl: string;
  onReset: () => void;
}

function formatDuration(seconds: number) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return [h, m > 9 ? m : h ? "0" + m : m || "0", s > 9 ? s : "0" + s]
    .filter(Boolean)
    .join(":");
}

export function ResultCard({ metadata, videoUrl, onReset }: Readonly<ResultCardProps>) {
  const videoFormats = metadata.formats.filter((f) => f.type === "video");
  const audioFormats = metadata.formats.filter((f) => f.type === "audio");

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="w-full max-w-3xl mx-auto space-y-6"
    >
      {/* Video Info Header */}
      <div className="glass-panel rounded-3xl overflow-hidden">
        <div className="flex flex-col sm:flex-row">
          {/* Thumbnail */}
          <div className="relative w-full sm:w-2/5 aspect-video sm:aspect-auto sm:min-h-[200px] bg-surface-dark shrink-0">
            <Image
              src={metadata.thumbnail}
              alt={metadata.title}
              fill
              unoptimized
              className="object-cover"
            />
          </div>

          {/* Info */}
          <div className="p-6 flex flex-col justify-center min-w-0">
            <h3
              className="text-lg font-bold text-foreground line-clamp-2 leading-snug mb-2"
              title={metadata.title}
            >
              {metadata.title}
            </h3>
            {metadata.uploader && (
              <p className="text-sm text-foreground-muted mb-2">{metadata.uploader}</p>
            )}
            <div className="flex items-center gap-2 text-xs text-foreground-muted">
              <Clock className="w-3.5 h-3.5" />
              <span>{formatDuration(metadata.duration)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Format Lists */}
      <div className="glass-panel rounded-3xl p-6 space-y-6">
        {/* Video Formats */}
        {videoFormats.length > 0 && (
          <div className="space-y-3">
            <h4 className="text-sm font-semibold text-foreground-muted uppercase tracking-wider">
              Video
            </h4>
            <div className="space-y-2">
              {videoFormats.map((format, idx) => (
                <FormatCard
                  key={`video-${idx}`}
                  format={format}
                  videoUrl={videoUrl}
                  title={metadata.title}
                />
              ))}
            </div>
          </div>
        )}

        {/* Audio Formats */}
        {audioFormats.length > 0 && (
          <div className="space-y-3">
            <h4 className="text-sm font-semibold text-foreground-muted uppercase tracking-wider">
              Audio
            </h4>
            <div className="space-y-2">
              {audioFormats.map((format, idx) => (
                <FormatCard
                  key={`audio-${idx}`}
                  format={format}
                  videoUrl={videoUrl}
                  title={metadata.title}
                />
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Back Button */}
      <div className="flex justify-center">
        <button
          onClick={onReset}
          className="flex items-center gap-2 px-6 py-3 rounded-xl font-semibold bg-surface-hover hover:bg-surface-hover/80 text-foreground transition-all"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Download Another</span>
        </button>
      </div>
    </motion.div>
  );
}
