"use client";

import { useState, useEffect } from "react";
import { ethers } from "ethers";
import { FhevmInstance } from "@/fhevm/fhevmTypes";
import { FhevmDecryptionSignature } from "@/fhevm/FhevmDecryptionSignature";
import { GenericStringStorage } from "@/fhevm/GenericStringStorage";
import { Pod13EscapeABI } from "@/abi/Pod13EscapeABI";

interface GameHistoryRecord {
  gameId: number;
  timestamp: bigint;
  result: number; // 0 = Lost, 1 = Won
  healthHandle: string;
  stepsHandle: string;
  decryptedHealth?: number;
  decryptedSteps?: number;
}

interface GameHistoryProps {
  contractAddress: `0x${string}` | undefined;
  ethersReadonlyProvider: ethers.ContractRunner | undefined;
  ethersSigner: ethers.JsonRpcSigner | undefined;
  instance: FhevmInstance | undefined;
  fhevmDecryptionSignatureStorage: GenericStringStorage;
  userAddress: string | undefined;
}

export function GameHistory({
  contractAddress,
  ethersReadonlyProvider,
  ethersSigner,
  instance,
  fhevmDecryptionSignatureStorage,
  userAddress,
}: GameHistoryProps) {
  const [history, setHistory] = useState<GameHistoryRecord[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [decryptingRecord, setDecryptingRecord] = useState<Set<number>>(new Set());

  const loadHistory = async () => {
    if (!contractAddress || !ethersReadonlyProvider || !userAddress) {
      return;
    }

    setIsLoading(true);
    try {
      const contract = new ethers.Contract(
        contractAddress,
        Pod13EscapeABI.abi,
        ethersReadonlyProvider
      );

      // Get the number of game records
      const recordCount = await contract.getGameRecordCount(userAddress);
      const count = Number(recordCount);

      if (count === 0) {
        setHistory([]);
        return;
      }

      // Fetch all game records
      const records: GameHistoryRecord[] = [];
      for (let i = 0; i < count; i++) {
        const record = await contract.getGameRecord(userAddress, i);
        records.push({
          gameId: i + 1,
          timestamp: record.timestamp,
          result: Number(record.result),
          healthHandle: record.finalHealth,
          stepsHandle: record.steps,
        });
      }

      // Sort by timestamp (newest first)
      records.sort((a, b) => Number(b.timestamp - a.timestamp));
      setHistory(records);
    } catch (e) {
      console.error("Failed to load game history:", e);
    } finally {
      setIsLoading(false);
    }
  };

  const decryptRecord = async (record: GameHistoryRecord) => {
    if (!instance || !ethersSigner || !contractAddress || decryptingRecord.has(record.gameId)) {
      return;
    }

    if (!record.healthHandle || record.healthHandle === ethers.ZeroHash) {
      console.warn(`No health handle available for game ${record.gameId}`);
      return;
    }

    setDecryptingRecord((prev) => new Set(prev).add(record.gameId));

    try {
      // Get decryption signature (force new signature for history decryption)
      const sig = await FhevmDecryptionSignature.loadOrSign(
        instance,
        [contractAddress],
        ethersSigner,
        fhevmDecryptionSignatureStorage,
        undefined,
        true // forceNewSignature - always create new signature for history
      );

      if (!sig) {
        console.error("Failed to get decryption signature");
        return;
      }

      // Decrypt both health and steps
      const decrypted = await instance.userDecrypt(
        [
          {
            handle: record.healthHandle,
            contractAddress: contractAddress,
          },
          {
            handle: record.stepsHandle,
            contractAddress: contractAddress,
          },
        ],
        sig.privateKey,
        sig.publicKey,
        sig.signature,
        sig.contractAddresses,
        sig.userAddress,
        sig.startTimestamp,
        sig.durationDays
      );

      const health = (decrypted as Record<string, bigint | boolean | string>)[record.healthHandle];
      const steps = (decrypted as Record<string, bigint | boolean | string>)[record.stepsHandle];
      
      const healthNum = Number(health);
      const stepsNum = Number(steps);

      // Update record with decrypted values
      setHistory((prev) =>
        prev.map((r) =>
          r.gameId === record.gameId
            ? { ...r, decryptedHealth: healthNum, decryptedSteps: stepsNum }
            : r
        )
      );

      console.log(
        `[GameHistory] Decrypted game ${record.gameId}: health=${healthNum}/100, steps=${stepsNum}`
      );
    } catch (e) {
      console.error(`Failed to decrypt record for game ${record.gameId}:`, e);
    } finally {
      setDecryptingRecord((prev) => {
        const next = new Set(prev);
        next.delete(record.gameId);
        return next;
      });
    }
  };

  useEffect(() => {
    if (contractAddress && userAddress) {
      loadHistory();
    }
  }, [contractAddress, userAddress]);

  if (!contractAddress || !userAddress) {
    return (
      <div className="glass-effect p-8 rounded-2xl shadow-xl shadow-black/10">
        <h2 className="text-2xl font-bold mb-4 flex items-center gap-2">
          <span className="text-primary">📜</span>
          <span>Game History</span>
        </h2>
        <p className="text-muted-foreground">Connect wallet to view history</p>
      </div>
    );
  }

  return (
    <div className="glass-effect p-8 rounded-2xl shadow-xl shadow-black/10">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-bold flex items-center gap-2">
          <span className="text-primary">📜</span>
          <span>Game History</span>
        </h2>
        <button
          onClick={loadHistory}
          disabled={isLoading}
          className="px-5 py-2.5 bg-primary text-primary-foreground rounded-xl hover:bg-primary/90 hover:shadow-lg hover:shadow-primary/30 transition-all duration-200 text-sm font-semibold disabled:opacity-50 disabled:cursor-not-allowed transform hover:scale-105 active:scale-95 flex items-center gap-2"
        >
          {isLoading ? (
            <>
              <span className="animate-spin">⚡</span>
              <span>Loading...</span>
            </>
          ) : (
            <>
              <span>🔄</span>
              <span>Refresh</span>
            </>
          )}
        </button>
      </div>

      {history.length === 0 ? (
        <div className="text-center py-12">
          <div className="text-6xl mb-4 opacity-50">📋</div>
          <p className="text-muted-foreground text-lg">No game history found</p>
          <p className="text-muted-foreground/70 text-sm mt-2">Complete a game to see your records here</p>
        </div>
      ) : (
        <div className="space-y-4">
          {history.map((record) => (
            <div
              key={record.gameId}
              className="glass-effect p-6 rounded-xl border border-border/50 card-hover"
            >
              <div className="flex justify-between items-start gap-4">
                <div className="flex-1 space-y-3">
                  <div className="flex items-center gap-3">
                    <div className={`w-2 h-2 rounded-full ${
                      record.result === 1 ? "bg-green-500" : "bg-red-500"
                    } shadow-lg ${record.result === 1 ? "shadow-green-500/50" : "shadow-red-500/50"}`} />
                    <div className="text-xl font-bold">Game #{record.gameId}</div>
                  </div>
                  
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                    <div>
                      <span className="text-muted-foreground font-medium">Played:</span>
                      <div className="font-mono mt-1">
                        {new Date(Number(record.timestamp) * 1000).toLocaleString()}
                      </div>
                    </div>
                    
                    <div>
                      <span className="text-muted-foreground font-medium">Result:</span>
                      <div className="mt-1">
                        <span
                          className={`font-bold text-lg ${
                            record.result === 1
                              ? "text-green-500"
                              : "text-red-500"
                          }`}
                        >
                          {record.result === 1 ? "✓ Won" : "✗ Lost"}
                        </span>
                      </div>
                    </div>
                    
                    {record.decryptedHealth !== undefined && (
                      <div>
                        <span className="text-muted-foreground font-medium">Final Health:</span>
                        <div className="font-mono font-bold text-lg mt-1">
                          {record.decryptedHealth}/100
                        </div>
                      </div>
                    )}
                    
                    {record.decryptedSteps !== undefined && (
                      <div>
                        <span className="text-muted-foreground font-medium">Steps:</span>
                        <div className="font-mono font-bold text-lg mt-1">
                          {record.decryptedSteps}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
                
                {instance && (
                  <button
                    onClick={() => decryptRecord(record)}
                    disabled={decryptingRecord.has(record.gameId)}
                    className="px-5 py-2.5 bg-primary text-primary-foreground rounded-xl text-sm font-semibold hover:bg-primary/90 hover:shadow-lg hover:shadow-primary/30 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap transform hover:scale-105 active:scale-95 flex items-center gap-2"
                  >
                    {decryptingRecord.has(record.gameId) ? (
                      <>
                        <span className="animate-spin">⚡</span>
                        <span>Decrypting...</span>
                      </>
                    ) : record.decryptedHealth !== undefined ? (
                      <>
                        <span>🔓</span>
                        <span>Re-decrypt</span>
                      </>
                    ) : (
                      <>
                        <span>🔓</span>
                        <span>Decrypt</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

