"use client";

import Link from "next/link";
import { NavigationBar } from "@/components/NavigationBar";

export default function Home() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <NavigationBar />
      <main className="container mx-auto px-4 py-16">
        <div className="max-w-5xl mx-auto">
          {/* Hero Section */}
          <div className="text-center mb-16">
            <div className="inline-block mb-6">
              <span className="text-8xl mb-4 block">🚀</span>
            </div>
            <h1 className="text-6xl md:text-7xl font-bold mb-6 gradient-text">
              Escape from Pod 13
            </h1>
            <p className="text-xl md:text-2xl mb-4 text-muted-foreground max-w-3xl mx-auto leading-relaxed">
              The map is certain, but encrypted. You must survive through logical detection.
            </p>
            <p className="text-lg text-muted-foreground/80 mb-8 max-w-2xl mx-auto">
              A fully on-chain minesweeper RPG game built on FHEVM. Navigate through
              the encrypted minefield and reach the exit pod.
            </p>
            <Link
              href="/game"
              className="inline-block px-10 py-4 bg-primary text-primary-foreground rounded-xl hover:bg-primary/90 hover:shadow-2xl hover:shadow-primary/40 transition-all duration-300 font-semibold text-lg transform hover:scale-105"
            >
              Start Game
            </Link>
          </div>

          {/* Feature Cards */}
          <div className="grid md:grid-cols-2 gap-6 max-w-4xl mx-auto mb-12">
            <div className="glass-effect p-8 rounded-2xl card-hover space-y-4">
              <div className="flex items-center gap-3 mb-4">
                <div className="text-3xl">📋</div>
                <h2 className="text-2xl font-bold">How to Play</h2>
              </div>
              <ul className="space-y-3 text-sm text-muted-foreground">
                <li className="flex items-start gap-3">
                  <span className="text-primary mt-0.5">→</span>
                  <span>Connect your wallet to start</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="text-primary mt-0.5">→</span>
                  <span>Click "New Game" to initialize</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="text-primary mt-0.5">→</span>
                  <span>Use "Scan" to detect nearby mines (count shown)</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="text-primary mt-0.5">→</span>
                  <span>Click adjacent cells to move</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="text-primary mt-0.5">→</span>
                  <span>Avoid mines (💥) - they damage your health</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="text-primary mt-0.5">→</span>
                  <span>Collect medkits (💚) to restore health</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="text-primary mt-0.5">→</span>
                  <span>Reach the exit pod (🚪) to win!</span>
                </li>
              </ul>
            </div>

            <div className="glass-effect p-8 rounded-2xl card-hover space-y-4">
              <div className="flex items-center gap-3 mb-4">
                <div className="text-3xl">✨</div>
                <h2 className="text-2xl font-bold">Features</h2>
              </div>
              <ul className="space-y-3 text-sm text-muted-foreground">
                <li className="flex items-start gap-3">
                  <span className="text-primary mt-0.5">🔒</span>
                  <span>Fully encrypted on-chain gameplay</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="text-primary mt-0.5">⚡</span>
                  <span>No commit-reveal needed - smooth Web2-like experience</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="text-primary mt-0.5">🎲</span>
                  <span>True randomness via FHEVM</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="text-primary mt-0.5">✅</span>
                  <span>Fair play guaranteed - map remains encrypted until revealed</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

