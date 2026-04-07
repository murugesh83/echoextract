"use client";

import { useState, useRef, useCallback } from "react";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { SortableFileList, AudioFile } from "@/components/ui/SortableFileList";
import { Alert } from "@/components/ui/Alert";
import { Loader } from "@/components/ui/Loader";
import { Upload, Merge, Plus, Download, RotateCcw } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { clampTrimValue, getTrimValidationError } from "@/lib/audio-trim";

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

export default function MergePage() {
  const [files, setFiles] = useState<AudioFile[]>([]);
  const [merging, setMerging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const AUDIO_ACCEPT = ".mp3,.wav,.ogg,.flac,.aac,.m4a,.webm,.aiff,.wma";

  const addFiles = useCallback((newFiles: FileList | File[]) => {
    const audioFiles: AudioFile[] = [];

    for (const file of Array.from(newFiles)) {
      // Basic check
      const ext = file.name.split(".").pop()?.toLowerCase();
      const audioExts = ["mp3", "wav", "ogg", "flac", "aac", "m4a", "webm", "aiff", "wma"];
      if (!ext || !audioExts.includes(ext)) continue;

      audioFiles.push({
        id: `${Date.now()}-${Math.random().toString(36).substring(2, 8)}`,
        file,
        name: file.name,
        size: file.size,
      });
    }

    if (audioFiles.length === 0) {
      setError("No valid audio files selected. Supported formats: MP3, WAV, OGG, FLAC, AAC, M4A.");
      return;
    }

    setError(null);
    setDownloadUrl(null);
    setFiles(prev => [...prev, ...audioFiles]);

    // Try to read duration for each file
    audioFiles.forEach(af => {
      const audio = new Audio();
      audio.src = URL.createObjectURL(af.file);
      audio.addEventListener("loadedmetadata", () => {
        if (audio.duration && isFinite(audio.duration)) {
          setFiles(prev =>
            prev.map(f => (f.id === af.id ? { ...f, duration: audio.duration } : f))
          );
        }
        URL.revokeObjectURL(audio.src);
      });
      audio.addEventListener("error", () => {
        URL.revokeObjectURL(audio.src);
      });
    });
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      addFiles(e.target.files);
    }
    // Reset so same file can be selected again
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleDropZone = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
    if (e.dataTransfer.files.length > 0) {
      addFiles(e.dataTransfer.files);
    }
  }, [addFiles]);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  };

  const handleRemove = (id: string) => {
    setFiles(prev => prev.filter(f => f.id !== id));
    setDownloadUrl(null);
  };

  const handleReorder = (newFiles: AudioFile[]) => {
    setFiles(newFiles);
    setDownloadUrl(null);
  };

  const handleUpdateTrim = (id: string, trimStart: number | undefined, trimEnd: number | undefined) => {
    setFiles(prev =>
      prev.map((file) => {
        if (file.id !== id) return file;

        const maxDuration = file.duration && Number.isFinite(file.duration) ? file.duration : undefined;

        return {
          ...file,
          trimStart: clampTrimValue(trimStart, maxDuration),
          trimEnd: clampTrimValue(trimEnd, maxDuration),
        };
      })
    );
    setDownloadUrl(null);
  };

  const handleMerge = async () => {
    if (files.length < 2) {
      setError("Please add at least 2 audio files to merge.");
      return;
    }

    const trimError = files
      .map((file) => getTrimValidationError(file, file.name))
      .find(Boolean);
    if (trimError) {
      setError(trimError);
      return;
    }

    setMerging(true);
    setError(null);
    setDownloadUrl(null);

    try {
      const formData = new FormData();
      files.forEach(f => formData.append("files", f.file));
      formData.append("order", JSON.stringify(files.map((_, i) => i)));
      formData.append("format", "mp3");
      // Pass trim info for each file
      const trims = files.map(f => ({
        start: f.trimStart ?? null,
        end: f.trimEnd ?? null,
      }));
      formData.append("trims", JSON.stringify(trims));

      const response = await fetch("/api/merge-audio", {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({ error: "Merge failed." }));
        throw new Error(data.error || "Merge failed.");
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      setDownloadUrl(url);
    } catch (error: unknown) {
      setError(getErrorMessage(error, "Failed to merge audio files."));
    } finally {
      setMerging(false);
    }
  };

  const handleReset = () => {
    if (downloadUrl) window.URL.revokeObjectURL(downloadUrl);
    setFiles([]);
    setDownloadUrl(null);
    setError(null);
  };

  return (
    <div className="flex flex-col min-h-screen relative overflow-hidden">
      <div
        className="absolute top-0 left-1/4 w-96 h-96 bg-brand-500/20 rounded-full blur-[120px] -z-10 animate-pulse"
        style={{ animationDuration: "4s" }}
      />
      <div
        className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-accent-500/10 rounded-full blur-[120px] -z-10 animate-pulse"
        style={{ animationDuration: "6s" }}
      />

      <Header />

      <div className="flex-1 flex flex-col py-12 relative z-20">
        {/* Page Title */}
        <div className="text-center mb-8">
          <h2 className="text-3xl md:text-4xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-brand-500 to-accent-500 pb-2">
            Merge Audio Files
          </h2>
          <p className="text-foreground-muted mt-2">
            Upload multiple audio files, drag to reorder, and merge into one
          </p>
        </div>

        <div className="w-full max-w-3xl mx-auto space-y-6">
          {/* Upload Area */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className={`glass-panel rounded-3xl p-8 transition-all ${
              isDragOver ? "border-brand-500/50 bg-brand-500/5" : ""
            }`}
            onDrop={handleDropZone}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
          >
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept={AUDIO_ACCEPT}
              onChange={handleFileChange}
              className="hidden"
            />

            {files.length === 0 ? (
              /* Empty state - big drop zone */
              <button
                onClick={() => fileInputRef.current?.click()}
                className="w-full flex flex-col items-center justify-center py-16 rounded-2xl border-2 border-dashed border-white/10 hover:border-brand-500/30 hover:bg-brand-500/5 transition-all cursor-pointer"
              >
                <Upload className="w-12 h-12 text-foreground-muted/50 mb-4" />
                <p className="text-lg font-semibold text-foreground mb-1">
                  Drop audio files here
                </p>
                <p className="text-sm text-foreground-muted">
                  or click to browse · MP3, WAV, OGG, FLAC, AAC, M4A
                </p>
              </button>
            ) : (
              /* File list + add more */
              <div className="space-y-4">
                <SortableFileList
                  files={files}
                  onReorder={handleReorder}
                  onRemove={handleRemove}
                  onUpdateTrim={handleUpdateTrim}
                />

                {/* Add more files button */}
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full flex items-center justify-center gap-2 py-3 rounded-xl border border-dashed border-white/10 hover:border-brand-500/30 hover:bg-brand-500/5 text-foreground-muted hover:text-brand-500 transition-all text-sm font-medium"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add More Files</span>
                </button>
              </div>
            )}
          </motion.div>

          {/* Error */}
          <AnimatePresence>
            {error && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
              >
                <Alert type="error" message={error} />
              </motion.div>
            )}
          </AnimatePresence>

          {/* Merge Button / Loading */}
          <AnimatePresence mode="wait">
            {merging ? (
              <motion.div
                key="merging"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="glass-panel p-8 rounded-3xl flex flex-col items-center justify-center"
              >
                <Loader message={`Merging ${files.length} audio files...`} />
              </motion.div>
            ) : downloadUrl ? (
              <motion.div
                key="result"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="glass-panel p-8 rounded-3xl space-y-4"
              >
                <div className="text-center">
                  <Alert type="success" message={`Successfully merged ${files.length} files into one audio file!`} />
                </div>
                <div className="flex flex-col sm:flex-row gap-3 mt-4">
                  <a
                    href={downloadUrl}
                    download="merged-audio.mp3"
                    className="flex-1 flex items-center justify-center gap-2 bg-gradient-to-r from-brand-500 to-accent-500 hover:opacity-90 text-white px-6 py-4 rounded-xl font-semibold transition-all shadow-lg shadow-brand-500/20"
                  >
                    <Download className="w-5 h-5" />
                    <span>Download Merged Audio</span>
                  </a>
                  <button
                    onClick={handleReset}
                    className="flex items-center justify-center gap-2 px-6 py-4 rounded-xl font-semibold bg-surface-hover hover:bg-surface-hover/80 text-foreground transition-all"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Start Over</span>
                  </button>
                </div>
              </motion.div>
            ) : files.length >= 2 ? (
              <motion.div
                key="merge-btn"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
              >
                <button
                  onClick={handleMerge}
                  className="w-full flex items-center justify-center gap-3 bg-gradient-to-r from-brand-500 to-accent-500 hover:opacity-90 text-white px-6 py-5 rounded-2xl font-bold text-lg transition-all shadow-lg shadow-brand-500/20"
                >
                  <Merge className="w-5 h-5" />
                  <span>Merge {files.length} Files</span>
                </button>
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>
      </div>

      <Footer />
    </div>
  );
}
