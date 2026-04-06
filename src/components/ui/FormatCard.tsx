"use client";

import { useState } from "react";
import { Download, Film, Music, Loader2 } from "lucide-react";
import { motion } from "framer-motion";

export interface FormatOption {
  formatId: string;
  label: string;
  quality: string;
  ext: string;
  filesize: number | null;
  type: "video" | "audio";
}

interface FormatCardProps {
  format: FormatOption;
  videoUrl: string;
  title: string;
}

function formatFileSize(bytes: number | null): string {
  if (!bytes) return "";
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function FormatCard({ format, videoUrl, title }: Readonly<FormatCardProps>) {
  const [downloading, setDownloading] = useState(false);

  const handleDownload = async () => {
    setDownloading(true);
    try {
      const response = await fetch("/api/download", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: videoUrl,
          formatId: format.formatId,
          type: format.type,
          title,
        }),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({ error: "Download failed." }));
        alert(data.error || "Download failed.");
        return;
      }

      const blob = await response.blob();
      const objectUrl = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = objectUrl;
      a.download = `${title.replace(/[^a-zA-Z0-9 _-]/g, "_")}.${format.ext}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(objectUrl);
    } catch {
      alert("Download failed. Please try again.");
    } finally {
      setDownloading(false);
    }
  };

  const isVideo = format.type === "video";

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex items-center justify-between gap-4 p-4 rounded-xl bg-white/[0.03] border border-white/[0.06] hover:bg-white/[0.06] transition-all"
    >
      <div className="flex items-center gap-3 min-w-0">
        <div className={`p-2 rounded-lg ${isVideo ? "bg-blue-500/10 text-blue-400" : "bg-brand-500/10 text-brand-500"}`}>
          {isVideo ? <Film className="w-4 h-4" /> : <Music className="w-4 h-4" />}
        </div>
        <div className="min-w-0">
          <p className="text-sm font-medium text-foreground truncate">{format.label}</p>
          <p className="text-xs text-foreground-muted">
            .{format.ext}
            {format.filesize ? ` · ${formatFileSize(format.filesize)}` : ""}
          </p>
        </div>
      </div>

      <button
        onClick={handleDownload}
        disabled={downloading}
        className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all shrink-0 ${
          isVideo
            ? "bg-blue-500 hover:bg-blue-600 text-white"
            : "bg-gradient-to-r from-brand-500 to-accent-500 hover:opacity-90 text-white"
        } disabled:opacity-50 disabled:cursor-not-allowed`}
      >
        {downloading ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Downloading...</span>
          </>
        ) : (
          <>
            <Download className="w-4 h-4" />
            <span>Download</span>
          </>
        )}
      </button>
    </motion.div>
  );
}
