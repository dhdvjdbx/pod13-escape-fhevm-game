"use client";

interface StatusMessageProps {
  message: string;
  type?: "info" | "success" | "warning" | "error";
}

export function StatusMessage({ message, type = "info" }: StatusMessageProps) {
  if (!message) return null;

  const typeStyles = {
    info: "bg-blue-500/10 text-blue-400 border-blue-500/30 shadow-blue-500/10",
    success: "bg-green-500/10 text-green-400 border-green-500/30 shadow-green-500/10",
    warning: "bg-yellow-500/10 text-yellow-400 border-yellow-500/30 shadow-yellow-500/10",
    error: "bg-red-500/10 text-red-400 border-red-500/30 shadow-red-500/10",
  };

  const icons = {
    info: "ℹ️",
    success: "✅",
    warning: "⚠️",
    error: "❌",
  };

  return (
    <div
      className={`p-4 rounded-xl border-2 ${typeStyles[type]} text-sm font-medium shadow-lg backdrop-blur-sm flex items-start gap-3 animate-in fade-in slide-in-from-top-2 duration-300`}
    >
      <span className="text-lg flex-shrink-0">{icons[type]}</span>
      <span className="flex-1 leading-relaxed">{message}</span>
    </div>
  );
}

