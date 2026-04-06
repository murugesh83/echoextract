import { Loader2 } from "lucide-react";
import { motion } from "framer-motion";

interface LoaderProps {
  message?: string;
  progress?: number;
}

export function Loader({ message = "Processing...", progress }: Readonly<LoaderProps>) {
  return (
    <div className="flex flex-col items-center justify-center p-8 space-y-4">
      <div className="relative">
        <Loader2 className="w-10 h-10 text-brand-500 animate-spin" />
        {progress !== undefined && (
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="text-[10px] font-bold text-brand-500">{Math.round(progress)}%</span>
          </div>
        )}
      </div>
      <motion.p 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="text-sm font-medium text-foreground-muted"
      >
        {message}
      </motion.p>
      
      {progress !== undefined && (
        <div className="w-full max-w-xs h-1.5 bg-surface-hover rounded-full overflow-hidden mt-2">
          <motion.div 
            className="h-full bg-gradient-to-r from-brand-500 to-accent-500"
            initial={{ width: 0 }}
            animate={{ width: `${progress}%` }}
            transition={{ ease: "easeInOut", duration: 0.2 }}
          />
        </div>
      )}
    </div>
  );
}
