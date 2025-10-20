const mongoose = require('mongoose');
const { Schema, model } = mongoose;
const questionSchema = new Schema({
    text: String,
    description: String,
    answers: [String],
    correctAnswer: String,
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
});

const questionModel = model('Question', questionSchema);
module.exports = questionModel;