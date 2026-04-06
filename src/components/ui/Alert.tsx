import { AlertCircle, CheckCircle2 } from "lucide-react";

interface AlertProps {
  type: "error" | "success";
  message: string;
}

export function Alert({ type, message }: Readonly<AlertProps>) {
  const isError = type === "error";
  
  return (
    <div className={`p-4 rounded-xl border flex items-start gap-3 backdrop-blur-md ${isError ? 'bg-rose-500/10 border-rose-500/20 text-rose-200' : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-200'}`}>
      {isError ? (
        <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-rose-500" />
      ) : (
        <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5 text-emerald-500" />
      )}
      <p className="text-sm font-medium leading-relaxed">{message}</p>
    </div>
  );
}
