export function Footer() {
  return (
    <footer className="py-8 text-center animate-fade-in relative z-20 mt-auto">
      <div className="max-w-2xl mx-auto space-y-4">
        <p className="text-xs text-foreground-muted leading-relaxed">
          <strong className="text-foreground">Disclaimer:</strong> EchoExtract is intended strictly for personal, non-commercial use. Users must ensure thay have the legal right or explicit permission from the copyright owner before downloading or converting any material. By using this service, you agree to comply with all applicable copyright laws and the terms of service of the respective platforms.
        </p>
        <p className="text-xs text-foreground-muted/60">
          © {new Date().getFullYear()} EchoExtract. All rights reserved.
        </p>
      </div>
    </footer>
  );
}
