"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import {
  clampTrimValue,
  formatDuration,
  hasTrim,
  parseTime,
  toTimeString,
} from "@/lib/audio-trim";

interface AudioTrimControlsProps {
  duration?: number;
  trimStart?: number;
  trimEnd?: number;
  onUpdate: (trimStart: number | undefined, trimEnd: number | undefined) => void;
}

export function AudioTrimControls({
  duration,
  trimStart,
  trimEnd,
  onUpdate,
}: AudioTrimControlsProps) {
  const [startStr, setStartStr] = useState("");
  const [endStr, setEndStr] = useState("");
  const [editingField, setEditingField] = useState<"start" | "end" | null>(null);

  const maxDuration = duration && Number.isFinite(duration) ? duration : undefined;
  const displayedStart = editingField === "start" ? startStr : toTimeString(trimStart);
  const displayedEnd = editingField === "end" ? endStr : toTimeString(trimEnd);

  const handleStartChange = (value: string) => {
    setStartStr(value);

    if (!value.trim()) {
      onUpdate(undefined, trimEnd);
      return;
    }

    const parsed = clampTrimValue(parseTime(value), maxDuration);
    if (parsed !== undefined) {
      onUpdate(parsed, trimEnd);
    }
  };

  const handleEndChange = (value: string) => {
    setEndStr(value);

    if (!value.trim()) {
      onUpdate(trimStart, undefined);
      return;
    }

    const parsed = clampTrimValue(parseTime(value), maxDuration);
    if (parsed !== undefined) {
      onUpdate(trimStart, parsed);
    }
  };

  const handleSliderStart = (value: number) => {
    const nextValue = Math.min(value, trimEnd ?? maxDuration ?? value);
    setStartStr(toTimeString(nextValue));
    onUpdate(nextValue, trimEnd);
  };

  const handleSliderEnd = (value: number) => {
    const nextValue = Math.max(value, trimStart ?? 0);
    setEndStr(toTimeString(nextValue));
    onUpdate(trimStart, nextValue);
  };

  const safeDuration = duration || 0;
  const startSeconds = trimStart || 0;
  const endSeconds = trimEnd ?? safeDuration;
  const trimmedDuration = endSeconds - startSeconds;
  const clipHasTrim = hasTrim({ trimStart, trimEnd });
  const hasInvalidSelection = clipHasTrim && trimmedDuration <= 0;

  return (
    <motion.div
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: "auto" }}
      exit={{ opacity: 0, height: 0 }}
      className="overflow-hidden"
    >
      <div className="pt-3 mt-3 border-t border-white/[0.06] space-y-3">
        {safeDuration > 0 && (
          <div className="space-y-1.5">
            <div className="relative h-2 rounded-full bg-white/[0.06] overflow-hidden">
              <div
                className="absolute h-full bg-gradient-to-r from-brand-500 to-accent-500 rounded-full"
                style={{
                  left: `${(startSeconds / safeDuration) * 100}%`,
                  width: `${((endSeconds - startSeconds) / safeDuration) * 100}%`,
                }}
              />
            </div>
            <div className="relative h-4">
              <input
                type="range"
                min={0}
                max={safeDuration}
                step={1}
                value={startSeconds}
                onChange={(event) => handleSliderStart(parseFloat(event.target.value))}
                className="absolute w-full h-4 appearance-none bg-transparent pointer-events-none [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3.5 [&::-webkit-slider-thumb]:h-3.5 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-brand-500 [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-white [&::-webkit-slider-thumb]:cursor-pointer [&::-webkit-slider-thumb]:shadow-md"
                style={{ zIndex: 2 }}
              />
              <input
                type="range"
                min={0}
                max={safeDuration}
                step={1}
                value={endSeconds}
                onChange={(event) => handleSliderEnd(parseFloat(event.target.value))}
                className="absolute w-full h-4 appearance-none bg-transparent pointer-events-none [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3.5 [&::-webkit-slider-thumb]:h-3.5 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-accent-500 [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-white [&::-webkit-slider-thumb]:cursor-pointer [&::-webkit-slider-thumb]:shadow-md"
                style={{ zIndex: 3 }}
              />
            </div>
          </div>
        )}

        <div className="flex items-center gap-3">
          <div className="flex-1">
            <label className="text-[10px] uppercase tracking-wider text-foreground-muted/60 font-semibold mb-1 block">
              Start
            </label>
            <input
              type="text"
              placeholder="0:00"
              value={displayedStart}
              onFocus={() => {
                setEditingField("start");
                setStartStr(toTimeString(trimStart));
              }}
              onChange={(event) => handleStartChange(event.target.value)}
              onBlur={() => {
                setEditingField(null);
                setStartStr("");
              }}
              className="glass-input w-full px-3 py-2 rounded-lg text-sm font-mono text-center"
            />
          </div>
          <div className="flex-1">
            <label className="text-[10px] uppercase tracking-wider text-foreground-muted/60 font-semibold mb-1 block">
              End
            </label>
            <input
              type="text"
              placeholder={safeDuration > 0 ? toTimeString(safeDuration) : "0:00"}
              value={displayedEnd}
              onFocus={() => {
                setEditingField("end");
                setEndStr(toTimeString(trimEnd));
              }}
              onChange={(event) => handleEndChange(event.target.value)}
              onBlur={() => {
                setEditingField(null);
                setEndStr("");
              }}
              className="glass-input w-full px-3 py-2 rounded-lg text-sm font-mono text-center"
            />
          </div>
          <div className="flex-1">
            <label className="text-[10px] uppercase tracking-wider text-foreground-muted/60 font-semibold mb-1 block">
              Selection
            </label>
            <div className={`px-3 py-2 rounded-lg text-sm font-mono text-center ${clipHasTrim ? "text-brand-500" : "text-foreground-muted/40"}`}>
              {hasInvalidSelection ? "Invalid" : trimmedDuration > 0 ? formatDuration(trimmedDuration) : "—"}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 text-xs">
          <p className={hasInvalidSelection ? "text-rose-400" : "text-foreground-muted/60"}>
            {hasInvalidSelection
              ? "End time must be later than start time."
              : safeDuration > 0
                ? `Full file length: ${formatDuration(safeDuration)}`
                : "Duration unavailable. Enter trim times manually."}
          </p>
          {clipHasTrim && (
            <button
              type="button"
              onClick={() => {
                setEditingField(null);
                setStartStr("");
                setEndStr("");
                onUpdate(undefined, undefined);
              }}
              className="text-foreground-muted/60 hover:text-brand-500 transition-colors"
            >
              Reset trim
            </button>
          )}
        </div>
      </div>
    </motion.div>
  );
}
