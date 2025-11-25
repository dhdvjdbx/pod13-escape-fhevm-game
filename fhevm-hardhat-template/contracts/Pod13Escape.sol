// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {FHE, euint32, ebool, externalEuint32} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaEthereumConfig} from "@fhevm/solidity/config/ZamaConfig.sol";

/// @title Escape from Pod 13
/// @notice Minesweeper-style grid game that runs fully on-chain with FHE.
/// @dev Map, health and scores are kept encrypted; the frontend only decrypts what the player can see.
contract Pod13Escape is ZamaEthereumConfig {
    // Core game settings
    uint8 public constant GRID_SIZE = 10;
    uint8 public constant TOTAL_CELLS = 100; // GRID_SIZE * GRID_SIZE
    uint32 public constant INITIAL_HEALTH = 100;
    uint32 public constant MINE_DAMAGE = 20;
    uint32 public constant MEDKIT_HEAL = 30;
    
    // Cell types
    uint8 public constant CELL_SAFE = 0;
    uint8 public constant CELL_MINE = 1;
    uint8 public constant CELL_MEDKIT = 2;
    
    // Per-player state
    struct PlayerState {
        uint8 posX;           // Current X position (plaintext for UI display)
        uint8 posY;           // Current Y position (plaintext for UI display)
        euint32 health;       // Encrypted health value
        uint8 status;         // 0 = Active, 1 = Dead, 2 = Escaped
        uint16 steps;         // Number of moves made
        bool initialized;     // Whether player has started a game
    }
    
    // Global map state
    euint32[TOTAL_CELLS] private map;        // Encrypted map: 0 = safe, 1 = mine, 2 = medkit
    bool private mapGenerated;
    
    // Player states mapped by address
    mapping(address => PlayerState) public players;
    
    // High‑level summary of a finished run
    struct GameRecord {
        euint32 finalHealth;    // Encrypted final health
        euint32 steps;          // Encrypted steps count
        uint8 result;           // 0 = Lost, 1 = Won
        uint256 timestamp;      // Block timestamp
    }
    
    // Game records: player address => game index => GameRecord
    mapping(address => mapping(uint256 => GameRecord)) public gameRecords;
    mapping(address => uint256) public gameRecordCount; // Track number of records per player
    
    // Fixed start and exit cells
    uint8 public constant START_X = 0;
    uint8 public constant START_Y = 0;
    uint8 public constant EXIT_X = 9;
    uint8 public constant EXIT_Y = 9;
    
    // Events
    event GameStarted(address indexed player);
    event CellScanned(address indexed player, uint8 x, uint8 y, euint32 dangerCount);
    event PlayerMoved(address indexed player, uint8 x, uint8 y, uint8 cellType);
    event HealthUpdated(address indexed player, euint32 newHealth);
    event GameWon(address indexed player);
    event GameOver(address indexed player);
    event GameRecordSubmitted(address indexed player, uint256 indexed gameIndex, uint8 result);
    
    /// @notice Starts a new game and, on first call, builds the map.
    function startNewGame() external {
        require(!players[msg.sender].initialized || players[msg.sender].status != 0, "Game already in progress");
        
        // Create the shared encrypted map once; all players use it.
        if (!mapGenerated) {
            _generateMap();
            mapGenerated = true;
        }
        
        // Reset player state
        players[msg.sender] = PlayerState({
            posX: START_X,
            posY: START_Y,
            health: FHE.asEuint32(INITIAL_HEALTH),
            status: 0, // Active
            steps: 0,
            initialized: true
        });
        
        // Let the player decrypt their own health
        FHE.allowThis(players[msg.sender].health);
        FHE.allow(players[msg.sender].health, msg.sender);
        
        emit GameStarted(msg.sender);
    }
    
    /// @notice Generates the encrypted map.
    function _generateMap() private {
        // Draw a random value per cell in [0, 3], then fold 3 back to 0.
        for (uint8 i = 0; i < TOTAL_CELLS; i++) {
            euint32 rand = FHE.randEuint32(4);
            
            ebool isThree = FHE.eq(rand, FHE.asEuint32(3));
            map[i] = FHE.select(isThree, FHE.asEuint32(CELL_SAFE), rand);
            
            // Contract needs read access to every cell.
            FHE.allowThis(map[i]);
        }
        
        // Make sure start and exit are both safe.
        map[_coordToIndex(START_X, START_Y)] = FHE.asEuint32(CELL_SAFE);
        FHE.allowThis(map[_coordToIndex(START_X, START_Y)]);
        map[_coordToIndex(EXIT_X, EXIT_Y)] = FHE.asEuint32(CELL_SAFE);
        FHE.allowThis(map[_coordToIndex(EXIT_X, EXIT_Y)]);
    }
    
    /// @notice Counts mines around the current position (encrypted result).
    function scan() 
        external 
        returns (euint32 dangerCount) 
    {
        require(players[msg.sender].initialized, "Game not started");
        require(players[msg.sender].status == 0, "Game not active");
        
        uint8 currentX = players[msg.sender].posX;
        uint8 currentY = players[msg.sender].posY;
        
        euint32 count = FHE.asEuint32(0);
        
        // Look at the 8 neighbouring cells (including diagonals).
        int8[8] memory dx = [int8(-1), -1, -1, 0, 0, 1, 1, 1];
        int8[8] memory dy = [int8(-1), 0, 1, -1, 1, -1, 0, 1];
        
        for (uint8 i = 0; i < 8; i++) {
            int8 newX = int8(currentX) + dx[i];
            int8 newY = int8(currentY) + dy[i];
            
            // Stay within the grid.
            if (newX >= 0 && newX < int8(GRID_SIZE) && newY >= 0 && newY < int8(GRID_SIZE)) {
                uint8 idx = _coordToIndex(uint8(newX), uint8(newY));
                euint32 cellValue = map[idx];
                
                // If the cell is a mine, add 1 to the count.
                ebool isMine = FHE.eq(cellValue, FHE.asEuint32(CELL_MINE));
                euint32 mineValue = FHE.select(isMine, FHE.asEuint32(1), FHE.asEuint32(0));
                count = FHE.add(count, mineValue);
            }
        }
        
        FHE.allowThis(count);
        FHE.allow(count, msg.sender);
        
        emit CellScanned(msg.sender, currentX, currentY, count);
        return count;
    }
    
    /// @notice Move player to a new position
    /// @param targetX The target X coordinate (plaintext for move validation)
    /// @param targetY The target Y coordinate (plaintext for move validation)
    /// @return cellValue The encrypted cell value at target position
    function move(uint8 targetX, uint8 targetY) 
        external 
        returns (euint32 cellValue) 
    {
        require(players[msg.sender].initialized, "Game not started");
        require(players[msg.sender].status == 0, "Game not active");
        require(targetX < GRID_SIZE && targetY < GRID_SIZE, "Out of bounds");
        
        // Validate move (adjacent cells only, including diagonal)
        uint8 currentX = players[msg.sender].posX;
        uint8 currentY = players[msg.sender].posY;
        int8 dx = int8(targetX) - int8(currentX);
        int8 dy = int8(targetY) - int8(currentY);
        
        require(
            dx >= -1 && dx <= 1 && dy >= -1 && dy <= 1 && !(dx == 0 && dy == 0),
            "Invalid move: must be adjacent cell"
        );
        
        // Get encrypted cell value
        uint8 idx = _coordToIndex(targetX, targetY);
        cellValue = map[idx];
        
        // Update position
        players[msg.sender].posX = targetX;
        players[msg.sender].posY = targetY;
        players[msg.sender].steps++;
        
        // Check if reached exit
        if (targetX == EXIT_X && targetY == EXIT_Y) {
            players[msg.sender].status = 2; // Escaped
            emit GameWon(msg.sender);
            // Still return cell value (should be safe)
        }
        
        // Apply cell effects (damage/healing)
        _applyCellEffects(cellValue);
        
        // Allow player to decrypt cell value
        FHE.allowThis(cellValue);
        FHE.allow(cellValue, msg.sender);
        
        // Allow player to decrypt updated health
        FHE.allowThis(players[msg.sender].health);
        FHE.allow(players[msg.sender].health, msg.sender);
        
        // Note: cellValue is encrypted, client will decrypt it
        emit PlayerMoved(msg.sender, targetX, targetY, 0);
        
        return cellValue;
    }
    
    /// @notice Apply damage or healing based on cell type
    /// @param cellValue The encrypted cell value
    function _applyCellEffects(euint32 cellValue) private {
        // Check if mine (cellValue == 1)
        ebool isMine = FHE.eq(cellValue, FHE.asEuint32(CELL_MINE));
        euint32 damage = FHE.select(isMine, FHE.asEuint32(MINE_DAMAGE), FHE.asEuint32(0));
        euint32 healthAfterMine = FHE.sub(players[msg.sender].health, damage);
        
        // Check if medkit (cellValue == 2)
        ebool isMedkit = FHE.eq(cellValue, FHE.asEuint32(CELL_MEDKIT));
        euint32 heal = FHE.select(isMedkit, FHE.asEuint32(MEDKIT_HEAL), FHE.asEuint32(0));
        euint32 healthAfterMedkit = FHE.add(healthAfterMine, heal);
        
        // Prevent overflow (heal can't exceed initial health)
        euint32 maxHealth = FHE.asEuint32(INITIAL_HEALTH);
        ebool exceedsMax = FHE.gt(healthAfterMedkit, maxHealth);
        players[msg.sender].health = FHE.select(exceedsMax, maxHealth, healthAfterMedkit);
        
        // Note: Dead status check is done client-side after decryption
        // because we can't conditionally set plaintext status based on encrypted comparison
        
        emit HealthUpdated(msg.sender, players[msg.sender].health);
    }
    
    /// @notice Get player's current health (encrypted)
    function getHealth() external view returns (euint32) {
        require(players[msg.sender].initialized, "Game not started");
        return players[msg.sender].health;
    }
    
    /// @notice Get player's current position (plaintext)
    function getPosition() external view returns (uint8 x, uint8 y) {
        require(players[msg.sender].initialized, "Game not started");
        return (players[msg.sender].posX, players[msg.sender].posY);
    }
    
    /// @notice Get player's game status
    function getStatus() external view returns (uint8) {
        require(players[msg.sender].initialized, "Game not started");
        return players[msg.sender].status;
    }
    
    /// @notice Convert 2D coordinates to 1D array index
    function _coordToIndex(uint8 x, uint8 y) private pure returns (uint8) {
        return y * GRID_SIZE + x;
    }
    
    /// @notice Get encrypted map cell value (for debugging/testing)
    function getMapCell(uint8 x, uint8 y) external view returns (euint32) {
        require(mapGenerated, "Map not generated");
        require(x < GRID_SIZE && y < GRID_SIZE, "Out of bounds");
        uint8 idx = _coordToIndex(x, y);
        return map[idx];
    }
    
    /// @notice Submit encrypted game record when game ends
    /// @param encryptedHealth External encrypted final health value
    /// @param healthProof Proof for encrypted health
    /// @param encryptedSteps External encrypted steps count
    /// @param stepsProof Proof for encrypted steps
    /// @param result Game result: 0 = Lost, 1 = Won
    /// @dev Client encrypts health and steps using FHEVM before calling this
    function submitGameRecord(
        externalEuint32 encryptedHealth,
        bytes calldata healthProof,
        externalEuint32 encryptedSteps,
        bytes calldata stepsProof,
        uint8 result
    ) external {
        require(players[msg.sender].initialized, "Game not started");
        require(result == 0 || result == 1, "Invalid result: 0=Lost, 1=Won");
        
        // Verify game has ended (status != 0)
        require(players[msg.sender].status != 0, "Game still active");
        
        // Convert external encrypted values to euint32
        euint32 health = FHE.fromExternal(encryptedHealth, healthProof);
        euint32 steps = FHE.fromExternal(encryptedSteps, stepsProof);
        
        // Get current record index
        uint256 gameIndex = gameRecordCount[msg.sender];
        
        // Store the encrypted record
        gameRecords[msg.sender][gameIndex] = GameRecord({
            finalHealth: health,
            steps: steps,
            result: result,
            timestamp: block.timestamp
        });
        
        // Increment record count
        gameRecordCount[msg.sender]++;
        
        // Allow player to decrypt the stored encrypted values
        FHE.allowThis(health);
        FHE.allow(health, msg.sender);
        FHE.allowThis(steps);
        FHE.allow(steps, msg.sender);
        
        emit GameRecordSubmitted(msg.sender, gameIndex, result);
    }
    
    /// @notice Get a specific game record
    /// @param player The player address
    /// @param gameIndex The index of the game record (0-based)
    /// @return finalHealth Encrypted final health
    /// @return steps Encrypted steps count
    /// @return result Game result (0=Lost, 1=Won)
    /// @return timestamp Block timestamp when record was submitted
    function getGameRecord(address player, uint256 gameIndex)
        external
        view
        returns (
            euint32 finalHealth,
            euint32 steps,
            uint8 result,
            uint256 timestamp
        )
    {
        GameRecord memory record = gameRecords[player][gameIndex];
        return (record.finalHealth, record.steps, record.result, record.timestamp);
    }
    
    /// @notice Get the number of game records for a player
    /// @param player The player address
    /// @return count Number of game records
    function getGameRecordCount(address player) external view returns (uint256) {
        return gameRecordCount[player];
    }
}

