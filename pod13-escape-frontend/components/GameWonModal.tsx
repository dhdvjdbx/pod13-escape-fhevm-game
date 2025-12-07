"use client";

import { useEffect } from "react";

interface GameWonModalProps {
  isOpen: boolean;
  onClose: () => void;
  steps?: number;
}

export function GameWonModal({ isOpen, onClose, steps }: GameWonModalProps) {
  useEffect(() => {
    if (isOpen) {
      // Prevent body scroll when modal is open
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "unset";
    }
    return () => {
      document.body.style.overflow = "unset";
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-md animate-in fade-in duration-300"
      onClick={onClose}
    >
      <div
        className="glass-effect border-2 border-primary/30 rounded-2xl p-10 max-w-md w-full mx-4 shadow-2xl shadow-primary/20 animate-in zoom-in-95 duration-300"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="text-center space-y-6">
          <div className="text-7xl mb-4 animate-bounce">🎉</div>
          <h2 className="text-4xl font-bold gradient-text">
            Congratulations!
          </h2>
          <p className="text-xl text-muted-foreground">
            You successfully escaped from Pod 13!
          </p>
          {steps !== undefined && (
            <div className="glass-effect rounded-xl p-6 border border-primary/20 bg-primary/5">
              <p className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-2">Total Steps</p>
              <p className="text-4xl font-bold text-primary">{steps}</p>
            </div>
          )}
          <div className="flex gap-4 pt-4">
            <button
              onClick={onClose}
              className="flex-1 px-6 py-3.5 bg-primary text-primary-foreground rounded-xl hover:bg-primary/90 hover:shadow-lg hover:shadow-primary/40 transition-all duration-200 font-semibold transform hover:scale-105 active:scale-95"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

