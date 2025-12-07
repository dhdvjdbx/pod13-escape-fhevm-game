"use client";

import { useFhevm } from "@/fhevm/useFhevm";
import { useInMemoryStorage } from "@/hooks/useInMemoryStorage";
import { useMetaMaskEthersSigner } from "@/hooks/metamask/useMetaMaskEthersSigner";
import { useGameContract, type UseGameContractResult } from "@/hooks/useGameContract";
import { GameHistory } from "@/components/GameHistory";
import { NavigationBar } from "@/components/NavigationBar";
import Link from "next/link";

export default function HistoryPage() {
  const { storage: fhevmDecryptionSignatureStorage } = useInMemoryStorage();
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

  if (!isConnected) {
    return (
      <div className="min-h-screen bg-background">
        <NavigationBar />
        <div className="container mx-auto px-4 py-16">
          <div className="max-w-md mx-auto text-center space-y-6">
            <h1 className="text-3xl font-bold">Connect Your Wallet</h1>
            <p className="text-muted-foreground">
              Please connect your wallet to view game history.
            </p>
            <button
              onClick={connect}
              className="px-8 py-4 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors font-medium"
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
          <div className="max-w-md mx-auto text-center space-y-6">
            <h1 className="text-3xl font-bold text-destructive">
              Contract Not Deployed
            </h1>
            <p className="text-muted-foreground">
              Pod13Escape contract is not deployed on this network (chainId:{" "}
              {chainId}).
            </p>
            <Link
              href="/"
              className="inline-block px-6 py-3 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors"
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
          <div className="max-w-md mx-auto text-center">
            <p className="text-muted-foreground">Initializing FHEVM...</p>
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
          <div className="max-w-md mx-auto text-center space-y-4">
            <h1 className="text-3xl font-bold text-destructive">
              FHEVM Error
            </h1>
            <p className="text-muted-foreground">
              FHEVM initialization failed: {fhevmError.message}
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <NavigationBar />
      <div className="container mx-auto px-4 py-8">
        <div className="max-w-5xl mx-auto">
          <div className="mb-10 text-center">
            <h1 className="text-5xl md:text-6xl font-bold mb-3 gradient-text">
              Game History
            </h1>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              View and decrypt your past game records
            </p>
          </div>

          <GameHistory
            contractAddress={game.contractAddress}
            ethersReadonlyProvider={ethersReadonlyProvider}
            ethersSigner={ethersSigner}
            instance={fhevmInstance}
            fhevmDecryptionSignatureStorage={fhevmDecryptionSignatureStorage}
            userAddress={accounts?.[0]}
          />
        </div>
      </div>
    </div>
  );
}

