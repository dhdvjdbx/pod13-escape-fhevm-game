"use client";

import { GamePosition, GameStatus } from "@/hooks/useGameContract";

interface PlayerStatsProps {
  health: bigint | undefined;
  position: GamePosition | undefined;
  steps: number | undefined;
  status: GameStatus | undefined;
  scanResult: bigint | undefined;
}

export function PlayerStats({
  health,
  position,
  steps,
  status,
  scanResult,
}: PlayerStatsProps) {
  const healthPercent = health !== undefined ? Number(health) : 100;
  const healthColor =
    healthPercent > 50
      ? "bg-green-500"
      : healthPercent > 20
      ? "bg-yellow-500"
      : "bg-red-500";

  const statusText = (() => {
    if (status === undefined) return "Not Started";
    if (status === 0) return "Active";
    if (status === 1) return "Dead";
    if (status === 2) return "Escaped";
    return "Unknown";
  })();

  return (
    <div className="space-y-6 glass-effect p-6 rounded-2xl shadow-xl shadow-black/10 card-hover">
      <h2 className="text-2xl font-bold mb-6 flex items-center gap-2">
        <span className="text-primary">📊</span>
        <span>Player Status</span>
      </h2>

      <div className="space-y-5">
        <div className="space-y-2">
          <div className="flex justify-between items-center">
            <span className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Health</span>
            <span className="text-lg font-bold font-mono">
              {health !== undefined ? Number(health) : "?"} <span className="text-muted-foreground text-sm">/ 100</span>
            </span>
          </div>
          <div className="w-full bg-muted/50 rounded-full h-5 overflow-hidden border border-border/30">
            <div
              className={`h-full ${healthColor} transition-all duration-500 ease-out rounded-full shadow-inner`}
              style={{ width: `${healthPercent}%` }}
            />
          </div>
        </div>

        <div className="glass-effect p-4 rounded-xl border border-border/30">
          <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Position</span>
          <div className="text-2xl font-mono mt-2 font-bold">
            {position
              ? `(${position.x}, ${position.y})`
              : <span className="text-muted-foreground">Not initialized</span>}
          </div>
        </div>

        <div className="glass-effect p-4 rounded-xl border border-border/30">
          <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Steps</span>
          <div className="text-2xl font-mono mt-2 font-bold">
            {steps !== undefined ? steps : "0"}
          </div>
        </div>

        <div className="glass-effect p-4 rounded-xl border border-border/30">
          <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Status</span>
          <div className="text-xl mt-2">
            <span
              className={`font-bold ${
                status === 2
                  ? "text-green-500"
                  : status === 1
                  ? "text-red-500"
                  : status === 0
                  ? "text-blue-500"
                  : "text-muted-foreground"
              }`}
            >
              {statusText}
            </span>
          </div>
        </div>

        {scanResult !== undefined && (
          <div className="glass-effect p-4 rounded-xl border border-yellow-500/30 bg-yellow-500/5">
            <span className="text-xs font-semibold text-yellow-500 uppercase tracking-wide flex items-center gap-2">
              <span>⚠️</span> Last Scan Result
            </span>
            <div className="text-xl font-bold mt-2 text-yellow-400">
              {Number(scanResult)} mine(s) detected
            </div>
            <div className="text-xs text-muted-foreground mt-2 leading-relaxed">
              Scan shows mines in 8 surrounding cells. Move and scan again to check new surroundings.
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

