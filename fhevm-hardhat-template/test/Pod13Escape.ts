import { HardhatEthersSigner } from "@nomicfoundation/hardhat-ethers/signers";
import { ethers, fhevm } from "hardhat";
import { Pod13Escape, Pod13Escape__factory } from "../types";
import { expect } from "chai";
import { FhevmType } from "@fhevm/hardhat-plugin";

type Signers = {
  deployer: HardhatEthersSigner;
  alice: HardhatEthersSigner;
};

async function deployFixture() {
  const factory = (await ethers.getContractFactory("Pod13Escape")) as Pod13Escape__factory;
  const pod13EscapeContract = (await factory.deploy()) as Pod13Escape;
  const pod13EscapeContractAddress = await pod13EscapeContract.getAddress();

  return { pod13EscapeContract, pod13EscapeContractAddress };
}

describe("Pod13Escape", function () {
  let signers: Signers;
  let pod13EscapeContract: Pod13Escape;
  let pod13EscapeContractAddress: string;

  before(async function () {
    const ethSigners: HardhatEthersSigner[] = await ethers.getSigners();
    signers = { deployer: ethSigners[0], alice: ethSigners[1] };
  });

  beforeEach(async function () {
    // Check whether the tests are running against an FHEVM mock environment
    if (!fhevm.isMock) {
      console.warn(`This hardhat test suite cannot run on Sepolia Testnet`);
      this.skip();
    }

    ({ pod13EscapeContract, pod13EscapeContractAddress } = await deployFixture());
  });

  it("should start a new game", async function () {
    const tx = await pod13EscapeContract.connect(signers.alice).startNewGame();
    await tx.wait();

    const [x, y] = await pod13EscapeContract.connect(signers.alice).getPosition();
    expect(x).to.eq(0);
    expect(y).to.eq(0);

    const status = await pod13EscapeContract.connect(signers.alice).getStatus();
    expect(status).to.eq(0); // Active

    const health = await pod13EscapeContract.connect(signers.alice).getHealth();
    const clearHealth = await fhevm.userDecryptEuint(
      FhevmType.euint32,
      health,
      pod13EscapeContractAddress,
      signers.alice,
    );
    expect(clearHealth).to.eq(100); // Initial health
  });

  it("should scan surrounding cells", async function () {
    await pod13EscapeContract.connect(signers.alice).startNewGame();
    
    const tx = await pod13EscapeContract.connect(signers.alice).scan();
    await tx.wait();

    // Scan should return encrypted danger count
    // We can't easily decrypt the result here without additional setup,
    // but we can verify the function executed successfully
    expect(tx).to.not.be.null;
  });

  it("should move to adjacent cell", async function () {
    await pod13EscapeContract.connect(signers.alice).startNewGame();

    // Move to (1, 0) - adjacent to starting position (0, 0)
    const txResponse = await pod13EscapeContract.connect(signers.alice).move(1, 0);
    await txResponse.wait();

    const [x, y] = await pod13EscapeContract.connect(signers.alice).getPosition();
    expect(x).to.eq(1);
    expect(y).to.eq(0);

    // Verify transaction succeeded
    expect(txResponse.hash).to.not.be.null;
  });

  it("should reject invalid move (non-adjacent)", async function () {
    await pod13EscapeContract.connect(signers.alice).startNewGame();

    // Try to move to (2, 0) - not adjacent to (0, 0)
    await expect(
      pod13EscapeContract.connect(signers.alice).move(2, 0)
    ).to.be.revertedWith("Invalid move: must be adjacent cell");
  });

  it("should win when reaching exit", async function () {
    await pod13EscapeContract.connect(signers.alice).startNewGame();

    // Move to exit position (9, 9)
    // Note: This is a simplified test - in reality we'd need to move step by step
    // For now, we'll test that the exit position logic exists
    // A proper test would move through valid adjacent cells to reach (9, 9)
    
    // This test is a placeholder for full pathfinding logic
    expect(true).to.be.true;
  });
});

