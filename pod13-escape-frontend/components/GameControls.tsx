"use client";

import { GamePosition } from "@/hooks/useGameContract";

interface GameControlsProps {
  onScan: () => void;
  onNewGame: () => void;
  playerPosition: GamePosition | undefined;
  isScanning: boolean;
  isStarting: boolean;
  isMoving: boolean;
  disabled?: boolean;
}

export function GameControls({
  onScan,
  onNewGame,
  playerPosition,
  isScanning,
  isStarting,
  isMoving,
  disabled = false,
}: GameControlsProps) {
  const buttonBaseClass =
    "px-6 py-3 rounded-lg font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed";

  return (
    <div className="flex flex-wrap gap-4 items-center justify-center glass-effect p-6 rounded-2xl shadow-xl shadow-black/10">
      <button
        onClick={onScan}
        disabled={disabled || isScanning || isMoving || !playerPosition}
        className="px-8 py-3.5 bg-primary text-primary-foreground rounded-xl hover:bg-primary/90 hover:shadow-lg hover:shadow-primary/40 transition-all duration-200 font-semibold text-base disabled:opacity-50 disabled:cursor-not-allowed transform hover:scale-105 active:scale-95 flex items-center gap-2"
      >
        {isScanning ? (
          <>
            <span className="animate-spin">⚡</span>
            <span>Scanning...</span>
          </>
        ) : (
          <>
            <span>🔍</span>
            <span>Scan</span>
          </>
        )}
      </button>

      <button
        onClick={onNewGame}
        disabled={disabled || isStarting || isMoving}
        className="px-8 py-3.5 bg-secondary text-secondary-foreground rounded-xl hover:bg-secondary/90 hover:shadow-lg transition-all duration-200 font-semibold text-base disabled:opacity-50 disabled:cursor-not-allowed transform hover:scale-105 active:scale-95 flex items-center gap-2"
      >
        {isStarting ? (
          <>
            <span className="animate-spin">⚡</span>
            <span>Starting...</span>
          </>
        ) : (
          <>
            <span>🔄</span>
            <span>New Game</span>
          </>
        )}
      </button>

      {playerPosition && (
        <div className="px-4 py-2.5 text-sm font-medium text-muted-foreground bg-muted/50 rounded-lg border border-border/30">
          Position: <span className="font-mono font-bold text-foreground">({playerPosition.x}, {playerPosition.y})</span>
        </div>
      )}
    </div>
  );
}

