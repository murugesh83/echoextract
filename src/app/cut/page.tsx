"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Download, Music, RotateCcw, Scissors, Upload } from "lucide-react";
import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import { Alert } from "@/components/ui/Alert";
import { AudioTrimControls } from "@/components/ui/AudioTrimControls";
import { Loader } from "@/components/ui/Loader";
import {
  clampTrimValue,
  formatDuration,
  getSelectionDuration,
  getTrimValidationError,
  hasTrim,
} from "@/lib/audio-trim";

interface CutAudioFile {
  file: File;
  name: string;
  size: number;
  duration?: number;
  trimStart?: number;
  trimEnd?: number;
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

export default function AudioCutterPage() {
  const [audioFile, setAudioFile] = useState<CutAudioFile | null>(null);
  const [isCutting, setIsCutting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const AUDIO_ACCEPT = ".mp3,.wav,.ogg,.flac,.aac,.m4a,.webm,.aiff,.wma";

  useEffect(() => {
    return () => {
      if (downloadUrl) {
        window.URL.revokeObjectURL(downloadUrl);
      }
    };
  }, [downloadUrl]);

  const loadAudioFile = useCallback((file: File) => {
    const extension = file.name.split(".").pop()?.toLowerCase();
    const allowedExtensions = ["mp3", "wav", "ogg", "flac", "aac", "m4a", "webm", "aiff", "wma"];

    if (!extension || !allowedExtensions.includes(extension)) {
      setError("Unsupported audio format. Please upload MP3, WAV, OGG, FLAC, AAC, M4A, WEBM, AIFF, or WMA.");
      return;
    }

    if (downloadUrl) {
      window.URL.revokeObjectURL(downloadUrl);
      setDownloadUrl(null);
    }

    setError(null);

    const nextFile: CutAudioFile = {
      file,
      name: file.name,
      size: file.size,
    };

    setAudioFile(nextFile);

    const previewAudio = new Audio();
    const objectUrl = URL.createObjectURL(file);
    previewAudio.src = objectUrl;
    previewAudio.addEventListener("loadedmetadata", () => {
      if (previewAudio.duration && Number.isFinite(previewAudio.duration)) {
        setAudioFile((current) => {
          if (!current || current.name !== file.name || current.size !== file.size) {
            return current;
          }

          return {
            ...current,
            duration: previewAudio.duration,
            trimStart: clampTrimValue(current.trimStart, previewAudio.duration),
            trimEnd: clampTrimValue(current.trimEnd, previewAudio.duration),
          };
        });
      }

      URL.revokeObjectURL(objectUrl);
    });
    previewAudio.addEventListener("error", () => {
      URL.revokeObjectURL(objectUrl);
    });
  }, [downloadUrl]);

  const handleFileSelection = (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    loadAudioFile(file);
  };

  const handleDropZone = (event: React.DragEvent) => {
    event.preventDefault();
    event.stopPropagation();
    setIsDragOver(false);
    handleFileSelection(event.dataTransfer.files);
  };

  const handleUpdateTrim = (trimStart: number | undefined, trimEnd: number | undefined) => {
    setAudioFile((current) => {
      if (!current) return current;

      const maxDuration =
        current.duration && Number.isFinite(current.duration) ? current.duration : undefined;

      return {
        ...current,
        trimStart: clampTrimValue(trimStart, maxDuration),
        trimEnd: clampTrimValue(trimEnd, maxDuration),
      };
    });

    if (downloadUrl) {
      window.URL.revokeObjectURL(downloadUrl);
      setDownloadUrl(null);
    }
  };

  const handleCut = async () => {
    if (!audioFile) {
      setError("Please upload an audio file first.");
      return;
    }

    const trimError = getTrimValidationError(audioFile, audioFile.name);
    if (trimError) {
      setError(trimError);
      return;
    }

    setIsCutting(true);
    setError(null);

    if (downloadUrl) {
      window.URL.revokeObjectURL(downloadUrl);
      setDownloadUrl(null);
    }

    try {
      const formData = new FormData();
      formData.append("file", audioFile.file);
      formData.append("format", "mp3");
      formData.append(
        "trim",
        JSON.stringify({
          start: audioFile.trimStart ?? null,
          end: audioFile.trimEnd ?? null,
        })
      );

      const response = await fetch("/api/cut-audio", {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({ error: "Cut failed." }));
        throw new Error(data.error || "Cut failed.");
      }

      const blob = await response.blob();
      const nextDownloadUrl = window.URL.createObjectURL(blob);
      setDownloadUrl(nextDownloadUrl);
    } catch (error: unknown) {
      setError(getErrorMessage(error, "Failed to cut audio."));
    } finally {
      setIsCutting(false);
    }
  };

  const handleReset = () => {
    if (downloadUrl) {
      window.URL.revokeObjectURL(downloadUrl);
    }

    setAudioFile(null);
    setDownloadUrl(null);
    setError(null);
  };

  const selectionDuration = audioFile ? getSelectionDuration(audioFile) : undefined;
  const fileHasTrim = audioFile ? hasTrim(audioFile) : false;
  const clipDurationLabel =
    selectionDuration !== undefined && selectionDuration > 0
      ? formatDuration(selectionDuration)
      : audioFile?.duration
        ? formatDuration(audioFile.duration)
        : null;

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
        <div className="text-center mb-8">
          <h2 className="text-3xl md:text-4xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-brand-500 to-accent-500 pb-2">
            Audio Cutter
          </h2>
          <p className="text-foreground-muted mt-2">
            Upload one song, choose the section you want, and save it as a clipped track
          </p>
        </div>

        <div className="w-full max-w-3xl mx-auto space-y-6">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className={`glass-panel rounded-3xl p-8 transition-all ${
              isDragOver ? "border-brand-500/50 bg-brand-500/5" : ""
            }`}
            onDrop={handleDropZone}
            onDragOver={(event) => {
              event.preventDefault();
              event.stopPropagation();
              setIsDragOver(true);
            }}
            onDragLeave={(event) => {
              event.preventDefault();
              event.stopPropagation();
              setIsDragOver(false);
            }}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept={AUDIO_ACCEPT}
              onChange={(event) => {
                handleFileSelection(event.target.files);
                if (fileInputRef.current) fileInputRef.current.value = "";
              }}
              className="hidden"
            />

            {!audioFile ? (
              <button
                onClick={() => fileInputRef.current?.click()}
                className="w-full flex flex-col items-center justify-center py-16 rounded-2xl border-2 border-dashed border-white/10 hover:border-brand-500/30 hover:bg-brand-500/5 transition-all cursor-pointer"
              >
                <Scissors className="w-12 h-12 text-foreground-muted/50 mb-4" />
                <p className="text-lg font-semibold text-foreground mb-1">
                  Drop one audio file here
                </p>
                <p className="text-sm text-foreground-muted">
                  or click to browse · MP3, WAV, OGG, FLAC, AAC, M4A
                </p>
              </button>
            ) : (
              <div className="space-y-5">
                <div className="rounded-2xl border border-white/[0.06] bg-white/[0.03] p-4">
                  <div className="flex items-start gap-4">
                    <div className="p-3 rounded-xl bg-brand-500/10 shrink-0">
                      <Music className="w-5 h-5 text-brand-500" />
                    </div>

                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="text-base font-semibold text-foreground truncate">{audioFile.name}</p>
                      <p className="text-sm text-foreground-muted">
                        {formatSize(audioFile.size)}
                        {audioFile.duration ? ` · ${formatDuration(audioFile.duration)}` : ""}
                        {fileHasTrim && clipDurationLabel ? ` · clip ${clipDurationLabel}` : ""}
                      </p>
                    </div>

                    <button
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium text-foreground-muted hover:text-brand-500 hover:bg-brand-500/10 transition-all"
                    >
                      <Upload className="w-4 h-4" />
                      <span>Replace</span>
                    </button>
                  </div>

                  <AudioTrimControls
                    duration={audioFile.duration}
                    trimStart={audioFile.trimStart}
                    trimEnd={audioFile.trimEnd}
                    onUpdate={handleUpdateTrim}
                  />
                </div>
              </div>
            )}
          </motion.div>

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

          <AnimatePresence mode="wait">
            {isCutting ? (
              <motion.div
                key="cutting"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="glass-panel p-8 rounded-3xl flex flex-col items-center justify-center"
              >
                <Loader message={`Cutting ${audioFile?.name ?? "audio"}...`} />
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
                  <Alert
                    type="success"
                    message={`Your audio clip is ready${clipDurationLabel ? ` (${clipDurationLabel})` : ""}.`}
                  />
                </div>
                <div className="flex flex-col sm:flex-row gap-3 mt-4">
                  <a
                    href={downloadUrl}
                    download={`${audioFile?.name.replace(/\.[^.]+$/, "") || "audio"}-clip.mp3`}
                    className="flex-1 flex items-center justify-center gap-2 bg-gradient-to-r from-brand-500 to-accent-500 hover:opacity-90 text-white px-6 py-4 rounded-xl font-semibold transition-all shadow-lg shadow-brand-500/20"
                  >
                    <Download className="w-5 h-5" />
                    <span>Download Clip</span>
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
            ) : audioFile ? (
              <motion.div
                key="cut-button"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="flex flex-col sm:flex-row gap-3"
              >
                <button
                  onClick={handleCut}
                  className="flex-1 flex items-center justify-center gap-3 bg-gradient-to-r from-brand-500 to-accent-500 hover:opacity-90 text-white px-6 py-5 rounded-2xl font-bold text-lg transition-all shadow-lg shadow-brand-500/20"
                >
                  <Scissors className="w-5 h-5" />
                  <span>Cut & Save Audio</span>
                </button>
                <button
                  onClick={handleReset}
                  className="sm:w-auto px-6 py-5 rounded-2xl font-semibold bg-surface-hover hover:bg-surface-hover/80 text-foreground transition-all"
                >
                  Reset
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
