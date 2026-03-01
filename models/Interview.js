// server/models/Interview.js - FIXED VERSION
const mongoose = require('mongoose');

const interviewSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  type: {
    type: String,
    enum: ['Technical', 'Behavioral', 'HR', 'Scenario', 'Timer Test', 'Mock Interview', 'Quick Random', 'AI Generated'],
    required: true
  },
  subjects: [{
    type: String,
    enum: [
      'basic', 'os', 'cn', 'dbms', 'dsa', 'oop', 'behavioral', 'full', 'resume'
    ]
  }],
  // Store the actual questions from AI
  questions: [{
    id: {
      type: Number,
      required: true
    },
    question: {
      type: String,
      required: true
    },
    type: {
      type: String,
      enum: ['technical', 'behavioral', 'scenario', 'hr'],
      default: 'technical'
    },
    category: {
      type: String,
      default: 'General'
    },
    difficulty: {
      type: String,
      enum: ['easy', 'medium', 'hard'],
      default: 'medium'
    },
    timeLimit: {
      type: Number,
      default: 60
    },
    expectedAnswer: {
      type: String,
      default: ''
    },
    // ✅ ADDED: Store AI feedback for each question
    aiFeedback: {
      questionId: Number,
      userAnswer: String,
      improvedAnswer: String
    }
  }],
  // Store user answers
  answers: {
    type: Map,
    of: String, // questionId: answer
    default: {}
  },
  score: {
    type: Number,
    min: 0,
    max: 100
  },
  totalQuestions: {
    type: Number,
    default: 0
  },
  correctAnswers: {
    type: Number,
    default: 0
  },
  duration: {
    type: String,
    default: "00:00"
  },
  date: {
    type: Date,
    default: Date.now
  },
  feedback: {
    type: String,
    default: ""
  },
  // Track status
  status: {
    type: String,
    enum: ['generated', 'started', 'completed', 'evaluated'],
    default: 'generated'
  },
  // ✅ FIXED: Update AI evaluation to match AIFeedbackService output
  aiEvaluation: {
    overallScore: Number,
    strengths: [String],
    improvements: [String],
    communicationPoints: [{
      point: String,
      feedback: String,
      importance: {
        type: String,
        enum: ['high', 'medium', 'low'],
        default: 'medium'
      }
    }],
    recommendations: [String], // ✅ Changed from "suggestions"
    questionFeedback: [{
      questionId: Number,
      userAnswer: String,
      improvedAnswer: String
    }],
    generatedAt: {
      type: Date,
      default: Date.now
    }
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('Interview', interviewSchema);