"use client";

import { useFhevm } from "@/fhevm/useFhevm";
import { useInMemoryStorage } from "@/hooks/useInMemoryStorage";
import { useMetaMaskEthersSigner } from "@/hooks/metamask/useMetaMaskEthersSigner";
import { useGameContract, type UseGameContractResult } from "@/hooks/useGameContract";
import { GameBoard } from "@/components/GameBoard";
import { PlayerStats } from "@/components/PlayerStats";
import { GameControls } from "@/components/GameControls";
import { StatusMessage } from "@/components/StatusMessage";
import { NavigationBar } from "@/components/NavigationBar";
import { GameWonModal } from "@/components/GameWonModal";
import Link from "next/link";
import { useState, useEffect } from "react";

export default function GamePage() {
  const { storage: fhevmDecryptionSignatureStorage } = useInMemoryStorage();
  const [showGameWonModal, setShowGameWonModal] = useState(false);
  const {
    provider,
    chainId,
    accounts,
    isConnected,
    connect,
    ethersSigner,
    ethersReadonlyProvider,
    sameChain,
    sameSigner,
    initialMockChains,
  } = useMetaMaskEthersSigner();

  const {
    instance: fhevmInstance,
    status: fhevmStatus,
    error: fhevmError,
  } = useFhevm({
    provider,
    chainId,
    initialMockChains,
    enabled: isConnected,
  });

  const game = useGameContract({
    instance: fhevmInstance,
    fhevmDecryptionSignatureStorage,
    eip1193Provider: provider,
    chainId,
    ethersSigner,
    ethersReadonlyProvider,
    sameChain,
    sameSigner,
  }) as unknown as UseGameContractResult;

  // Show game won modal when game is won
  // Must be called before any conditional returns (Rules of Hooks)
  useEffect(() => {
    if (game.gameWon && game.status === 2) {
      setShowGameWonModal(true);
    } else {
      setShowGameWonModal(false);
    }
  }, [game.gameWon, game.status]);

  if (!isConnected) {
    return (
      <div className="min-h-screen bg-background">
        <NavigationBar />
        <div className="container mx-auto px-4 py-16">
          <div className="max-w-md mx-auto text-center space-y-8">
            <div className="text-7xl mb-4">🔌</div>
            <h1 className="text-4xl font-bold gradient-text">Connect Your Wallet</h1>
            <p className="text-lg text-muted-foreground">
              Please connect your wallet to start playing.
            </p>
            <button
              onClick={connect}
              className="px-10 py-4 bg-primary text-primary-foreground rounded-xl hover:bg-primary/90 hover:shadow-2xl hover:shadow-primary/40 transition-all duration-300 font-semibold text-lg transform hover:scale-105"
            >
              Connect Wallet
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (game.isDeployed === false) {
    return (
      <div className="min-h-screen bg-background">
        <NavigationBar />
        <div className="container mx-auto px-4 py-16">
          <div className="max-w-md mx-auto text-center space-y-8">
            <div className="text-7xl mb-4">⚠️</div>
            <h1 className="text-4xl font-bold text-destructive">
              Contract Not Deployed
            </h1>
            <p className="text-lg text-muted-foreground">
              Pod13Escape contract is not deployed on this network (chainId:{" "}
              {chainId}).
            </p>
            <Link
              href="/"
              className="inline-block px-8 py-4 bg-primary text-primary-foreground rounded-xl hover:bg-primary/90 hover:shadow-lg hover:shadow-primary/30 transition-all duration-200 font-semibold transform hover:scale-105"
            >
              Go Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (fhevmStatus === "loading" || fhevmStatus === "idle") {
    return (
      <div className="min-h-screen bg-background">
        <NavigationBar />
        <div className="container mx-auto px-4 py-16">
          <div className="max-w-md mx-auto text-center space-y-6">
            <div className="text-6xl mb-4 animate-pulse">⚡</div>
            <p className="text-lg text-muted-foreground font-medium">Initializing FHEVM...</p>
          </div>
        </div>
      </div>
    );
  }

  if (fhevmError) {
    return (
      <div className="min-h-screen bg-background">
        <NavigationBar />
        <div className="container mx-auto px-4 py-16">
          <div className="max-w-md mx-auto text-center space-y-6">
            <div className="text-7xl mb-4">❌</div>
            <h1 className="text-4xl font-bold text-destructive">
              FHEVM Error
            </h1>
            <StatusMessage
              message={`FHEVM initialization failed: ${fhevmError.message}`}
              type="error"
            />
          </div>
        </div>
      </div>
    );
  }

  const isLoading =
    game.isRefreshing ||
    game.isStarting ||
    game.isMoving ||
    game.isScanning ||
    game.isDecrypting;

  const messageType = (() => {
    if (game.message.includes("Failed") || game.message.includes("Error")) {
      return "error" as const;
    }
    if (
      game.message.includes("won") ||
      game.message.includes("successfully")
    ) {
      return "success" as const;
    }
    if (game.message.includes("Warning") || game.message.includes("detect")) {
      return "warning" as const;
    }
    return "info" as const;
  })();

  return (
    <div className="min-h-screen bg-background">
      <NavigationBar />
      <GameWonModal
        isOpen={showGameWonModal}
        onClose={() => setShowGameWonModal(false)}
        steps={game.steps}
      />
      <div className="container mx-auto px-4 py-8">
        <div className="max-w-7xl mx-auto">
          <div className="mb-8 text-center lg:text-left">
            <h1 className="text-5xl md:text-6xl font-bold mb-3 gradient-text">
              Escape from Pod 13
            </h1>
            <p className="text-lg text-muted-foreground max-w-2xl">
              Navigate through the encrypted minefield. Use Scan to detect nearby dangers.
            </p>
          </div>

          {game.message && (
            <div className="mb-8 max-w-3xl mx-auto lg:mx-0">
              <StatusMessage message={game.message} type={messageType} />
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="lg:col-span-2">
              <div className="flex flex-col items-center space-y-8">
                <GameBoard
                  gridSize={10}
                  playerPosition={game.position}
                  onCellClick={(x, y) => {
                    if (!isLoading && game.position) {
                      game.move(x, y);
                    }
                  }}
                  disabled={isLoading}
                />
                <GameControls
                  onScan={game.scan}
                  onNewGame={game.startNewGame}
                  playerPosition={game.position}
                  isScanning={game.isScanning}
                  isStarting={game.isStarting}
                  isMoving={game.isMoving}
                  disabled={isLoading}
                />
              </div>
            </div>

            <div className="lg:col-span-1">
              <PlayerStats
                health={game.clearHealth}
                position={game.position}
                steps={game.steps}
                status={game.status}
                scanResult={game.clearScanResult}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
