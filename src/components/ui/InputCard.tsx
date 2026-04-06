import { useState } from "react";
import { Link, Download } from "lucide-react";
import { motion } from "framer-motion";

interface InputCardProps {
  onSubmit: (url: string) => void;
  isLoading: boolean;
}

export function InputCard({ onSubmit, isLoading }: Readonly<InputCardProps>) {
  const [url, setUrl] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (url.trim() && !isLoading) {
      onSubmit(url.trim());
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="glass-panel p-8 md:p-10 rounded-3xl w-full max-w-3xl mx-auto"
    >
      <div className="mb-8 text-center">
        <h2 className="text-3xl md:text-4xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-brand-500 to-accent-500 pb-2">
          Download YouTube Videos
        </h2>
        <p className="text-foreground-muted mt-2">
          Paste the URL of any YouTube video to download in HD
        </p>
      </div>

      <form onSubmit={handleSubmit} className="relative group">
        <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
          <Link className="h-5 w-5 text-foreground-muted group-focus-within:text-brand-500 transition-colors" />
        </div>
        <input
          type="url"
          required
          placeholder="https://www.youtube.com/watch?v=..."
          className="glass-input block w-full pl-11 pr-36 py-5 rounded-2xl text-lg transition-all"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          disabled={isLoading}
        />
        <div className="absolute inset-y-2 right-2 flex items-center">
          <button
            type="submit"
            disabled={isLoading || !url.trim()}
            className="flex items-center gap-2 bg-brand-500 hover:bg-brand-600 text-white px-6 py-3 rounded-xl font-semibold transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Download className="w-4 h-4" />
            <span>Download</span>
          </button>
        </div>
      </form>

      <p className="text-center text-xs text-foreground-muted/60 mt-6">
        No ads. No watermarks. No registration.
      </p>
    </motion.div>
  );
}
