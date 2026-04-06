"use client";

import { useState } from "react";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { InputCard } from "@/components/ui/InputCard";
import { ResultCard, VideoMetadata } from "@/components/ui/ResultCard";
import { Loader } from "@/components/ui/Loader";
import { Alert } from "@/components/ui/Alert";
import { motion, AnimatePresence } from "framer-motion";

export default function Home() {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [metadata, setMetadata] = useState<VideoMetadata | null>(null);
  const [videoUrl, setVideoUrl] = useState<string>("");

  const handleSubmit = async (url: string) => {
    setIsLoading(true);
    setError(null);
    setMetadata(null);
    setVideoUrl(url);

    try {
      const response = await fetch("/api/fetch-formats", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || `Server error: ${response.status}`);
      }

      setMetadata({
        title: data.title,
        thumbnail: data.thumbnail,
        duration: data.duration,
        uploader: data.uploader,
        formats: data.formats,
      });
    } catch (err: any) {
      setError(
        err.message || "Failed to fetch video info. Please check the URL and try again."
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleReset = () => {
    setMetadata(null);
    setVideoUrl("");
    setError(null);
  };

  return (
    <div className="flex flex-col min-h-screen relative overflow-hidden">
      {/* Background decorations */}
      <div
        className="absolute top-0 left-1/4 w-96 h-96 bg-brand-500/20 rounded-full blur-[120px] -z-10 animate-pulse"
        style={{ animationDuration: "4s" }}
      />
      <div
        className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-accent-500/10 rounded-full blur-[120px] -z-10 animate-pulse"
        style={{ animationDuration: "6s" }}
      />

      <Header />

      <div className="flex-1 flex flex-col justify-center py-12 relative z-20">
        <AnimatePresence mode="wait">
          {!isLoading && !metadata && (
            <motion.div
              key="input"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-6"
            >
              <InputCard onSubmit={handleSubmit} isLoading={isLoading} />
              {error && (
                <div className="max-w-3xl mx-auto w-full">
                  <Alert type="error" message={error} />
                </div>
              )}
            </motion.div>
          )}

          {isLoading && (
            <motion.div
              key="loading"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="glass-panel p-12 rounded-3xl w-full max-w-3xl mx-auto flex flex-col items-center justify-center min-h-[300px]"
            >
              <Loader message="Fetching available formats..." />
            </motion.div>
          )}

          {metadata && !isLoading && (
            <motion.div
              key="result"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
            >
              <ResultCard
                metadata={metadata}
                videoUrl={videoUrl}
                onReset={handleReset}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <Footer />
    </div>
  );
}
