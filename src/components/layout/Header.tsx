"use client";

import { Download, Merge, Scissors } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function Header() {
  const pathname = usePathname();

  return (
    <header className="flex items-center justify-between py-6 animate-fade-in relative z-20">
      <Link href="/" className="flex items-center gap-3 hover:opacity-80 transition-opacity">
        <div className="bg-brand-500/10 p-2.5 rounded-xl border border-brand-500/20 backdrop-blur-sm">
          <Download className="w-6 h-6 text-brand-500 stroke-[2.5]" />
        </div>
        <div>
          <h1 className="text-xl font-bold tracking-tight text-foreground">
            Echo<span className="text-brand-500">Extract</span>
          </h1>
          <p className="text-xs text-foreground-muted font-medium">YouTube Downloader</p>
        </div>
      </Link>

      <nav className="flex items-center gap-1">
        <Link
          href="/"
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all ${
            pathname === "/"
              ? "bg-brand-500/10 text-brand-500"
              : "text-foreground-muted hover:text-foreground hover:bg-white/[0.05]"
          }`}
        >
          <Download className="w-4 h-4" />
          <span className="hidden sm:inline">Downloader</span>
        </Link>
        <Link
          href="/merge"
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all ${
            pathname === "/merge"
              ? "bg-brand-500/10 text-brand-500"
              : "text-foreground-muted hover:text-foreground hover:bg-white/[0.05]"
          }`}
        >
          <Merge className="w-4 h-4" />
          <span className="hidden sm:inline">Merge Audio</span>
        </Link>
        <Link
          href="/cut"
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all ${
            pathname === "/cut"
              ? "bg-brand-500/10 text-brand-500"
              : "text-foreground-muted hover:text-foreground hover:bg-white/[0.05]"
          }`}
        >
          <Scissors className="w-4 h-4" />
          <span className="hidden sm:inline">Audio Cutter</span>
        </Link>
      </nav>
    </header>
  );
}
