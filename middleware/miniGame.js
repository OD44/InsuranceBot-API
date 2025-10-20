const GAME_CONFIG = {
  EASY: {
    grid: [
      ['LOSS', 1.64, 2.10, 2.68, 'LOSS', 4.40, 5.63, 7.21, 'BONUS'],
      [1.28, 1.64, 'LOSS', 2.68, 3.44, 4.40, 5.63, 'LOSS', 'BONUS'],
      [1.28, 'LOSS', 2.10, 'LOSS', 3.44, 'LOSS', 'LOSS', 7.21, 'BONUS']
    ],
    bonusGrid: [2.5, 'LOSS', 2.5], // Bonus multipliers with 2/3 win probability
    winProbability: 2/3,
    rows: 3,
    columns: 8,
    bonusColumnIndex: 8
  },
  MEDIUM: {
    grid: [
      ['LOSS', 2.07, 'LOSS', 4.30, 6.19, 'LOSS', 'LOSS', 'LOSS', 'BONUS'],
      [1.44, 'LOSS', 2.99, 'LOSS', 'LOSS', 8.19, 12.83, 18.49, 'BONUS']
    ],
    bonusGrid: [5, 'LOSS'], // Bonus multipliers with 1/2 win probability
    winProbability: 1/2,
    rows: 2,
    columns: 8,
    bonusColumnIndex: 8
  },
  HARD: {
    grid: [
      ['LOSS', 4.15, 8.96, 'LOSS', 41.78, 'LOSS', 'LOSS', 184.68, 'BONUS'],
      ['LOSS', 'LOSS', 'LOSS', 19.35, 'LOSS', 'LOSS', 194.79, 'LOSS', 'BONUS'],
      [1.92, 'LOSS', 'LOSS', 'LOSS', 'LOSS', 90.21, 'LOSS', 'LOSS', 'BONUS']
    ],
    bonusGrid: [10, 'LOSS', 'LOSS'], // Bonus multipliers with 1/3 win probability
    winProbability: 1/3,
    rows: 3,
    columns: 8,
    bonusColumnIndex: 8
  },
  EXTREME: {
    grid: [
      ['LOSS', 'LOSS', 56.62, 'LOSS', 'LOSS', 3206.18, 'LOSS', 47276.99, 'BONUS'],
      ['LOSS', 14.75, 'LOSS', 217.43, 'LOSS', 'LOSS', 'LOSS', 'LOSS', 'BONUS'],
      [3.84, 'LOSS', 'LOSS', 'LOSS', 'LOSS', 'LOSS', 12311.72, 'LOSS', 'BONUS'],
      ['LOSS', 'LOSS', 'LOSS', 'LOSS', 834.94, 'LOSS', 'LOSS', 'LOSS', 'BONUS']
    ],
    bonusGrid: [25, 'LOSS', 'LOSS', 'LOSS'], // Bonus multipliers with 1/4 win probability
    winProbability: 1/4,
    rows: 4,
    columns: 8,
    bonusColumnIndex: 8
  }
};

// Determine if a selection is a win or loss based on probability
function determineOutcome(winProbability) {
  if (winProbability < 0 || winProbability > 1) {
    throw new Error('Invalid probability value');
  }
  return Math.random() < winProbability;
}

// Get available columns for selection (excluding bonus column until final row)
function getAvailableColumns(difficulty, currentRow, totalRows) {
  const config = GAME_CONFIG[difficulty];
  const rowData = config.grid[currentRow];
  const available = [];
  
  for (let col = 0; col < rowData.length; col++) {
    // Only include bonus column if it's the final row selection
    if (col === config.bonusColumnIndex && currentRow < totalRows - 1) {
      continue;
    }
    
    available.push({
      column: col,
      value: rowData[col],
      isBonus: col === config.bonusColumnIndex
    });
  }
  
  return available;
}

// Get all possible columns for a row (including LOSS columns)
function getAllColumns(difficulty, row) {
  const grid = GAME_CONFIG[difficulty].grid;
  const columns = [];
  
  for (let col = 0; col < grid[row].length; col++) {
    columns.push({
      column: col,
      multiplier: grid[row][col]
    });
  }
  
  return columns;
}

// Check if a selection is a loss
function isLoss(difficulty, row, column) {
  if (!GAME_CONFIG[difficulty] || 
      row >= GAME_CONFIG[difficulty].rows || 
      column >= GAME_CONFIG[difficulty].grid[row].length) {
    throw new Error('Invalid game parameters');
  }
  return GAME_CONFIG[difficulty].grid[row][column] === 'LOSS';
}

// Calculate the new bet amount after a selection
function calculateNewBetAmount(currentBetAmount, multiplier) {
  const newAmount = currentBetAmount * multiplier;
  return parseFloat(newAmount.toFixed(2)); // Prevent floating point errors
}

// Apply bonus multiplier if player wins all rows
function applyBonusMultiplier(finalAmount, difficulty) {
  return parseFloat((finalAmount * GAME_CONFIG[difficulty].bonusMultiplier).toFixed(2));
}

// Validate game parameters
function validateGameParams(difficulty, betAmount) {
  if (!GAME_CONFIG[difficulty]) {
    throw new Error('Invalid difficulty level');
  }
}

// Process bonus round
function processBonusRound(difficulty, currentAmount) {
  const config = GAME_CONFIG[difficulty];
  const bonusOutcome = config.bonusGrid[Math.floor(Math.random() * config.bonusGrid.length)];
  
  return {
    isWin: bonusOutcome !== 'LOSS',
    multiplier: bonusOutcome === 'LOSS' ? 1 : bonusOutcome, // Return multiplier even on loss
    amount: bonusOutcome === 'LOSS' ? currentAmount : currentAmount * bonusOutcome
  };
}

module.exports = {
  GAME_CONFIG,
  determineOutcome,
  getAvailableColumns,
  isLoss,
  calculateNewBetAmount,
  applyBonusMultiplier,
  validateGameParams,
  processBonusRound
};