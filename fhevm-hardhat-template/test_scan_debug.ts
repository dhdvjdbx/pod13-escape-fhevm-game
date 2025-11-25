import { expect } from "chai";
import { ethers } from "hardhat";
import { Contract } from "ethers";
import { HardhatEthersSigner } from "@nomicfoundation/hardhat-ethers/signers";
import { createFhevmInstance } from "./test/fhevm-setup";

describe("Scan Debug Test", function () {
  let pod13EscapeContract: Contract;
  let pod13EscapeContractAddress: string;
  let signers: HardhatEthersSigner[];
  let fhevm: any;

  before(async function () {
    signers = await ethers.getSigners();
    const { instance, contractAddress } = await createFhevmInstance();
    fhevm = instance;
    pod13EscapeContractAddress = contractAddress;
    pod13EscapeContract = await ethers.getContractAt("Pod13Escape", contractAddress);
  });

  it("should verify scan accuracy", async function () {
    // Start game
    await pod13EscapeContract.connect(signers[0]).startNewGame();
    
    // Move to (6, 4)
    // We need to move step by step from (0,0) to (6,4)
    // For testing, let's just check if scan works at start position
    
    // Scan at start position (0, 0)
    const scanTx = await pod13EscapeContract.connect(signers[0]).scan();
    await scanTx.wait();
    
    // Get scan result from event
    const filter = pod13EscapeContract.filters.CellScanned(signers[0].address);
    const events = await pod13EscapeContract.queryFilter(filter, -1);
    const latestEvent = events[events.length - 1];
    const dangerCountHandle = latestEvent.args.dangerCount;
    
    // Decrypt the result
    const FhevmType = await import("@fhevm/mock-utils");
    const clearCount = await fhevm.userDecryptEuint(
      FhevmType.FhevmType.euint32,
      dangerCountHandle,
      pod13EscapeContractAddress,
      signers[0]
    );
    
    console.log("Scan result (decrypted):", clearCount);
    
    // Now manually check surrounding cells
    const surroundingCells = [
      [-1, -1], [-1, 0], [-1, 1],
      [0, -1],           [0, 1],
      [1, -1],  [1, 0],  [1, 1]
    ];
    
    let actualMineCount = 0;
    for (const [dx, dy] of surroundingCells) {
      const x = 0 + dx;
      const y = 0 + dy;
      
      if (x >= 0 && x < 10 && y >= 0 && y < 10) {
        const cellValue = await pod13EscapeContract.getMapCell(x, y);
        const clearValue = await fhevm.userDecryptEuint(
          FhevmType.FhevmType.euint32,
          cellValue,
          pod13EscapeContractAddress,
          signers[0]
        );
        
        if (clearValue === 1) {
          actualMineCount++;
          console.log(`Found mine at (${x}, ${y})`);
        }
      }
    }
    
    console.log("Actual mine count:", actualMineCount);
    console.log("Scan reported:", clearCount);
    
    expect(Number(clearCount)).to.eq(actualMineCount);
  });
});
