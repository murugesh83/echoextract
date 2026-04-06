"use client";

import { useState, useRef, useCallback } from "react";
import { GripVertical, X, Music, FileAudio } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

export interface AudioFile {
  id: string;
  file: File;
  name: string;
  size: number;
  duration?: number;
}

interface SortableFileListProps {
  files: AudioFile[];
  onReorder: (files: AudioFile[]) => void;
  onRemove: (id: string) => void;
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function SortableFileList({ files, onReorder, onRemove }: SortableFileListProps) {
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const dragNode = useRef<HTMLDivElement | null>(null);

  const handleDragStart = useCallback((e: React.DragEvent, id: string) => {
    setDraggedId(id);
    dragNode.current = e.currentTarget as HTMLDivElement;
    e.dataTransfer.effectAllowed = "move";
    // Make drag image slightly transparent
    requestAnimationFrame(() => {
      if (dragNode.current) {
        dragNode.current.style.opacity = "0.4";
      }
    });
  }, []);

  const handleDragEnd = useCallback(() => {
    if (dragNode.current) {
      dragNode.current.style.opacity = "1";
    }
    setDraggedId(null);
    setDragOverId(null);
    dragNode.current = null;
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent, id: string) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (id !== draggedId) {
      setDragOverId(id);
    }
  }, [draggedId]);

  const handleDrop = useCallback((e: React.DragEvent, targetId: string) => {
    e.preventDefault();
    if (!draggedId || draggedId === targetId) return;

    const newFiles = [...files];
    const dragIdx = newFiles.findIndex(f => f.id === draggedId);
    const targetIdx = newFiles.findIndex(f => f.id === targetId);

    if (dragIdx === -1 || targetIdx === -1) return;

    const [removed] = newFiles.splice(dragIdx, 1);
    newFiles.splice(targetIdx, 0, removed);
    onReorder(newFiles);

    setDraggedId(null);
    setDragOverId(null);
  }, [draggedId, files, onReorder]);

  if (files.length === 0) return null;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between mb-3">
        <p className="text-sm font-semibold text-foreground-muted uppercase tracking-wider">
          {files.length} {files.length === 1 ? "file" : "files"} — drag to reorder
        </p>
      </div>
      <AnimatePresence>
        {files.map((audioFile, index) => (
          <motion.div
            key={audioFile.id}
            layout
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, x: -100 }}
            draggable
            onDragStart={(e) => handleDragStart(e as unknown as React.DragEvent, audioFile.id)}
            onDragEnd={handleDragEnd}
            onDragOver={(e) => handleDragOver(e as unknown as React.DragEvent, audioFile.id)}
            onDrop={(e) => handleDrop(e as unknown as React.DragEvent, audioFile.id)}
            className={`flex items-center gap-3 p-3 rounded-xl border transition-all cursor-grab active:cursor-grabbing ${
              dragOverId === audioFile.id && draggedId !== audioFile.id
                ? "border-brand-500/50 bg-brand-500/10"
                : "border-white/[0.06] bg-white/[0.03] hover:bg-white/[0.06]"
            }`}
          >
            {/* Drag handle */}
            <div className="text-foreground-muted/50 hover:text-foreground-muted shrink-0">
              <GripVertical className="w-5 h-5" />
            </div>

            {/* Order number */}
            <div className="w-7 h-7 rounded-lg bg-brand-500/10 flex items-center justify-center shrink-0">
              <span className="text-xs font-bold text-brand-500">{index + 1}</span>
            </div>

            {/* Icon */}
            <div className="p-2 rounded-lg bg-brand-500/10 shrink-0">
              {audioFile.name.match(/\.(mp3|m4a|aac)$/i) ? (
                <Music className="w-4 h-4 text-brand-500" />
              ) : (
                <FileAudio className="w-4 h-4 text-brand-500" />
              )}
            </div>

            {/* File info */}
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-foreground truncate">{audioFile.name}</p>
              <p className="text-xs text-foreground-muted">
                {formatSize(audioFile.size)}
                {audioFile.duration ? ` · ${formatDuration(audioFile.duration)}` : ""}
              </p>
            </div>

            {/* Remove button */}
            <button
              onClick={() => onRemove(audioFile.id)}
              className="p-1.5 rounded-lg text-foreground-muted/50 hover:text-rose-400 hover:bg-rose-500/10 transition-all shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
