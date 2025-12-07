"use client";

import Link from "next/link";
import { useMetaMaskEthersSigner } from "@/hooks/metamask/useMetaMaskEthersSigner";

export function NavigationBar() {
  const { accounts, isConnected, connect, chainId } = useMetaMaskEthersSigner();

  const shortAddress = (address: string) => {
    return `${address.slice(0, 6)}...${address.slice(-4)}`;
  };

  const getNetworkName = () => {
    if (chainId === 31337) return "Localhost";
    if (chainId === 11155111) return "Sepolia";
    return chainId ? `Chain ${chainId}` : "Unknown";
  };

  return (
    <nav className="sticky top-0 z-50 border-b border-border/50 glass-effect shadow-lg shadow-black/10">
      <div className="container mx-auto px-4">
        <div className="flex h-16 items-center justify-between">
          <div className="flex items-center gap-8">
            <Link 
              href="/" 
              className="text-xl font-bold gradient-text hover:opacity-80 transition-opacity"
            >
              Pod13Escape
            </Link>
            <div className="hidden md:flex gap-1">
              <Link
                href="/"
                className="px-4 py-2 text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-muted/50 rounded-lg transition-all duration-200"
              >
                Home
              </Link>
              <Link
                href="/game"
                className="px-4 py-2 text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-muted/50 rounded-lg transition-all duration-200"
              >
                Play Game
              </Link>
              <Link
                href="/history"
                className="px-4 py-2 text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-muted/50 rounded-lg transition-all duration-200"
              >
                Game History
              </Link>
            </div>
          </div>

          <div className="flex items-center gap-4">
            {chainId && (
              <div className="hidden sm:block px-3 py-1.5 text-xs font-medium text-muted-foreground bg-muted/50 rounded-full border border-border/50">
                {getNetworkName()}
              </div>
            )}
            {isConnected && accounts && accounts.length > 0 ? (
              <div className="flex items-center gap-3">
                <div className="px-4 py-2 text-sm font-mono text-foreground bg-muted/50 rounded-lg border border-border/50">
                  {shortAddress(accounts[0])}
                </div>
              </div>
            ) : (
              <button
                onClick={connect}
                className="px-6 py-2.5 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 hover:shadow-lg hover:shadow-primary/30 transition-all duration-200 text-sm font-medium transform hover:scale-105"
              >
                Connect Wallet
              </button>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}

