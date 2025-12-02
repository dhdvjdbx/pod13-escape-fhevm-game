"use client";

import { ethers } from "ethers";
import {
  RefObject,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { FhevmInstance } from "@/fhevm/fhevmTypes";
import { FhevmDecryptionSignature } from "@/fhevm/FhevmDecryptionSignature";
import { GenericStringStorage } from "@/fhevm/GenericStringStorage";

import { Pod13EscapeAddresses } from "@/abi/Pod13EscapeAddresses";
import { Pod13EscapeABI } from "@/abi/Pod13EscapeABI";

type Pod13EscapeInfoType = {
  abi: typeof Pod13EscapeABI.abi;
  address?: `0x${string}`;
  chainId?: number;
  chainName?: string;
};

function getPod13EscapeByChainId(
  chainId: number | undefined
): Pod13EscapeInfoType {
  if (!chainId) {
    return { abi: Pod13EscapeABI.abi };
  }

  const entry =
    Pod13EscapeAddresses[chainId.toString() as keyof typeof Pod13EscapeAddresses];

  if (!entry || !("address" in entry) || entry.address === ethers.ZeroAddress) {
    return { abi: Pod13EscapeABI.abi, chainId };
  }

  return {
    address: entry?.address as `0x${string}` | undefined,
    chainId: entry?.chainId ?? chainId,
    chainName: entry?.chainName,
    abi: Pod13EscapeABI.abi,
  };
}

export type GamePosition = {
  x: number;
  y: number;
};

export type GameStatus = 0 | 1 | 2; // 0 = Active, 1 = Dead, 2 = Escaped

export type UseGameContractResult = {
  contractAddress?: `0x${string}`;
  isDeployed: boolean | undefined;
  position: GamePosition | undefined;
  healthHandle: string | undefined;
  clearHealth: bigint | undefined;
  status: GameStatus | undefined;
  steps: number | undefined;
  scanResultHandle: string | undefined;
  clearScanResult: bigint | undefined;
  gameWon: boolean;
  isRefreshing: boolean;
  isStarting: boolean;
  isMoving: boolean;
  isScanning: boolean;
  isDecrypting: boolean;
  message: string;
  startNewGame: () => Promise<void>;
  move: (targetX: number, targetY: number) => Promise<void>;
  scan: () => Promise<void>;
  decryptHealth: () => Promise<void>;
  refreshGameState: () => Promise<void>;
};

export const useGameContract = (parameters: {
  instance: FhevmInstance | undefined;
  fhevmDecryptionSignatureStorage: GenericStringStorage;
  eip1193Provider: ethers.Eip1193Provider | undefined;
  chainId: number | undefined;
  ethersSigner: ethers.JsonRpcSigner | undefined;
  ethersReadonlyProvider: ethers.ContractRunner | undefined;
  sameChain: RefObject<(chainId: number | undefined) => boolean>;
  sameSigner: RefObject<
    (ethersSigner: ethers.JsonRpcSigner | undefined) => boolean
  >;
}) => {
  const {
    instance,
    fhevmDecryptionSignatureStorage,
    chainId,
    ethersSigner,
    ethersReadonlyProvider,
    sameChain,
    sameSigner,
  } = parameters;

  const [position, setPosition] = useState<GamePosition | undefined>(undefined);
  const [healthHandle, setHealthHandle] = useState<string | undefined>(
    undefined
  );
  const [clearHealth, setClearHealth] = useState<bigint | undefined>(undefined);
  const [status, setStatus] = useState<GameStatus | undefined>(undefined);
  const [steps, setSteps] = useState<number | undefined>(undefined);
  const [scanResultHandle, setScanResultHandle] = useState<
    string | undefined
  >(undefined);
  const [clearScanResult, setClearScanResult] = useState<bigint | undefined>(
    undefined
  );
  const [gameWon, setGameWon] = useState<boolean>(false);

  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [isStarting, setIsStarting] = useState<boolean>(false);
  const [isMoving, setIsMoving] = useState<boolean>(false);
  const [isScanning, setIsScanning] = useState<boolean>(false);
  const [isDecrypting, setIsDecrypting] = useState<boolean>(false);
  const [message, setMessage] = useState<string>("");

  const gameContractRef = useRef<Pod13EscapeInfoType | undefined>(undefined);
  const isRefreshingRef = useRef<boolean>(isRefreshing);
  const isStartingRef = useRef<boolean>(isStarting);
  const isMovingRef = useRef<boolean>(isMoving);
  const isScanningRef = useRef<boolean>(isScanning);
  const isWaitingForHealthDecryptionRef = useRef<boolean>(false);
  const isDecryptingRef = useRef<boolean>(isDecrypting);

  // Ensure all FHEVM userDecrypt calls are executed sequentially to avoid
  // concurrency issues with the underlying mock relayer / Hardhat plugin.
  const userDecryptQueueRef = useRef<Promise<unknown>>(Promise.resolve());

  const enqueueUserDecrypt = useCallback(
    (fn: () => Promise<unknown>): Promise<unknown> => {
      // Chain the new task after the previous one, regardless of whether
      // the previous task succeeded or failed.
      const nextTask: Promise<unknown> = userDecryptQueueRef.current.then(
        () => fn(),
        () => fn()
      );

      // Update the queue reference to point to a promise that settles
      // after nextTask, so subsequent calls are properly sequenced.
      userDecryptQueueRef.current = nextTask.then(
        () => undefined,
        () => undefined
      );

      return nextTask;
    },
    []
  );

  const gameContract = useMemo(() => {
    const c = getPod13EscapeByChainId(chainId);
    gameContractRef.current = c;

    if (!c.address) {
      setMessage(`Pod13Escape deployment not found for chainId=${chainId}.`);
    }

    return c;
  }, [chainId]);

  const isDeployed = useMemo(() => {
    if (!gameContract) {
      return undefined;
    }
    return (
      Boolean(gameContract.address) &&
      gameContract.address !== ethers.ZeroAddress
    );
  }, [gameContract]);

  const refreshGameState = useCallback(async () => {
    console.log("[useGameContract] call refreshGameState()");
    if (isRefreshingRef.current) {
      return;
    }

    if (
      !gameContractRef.current ||
      !gameContractRef.current?.chainId ||
      !gameContractRef.current?.address ||
      !ethersReadonlyProvider ||
      !ethersSigner
    ) {
      setPosition(undefined);
      setHealthHandle(undefined);
      setStatus(undefined);
      setSteps(undefined);
      return;
    }

    isRefreshingRef.current = true;
    setIsRefreshing(true);

    const thisChainId = gameContractRef.current.chainId;
    const thisContractAddress = gameContractRef.current.address;
    const thisEthersSigner = ethersSigner;

    try {
      const thisContract = new ethers.Contract(
        thisContractAddress,
        gameContractRef.current.abi,
        ethersReadonlyProvider
      );

      const userAddress = await thisEthersSigner.getAddress();

      const playerData = await thisContract.players(userAddress);

      if (!playerData.initialized) {
        console.log("[useGameContract] Game not initialized yet");
        if (
          sameChain.current(thisChainId) &&
          thisContractAddress === gameContractRef.current?.address &&
          sameSigner.current(thisEthersSigner)
        ) {
          setPosition(undefined);
          setHealthHandle(undefined);
          setStatus(undefined);
          setSteps(undefined);
        }
        isRefreshingRef.current = false;
        setIsRefreshing(false);
        return;
      }

      const [pos, health, stat] = await Promise.all([
        thisContract.getPosition(),
        thisContract.getHealth(),
        thisContract.getStatus(),
      ]);

      console.log(
        `[useGameContract] getPosition()=(${pos.x}, ${pos.y}), getHealth()=${health}, getStatus()=${stat}, steps=${playerData.steps}`
      );
      if (
        sameChain.current(thisChainId) &&
        thisContractAddress === gameContractRef.current?.address &&
        sameSigner.current(thisEthersSigner)
      ) {
        setPosition({ x: Number(pos.x), y: Number(pos.y) });
        
        // Check if health handle changed - if so, clear old decrypted value
        const oldHealthHandle = healthHandle;
        setHealthHandle(health);
        
        // If health handle changed, clear the decrypted value to trigger re-decryption
        if (oldHealthHandle !== health) {
          setClearHealth(undefined);
        }
        
        setStatus(Number(stat) as GameStatus);
        setSteps(Number(playerData.steps));
      }
    } catch (e) {
      const errorMessage = e instanceof Error ? e.message : String(e);
      if (errorMessage.includes("Game not started") || errorMessage.includes("Game not initialized")) {
        console.log("[useGameContract] Game not started yet (expected)");
        if (
          sameChain.current(thisChainId) &&
          thisContractAddress === gameContractRef.current?.address &&
          sameSigner.current(thisEthersSigner)
        ) {
          setPosition(undefined);
          setHealthHandle(undefined);
          setStatus(undefined);
          setSteps(undefined);
        }
      } else {
        console.error("[useGameContract] refreshGameState failed:", e);
        setMessage("Failed to refresh game state: " + errorMessage);
      }
    } finally {
      isRefreshingRef.current = false;
      setIsRefreshing(false);
    }
  }, [ethersReadonlyProvider, ethersSigner, sameChain, sameSigner]);

  useEffect(() => {
    if (isDeployed && ethersSigner) {
      refreshGameState();
    }
  }, [refreshGameState, isDeployed, ethersSigner]);

  const startNewGame = useCallback(async () => {
    if (isStartingRef.current || !gameContract.address || !ethersSigner) {
      return;
    }

    const thisChainId = chainId;
    const thisContractAddress = gameContract.address;
    const thisEthersSigner = ethersSigner;

    isStartingRef.current = true;
    setIsStarting(true);
    setMessage("Starting new game...");

    try {
      const contract = new ethers.Contract(
        thisContractAddress,
        gameContract.abi,
        thisEthersSigner
      );

      const tx = await contract.startNewGame();
      setMessage(`Transaction submitted: ${tx.hash}`);

      await tx.wait();

      if (
        sameChain.current(thisChainId) &&
        thisContractAddress === gameContractRef.current?.address &&
        sameSigner.current(thisEthersSigner)
      ) {
        setMessage("Game started successfully!");
        await refreshGameState();
      }
    } catch (e: unknown) {
      const errorMessage =
        e instanceof Error ? e.message : String(e);
      setMessage(`Failed to start game: ${errorMessage}`);
    } finally {
      isStartingRef.current = false;
      setIsStarting(false);
    }
  }, [gameContract.address, ethersSigner, chainId, refreshGameState, sameChain, sameSigner]);

  const move = useCallback(
    async (targetX: number, targetY: number) => {
      if (
        isMovingRef.current ||
        !gameContract.address ||
        !ethersSigner ||
        !instance
      ) {
        return;
      }

      const thisChainId = chainId;
      const thisContractAddress = gameContract.address;
      const thisEthersSigner = ethersSigner;

      isMovingRef.current = true;
      setIsMoving(true);
      setMessage(`Moving to (${targetX}, ${targetY})...`);

      try {
        const contract = new ethers.Contract(
          thisContractAddress,
          gameContract.abi,
          thisEthersSigner
        );

        const tx = await contract.move(targetX, targetY);
        setMessage(`Transaction submitted: ${tx.hash}`);

        const receipt = await tx.wait();

        if (
          sameChain.current(thisChainId) &&
          thisContractAddress === gameContractRef.current?.address &&
          sameSigner.current(thisEthersSigner)
        ) {
          const logs = receipt?.logs || [];
          const iface = new ethers.Interface(gameContract.abi);
          
          let gameWon = false;
          let gameOver = false;
          
          for (const log of logs) {
            try {
              const parsed = iface.parseLog({
                topics: log.topics as string[],
                data: log.data,
              });
              
              if (parsed?.name === "GameWon") {
                gameWon = true;
                setGameWon(true);
                // Message will be set, but modal will also show
              } else if (parsed?.name === "GameOver") {
                gameOver = true;
                setMessage("Game over! Health depleted. 💀");
              }
            } catch {
              // Ignore parsing errors
            }
          }

          // If health will change (mine or medkit detected), set flag BEFORE refreshGameState
          // to prevent automatic decryption from updating UI before signature
          let willNeedManualDecryption = false;
          
          // Refresh game state first to get updated healthHandle
          await refreshGameState();

          // If game ended (won or over), submit encrypted game record
          if ((gameWon || gameOver) && instance) {
            // Wait for health decryption to complete, then submit game record
            setTimeout(async () => {
              try {
                // CRITICAL: Read steps and healthHandle directly from contract, not from state
                // State might not be updated yet when setTimeout executes
                const userAddress = await thisEthersSigner.getAddress();
                const playerData = await contract.players(userAddress);
                const contractSteps = Number(playerData.steps);
                const contractHealthHandle = await contract.getHealth();
                
                console.log(`[useGameContract] Preparing to submit game record: gameWon=${gameWon}, contractSteps=${contractSteps}, contractHealthHandle=${contractHealthHandle}`);
                console.log(`[useGameContract] State values: steps=${steps}, healthHandle=${healthHandle}, clearHealth=${clearHealth}`);
                
                if (contractSteps > 0 && contractHealthHandle && contractHealthHandle !== ethers.ZeroHash) {
                  const userAddress = await thisEthersSigner.getAddress();
                  
                  // CRITICAL: Ensure we have the decrypted health value before submitting
                  // If clearHealth is undefined or we're waiting for decryption, decrypt it first
                  let healthValueToEncrypt: number | undefined = clearHealth !== undefined ? Number(clearHealth) : undefined;
                  
                  // Wait for decryption if it's in progress
                  if (isWaitingForHealthDecryptionRef.current) {
                    console.log(`[useGameContract] Waiting for health decryption to complete...`);
                    // Wait up to 10 seconds for decryption
                    for (let i = 0; i < 20; i++) {
                      await new Promise(resolve => setTimeout(resolve, 500));
                      if (!isWaitingForHealthDecryptionRef.current && clearHealth !== undefined) {
                        healthValueToEncrypt = Number(clearHealth);
                        break;
                      }
                    }
                  }
                  
                  // If we still don't have a health value, decrypt it now
                  if (healthValueToEncrypt === undefined) {
                    console.log(`[useGameContract] Health value not available (clearHealth=${clearHealth}), decrypting now...`);
                    try {
                      // Get decryption signature
                      const healthSig = await FhevmDecryptionSignature.loadOrSign(
                        instance,
                        [thisContractAddress],
                        thisEthersSigner,
                        fhevmDecryptionSignatureStorage,
                        undefined,
                        true // forceNewSignature for game record submission
                      );
                      
                      if (healthSig) {
                        // Decrypt the current health handle (queued to avoid
                        // concurrent userDecrypt calls)
                        const healthDecrypted = await enqueueUserDecrypt(() =>
                          instance.userDecrypt(
                            [
                              {
                                handle: contractHealthHandle,
                                contractAddress: thisContractAddress,
                              },
                            ],
                            healthSig.privateKey,
                            healthSig.publicKey,
                            healthSig.signature,
                            healthSig.contractAddresses,
                            healthSig.userAddress,
                            healthSig.startTimestamp,
                            healthSig.durationDays
                          )
                        );

                        const decryptedHealth = (healthDecrypted as Record<string, bigint | boolean | string>)[contractHealthHandle];
                        healthValueToEncrypt = Number(decryptedHealth);
                        console.log(`[useGameContract] Decrypted health for record submission: ${healthValueToEncrypt}/100`);
                      } else {
                        console.warn(`[useGameContract] Failed to get decryption signature, cannot decrypt health`);
                        healthValueToEncrypt = 0; // Fallback to 0 if signature fails
                      }
                    } catch (e) {
                      console.error(`[useGameContract] Failed to decrypt health for record submission:`, e);
                      healthValueToEncrypt = 0; // Fallback to 0 if decryption fails
                    }
                  }
                  
                  // Ensure we have a valid number (should not be undefined at this point)
                  if (healthValueToEncrypt === undefined) {
                    console.error(`[useGameContract] Health value is still undefined after all attempts, using 0`);
                    healthValueToEncrypt = 0;
                  }
                  
                  console.log(`[useGameContract] Submitting game record with health=${healthValueToEncrypt}, steps=${contractSteps}`);
                  
                  // Encrypt health value
                  const healthInput = instance.createEncryptedInput(
                    thisContractAddress,
                    userAddress
                  );
                  healthInput.add32(healthValueToEncrypt);
                  const encryptedHealthData = await healthInput.encrypt();
                  
                  // Encrypt steps
                  const stepsInput = instance.createEncryptedInput(
                    thisContractAddress,
                    userAddress
                  );
                  stepsInput.add32(contractSteps);
                  const encryptedStepsData = await stepsInput.encrypt();
                  
                  // Get result: 1 = Won, 0 = Lost
                  const result = gameWon ? 1 : 0;
                  
                  // Submit encrypted record to contract
                  const submitTx = await contract.submitGameRecord(
                    encryptedHealthData.handles[0],
                    encryptedHealthData.inputProof,
                    encryptedStepsData.handles[0],
                    encryptedStepsData.inputProof,
                    result
                  );
                  
                  console.log(`[useGameContract] Game record submitted: ${submitTx.hash}`);
                  await submitTx.wait();
                  console.log(`[useGameContract] Game record confirmed: health=${healthValueToEncrypt}, steps=${contractSteps}, result=${result}`);
                } else {
                  console.warn(`[useGameContract] Cannot submit game record: contractSteps=${contractSteps}, contractHealthHandle=${contractHealthHandle}`);
                }
              } catch (e) {
                console.error("[useGameContract] Failed to submit game record:", e);
                // Show error in console but don't interrupt user experience
              }
            }, 1000); // Wait longer to ensure decryption completes
          }

          // Decrypt cell value to show what was stepped on
          if (!gameWon && !gameOver && instance) {
            try {
              const mapCellHandle = await contract.getMapCell(targetX, targetY);
              
              if (mapCellHandle && mapCellHandle !== ethers.ZeroHash) {
                // FIRST: Set flag BEFORE decrypting cell to prevent auto-decryption of health
                // We'll determine if it's a mine/medkit and set the flag accordingly
                
                const sig = await FhevmDecryptionSignature.loadOrSign(
                  instance,
                  [thisContractAddress],
                  thisEthersSigner,
                  fhevmDecryptionSignatureStorage
                );

                if (sig) {
                  const decrypted = await enqueueUserDecrypt(() =>
                    instance.userDecrypt(
                      [
                        {
                          handle: mapCellHandle,
                          contractAddress: thisContractAddress,
                        },
                      ],
                      sig.privateKey,
                      sig.publicKey,
                      sig.signature,
                      sig.contractAddresses,
                      sig.userAddress,
                      sig.startTimestamp,
                      sig.durationDays
                    )
                  );

                  const cellValue = (decrypted as Record<string, bigint | boolean | string>)[mapCellHandle];
                  const cellType = Number(cellValue);
                  
                  console.log(`[DEBUG] Cell (${targetX}, ${targetY}) type: ${cellType} (0=safe, 1=mine, 2=medkit)`);
                  
                  // If health will change (mine or medkit), set flag IMMEDIATELY to prevent auto-decryption
                  if (cellType === 1 || cellType === 2) {
                    // CRITICAL: Set flag IMMEDIATELY before any health update
                    // This prevents the useEffect from auto-decrypting health
                    isWaitingForHealthDecryptionRef.current = true;
                    console.log(`[useGameContract] Set isWaitingForHealthDecryptionRef to true (cellType=${cellType})`);
                    
                    // Now refresh game state again to get the updated healthHandle
                    // But the flag will prevent auto-decryption
                    await refreshGameState();
                    
                    // Set initial message asking user to sign (DO NOT update UI yet)
                    if (cellType === 1) {
                      setMessage(`💥 Stepped on a MINE at (${targetX}, ${targetY})! Please sign to decrypt your health...`);
                    } else if (cellType === 2) {
                      setMessage(`💚 Found a MEDKIT at (${targetX}, ${targetY})! Please sign to decrypt your health...`);
                    }
                    
                    // Now get the updated healthHandle and trigger signature
                    // No need to wait, we already called refreshGameState above
                    try {
                      // Get the current healthHandle (should already be updated from refreshGameState)
                      // But we need to wait a bit for the state to update
                      await new Promise(resolve => setTimeout(resolve, 100));
                      const currentHealthHandle = healthHandle || await contract.getHealth();
                      if (currentHealthHandle && currentHealthHandle !== ethers.ZeroHash) {
                        // STEP 1: Force new signature FIRST - this will BLOCK and wait for user to sign in wallet
                        // The await here ensures we wait for deadbeef signature to complete before proceeding
                        console.log(`[useGameContract] Requesting deadbeef signature for health decryption...`);
                        console.log(`[useGameContract] isWaitingForHealthDecryptionRef.current = ${isWaitingForHealthDecryptionRef.current}`);
                        const healthSig = await FhevmDecryptionSignature.loadOrSign(
                          instance,
                          [thisContractAddress],
                          thisEthersSigner,
                          fhevmDecryptionSignatureStorage,
                          undefined, // keyPair
                          true // forceNewSignature - always create new signature (triggers wallet popup)
                        );
                        
                        // STEP 2: Only AFTER signature is complete, proceed with decryption
                        if (healthSig) {
                          console.log(`[useGameContract] Deadbeef signature completed, now decrypting health...`);
                          
                          // Get the latest healthHandle (it might have changed during signature)
                          const latestHealthHandle = await contract.getHealth();
                          
                          // Decrypt the health (queued to avoid concurrent userDecrypt calls)
                          const healthDecrypted = await enqueueUserDecrypt(() =>
                            instance.userDecrypt(
                              [
                                {
                                  handle: latestHealthHandle,
                                  contractAddress: thisContractAddress,
                                },
                              ],
                              healthSig.privateKey,
                              healthSig.publicKey,
                              healthSig.signature,
                              healthSig.contractAddresses,
                              healthSig.userAddress,
                              healthSig.startTimestamp,
                              healthSig.durationDays
                            )
                          );
                          
                          const newHealth = (healthDecrypted as Record<string, bigint | boolean | string>)[latestHealthHandle];
                          const healthNum = Number(newHealth);
                          
                          // STEP 3: Only NOW update UI - after signature AND decryption are complete
                          if (
                            sameChain.current(thisChainId) &&
                            thisContractAddress === gameContractRef.current?.address &&
                            sameSigner.current(thisEthersSigner)
                          ) {
                            // Clear the waiting flag BEFORE updating UI
                            isWaitingForHealthDecryptionRef.current = false;
                            
                            // Update health value in UI - THIS IS THE FIRST TIME UI IS UPDATED
                            setClearHealth(newHealth as bigint);
                            
                            // Update message with final health value
                            if (cellType === 1) {
                              setMessage(`💥 Stepped on a MINE at (${targetX}, ${targetY})! Health decreased by 20. Current health: ${healthNum}/100`);
                            } else if (cellType === 2) {
                              setMessage(`💚 Found a MEDKIT at (${targetX}, ${targetY})! Health restored by 30. Current health: ${healthNum}/100`);
                            }
                            
                            console.log(`[useGameContract] UI updated AFTER signature: health=${healthNum}/100`);
                          }
                        } else {
                          // Signature was rejected or failed
                          console.log(`[useGameContract] Deadbeef signature was rejected or failed`);
                          isWaitingForHealthDecryptionRef.current = false;
                          if (cellType === 1) {
                            setMessage(`💥 Stepped on a MINE at (${targetX}, ${targetY})! Signature cancelled.`);
                          } else if (cellType === 2) {
                            setMessage(`💚 Found a MEDKIT at (${targetX}, ${targetY})! Signature cancelled.`);
                          }
                        }
                      } else {
                        isWaitingForHealthDecryptionRef.current = false;
                        console.log(`[useGameContract] No health handle available, cleared waiting flag`);
                      }
                    } catch (e) {
                      console.error("[useGameContract] Failed to decrypt updated health:", e);
                      isWaitingForHealthDecryptionRef.current = false;
                      const errorMsg = e instanceof Error ? e.message : String(e);
                      if (cellType === 1) {
                        setMessage(`💥 Stepped on a MINE at (${targetX}, ${targetY})! Failed to decrypt health: ${errorMsg}`);
                      } else if (cellType === 2) {
                        setMessage(`💚 Found a MEDKIT at (${targetX}, ${targetY})! Failed to decrypt health: ${errorMsg}`);
                      }
                    }
                  } else {
                    // Safe cell - just show message
                    setMessage(`✓ Safe passage to (${targetX}, ${targetY})`);
                  }
                }
              }
            } catch (e) {
              console.error("Failed to decrypt cell value:", e);
              setMessage(`Moved to (${targetX}, ${targetY})`);
            }
          }
        }
      } catch (e: unknown) {
        const errorMessage = e instanceof Error ? e.message : String(e);
        setMessage(`Move failed: ${errorMessage}`);
      } finally {
        isMovingRef.current = false;
        setIsMoving(false);
      }
    },
    [
      gameContract.address,
      gameContract.abi,
      ethersSigner,
      instance,
      chainId,
      refreshGameState,
      fhevmDecryptionSignatureStorage,
      sameChain,
      sameSigner,
    ]
  );

  const scan = useCallback(async () => {
    if (
      isScanningRef.current ||
      !gameContract.address ||
      !ethersSigner ||
      !instance
    ) {
      return;
    }

    const thisChainId = chainId;
    const thisContractAddress = gameContract.address;
    const thisEthersSigner = ethersSigner;

    isScanningRef.current = true;
    setIsScanning(true);
    setMessage("Scanning surrounding cells...");

    try {
      const contract = new ethers.Contract(
        thisContractAddress,
        gameContract.abi,
        thisEthersSigner
      );

      const tx = await contract.scan();
      setMessage(`Transaction submitted: ${tx.hash}`);

      const receipt = await tx.wait();

      if (
        sameChain.current(thisChainId) &&
        thisContractAddress === gameContractRef.current?.address &&
        sameSigner.current(thisEthersSigner)
      ) {
        const logs = receipt?.logs || [];
        const iface = new ethers.Interface(gameContract.abi);

        for (const log of logs) {
          try {
            const parsed = iface.parseLog({
              topics: log.topics as string[],
              data: log.data,
            });

            if (parsed?.name === "CellScanned") {
              const dangerCountHandle = parsed.args.dangerCount as string;
              const scanX = Number(parsed.args.x);
              const scanY = Number(parsed.args.y);
              
              setScanResultHandle(dangerCountHandle);
              setMessage(`Scan completed at (${scanX}, ${scanY}). Decrypting result...`);

              const sig = await FhevmDecryptionSignature.loadOrSign(
                instance,
                [thisContractAddress],
                thisEthersSigner,
                fhevmDecryptionSignatureStorage
              );

              if (sig) {
                const decrypted = await enqueueUserDecrypt(() =>
                  instance.userDecrypt(
                    [
                      {
                        handle: dangerCountHandle,
                        contractAddress: thisContractAddress,
                      },
                    ],
                    sig.privateKey,
                    sig.publicKey,
                    sig.signature,
                    sig.contractAddresses,
                    sig.userAddress,
                    sig.startTimestamp,
                    sig.durationDays
                  )
                );

                const dangerCount = (decrypted as Record<string, bigint | boolean | string>)[dangerCountHandle];
                const count = Number(dangerCount);
                
                setClearScanResult(dangerCount as bigint);
                
                // Debug: Show which cells were scanned
                const surroundingCells = [
                  [-1, -1], [-1, 0], [-1, 1],
                  [0, -1],           [0, 1],
                  [1, -1],  [1, 0],  [1, 1]
                ];
                
                console.log(`[DEBUG] Scan at (${scanX}, ${scanY}) found ${count} mine(s) in 8 surrounding cells:`);
                surroundingCells.forEach(([dx, dy]) => {
                  const x = scanX + dx;
                  const y = scanY + dy;
                  if (x >= 0 && x < 10 && y >= 0 && y < 10) {
                    console.log(`  - Cell (${x}, ${y}) was checked`);
                  }
                });
                
                setMessage(
                  `⚠️ Sensors detect ${count} mine(s) in the 8 surrounding cells.`
                );
              }
            }
          } catch {
            // Ignore parsing errors
          }
        }
      }
    } catch (e: unknown) {
      const errorMessage = e instanceof Error ? e.message : String(e);
      setMessage(`Scan failed: ${errorMessage}`);
    } finally {
      isScanningRef.current = false;
      setIsScanning(false);
    }
  }, [
    gameContract.address,
    gameContract.abi,
    ethersSigner,
    instance,
    chainId,
    fhevmDecryptionSignatureStorage,
    sameChain,
    sameSigner,
  ]);

  const decryptHealth = useCallback(async () => {
    if (
      isDecryptingRef.current ||
      !healthHandle ||
      !gameContract.address ||
      !ethersSigner ||
      !instance ||
      healthHandle === ethers.ZeroHash
    ) {
      return;
    }
    
    // Allow re-decryption if healthHandle exists (it may have changed)
    // We'll always decrypt the current healthHandle, even if clearHealth is already set

    const thisChainId = chainId;
    const thisContractAddress = gameContract.address;
    const thisEthersSigner = ethersSigner;
    const thisHealthHandle = healthHandle;

    isDecryptingRef.current = true;
    setIsDecrypting(true);
    // Don't overwrite important messages like "Stepped on MINE" or "Found MEDKIT"
    // We'll decrypt silently in the background

    try {
      const sig = await FhevmDecryptionSignature.loadOrSign(
        instance,
        [thisContractAddress],
        thisEthersSigner,
        fhevmDecryptionSignatureStorage
      );

      if (!sig) {
        // Don't overwrite important messages
        if (!message || message.includes("Transaction submitted")) {
          setMessage("Failed to get decryption signature");
        }
        return;
      }

      if (
        !sameChain.current(thisChainId) ||
        thisContractAddress !== gameContractRef.current?.address ||
        !sameSigner.current(thisEthersSigner)
      ) {
        // Don't overwrite important messages
        if (!message || message.includes("Transaction submitted")) {
          setMessage("State changed, ignoring decryption");
        }
        return;
      }

      const decrypted = await enqueueUserDecrypt(() =>
        instance.userDecrypt(
          [
            {
              handle: thisHealthHandle,
              contractAddress: thisContractAddress,
            },
          ],
          sig.privateKey,
          sig.publicKey,
          sig.signature,
          sig.contractAddresses,
          sig.userAddress,
          sig.startTimestamp,
          sig.durationDays
        )
      );

      if (
        sameChain.current(thisChainId) &&
        thisContractAddress === gameContractRef.current?.address &&
        sameSigner.current(thisEthersSigner)
      ) {
        const health = (decrypted as Record<string, bigint | boolean | string>)[thisHealthHandle];
        const healthNum = Number(health);
        setClearHealth(health as bigint);
        
        // Don't overwrite move messages with health message
        // Only log to console for debugging
        console.log(`[DEBUG] Health decrypted: ${healthNum}/100`);
      }
    } catch (e: unknown) {
      const errorMessage = e instanceof Error ? e.message : String(e);
      // Only show error if no important message is displayed
      if (!message || message.includes("Transaction submitted")) {
        setMessage(`Decryption failed: ${errorMessage}`);
      } else {
        console.error("[useGameContract] Health decryption failed:", e);
      }
    } finally {
      isDecryptingRef.current = false;
      setIsDecrypting(false);
    }
  }, [
    healthHandle,
    clearHealth,
    gameContract.address,
    ethersSigner,
    instance,
    chainId,
    fhevmDecryptionSignatureStorage,
    sameChain,
    sameSigner,
  ]);

  useEffect(() => {
    // Decrypt health whenever healthHandle changes
    // BUT: Skip automatic decryption if we're waiting for manual decryption (mine/medkit case)
    if (
      healthHandle && 
      healthHandle !== ethers.ZeroHash && 
      instance && 
      ethersSigner &&
      !isWaitingForHealthDecryptionRef.current // Don't auto-decrypt if we're manually handling decryption
    ) {
      // Always decrypt, even if clearHealth is already set, because health may have changed
      decryptHealth();
    }
  }, [healthHandle, instance, ethersSigner, decryptHealth]);

  return {
    contractAddress: gameContract.address,
    isDeployed,
    position,
    healthHandle,
    clearHealth,
    status,
    steps,
    scanResultHandle,
    clearScanResult,
    gameWon,
    isRefreshing,
    isStarting,
    isMoving,
    isScanning,
    isDecrypting,
    message,
    startNewGame,
    move,
    scan,
    decryptHealth,
    refreshGameState,
  };
};
