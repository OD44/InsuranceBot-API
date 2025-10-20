const express = require("express");
const Game = require('../model/minigame.js');
const User = require('../model/user.js');
const mongoose = require('mongoose');
const PointService = require("../middleware/pointService");

const {
  GAME_CONFIG,
  determineOutcome,
  getAvailableColumns,
  calculateNewBetAmount,
  validateGameParams,
  processBonusRound
} = require('../middleware/miniGame.js');

// Start a new game
const startGame = async (req, res) => {
  try {
    const { difficulty, betAmount } = req.body;
    const userId = req.user?.userId;

    if (!userId) {
      return res.status(401).json({ message: 'Unauthorized' });
    }

    try {
      validateGameParams(difficulty);
    } catch (err) {
      return res.status(400).json({ message: err.message });
    }
    
    // Validate bet amount
    if (!betAmount || betAmount < 1) { 
      return res.status(400).json({ 
        message: 'Minimum bet is 1 Kookie Point.' 
      });
    }
    
    // Check if user has enough balance
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    if (user.kookiePoints < betAmount) {
      return res.status(400).json({ message: 'Insufficient balance' });
    }
    
    // Deduct bet amount using atomic operation
    const updatedUser = await User.findByIdAndUpdate(
      userId,
      { $inc: { kookiePoints: -betAmount } },
      { new: true }
    );
    
    const game = await Game.create({
      userId,
      difficulty,
      betAmount,
      currentBetAmount: betAmount,
      isActive: true,
      grid: shuffleRows(GAME_CONFIG[difficulty].grid),
      currentRow: 0
    });
    
    res.status(201).json({
      status: 'success',
      message: 'Game started successfully',
      data: {
        gameId: game._id,
        difficulty,
        currentRow: 0,
        betAmount,
        userBalance: updatedUser.kookiePoints
      }
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// makeSelection function
const makeSelection = async (req, res) => {
  try {
    const { gameId } = req.params;
    const { row, acceptBonus = true } = req.body; // Default to accepting bonus
    const userId = req.user?.userId;

    // Validate user and game
    const game = await Game.findOne({ _id: gameId, userId });
    if (!game) return res.status(404).json({ message: 'Game not found' });
    if (!game.isActive) return res.status(400).json({ message: 'Game is not active' });

    const { difficulty, currentBetAmount, selections, betAmount } = game;
    const config = GAME_CONFIG[difficulty];

    // Calculate current column to process
    let currentColumn = 0;
    if (selections.length > 0) {
      const maxCompletedColumn = Math.max(...selections.map(s => s.column));
      currentColumn = selections.some(s => s.column === config.bonusColumnIndex)
        ? config.bonusColumnIndex + 1
        : maxCompletedColumn + 1;
    }

    // Validate row selection
    if (row < 0 || row >= config.rows) {
      return res.status(400).json({ message: `Invalid row. Must be between 0 and ${config.rows - 1}` });
    }

    // Check if all columns are already completed
    if (currentColumn > config.bonusColumnIndex) {
      return res.status(400).json({ message: 'All columns already completed' });
    }

    const isBonusSelection = currentColumn === config.bonusColumnIndex;
    const selectedValue = config.grid[row][currentColumn];

    // Create the selection response object
    const selectionResponse = {
      row,
      column: currentColumn,
      outcome: '',
      isActive: game.isActive,
      currentBetAmount: game.currentBetAmount,
      oddValue: selectedValue,
      _id: new mongoose.Types.ObjectId().toString(),
      bonusAccepted: isBonusSelection ? acceptBonus : undefined
    };

    // Process selection
    if (selectedValue === 'LOSS') {
      selectionResponse.outcome = 'loss';
      selectionResponse.isActive = false;
      selectionResponse.currentBetAmount = 0;
      game.selections.push(selectionResponse);
      return handleLoss(game, res, selectionResponse);
    }

    if (isBonusSelection) {
      if (acceptBonus) {
        // Process bonus round based on difficulty
        const bonusOutcome = config.bonusGrid[Math.floor(Math.random() * config.bonusGrid.length)];
        const isBonusWin = bonusOutcome !== 'LOSS';

        selectionResponse.outcome = isBonusWin ? 'win' : 'loss';
        selectionResponse.isActive = false;

        const finalAmount = isBonusWin
          ? currentBetAmount * bonusOutcome
          : betAmount;

        selectionResponse.currentBetAmount = finalAmount;
        selectionResponse.bonusResult = {
          accepted: true,
          won: isBonusWin,
          multiplier: isBonusWin ? bonusOutcome : null,
          difficulty: difficulty
        };

        game.selections.push(selectionResponse);

        try {
          await PointService.addPoints(
            userId,
            finalAmount,
            isBonusWin ? 'bonus_win' : 'bonus_loss'
          );
        } catch (error) {
          console.error('Error adding points:', error);
        }

        // Add amountWon to response
        return handleWin(game, res, finalAmount, true, {
          ...selectionResponse,
          amountWon: finalAmount
        });
      } else {
        // Player declined bonus - keep accumulated winnings
        selectionResponse.outcome = 'win';
        selectionResponse.isActive = false;
        selectionResponse.currentBetAmount = currentBetAmount;
        selectionResponse.bonusResult = {
          accepted: false,
          won: null,
          multiplier: null,
          difficulty: difficulty
        };
        game.selections.push(selectionResponse);

        try {
          await PointService.addPoints(userId, currentBetAmount, 'game_win_no_bonus');
        } catch (error) {
          console.error('Error adding points:', error);
        }

        // Add amountWon to response
        return handleWin(game, res, currentBetAmount, true, {
          ...selectionResponse,
          amountWon: currentBetAmount
        });
      }
    }

    // Regular win - proceed to next column
    const newBetAmount = calculateNewBetAmount(currentBetAmount, selectedValue);
    game.currentBetAmount = newBetAmount;
    selectionResponse.outcome = 'win';
    selectionResponse.isActive = true;
    selectionResponse.currentBetAmount = newBetAmount;
    game.selections.push(selectionResponse);

    await game.save();

    res.json({
      status: 'success',
      message: `Column ${currentColumn} on row ${row} selected successfully!`,
      data: selectionResponse
    });

  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// Updated handleWin function
async function handleWin(game, res, amount, isBonus, selectionResponse) {
  game.isActive = !isBonus; // Only end game if it's bonus round
  game.gameStatus = isBonus ? 'win' : 'in_progress';
  game.finalAmount = amount;

  if (isBonus) {
    game.completedAt = new Date();
  }

  await game.save();

  res.json({
    status: 'success',
    message: isBonus 
      ? 'Bonus round completed!' 
      : 'Selection successful!',
    data: selectionResponse
  });
}

// Updated handleLoss function
async function handleLoss(game, res, selectionResponse) {
  game.isActive = false;
  game.gameStatus = 'loss';
  game.currentBetAmount = 0;
  game.finalAmount = 0;
  game.completedAt = new Date();
  game.selections.push(selectionResponse);
  
  await game.save();
  
  res.json({
    status: 'success',
    message: 'You lost! Game ended.',
    data: selectionResponse
  });
}

function getGameResponseData(game) {
  return {
    gameId: game._id,
    currentRow: game.currentRow,
    difficulty: game.difficulty,
    validSelections: game.validSelections,
    lossSelections: game.lossSelections,
    winSelections: game.winSelections,
    currentBetAmount: game.currentBetAmount,
    finalAmount: game.finalAmount,
    isActive: game.isActive,
    gameStatus: game.gameStatus,
    selections: game.selections
  };
}

const cashout = async (req, res) => {
  try {
    const { gameId } = req.params;
    const userId = req.user?.userId;
    
    if (!userId) {
      return res.status(401).json({ message: 'Unauthorized' });
    }
    
    // Find the game with user validation
    const game = await Game.findOne({ _id: gameId, userId }).lean();
    if (!game) {
      return res.status(404).json({ message: 'Game not found' });
    }
    
    // Check if game is active
    if (!game.isActive) {
      return res.status(400).json({ message: 'Game is not active' });
    }
    
    // Validate currentBetAmount exists and is a number
    if (typeof game.currentBetAmount !== 'number' || isNaN(game.currentBetAmount)) {
      return res.status(400).json({ message: 'Invalid current bet amount' });
    }

    // Update game status
    const updatedGame = await Game.findByIdAndUpdate(
      gameId,
      {
        $set: {
          isActive: false,
          gameStatus: 'cashout',
          finalAmount: game.currentBetAmount,
          completedAt: new Date()
        }
      },
      { new: true }
    );

   // Update user balance atomically using PointService
   await PointService.addPoints(userId, game.currentBetAmount, 'cashout');

   // Push to game history (unchanged)
     const updatedUser = await User.findByIdAndUpdate(
      userId,
      {
        $push: {
          gameHistory: {
            difficulty: game.difficulty,
            betAmount: game.betAmount,
            outcome: 'cashout',
            winAmount: game.currentBetAmount,
            date: new Date()
          }
        }
      },
      { new: true }
    );


    // Verify the update was successful
    if (!updatedGame || !updatedUser) {
      throw new Error('Failed to update game or user');
    }
    
    res.json({
      status: 'success',
      message: 'Cashout successful!',
      data: {
        gameId: updatedGame._id,
        finalOutcome: 'cashout',
        finalAmount: updatedGame.finalAmount,
        newBalance: updatedUser.kookiePoints
      }
    });
  } catch (error) {
    console.error('Cashout error:', error);
    res.status(500).json({ 
      message: 'Server error during cashout',
      error: error.message 
    });
  }
};

// Get active game
const getActiveGame = async (req, res) => {
  try {
    const userId = req.user?.userId;
    
    if (!userId) {
      return res.status(401).json({ message: 'Unauthorized' });
    }
    
    // Find active game
    const game = await Game.findOne({ userId, isActive: true });
    if (!game) {
      return res.status(404).json({ message: 'No active game found' });
    }
    
    res.json({
      status: 'success',
      message: 'Active game found',
      data: {
        game
      }
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// Get game by ID
const getGameById = async (req, res) => {
  try {
    const { gameId } = req.params;
    const userId = req.user?.userId;
    
    if (!userId) {
      return res.status(401).json({ message: 'Unauthorized' });
    }
    
    // Find the game
    const game = await Game.findOne({ _id: gameId, userId });
    if (!game) {
      return res.status(404).json({ message: 'Game not found' });
    }
    
    res.json({
      status: 'success',
      message: 'Game found',
      data: {
        game
      }
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// Auto play feature
const autoPlay = async (req, res) => {
  try {
    const { difficulty, betAmount, acceptBonus = true } = req.body;
    const userId = req.user?.userId;

    // Validate inputs
    if (!GAME_CONFIG[difficulty] || !betAmount || betAmount < 1) {
      return res.status(400).json({ message: 'Invalid parameters' });
    }

    // Check user balance
    const user = await User.findById(userId);
    if (!user || user.kookiePoints < betAmount) {
      return res.status(400).json({ message: 'Insufficient balance.' });
    }

    // Deduct bet amount
    await User.findByIdAndUpdate(userId, {
      $inc: { kookiePoints: -betAmount }
    });

    // Create shuffled grid for this game
    const shuffledGrid = shuffleRows(GAME_CONFIG[difficulty].grid);

    // Create a new game
    const game = await Game.create({
      userId,
      difficulty,
      betAmount,
      currentBetAmount: betAmount,
      isActive: true,
      grid: shuffledGrid,
      currentRow: 0
    });

    // Simulate the game with proper column progression
    const simulationResults = await simulateAutoPlayGame(
      game, 
      difficulty, 
      acceptBonus,
      shuffledGrid
    );

    // Update game with final results
    const updatedGame = await Game.findByIdAndUpdate(
      game._id,
      {
        $set: {
          isActive: false,
          gameStatus: simulationResults.finalOutcome,
          finalAmount: simulationResults.finalAmount,
          selections: simulationResults.selections,
          currentBetAmount: simulationResults.finalAmount,
          completedAt: new Date()
        }
      },
      { new: true }
    );

    // Add winnings if any
    if (simulationResults.finalAmount > 0) {
      await PointService.addPoints(
        userId, 
        simulationResults.finalAmount, 
        simulationResults.finalOutcome === 'cashout' 
          ? 'autoplay_cashout' 
          : (simulationResults.bonusUsed ? 'autoplay_bonus_win' : 'autoplay_win')
      );
    }

    const updatedUser = await User.findById(userId);

    res.json({
      status: 'success',
      data: {
        gameId: updatedGame._id,
        difficulty,
        finalOutcome: simulationResults.finalOutcome,
        finalAmount: simulationResults.finalAmount,
        bonusUsed: simulationResults.bonusUsed,
        bonusWon: simulationResults.bonusWon,
        selections: simulationResults.selections,
        userBalance: updatedUser.kookiePoints,
        message: simulationResults.message,
        duration: simulationResults.duration
      }
    });

  } catch (error) {
    res.status(500).json({ message: 'AutoPlay failed', error: error.message });
  }
};

// CORRECTED: Simulate auto play with proper column progression and shuffled grid
async function simulateAutoPlayGame(game, difficulty, acceptBonus, shuffledGrid) {
  const config = GAME_CONFIG[difficulty];
  let currentBetAmount = game.betAmount;
  let currentColumn = 0;
  let finalOutcome = 'in_progress';
  let finalAmount = 0;
  let bonusUsed = false;
  let bonusWon = false;
  const selections = [];
  const startTime = new Date();

  // Use the shuffled grid instead of config.grid
  const gameGrid = shuffledGrid || config.grid;

  // Progress through columns 0-7 in order
  while (currentColumn < config.bonusColumnIndex && finalOutcome === 'in_progress') {
    // Select a random row for current column USING SHUFFLED GRID
    const row = Math.floor(Math.random() * config.rows);
    const selectedValue = gameGrid[row][currentColumn]; // Use shuffled grid
    
    const selection = {
      row,
      column: currentColumn,
      value: selectedValue,
      outcome: 'win',
      currentBetAmount: currentBetAmount,
      _id: new mongoose.Types.ObjectId().toString(),
      timestamp: new Date()
    };

    // Check if selection is LOSS
    if (selectedValue === 'LOSS') {
      selection.outcome = 'loss';
      finalOutcome = 'loss';
      finalAmount = 0;
      selections.push(selection);
      break;
    }

    // Apply multiplier for regular columns
    currentBetAmount = calculateNewBetAmount(currentBetAmount, selectedValue);
    selection.currentBetAmount = currentBetAmount;
    selections.push(selection);
    
    // Move to next column
    currentColumn++;
  }

  // Bonus round handling (remains the same)
  if (finalOutcome === 'in_progress' && currentColumn >= config.bonusColumnIndex) {
    bonusUsed = acceptBonus;
    
    if (acceptBonus) {
      const bonusOutcome = config.bonusGrid[Math.floor(Math.random() * config.bonusGrid.length)];
      const isBonusWin = bonusOutcome !== 'LOSS';
      
      const bonusSelection = {
        row: Math.floor(Math.random() * config.rows),
        column: config.bonusColumnIndex,
        value: 'BONUS',
        outcome: isBonusWin ? 'win' : 'loss',
        currentBetAmount: isBonusWin ? currentBetAmount * bonusOutcome : game.betAmount,
        bonusResult: {
          accepted: true,
          won: isBonusWin,
          multiplier: isBonusWin ? bonusOutcome : null
        },
        _id: new mongoose.Types.ObjectId().toString(),
        timestamp: new Date()
      };

      selections.push(bonusSelection);
      
      if (isBonusWin) {
        finalOutcome = 'win';
        finalAmount = currentBetAmount * bonusOutcome;
        bonusWon = true;
      } else {
        finalOutcome = 'loss';
        finalAmount = game.betAmount;
      }
    } else {
      // Bonus declined
      finalOutcome = 'win';
      finalAmount = currentBetAmount;
      
      const bonusSelection = {
        row: Math.floor(Math.random() * config.rows),
        column: config.bonusColumnIndex,
        value: 'BONUS',
        outcome: 'win',
        currentBetAmount: finalAmount,
        bonusResult: {
          accepted: false,
          won: null,
          multiplier: null
        },
        _id: new mongoose.Types.ObjectId().toString(),
        timestamp: new Date()
      };
      selections.push(bonusSelection);
    }
  }

  const endTime = new Date();
  const duration = (endTime - startTime) / 1000;

  return {
    finalOutcome,
    finalAmount,
    selections,
    bonusUsed,
    bonusWon,
    duration,
    message: getAutoPlayMessage(finalOutcome, bonusUsed, bonusWon)
  };
}

function getAutoPlayMessage(outcome, bonusUsed, bonusWon) {
  if (outcome === 'win') {
    if (bonusUsed) {
      return bonusWon 
        ? 'AutoPlay: Completed all columns and won bonus round!' 
        : 'AutoPlay: Completed all columns but lost bonus round. Initial bet returned.';
    } else {
      return 'AutoPlay: Completed all columns and declined bonus. Winnings preserved.';
    }
  } else {
    return 'AutoPlay: Game over - hit a LOSS.';
  }
}

// async function simulateAutoPlayGame(game, difficulty, acceptBonus, cashoutCheckFn) {
//   const config = GAME_CONFIG[difficulty];
//   let currentColumn = 0;
//   let finalOutcome = 'loss';
//   let finalAmount = 0;
//   let bonusUsed = false;
//   const selections = [];

//   while (currentColumn <= config.bonusColumnIndex) {
//     // Check for cashout request before each move
//     if (cashoutCheckFn && await cashoutCheckFn()) {
//       finalOutcome = 'cashout';
//       finalAmount = game.currentBetAmount;
//       break;
//     }

//     // Randomly select a row for this column
//     const row = Math.floor(Math.random() * config.rows);
//     const selectedValue = config.grid[row][currentColumn];
    
//     const selection = {
//       row,
//       column: currentColumn,
//       value: selectedValue,
//       outcome: selectedValue === 'LOSS' ? 'loss' : 'win',
//       timestamp: new Date()
//     };

//     selections.push(selection);

//     // Handle LOSS
//     if (selectedValue === 'LOSS') {
//       finalOutcome = 'loss';
//       finalAmount = 0;
//       break;
//     }

//     // Handle BONUS round
//     if (currentColumn === config.bonusColumnIndex) {
//       bonusUsed = acceptBonus;
      
//       if (acceptBonus) {
//         const bonusResult = processBonusRound(difficulty, game.currentBetAmount);
        
//         if (bonusResult.isWin) {
//           finalOutcome = 'win';
//           finalAmount = bonusResult.amount;
//           selection.bonusWin = true;
//         } else {
//           finalOutcome = 'loss';
//           finalAmount = game.betAmount;
//           selection.bonusWin = false;
//         }
//       } else {
//         finalOutcome = 'win';
//         finalAmount = game.currentBetAmount;
//         selection.bonusDeclined = true;
//       }
//       break;
//     }

//     game.currentBetAmount = calculateNewBetAmount(game.currentBetAmount, selectedValue);
//     currentColumn++;
//   }

//   return {
//     finalOutcome,
//     finalAmount,
//     selections,
//     bonusUsed,
//     message: getAutoPlayMessage(finalOutcome, bonusUsed)
//   };
// }

function getAutoPlayMessage(outcome, bonusUsed) {
  if (outcome === 'win') {
    return bonusUsed 
      ? 'AutoPlay: Bonus round won! Multiplier applied.' 
      : 'AutoPlay: Bonus declined. Winnings preserved.';
  } else {
    return bonusUsed
      ? 'AutoPlay: Bonus round lost. Initial wager returned.'
      : 'AutoPlay: Game over.';
  }
}

const cashoutAutoPlay = async (req, res) => {
  try {
    const { gameId } = req.params;
    const userId = req.user?.userId;

    // Find the active AutoPlay game
    const game = await Game.findOne({ _id: gameId, userId, isActive: true });
    if (!game) {
      return res.status(404).json({ message: 'No active AutoPlay game found' });
    }

    // Set cashout flag
    await Game.findByIdAndUpdate(gameId, {
      $set: { cashoutRequested: true }
    });

    res.json({
      status: 'success',
      message: 'Cashout requested. Game will complete shortly.'
    });

  } catch (error) {
    res.status(500).json({ message: 'Cashout failed', error: error.message });
  }
};

async function processBatch(userId, difficulty, betAmount, start, end) {
  const config = GAME_CONFIG[difficulty];
  const batchPromises = [];
  
  for (let i = start; i < end; i++) {
    batchPromises.push(processSingleGame(userId, difficulty, betAmount, config));
  }
  
  return Promise.all(batchPromises);
}

// Updated processSingleGame function
async function processSingleGame(userId, difficulty, betAmount, config) {
  const game = new Game({
    userId,
    difficulty,
    betAmount,
    currentBetAmount: betAmount,
    isActive: false
  });
  
  let currentAmount = betAmount;
  let currentColumn = 0;
  let gameOutcome = 'loss'; // Default to loss
  let currentRow = 0;

  // Process each column in order
  while (currentColumn <= config.bonusColumnIndex) {
    // Select a random row for this column
    const row = Math.floor(Math.random() * config.rows);
    const selectedValue = config.grid[row][currentColumn];
    
    const selection = {
      row,
      column: currentColumn,
      value: selectedValue,
      outcome: 'win', // Assume win unless we hit LOSS
      _id: new mongoose.Types.ObjectId().toString()
    };

    if (selectedValue === 'LOSS') {
      selection.outcome = 'loss';
      gameOutcome = 'loss';
      game.selections.push(selection);
      break;
    }

    if (currentColumn === config.bonusColumnIndex) {
      // Bonus round
      currentAmount = processBonusRound(difficulty, currentAmount);
      gameOutcome = 'win';
      game.selections.push(selection);
      break;
    } else {
      // Regular column
      currentAmount = calculateNewBetAmount(currentAmount, selectedValue);
      game.selections.push(selection);
      currentColumn++;
    }
  }

  // Determine final outcome
  const finalOutcome = currentColumn > config.bonusColumnIndex ? 'win' : gameOutcome;
  const finalAmount = finalOutcome === 'win' ? currentAmount : 0;
  
  game.gameStatus = finalOutcome;
  game.finalAmount = finalAmount;
  game.completedAt = new Date();
  
  await game.save();
  
  return {
    gameId: game._id,
    outcome: finalOutcome,
    winAmount: finalOutcome === 'win' ? finalAmount : 0
  };
}

// Add this to your controllers
const getGameGrid = async (req, res) => {
  try {
    const { difficulty } = req.params;
    const upperCaseDifficulty = difficulty.toUpperCase();
    
    if (!GAME_CONFIG[upperCaseDifficulty]) {
      return res.status(400).json({ message: 'Invalid difficulty level' });
    }

    const config = GAME_CONFIG[upperCaseDifficulty];
    
    // Format the grid response
    const gridResponse = {
      difficulty: upperCaseDifficulty,
      rows: config.rows,
      columns: config.columns,
      bonusColumnIndex: config.bonusColumnIndex,
      grid: config.grid.map((row, rowIndex) => ({
        row: rowIndex,
        columns: row.map((value, colIndex) => ({
          column: colIndex,
          value: value,
          type: value === 'LOSS' ? 'loss' : 
                value === 'BONUS' ? 'bonus' : 'multiplier'
        }))
      })),
      bonusGrid: config.bonusGrid.map((value, index) => ({
        index: index,
        value: value,
        type: value === 'LOSS' ? 'loss' : 'multiplier'
      })),
      winProbability: config.winProbability
    };

    res.json({
      status: 'success',
      data: gridResponse
    });

  } catch (error) {
    res.status(500).json({ 
      message: 'Server error', 
      error: error.message 
    });
  }
};

function shuffleRows(originalGrid) {
  if(!originalGrid || !Array.isArray(originalGrid)) {
    return originalGrid;
  }
  // Create a copy of the original grid
  const grid = [...originalGrid];
  
  // Fisher-Yates shuffle for rows only 
  for (let i = grid.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [grid[i], grid[j]] = [grid[j], grid[i]]; // Swap rows
  }
  
  return grid;
}

module.exports = {
  startGame,
  makeSelection,
  cashout,
  getActiveGame,
  getGameById,
  autoPlay,
  getGameGrid,
  cashoutAutoPlay
}