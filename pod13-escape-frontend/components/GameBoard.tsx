"use client";

import { GamePosition } from "@/hooks/useGameContract";
import { useState } from "react";

type CellState = "hidden" | "safe" | "mine" | "medkit" | "player" | "exit";

interface GameBoardProps {
  gridSize: number;
  playerPosition: GamePosition | undefined;
  onCellClick: (x: number, y: number) => void;
  disabled?: boolean;
}

export function GameBoard({
  gridSize,
  playerPosition,
  onCellClick,
  disabled = false,
}: GameBoardProps) {
  const [revealedCells, setRevealedCells] = useState<
    Set<string>
  >(new Set());

  const getCellState = (x: number, y: number): CellState => {
    if (playerPosition && playerPosition.x === x && playerPosition.y === y) {
      return "player";
    }
    if (x === 9 && y === 9) {
      return "exit";
    }
    if (x === 0 && y === 0) {
      return revealedCells.has(`${x},${y}`) ? "safe" : "hidden";
    }
    return revealedCells.has(`${x},${y}`) ? "safe" : "hidden";
  };

  const handleCellClick = (x: number, y: number) => {
    if (disabled) return;
    setRevealedCells((prev) => new Set(prev).add(`${x},${y}`));
    onCellClick(x, y);
  };

  const isAdjacent = (x1: number, y1: number, x2: number, y2: number) => {
    const dx = Math.abs(x1 - x2);
    const dy = Math.abs(y1 - y2);
    return dx <= 1 && dy <= 1 && !(dx === 0 && dy === 0);
  };

  const canMoveTo = (x: number, y: number) => {
    if (!playerPosition) return false;
    return isAdjacent(playerPosition.x, playerPosition.y, x, y);
  };

  return (
    <div className="inline-block p-6 glass-effect rounded-2xl shadow-2xl shadow-black/20">
      <div
        className="grid gap-1.5"
        style={{
          gridTemplateColumns: `repeat(${gridSize}, minmax(0, 1fr))`,
        }}
      >
        {Array.from({ length: gridSize * gridSize }, (_, i) => {
          const x = i % gridSize;
          const y = Math.floor(i / gridSize);
          const state = getCellState(x, y);
          const canMove = canMoveTo(x, y);

          let bgColor = "bg-muted/50";
          let content = "";
          let hoverClass = "";
          let borderColor = "border-border/50";
          let shadowClass = "";

          switch (state) {
            case "player":
              bgColor = "bg-gradient-to-br from-primary to-primary/70";
              borderColor = "border-primary/50";
              content = "📍";
              shadowClass = "shadow-lg shadow-primary/40";
              break;
            case "exit":
              bgColor = "bg-gradient-to-br from-green-500 to-emerald-600";
              borderColor = "border-green-500/50";
              content = "🚪";
              shadowClass = "shadow-lg shadow-green-500/40";
              break;
            case "safe":
              bgColor = "bg-green-500/20";
              borderColor = "border-green-500/30";
              content = "✓";
              break;
            case "mine":
              bgColor = "bg-gradient-to-br from-red-500 to-red-600";
              borderColor = "border-red-500/50";
              content = "💥";
              shadowClass = "shadow-lg shadow-red-500/40";
              break;
            case "medkit":
              bgColor = "bg-gradient-to-br from-green-400 to-green-500";
              borderColor = "border-green-400/50";
              content = "💚";
              shadowClass = "shadow-lg shadow-green-400/40";
              break;
            default:
              bgColor = "bg-muted/50";
              borderColor = "border-border/30";
              content = "?";
              hoverClass = canMove && !disabled 
                ? "hover:bg-primary/20 hover:border-primary/50 hover:shadow-md hover:scale-105 cursor-pointer transition-all duration-200" 
                : "cursor-not-allowed opacity-50";
          }

          return (
            <button
              key={`${x}-${y}`}
              onClick={() => handleCellClick(x, y)}
              disabled={disabled || !canMove}
              className={`
                w-11 h-11 sm:w-13 sm:h-13 md:w-15 md:h-15
                ${bgColor}
                ${borderColor}
                ${hoverClass}
                ${shadowClass}
                border-2
                rounded-lg
                flex items-center justify-center
                text-base md:text-lg
                font-bold
                transition-all duration-200
                disabled:opacity-30 disabled:cursor-not-allowed
                active:scale-95
              `}
              title={`Cell (${x}, ${y})`}
            >
              {content}
            </button>
          );
        })}
      </div>
    </div>
  );
}

