const Question = require("../model/questAns")
const User = require("../model/user")
const Transaction = require("../model/transaction")
const PointService = require("../middleware/pointService");
const UserDashboard = require("../model/userDashboard")

// Create a question (Admin only)
const setQuestion = async (req, res) => {
  try {
      const { text, description, answers, correctAnswer } = req.body;
      const userId = req.user?._id;

      console.log("Authenticated User in setQuestion:", req.user); // Debugging

      if (!userId) {
          return res.status(401).json({ message: "User not authenticated", success: false });
      }

      // Validate answers
      if (!answers || answers.length !== 4 || !answers.includes(correctAnswer)) {
          return res.status(400).json({ message: "Invalid answers or correct answer", success: false });
      }

      // Create question
      const question = new Question({ 
          text, 
          description, 
          answers, 
          correctAnswer, 
          createdBy: userId 
      });

      await question.save();

      return res.status(201).json({ message: "Question created successfully!", question, success: true });

  } catch (error) {
      return res.status(500).json({ error: error.message, success: false });
  }
};

// Get all questions
const getAllQuestions = async (req, res) => {
    try {
        const questions = await Question.find().select('text description answers');
        res.status(200).json({ success: true, questions });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

// Submit an answer and reward KookiePoints
const submitAnswer = async (req, res) => {
  try {
      const { answer } = req.body;
      const userId = req.user?.userId; // Get authenticated user ID from token

      if (!userId) {
          return res.status(401).json({ error: "User not authenticated", success: false });
      }

      // Fetch question
      const question = await Question.findById(req.params.id);
      if (!question) {
          return res.status(404).json({ message: "Question not found", success: false });
      }

      // Fetch user
      const user = await User.findById(userId);
      if (!user) {
          return res.status(404).json({ message: "User not found", success: false });
      }

      // Check answer
      const isCorrect = answer === question.correctAnswer;
      if (isCorrect) {
        await PointService.addPoints(userId, 5, 'q&a');
        const updatedUser = await User.findById(userId);

          // Log transaction
          const transaction = new Transaction({
              userId: user._id,
              transaction_type: "kookie points",
              description: "q&amission",
              amount: 5,
              status: "successful",
              balanceAfter: user.kookiePoints,
              timestamp: new Date(),
            });

          await transaction.save();

          // ✅ Update mission progress in userDashboard
          await UserDashboard.findOneAndUpdate(
              { userId },
              {
                  $inc: {
                      'missionStats.completed': 1,
                      'missionStats.totalPointsEarned': 5
                  }
              },
              { upsert: true } // create document if it doesn't exist
          );

          return res.status(200).json({ 
              message: "Correct! 🎯 You earned 5 KookiePoints.", 
              kookiePoints: user.kookiePoints,
              success: true
          });
      } else {
          return res.status(200).json({ 
              message: `Sorry, you missed! The correct answer is: ${question.correctAnswer}`, 
              kookiePoints: user.kookiePoints,
              success: false
          });
      }
  } catch (error) {
      return res.status(500).json({ error: error.message, success: false });
  }
};


module.exports = {
  setQuestion,
  getAllQuestions,
  submitAnswer
};
