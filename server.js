// server.js - COMPLETE FIXED VERSION WITH DASHBOARD IMPROVEMENTS
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
require('dotenv').config();
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const mongoSanitize = require('express-mongo-sanitize');
const emailService = require('./emailService'); // email service
const Interview = require('./models/Interview');
const User = require('./models/User');
const Session = require('./models/Session');
const Resume = require('./models/Resume'); // Resume model
const app = express();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { OAuth2Client } = require('google-auth-library');
const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);
const crypto = require('crypto');

// ✅ ADD MISSING AI SERVICE IMPORT
const AIFeedbackService = require('./services/AIFeedbackService');

// Environment variables
const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/ai_interview_db';
const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:3000';
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-this';
const PORT = process.env.PORT || 5000;

// =============== MIDDLEWARE ===============
app.use(express.json());
app.use(helmet());
app.use(cors({
    origin: CLIENT_URL,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Accept']
}));
app.use(mongoSanitize({ replaceWith: '_' }));

// Rate limiting
const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 100,
    message: 'Too many requests from this IP',
    skip: (req) => req.url === '/api/health' // Skip rate limiting for health checks
});
app.use('/api/', limiter);

// Enhanced Request logging
app.use((req, res, next) => {
    console.log(`📨 [${new Date().toISOString()}] ${req.method} ${req.originalUrl}`);
    next();
});

// =============== DATABASE CONNECTION ===============
mongoose.connect(MONGO_URI, {
    useNewUrlParser: true,
    useUnifiedTopology: true,
})
.then(() => console.log('✅ MongoDB connected'))
.catch((err) => {
    console.error('❌ MongoDB error:', err);
    process.exit(1);
});

// =============== HELPER FUNCTIONS ===============
function validatePassword(password) {
    if (password.length < 8) return 'Password must be at least 8 characters';
    if (!/[A-Z]/.test(password)) return 'Password must contain at least one uppercase letter';
    if (!/[a-z]/.test(password)) return 'Password must contain at least one lowercase letter';
    if (!/\d/.test(password)) return 'Password must contain at least one number';
    if (!/[!@#$%^&*(),.?":{}|<>]/.test(password)) return 'Password must contain at least one special character';
    return null;
}

// =============== AUTHENTICATION MIDDLEWARE ===============
const authMiddleware = async (req, res, next) => {
    try {
        const authHeader = req.headers['authorization'];
        const token = authHeader?.split(' ')[1];
        
        if (!token) {
            return res.status(401).json({ 
                success: false, 
                error: 'No token provided' 
            });
        }

        const decoded = jwt.verify(token, JWT_SECRET);
        req.user = decoded;
        next();
    } catch (error) {
        console.error('Auth error:', error);
        if (error.name === 'TokenExpiredError') {
            return res.status(401).json({ success: false, error: 'Token expired' });
        }
        if (error.name === 'JsonWebTokenError') {
            return res.status(403).json({ success: false, error: 'Invalid token' });
        }
        res.status(500).json({ success: false, error: 'Authentication error' });
    }
};

// =============== ESSENTIAL ROUTES ===============

// Health Check
app.get('/api/health', (req, res) => {
    res.json({ 
        status: 'OK', 
        message: 'AI Interview Coach Backend',
        database: mongoose.connection.readyState === 1 ? 'Connected' : 'Disconnected',
        ai: process.env.GEMINI_API_KEY ? 'Configured' : 'Not configured',
        time: new Date().toISOString()
    });
});

// =============== DASHBOARD CONTROLLER ===============
const getDashboardData = async (userId) => {
  try {
    // Get user data
    const user = await User.findById(userId);
    if (!user) {
      return null;
    }

    // Get interviews data
    const interviews = await Interview.find({ userId }).sort({ createdAt: -1, date: -1 }).limit(10);
    // Calculate stats
    const totalInterviews = interviews.length;
    const totalScore = interviews.reduce((sum, interview) => sum + (interview.score || 0), 0);
    const avgScore = totalInterviews > 0 ? Math.round(totalScore / totalInterviews) : 0;
    const bestScore = Math.max(...interviews.map(i => i.score || 0), 0);
    
    // Calculate improvement (last 3 vs previous 3)
    const recentInterviews = interviews.slice(0, 3);
    const previousInterviews = interviews.slice(3, 6);
    
    const recentAvg = recentInterviews.length > 0 ? 
      recentInterviews.reduce((sum, i) => sum + (i.score || 0), 0) / recentInterviews.length : 0;
    const previousAvg = previousInterviews.length > 0 ?
      previousInterviews.reduce((sum, i) => sum + (i.score || 0), 0) / previousInterviews.length : 0;
    const improvement = Math.round(recentAvg - previousAvg);

    // Group by type for pie chart - IMPROVED VERSION
    const typeCounts = {};
    interviews.forEach(interview => {
      const type = interview.type || 'AI Generated';
      typeCounts[type] = (typeCounts[type] || 0) + 1;
    });

    // Generate pie data - Handle all possible types dynamically
    const pieData = [];
    const pieColors = {
      'AI Generated': '#667eea',
      'Resume Based AI': '#4fd1c5',
      'Technical': '#f6ad55',
      'Behavioral': '#fc8181',
      'HR': '#9f7aea',
      'Scenario': '#4361ee',
      'Mock Interview': '#06d6a0',
      'Quick Random': '#f72585',
      'Timer Test': '#7209b7'
    };

    // Add each interview type that exists
    Object.entries(typeCounts).forEach(([type, count]) => {
      if (count > 0) {
        pieData.push({ 
          name: type, 
          value: Math.round((count / totalInterviews) * 100),
          color: pieColors[type] || '#667eea' // Default color
        });
      }
    });

    // If no interviews, show default pie data
    if (pieData.length === 0) {
      pieData.push(
        { name: 'Technical', value: 40, color: '#667eea' },
        { name: 'Behavioral', value: 30, color: '#4fd1c5' },
        { name: 'HR', value: 20, color: '#f6ad55' },
        { name: 'Scenario', value: 10, color: '#fc8181' }
      );
    }

    // Generate performance data (last 6 weeks)
    const performanceData = generatePerformanceData(interviews);

    // Generate category data (based on subjects) - IMPROVED VERSION
    const categoryData = generateCategoryData(interviews);

    // Recent interviews (format for frontend)
  // Line 134-143: Update to:
const recentInterviewsFormatted = interviews.slice(0, 3).map(interview => ({
  id: interview._id.toString(),
  type: interview.type || 'AI Generated',
  score: interview.score || 0,
  date: formatDate(interview.date || interview.createdAt || new Date()),
  duration: interview.duration || "00:00",
  hasFeedback: !!interview.aiEvaluation,
  subjects: interview.subjects || [],
  status: interview.status || 'generated'
}));

    // Tips based on performance
    const tips = generateTips(user, interviews, categoryData);

    return {
      user: {
        name: user.name,
        streak: user.streak || 0
      },
      stats: {
        totalInterviews,
        avgScore,
        bestScore,
        improvement: improvement > 0 ? `+${improvement}%` : `${improvement}%`
      },
      performanceData,
      pieData,
      categoryData,
      recentInterviews: recentInterviewsFormatted,
      tips
    };

  } catch (error) {
    console.error('Dashboard error:', error);
    return null;
  }
};

// Helper functions - UPDATED VERSIONS
function generatePerformanceData(interviews) {
  const now = new Date();
  const result = [];

  for (let i = 5; i >= 0; i--) {
    const weekStart = new Date(now);
    weekStart.setDate(now.getDate() - (i + 1) * 7);
    weekStart.setHours(0, 0, 0, 0);

    const weekEnd = new Date(now);
    weekEnd.setDate(now.getDate() - i * 7);
    weekEnd.setHours(23, 59, 59, 999);

    const weekly = interviews.filter(int => {
      if (!int.date) return false;
      const d = new Date(int.date);
      return d >= weekStart && d <= weekEnd;
    });

    const avgScore =
      weekly.length > 0
        ? Math.round(
            weekly.reduce((s, i) => s + (i.score || 0), 0) /
              weekly.length
          )
        : 0;

    result.push({
      name: `W${6 - i}`,
      score: avgScore,
      color: '#667eea'
    });
  }

  return result;
}


function generateCategoryData(interviews) {
  const subjects = ['os', 'cn', 'dbms', 'dsa', 'oop', 'behavioral', 'basic'];
  const colors = ['#667eea', '#4fd1c5', '#f6ad55', '#fc8181', '#9f7aea', '#4361ee', '#06d6a0'];
  
  return subjects.map((subject, index) => {
    // Filter interviews that have this subject
    const subjectInterviews = interviews.filter(i => {
      if (!i.subjects || !Array.isArray(i.subjects)) return false;
      return i.subjects.includes(subject);
    });
    
    if (subjectInterviews.length === 0) {
      return {
        name: getSubjectName(subject),
        score: 0,
        questions: 0,
        color: colors[index]
      };
    }

    // Calculate average score for this subject
    const totalScore = subjectInterviews.reduce((sum, i) => sum + (i.score || 0), 0);
    const avgScore = Math.round(totalScore / subjectInterviews.length);
    
    // Count total questions for this subject
    const totalQuestions = subjectInterviews.reduce((sum, i) => {
      if (i.questions && Array.isArray(i.questions)) {
        return sum + i.questions.length;
      }
      return sum + (i.totalQuestions || 0);
    }, 0);

    return {
      name: getSubjectName(subject),
      score: avgScore,
      questions: totalQuestions,
      color: colors[index]
    };
  }).filter(category => category.questions > 0);
}

function getSubjectName(subject) {
  const subjectMap = {
    'os': 'Operating Systems',
    'cn': 'Computer Networks',
    'dbms': 'Database Systems',
    'dsa': 'Data Structures',
    'oop': 'OOP Design',
    'behavioral': 'Behavioral',
    'basic': 'Basic Interview'
  };
  return subjectMap[subject] || subject;
}

function generateTips(user, interviews, categoryData) {
  const tips = [];
  
  // Always include these tips
  tips.push({
    id: 1,
    title: 'Technical Skills',
    description: 'Focus on improving your technical questions. Practice DSA and System Design.',
    icon: '🎯',
    color: '#667eea'
  });

  tips.push({
    id: 2,
    title: 'Consistency',
    description: 'Try to practice daily to build a strong streak!',
    icon: '📈',
    color: '#4fd1c5'
  });

  // Add tips based on weak categories
  const weakCategories = categoryData
    .filter(cat => cat.score < 70 && cat.questions > 0)
    .sort((a, b) => a.score - b.score)
    .slice(0, 2);

  weakCategories.forEach((cat, index) => {
    tips.push({
      id: 3 + index,
      title: `Improve ${cat.name}`,
      description: `Your ${cat.name} score is ${cat.score}%. Practice more questions in this area.`,
      icon: '📚',
      color: cat.color
    });
  });

  // Fill remaining tips
  while (tips.length < 4) {
    const generalTips = [
      {
        title: 'Time Management',
        description: 'Work on answering questions within 2-3 minutes.',
        icon: '⏱️',
        color: '#f6ad55'
      },
      {
        title: 'Communication',
        description: 'Practice explaining your thought process clearly.',
        icon: '💬',
        color: '#fc8181'
      }
    ];
    const tip = generalTips[tips.length - 3];
    if (tip) {
      tips.push({ ...tip, id: tips.length + 1 });
    }
  }

  return tips.slice(0, 4);
}

function formatDate(date) {
  const today = new Date();
  const interviewDate = new Date(date);
  const diffTime = Math.abs(today - interviewDate);
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays} days ago`;
  return interviewDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

// ✅ ADD MISSING formatTime FUNCTION
function formatTime(seconds) {
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  return `${minutes}m ${remainingSeconds}s`;
}

// Dashboard Route - Updated with real data
app.get('/api/dashboard', authMiddleware, async (req, res) => {
  try {
    const userId = req.user.userId;
    const dashboardData = await getDashboardData(userId);
    
    if (!dashboardData) {
      return res.status(404).json({
        success: false,
        error: 'User not found'
      });
    }

    res.json({
      success: true,
      data: dashboardData,
      message: 'Dashboard data loaded successfully'
    });
    
  } catch (error) {
    console.error('Dashboard route error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to load dashboard data'
    });
  }
});
// Add this route to server.js - Get all interviews with AI feedback
app.get('/api/ai/all-interviews', authMiddleware, async (req, res) => {
    try {
        const interviews = await Interview.find({
            userId: req.user.userId,
            status: 'completed' // Only show completed interviews
        })
        .sort({ date: -1, createdAt: -1 })
        .lean(); // Use lean() for better performance
        
        // Format interviews with AI feedback
        const formattedInterviews = interviews.map(interview => ({
            id: interview._id.toString(),
            type: interview.type || 'AI Generated',
            subjects: interview.subjects || [],
            score: interview.score || 0,
            date: formatDate(interview.date || interview.createdAt || new Date()),
            duration: interview.duration || "00:00",
            totalQuestions: interview.questions?.length || 0,
            hasFeedback: !!interview.aiEvaluation,
            feedback: interview.aiEvaluation ? {
                overallScore: interview.aiEvaluation.overallScore,
                strengths: interview.aiEvaluation.strengths || [],
                improvements: interview.aiEvaluation.improvements || [],
                recommendations: interview.aiEvaluation.recommendations || [],
                generatedAt: interview.aiEvaluation.generatedAt
            } : null
        }));
        
        res.json({
            success: true,
            interviews: formattedInterviews,
            total: formattedInterviews.length,
            message: 'Interviews retrieved successfully'
        });
        
    } catch (error) {
        console.error('Get all interviews error:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to get interviews'
        });
    }
});
// =============== ALL INTERVIEWS ROUTE (for "View All" page) ===============
app.get('/api/all-interviews', authMiddleware, async (req, res) => {
    try {
        const userId = req.user.userId;
        
        const interviews = await Interview.find({ userId })
          .sort({ createdAt: -1, date: -1 })
          .lean();
        
        // Format interviews for frontend
        const formattedInterviews = interviews.map(interview => ({
            id: interview._id.toString(),
            type: interview.type || 'AI Generated',
            score: interview.score || 0,
            date: formatDate(interview.date || interview.createdAt || new Date()),
            duration: interview.duration || "00:00",
            subjects: interview.subjects || [],
            status: interview.status || 'generated',
            questionsCount: interview.questions?.length || interview.totalQuestions || 0,
            hasFeedback: !!interview.aiEvaluation,
            aiFeedback: interview.aiEvaluation ? {
                overallScore: interview.aiEvaluation.overallScore,
                strengths: interview.aiEvaluation.strengths || [],
                improvements: interview.aiEvaluation.improvements || [],
                recommendations: interview.aiEvaluation.recommendations || []
            } : null
        }));
        
        res.json({
            success: true,
            interviews: formattedInterviews,
            total: formattedInterviews.length,
            message: `Found ${formattedInterviews.length} interviews`
        });
        
    } catch (error) {
        console.error('Get all interviews error:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to get interviews'
        });
    }
});
// Add this route to server.js - Get specific interview with full AI feedback
app.get('/api/ai/interview-details/:id', authMiddleware, async (req, res) => {
    try {
        const interview = await Interview.findOne({
            _id: req.params.id,
            userId: req.user.userId
        });
        
        if (!interview) {
            return res.status(404).json({
                success: false,
                error: 'Interview not found'
            });
        }
        
        // Format the response with all details including AI feedback
        const response = {
            id: interview._id.toString(),
            type: interview.type || 'AI Generated',
            subjects: interview.subjects || [],
            questions: interview.questions || [],
            answers: interview.answers || {},
            score: interview.score || 0,
            date: formatDate(interview.date || interview.createdAt || new Date()),
            duration: interview.duration || "00:00",
            status: interview.status,
            hasFeedback: !!interview.aiEvaluation,
            aiFeedback: interview.aiEvaluation ? {
                overallScore: interview.aiEvaluation.overallScore,
                strengths: interview.aiEvaluation.strengths || [],
                improvements: interview.aiEvaluation.improvements || [],
                communicationPoints: interview.aiEvaluation.communicationPoints || [],
                recommendations: interview.aiEvaluation.recommendations || [],
                questionFeedback: interview.aiEvaluation.questionFeedback || [],
                generatedAt: interview.aiEvaluation.generatedAt
            } : null
        };
        
        res.json({
            success: true,
            interview: response
        });
        
    } catch (error) {
        console.error('Get interview details error:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to get interview details'
        });
    }
});
// =============== TECHNICAL DASHBOARD ROUTE ===============
app.get('/api/dashboard/technical', authMiddleware, async (req, res) => {
  try {
    const userId = req.user.userId;
    
    const user = await User.findById(userId);
    const interviews = await Interview.find({ userId, type: 'Technical' });

    // Calculate technical stats with defensive checks
    const totalQuestions = interviews.reduce((sum, i) => sum + (i.totalQuestions || 0), 0);
    const correctAnswers = interviews.reduce((sum, i) => sum + (i.correctAnswers || 0), 0);
    const accuracy = totalQuestions > 0 ? Math.round((correctAnswers / totalQuestions) * 100) : 0;
    
    // Calculate average time per question
    const totalDuration = interviews.reduce((sum, i) => {
      const durationStr = i.duration || "00:00:00";
      const [hours, minutes, seconds] = durationStr.split(':').map(Number);
      return sum + (hours * 3600 + minutes * 60 + (seconds || 0));
    }, 0);
    
    const avgTimeSeconds = totalQuestions > 0 ? Math.round(totalDuration / totalQuestions) : 0;
    const avgTime = formatTime(avgTimeSeconds);

    // Calculate complexity distribution
    const complexity = { easy: 0, medium: 0, hard: 0 };
    interviews.forEach(interview => {
      const diff = interview.difficulty || 'medium';
      if (diff === 'Easy') complexity.easy++;
      else if (diff === 'Medium') complexity.medium++;
      else if (diff === 'Hard') complexity.hard++;
    });

    // Subject performance breakdown
    const subjectPerformance = calculateSubjectPerformance(interviews);

    // Weekly progress
    const weeklyProgress = calculateWeeklyProgress(interviews);

    // Skill matrix
    const skillMatrix = [
      { subject: 'Problem Solving', score: calculateSkillScore(interviews, 'DSA'), fullMark: 100 },
      { subject: 'System Design', score: calculateSkillScore(interviews, 'SystemDesign'), fullMark: 100 },
      { subject: 'Code Quality', score: calculateSkillScore(interviews, 'OOP'), fullMark: 100 },
      { subject: 'Database Design', score: calculateSkillScore(interviews, 'DBMS'), fullMark: 100 },
      { subject: 'OS Concepts', score: calculateSkillScore(interviews, 'OS'), fullMark: 100 },
      { subject: 'Networking', score: calculateSkillScore(interviews, 'Networks'), fullMark: 100 }
    ];

    // Recent technical interviews
    const recentTechInterviews = interviews.slice(0, 3).map(interview => ({
      id: interview._id,
      type: getInterviewType(interview),
      subjects: interview.subjects || ['Technical'],
      score: interview.score || 0,
      date: formatDate(interview.date),
      duration: interview.duration || "00:00",
      questions: interview.totalQuestions || 0,
      color: getSubjectColor(interview.subjects?.[0])
    }));

    // Technical tips
    const improvementTips = generateTechnicalTips(subjectPerformance);

    res.status(200).json({
      success: true,
      data: {
        user: {
          name: user.name,
          streak: user.streak || 0
        },
        techStats: {
          totalQuestions,
          accuracy,
          avgTime,
          complexity
        },
        subjectPerformance,
        weeklyProgress,
        skillMatrix,
        recentTechInterviews,
        improvementTips
      }
    });

  } catch (error) {
    console.error('Technical dashboard error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error',
      error: error.message
    });
  }
});

// ✅ ADD MISSING TECHNICAL DASHBOARD HELPER FUNCTIONS
function calculateSubjectPerformance(interviews) {
  const subjects = ['os', 'cn', 'dbms', 'dsa', 'oop', 'behavioral', 'basic'];
  const result = {};
  
  subjects.forEach(subject => {
    const subjectInterviews = interviews.filter(i => 
      i.subjects && i.subjects.includes(subject)
    );
    
    if (subjectInterviews.length > 0) {
      const totalScore = subjectInterviews.reduce((sum, i) => sum + (i.score || 0), 0);
      const avgScore = Math.round(totalScore / subjectInterviews.length);
      const totalQuestions = subjectInterviews.reduce((sum, i) => sum + (i.totalQuestions || 0), 0);
      const correctAnswers = subjectInterviews.reduce((sum, i) => sum + (i.correctAnswers || 0), 0);
      const accuracy = totalQuestions > 0 ? Math.round((correctAnswers / totalQuestions) * 100) : 0;
      
      result[subject] = {
        name: getSubjectName(subject),
        score: avgScore,
        accuracy,
        questions: totalQuestions,
        correct: correctAnswers
      };
    }
  });
  
  return Object.values(result);
}

function calculateWeeklyProgress(interviews) {
  const weeks = ['Week 1', 'Week 2', 'Week 3', 'Week 4'];
  const today = new Date();
  const oneWeekAgo = new Date(today.getTime() - 28 * 24 * 60 * 60 * 1000); // 4 weeks ago
  
  return weeks.map((week, index) => {
    const weekStart = new Date(oneWeekAgo.getTime() + index * 7 * 24 * 60 * 60 * 1000);
    const weekEnd = new Date(weekStart.getTime() + 7 * 24 * 60 * 60 * 1000);
    
    const weekInterviews = interviews.filter(i => {
      const interviewDate = new Date(i.date);
      return interviewDate >= weekStart && interviewDate < weekEnd;
    });
    
    const weekScore = weekInterviews.length > 0 ? 
      Math.round(weekInterviews.reduce((sum, i) => sum + (i.score || 0), 0) / weekInterviews.length) : 0;
    
    return {
      name: week,
      score: weekScore,
      interviews: weekInterviews.length
    };
  });
}

function calculateSkillScore(interviews, skill) {
  const skillInterviews = interviews.filter(i => {
    if (!i.subjects) return false;
    
    const skillMap = {
      'DSA': ['dsa', 'algorithms', 'data-structures'],
      'SystemDesign': ['system-design', 'architecture'],
      'OOP': ['oop', 'object-oriented'],
      'DBMS': ['dbms', 'database'],
      'OS': ['os', 'operating-systems'],
      'Networks': ['cn', 'networks', 'networking']
    };
    
    const relevantSubjects = skillMap[skill] || [skill.toLowerCase()];
    return i.subjects.some(subject => 
      relevantSubjects.some(rel => subject.toLowerCase().includes(rel))
    );
  });
  
  if (skillInterviews.length === 0) return 70 + Math.random() * 20; // Default score
  
  const avgScore = skillInterviews.reduce((sum, i) => sum + (i.score || 70), 0) / skillInterviews.length;
  return Math.round(Math.min(95, avgScore + Math.random() * 10));
}

function getInterviewType(interview) {
  return interview.type || 'Technical';
}

function getSubjectColor(subject) {
  const colorMap = {
    'os': '#667eea',
    'cn': '#4fd1c5',
    'dbms': '#f6ad55',
    'dsa': '#fc8181',
    'oop': '#9f7aea',
    'behavioral': '#4361ee',
    'basic': '#06d6a0'
  };
  return colorMap[subject] || '#667eea';
}

function generateTechnicalTips(subjectPerformance) {
  const tips = [];
  
  // Sort by lowest score
  const weakAreas = [...subjectPerformance]
    .sort((a, b) => a.score - b.score)
    .slice(0, 2);
  
  weakAreas.forEach((area, index) => {
    tips.push({
      id: index + 1,
      title: `Focus on ${area.name}`,
      description: `Your ${area.name} score is ${area.score}%. Practice more questions in this area.`,
      icon: '🎯',
      color: getSubjectColor(area.name.toLowerCase())
    });
  });
  
  // Add general tips if needed
  if (tips.length < 4) {
    tips.push({
      id: 3,
      title: 'Time Management',
      description: 'Practice answering technical questions within 5-7 minutes.',
      icon: '⏱️',
      color: '#f6ad55'
    });
    
    tips.push({
      id: 4,
      title: 'Code Quality',
      description: 'Focus on writing clean, efficient, and well-documented code.',
      icon: '💻',
      color: '#667eea'
    });
  }
  
  return tips.slice(0, 4);
}

// =============== DEBUG & TEST ROUTES ===============
// Debug route to check interview data
app.get('/api/debug/interviews', authMiddleware, async (req, res) => {
  try {
    const userId = req.user.userId;
    const interviews = await Interview.find({ userId })
      .sort({ date: -1 })
      .limit(5)
      .lean();

    console.log('📊 DEBUG: Found interviews:', interviews.length);
    
    interviews.forEach((interview, index) => {
      console.log(`\nInterview ${index + 1}:`);
      console.log(`  ID: ${interview._id}`);
      console.log(`  Type: ${interview.type}`);
      console.log(`  Score: ${interview.score || 'No score'}`);
      console.log(`  Subjects: ${JSON.stringify(interview.subjects || 'No subjects')}`);
      console.log(`  Questions count: ${interview.questions?.length || interview.totalQuestions || 0}`);
      console.log(`  Status: ${interview.status}`);
      console.log(`  Date: ${interview.date}`);
    });

    res.json({
      success: true,
      count: interviews.length,
      interviews: interviews.map(i => ({
        id: i._id,
        type: i.type,
        score: i.score,
        subjects: i.subjects,
        questionsCount: i.questions?.length || i.totalQuestions || 0,
        hasSubjects: !!i.subjects,
        subjectsArray: i.subjects || [],
        status: i.status,
        date: i.date
      }))
    });

  } catch (error) {
    console.error('Debug error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Create sample interview for testing
app.post('/api/sample-interview', authMiddleware, async (req, res) => {
  try {
    const userId = req.user.userId;
    
    const sampleInterview = new Interview({
      userId: userId,
      type: 'Technical',
      subjects: ['dsa', 'os'],
      questions: [
        {
          id: 1,
          question: 'What is a binary search tree?',
          type: 'technical',
          category: 'Data Structures',
          difficulty: 'medium',
          timeLimit: 120
        },
        {
          id: 2,
          question: 'Explain the difference between process and thread',
          type: 'technical',
          category: 'Operating Systems',
          difficulty: 'medium',
          timeLimit: 180
        }
      ],
      score: 75,
      totalQuestions: 2,
      duration: "00:05:30",
      status: 'completed',
      date: new Date()
    });

    await sampleInterview.save();

    res.json({
      success: true,
      message: 'Sample interview created',
      interview: {
        id: sampleInterview._id,
        type: sampleInterview.type,
        score: sampleInterview.score,
        subjects: sampleInterview.subjects
      }
    });

  } catch (error) {
    console.error('Sample interview error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Test dashboard with sample data
app.get('/api/dashboard/test', authMiddleware, async (req, res) => {
  try {
    const userId = req.user.userId;
    console.log('Testing dashboard for user:', userId);
    
    // Get user
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ success: false, error: 'User not found' });
    }
    
    // Get interviews count
    const interviews = await Interview.find({ userId });
    console.log(`User ${userId} has ${interviews.length} interviews`);
    
    // Test each interview
    interviews.forEach((interview, index) => {
      console.log(`Interview ${index + 1}:`);
      console.log(`  Type: ${interview.type}`);
      console.log(`  Score: ${interview.score}`);
      console.log(`  Subjects: ${JSON.stringify(interview.subjects || interview.technicalSubjects)}`);
      console.log(`  Questions: ${interview.questions?.length || interview.totalQuestions || 0}`);
    });
    
    // Get dashboard data
    const dashboardData = await getDashboardData(userId);
    
    res.json({
      success: true,
      message: 'Dashboard test completed',
      user: {
        name: user.name,
        id: user._id,
        streak: user.streak || 0
      },
      stats: {
        totalInterviews: interviews.length,
        hasSubjectsField: interviews.some(i => i.subjects),
        hasTechnicalSubjectsField: interviews.some(i => i.technicalSubjects),
        hasQuestionsField: interviews.some(i => i.questions)
      },
      dashboardData: dashboardData
    });
    
  } catch (error) {
    console.error('Dashboard test error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Test route for debugging
app.post('/api/test-route', (req, res) => {
    console.log('✅ Test route hit! Body:', req.body);
    res.json({
        success: true,
        message: 'Test route is working!',
        received: req.body,
        time: new Date().toISOString()
    });
});

// =============== AUTH ROUTES ===============
// Login - UPDATED WITH STREAK TRACKING
app.post('/api/login', async (req, res) => {
    try {
        const { identifier, password } = req.body;
        if (!identifier || !password) {
            return res.status(400).json({ success: false, error: 'Email/Username and password required' });
        }

        let user;
        if (identifier.includes('@')) {
            user = await User.findOne({ email: identifier.toLowerCase() });
        } else {
            user = await User.findOne({ username: identifier });
        }

        if (!user) return res.status(401).json({ success: false, error: 'Invalid credentials' });

        const isPasswordValid = await user.comparePassword(password);
        if (!isPasswordValid) return res.status(401).json({ success: false, error: 'Invalid credentials' });

        // ✅ ADDED: STREAK TRACKING
        const today = new Date();
        const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
        const lastLogin = user.lastLogin ? new Date(user.lastLogin) : null;

        if (lastLogin) {
            const lastLoginStart = new Date(lastLogin.getFullYear(), lastLogin.getMonth(), lastLogin.getDate());
            const diffDays = Math.floor((todayStart - lastLoginStart) / (1000 * 60 * 60 * 24));
            
            if (diffDays === 1) {
                // Consecutive day login
                user.streak = (user.streak || 0) + 1;
            } else if (diffDays > 1) {
                // Streak broken
                user.streak = 1;
            }
        } else {
            // First login
            user.streak = 1;
        }

        user.lastLogin = today;
        await user.save();

        const token = jwt.sign({ userId: user._id, email: user.email }, JWT_SECRET, { expiresIn: '7d' });

        // Create session
        const session = new Session({
            userId: user._id,
            token: token,
            userAgent: req.headers['user-agent'],
            ipAddress: req.ip || req.connection.remoteAddress
        });
        await session.save();

        res.json({
            success: true,
            message: 'Login successful',
            token,
            user: {
                id: user._id,
                name: user.name,
                username: user.username,
                email: user.email,
                photo: user.photo,
                streak: user.streak || 0,
                createdAt: user.createdAt
            }
        });
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ success: false, error: 'Server error' });
    }
});

app.post('/api/google-login', async (req, res) => {
  try {
    const { credential } = req.body;

    if (!credential) {
      return res.status(400).json({
        success: false,
        error: 'Google credential missing'
      });
    }

    const ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: process.env.GOOGLE_CLIENT_ID
    });

    const payload = ticket.getPayload();
    const { sub, name, email, picture } = payload;

    let user = await User.findOne({ email });

    if (!user) {
      const baseUsername = email.split('@')[0].replace(/[^a-z0-9]/gi, '').toLowerCase();
      let username = baseUsername;
      let i = 1;

      while (await User.findOne({ username })) {
        username = `${baseUsername}${i++}`;
      }

      user = await User.create({
        name,
        username,
        email,
        googleId: sub,
        photo: picture,
        provider: 'google',
        streak: 1,
        lastLogin: new Date()
      });
    } else {
      // Update streak for existing user
      const today = new Date();
      const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
      const lastLogin = user.lastLogin ? new Date(user.lastLogin) : null;

      if (lastLogin) {
        const lastLoginStart = new Date(lastLogin.getFullYear(), lastLogin.getMonth(), lastLogin.getDate());
        const diffDays = Math.floor((todayStart - lastLoginStart) / (1000 * 60 * 60 * 24));
        
        if (diffDays === 1) {
          user.streak = (user.streak || 0) + 1;
        } else if (diffDays > 1) {
          user.streak = 1;
        }
      } else {
        user.streak = 1;
      }
      user.lastLogin = today;
      await user.save();
    }

    const token = jwt.sign(
      { userId: user._id, email: user.email },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    await Session.create({
      userId: user._id,
      token,
      userAgent: req.headers['user-agent'],
      ipAddress: req.ip
    });

    res.json({
      success: true,
      token,
      user
    });

  } catch (err) {
    console.error('Google auth error:', err);
    res.status(401).json({
      success: false,
      error: 'Google authentication failed'
    });
  }
});

// Signup
app.post('/api/signup', async (req, res) => {
    try {
        const { name, username, email, password } = req.body;

        if (!name || !username || !email || !password) {
            return res.status(400).json({ success: false, error: 'All fields are required' });
        }

        const trimmedUsername = username.trim();
        if (trimmedUsername.length < 3 || trimmedUsername.length > 20) {
            return res.status(400).json({ success: false, error: 'Username must be 3-20 characters' });
        }

        const passwordError = validatePassword(password);
        if (passwordError) return res.status(400).json({ success: false, error: passwordError });

        const existingUser = await User.findOne({ $or: [{ email: email.toLowerCase() }, { username: trimmedUsername }] });
        if (existingUser) {
            const field = existingUser.email === email.toLowerCase() ? 'Email' : 'Username';
            return res.status(409).json({ success: false, error: `${field} already registered` });
        }

        const newUser = new User({
            name: name.trim(),
            username: trimmedUsername,
            email: email.toLowerCase().trim(),
            password,
            streak: 1,
            lastLogin: new Date()
        });

        await newUser.save();

        const token = jwt.sign({ userId: newUser._id, email: newUser.email }, JWT_SECRET, { expiresIn: '7d' });

        // Create session
        const session = new Session({
            userId: newUser._id,
            token: token,
            userAgent: req.headers['user-agent'],
            ipAddress: req.ip || req.connection.remoteAddress
        });
        await session.save();

        res.status(201).json({
            success: true,
            message: 'Account created successfully!',
            token,
            user: {
                id: newUser._id,
                name: newUser.name,
                username: newUser.username,
                email: newUser.email,
                streak: 1,
                createdAt: newUser.createdAt
            }
        });
    } catch (error) {
        console.error('Signup error:', error);
        res.status(500).json({ success: false, error: 'Server error' });
    }
});

// Profile
app.get('/api/profile', authMiddleware, async (req, res) => {
    try {
        const user = await User.findById(req.user.userId).select('-password');
        if (!user) return res.status(404).json({ success: false, error: 'User not found' });

        res.json({ success: true, user });
    } catch (error) {
        console.error('Profile error:', error);
        res.status(500).json({ success: false, error: 'Server error' });
    }
});

// Logout
app.post('/api/logout', authMiddleware, async (req, res) => {
    try {
        const authHeader = req.headers['authorization'];
        const token = authHeader?.split(' ')[1];
        
        if (token) {
            await Session.deleteOne({ token });
        }
        
        res.json({ success: true, message: 'Logged out successfully' });
    } catch (error) {
        console.error('Logout error:', error);
        res.status(500).json({ success: false, error: 'Server error' });
    }
});

// =============== OTP PASSWORD RESET ROUTES ===============
// Forgot Password (OTP version)
app.post('/api/forgot-password', async (req, res) => {
    try {
        const { email } = req.body;
        if (!email) {
            return res.status(400).json({ success: false, error: 'Email is required' });
        }

        const user = await User.findOne({ email: email.toLowerCase() });
        if (!user) {
            // For security, return success even if user doesn't exist
            return res.json({
                success: true,
                message: 'If an account exists with this email, an OTP has been sent'
            });
        }

        // Generate 6-digit OTP
        const otp = crypto.randomInt(100000, 999999).toString();
        const otpExpiry = Date.now() + 10 * 60 * 1000; // 10 minutes

        // Store OTP in user document
        user.resetPasswordOTP = otp;
        user.resetPasswordOTPExpiry = otpExpiry;
        await user.save();

        // Send OTP via email
        const emailResult = await emailService.sendPasswordResetOTP(
            user.email,
            otp,
            user.name
        );

        if (!emailResult.success) {
            console.error('❌ OTP email sending failed:', emailResult.error);
            return res.status(500).json({
                success: false,
                error: 'Failed to send OTP. Please try again later.'
            });
        }

        res.json({
            success: true,
            message: 'OTP sent to your email',
            email: user.email, // Return email for client-side reference
            otpExpiresIn: 10 // minutes
        });

    } catch (error) {
        console.error('❌ Forgot password error:', error);
        res.status(500).json({
            success: false,
            error: 'Server error. Please try again later.'
        });
    }
});

// Verify OTP
app.post('/api/verify-otp', async (req, res) => {
    try {
        const { email, otp } = req.body;
        
        if (!email || !otp) {
            return res.status(400).json({
                success: false,
                error: 'Email and OTP are required'
            });
        }

        const user = await User.findOne({
            email: email.toLowerCase(),
            resetPasswordOTP: otp,
            resetPasswordOTPExpiry: { $gt: Date.now() }
        });

        if (!user) {
            return res.status(400).json({
                success: false,
                error: 'Invalid or expired OTP'
            });
        }

        // Mark OTP as used
        user.resetPasswordOTP = undefined;
        user.resetPasswordOTPExpiry = undefined;
        await user.save();

        // Create a verification token for the reset session
        const resetToken = jwt.sign({
            userId: user._id,
            email: user.email,
            type: 'password_reset_otp'
        }, JWT_SECRET, { expiresIn: '15m' });

        res.json({
            success: true,
            message: 'OTP verified successfully',
            resetToken: resetToken,
            email: user.email
        });

    } catch (error) {
        console.error('❌ Verify OTP error:', error);
        res.status(500).json({
            success: false,
            error: 'Server error. Please try again later.'
        });
    }
});

// Reset Password (OTP version)
app.post('/api/reset-password', async (req, res) => {
    try {
        const { resetToken, password, confirmPassword } = req.body;
        
        if (!resetToken || !password || !confirmPassword) {
            return res.status(400).json({
                success: false,
                error: 'All fields are required'
            });
        }

        if (password !== confirmPassword) {
            return res.status(400).json({
                success: false,
                error: 'Passwords do not match'
            });
        }

        const passwordError = validatePassword(password);
        if (passwordError) {
            return res.status(400).json({
                success: false,
                error: passwordError
            });
        }

        // Verify reset token
        const decoded = jwt.verify(resetToken, JWT_SECRET);
        if (decoded.type !== 'password_reset_otp') {
            return res.status(400).json({
                success: false,
                error: 'Invalid reset session'
            });
        }

        const user = await User.findById(decoded.userId);
        if (!user) {
            return res.status(404).json({
                success: false,
                error: 'User not found'
            });
        }

        // Update password
        user.password = password;
        await user.save();

        // Invalidate all sessions
        await Session.deleteMany({ userId: user._id });

        res.json({
            success: true,
            message: 'Password reset successfully! You can now login with your new password.'
        });

    } catch (error) {
        console.error('❌ Reset password error:', error);
        if (error.name === 'TokenExpiredError') {
            return res.status(400).json({
                success: false,
                error: 'Reset session expired. Please start over.'
            });
        }
        if (error.name === 'JsonWebTokenError') {
            return res.status(400).json({
                success: false,
                error: 'Invalid reset session'
            });
        }
        res.status(500).json({
            success: false,
            error: 'Server error. Please try again later.'
        });
    }
});

// Debug Token
app.post('/api/debug-token', async (req, res) => {
    try {
        const authHeader = req.headers['authorization'];
        const token = authHeader?.split(' ')[1];
        
        console.log('🔍 Debug Token:', {
            hasHeader: !!authHeader,
            header: authHeader,
            token: token ? `${token.substring(0, 20)}...` : 'No token',
            tokenLength: token?.length
        });
        
        if (!token) {
            return res.json({ error: 'No token provided' });
        }
        
        // Try to decode without verification first
        const decodedWithoutVerify = jwt.decode(token);
        
        console.log('📝 Decoded token (without verify):', decodedWithoutVerify);
        
        // Now try with verification
        try {
            const decoded = jwt.verify(token, JWT_SECRET);
            res.json({
                valid: true,
                decoded: decoded,
                message: 'Token is valid'
            });
        } catch (verifyError) {
            res.json({
                valid: false,
                error: verifyError.message,
                decoded: decodedWithoutVerify
            });
        }
        
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Test OTP Email Route
app.get('/api/test-email', async (req, res) => {
    try {
        console.log('🧪 Testing OTP email service...');
        const testResult = await emailService.sendPasswordResetOTP(
            'test@example.com',
            '123456',
            'Test User'
        );

        if (testResult.success) {
            res.json({ 
                success: true, 
                message: 'Test OTP email sent successfully!', 
                previewUrl: testResult.previewUrl 
            });
        } else {
            res.status(500).json({ 
                success: false, 
                error: 'Failed to send test OTP email: ' + testResult.error 
            });
        }
    } catch (error) {
        console.error('❌ Test OTP email error:', error);
        res.status(500).json({ 
            success: false, 
            error: error.message 
        });
    }
});

// Test AI route
app.get('/api/ai/test-public', async (req, res) => {
    try {
        console.log('\n🧪 Testing Hugging Face AI...');
        
        const HuggingFaceService = require('./ai/HuggingFaceService');
        const hf = new HuggingFaceService();
        
        const result = await hf.generateInterviewQuestions(
            ['os', 'cn'],
            'quick',
            'test-user-id'
        );
        
        res.json({
            success: true,
            result: result,
            message: 'Hugging Face AI test completed'
        });
        
    } catch (error) {
        console.error('Test error:', error);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

// Test AI generation without auth
app.post('/api/ai/generate-test', async (req, res) => {
    try {
        const { subjects, interviewType } = req.body;
        
        console.log('🧪 AI Generate Test (No Auth):', { subjects, interviewType });
        
        if (!subjects || !Array.isArray(subjects) || subjects.length === 0) {
            return res.status(400).json({
                success: false,
                error: 'Please select at least one subject'
            });
        }
        
        // Load Groq service
        const GroqQuestionService = require('./services/GroqQuestionService');
        const groqService = new GroqQuestionService();
        
        // Generate questions WITHOUT user ID
        const result = await groqService.generateQuestions(
            subjects, 
            interviewType || 'quick'
        );
        
        console.log('📊 Test Generation Result:', {
            success: result.success,
            questionsCount: result.questions?.length,
            isAI: result.isAI
        });
        
        // Create a mock interview ID for testing
        const mockInterviewId = 'test-' + Date.now();
        
        res.json({
            success: true,
            interviewId: mockInterviewId,
            questions: result.questions,
            isAI: result.isAI,
            source: result.source,
            message: `Test: Generated ${result.questions.length} questions`
        });
        
    } catch (error) {
        console.error('❌ Test generate error:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to generate interview questions',
            details: error.message
        });
    }
});

// Generate AI Interview (Main Route)
app.post('/api/ai/generate', authMiddleware, async (req, res) => {
    try {
        const { subjects, interviewType } = req.body;
        const userId = req.user.userId;
        
        console.log('🎯 AI Generate Request:', { subjects, interviewType, userId });
        
        if (!subjects || !Array.isArray(subjects) || subjects.length === 0) {
            return res.status(400).json({
                success: false,
                error: 'Please select at least one subject'
            });
        }
        
        // Validate interview type
        const validTypes = ['quick', 'timed', 'mock'];
        const finalType = validTypes.includes(interviewType) ? interviewType : 'quick';
        
        // Load Groq service
        const GroqQuestionService = require('./services/GroqQuestionService');
        const groqService = new GroqQuestionService();
        
        // Check if it's resume-based
        let resumePath = null;
        if (subjects.includes('resume')) {
            // Find user's active resume
            const resume = await Resume.findOne({ 
                userId: userId, 
                isActive: true 
            });
            
            if (resume && fs.existsSync(resume.filePath)) {
                resumePath = resume.filePath;
                console.log(`📄 Using resume: ${resume.originalFilename}`);
                
                // Remove 'resume' from subjects array as it's handled separately
                subjects = subjects.filter(subject => subject !== 'resume');
            } else {
                console.log('⚠️ Resume selected but not found, using regular subjects');
            }
        }
        
        // Generate questions
        const result = await groqService.generateQuestions(
            subjects, 
            finalType, 
            userId, 
            resumePath
        );
        
        console.log('📊 Generation Result:', {
            success: result.success,
            isAI: result.isAI,
            questionsCount: result.questions?.length,
            source: result.source || 'subjects'
        });
        
        // Create interview record
        const interview = new Interview({
            userId: userId,
            type: result.source === 'resume' ? 'Resume Based AI' : 'AI Generated',
            subjects: subjects,
            questions: result.questions,
            totalQuestions: result.questions.length,
            status: 'generated',
            metadata: {
                isAI: result.isAI,
                source: result.source,
                model: result.model
            }
        });
        
        await interview.save();
        
        res.json({
            success: true,
            interviewId: interview._id,
            questions: result.questions,
            isAI: result.isAI,
            source: result.source,
            message: `Generated ${result.questions.length} ${result.source === 'resume' ? 'resume-based' : 'subject-based'} questions`
        });
        
    } catch (error) {
        console.error('❌ Generate error:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to generate interview questions',
            details: error.message
        });
    }
});

// Get AI Interview by ID
app.get('/api/ai/interview/:id', authMiddleware, async (req, res) => {
    try {
        const interview = await Interview.findOne({
            _id: req.params.id,
            userId: req.user.userId
        });
        
        if (!interview) {
            return res.status(404).json({
                success: false,
                error: 'Interview not found'
            });
        }
        
        res.json({
            success: true,
            interview: {
                id: interview._id,
                type: interview.type,
                subjects: interview.subjects,
                questions: interview.questions,
                totalQuestions: interview.totalQuestions,
                date: interview.date,
                status: interview.status
            }
        });
        
    } catch (error) {
        console.error('Get interview error:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to get interview'
        });
    }
});

// Save Interview Answers
app.post('/api/ai/interview/:id/answers', authMiddleware, async (req, res) => {
    try {
        const { answers, score, feedback } = req.body;
        const interviewId = req.params.id;
        const userId = req.user.userId;
        
        const interview = await Interview.findOne({
            _id: interviewId,
            userId: userId
        });
        
        if (!interview) {
            return res.status(404).json({
                success: false,
                error: 'Interview not found'
            });
        }
        
        // Update interview with answers
        interview.answers = answers || {};
        if (score !== undefined) interview.score = score;
        if (feedback) interview.feedback = feedback;
        interview.status = 'completed';
        
        await interview.save();
        
        // Update user stats
        await User.findByIdAndUpdate(userId, {
            $inc: { interviewsCompleted: 1 }
        });
        
        res.json({
            success: true,
            message: 'Interview answers saved successfully'
        });
        
    } catch (error) {
        console.error('Save answers error:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to save answers'
        });
    }
});

// Get User's AI Interviews
app.get('/api/ai/interviews', authMiddleware, async (req, res) => {
    try {
        const interviews = await Interview.find({
            userId: req.user.userId
        })
        .sort({ date: -1 })
        .limit(20);
        
        res.json({
            success: true,
            interviews: interviews.map(interview => ({
                id: interview._id,
                type: interview.type,
                subjects: interview.subjects,
                questionsCount: interview.questions.length,
                score: interview.score,
                date: interview.date,
                status: interview.status
            }))
        });
        
    } catch (error) {
        console.error('Get interviews error:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to get interviews'
        });
    }
});

// =============== RESUME UPLOAD ROUTES ===============

// Configure storage for resume files
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        const uploadDir = 'uploads/resumes/';
        if (!fs.existsSync(uploadDir)) {
            fs.mkdirSync(uploadDir, { recursive: true });
        }
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        const userId = req.user ? req.user.userId : 'guest';
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, `resume-${userId}-${uniqueSuffix}${path.extname(file.originalname)}`);
    }
});

// File filter
const fileFilter = (req, file, cb) => {
    const allowedTypes = ['.pdf', '.doc', '.docx', '.txt', '.rtf'];
    const ext = path.extname(file.originalname).toLowerCase();
    
    if (allowedTypes.includes(ext)) {
        cb(null, true);
    } else {
        cb(new Error(`Invalid file type. Allowed: ${allowedTypes.join(', ')}`), false);
    }
};

// Initialize multer
const upload = multer({
    storage: storage,
    fileFilter: fileFilter,
    limits: { fileSize: 5 * 1024 * 1024 } // 5MB max
});

// File size formatting helper
function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

// Upload Resume
app.post('/api/resume/upload', authMiddleware, upload.single('resume'), async (req, res) => {
    try {
        console.log('📁 Resume upload for user:', req.user.userId);
        
        if (!req.file) {
            return res.status(400).json({ 
                success: false, 
                error: 'No file uploaded or invalid file type' 
            });
        }

        // Deactivate any existing active resume
        await Resume.updateMany(
            { userId: req.user.userId, isActive: true },
            { $set: { isActive: false } }
        );

        // Save new resume to database
        const resume = new Resume({
            userId: req.user.userId,
            originalFilename: req.file.originalname,
            storedFilename: req.file.filename,
            filePath: req.file.path,
            fileSize: req.file.size,
            fileType: path.extname(req.file.originalname).toLowerCase(),
            isActive: true
        });

        await resume.save();

        res.json({
            success: true,
            message: 'Resume uploaded successfully',
            resume: {
                id: resume._id,
                originalName: resume.originalFilename,
                fileSize: formatFileSize(resume.fileSize),
                fileType: resume.fileType,
                uploadDate: resume.uploadDate,
                downloadUrl: `/api/resume/download/${resume._id}`
            }
        });

    } catch (error) {
        console.error('❌ Resume upload error:', error);
        
        // Clean up uploaded file if error
        if (req.file && fs.existsSync(req.file.path)) {
            try {
                fs.unlinkSync(req.file.path);
            } catch (unlinkError) {
                console.error('Failed to clean up file:', unlinkError);
            }
        }
        
        res.status(500).json({ 
            success: false, 
            error: 'Failed to upload resume' 
        });
    }
});

// Get current active resume
app.get('/api/resume/current', authMiddleware, async (req, res) => {
    try {
        const resume = await Resume.findOne({ 
            userId: req.user.userId, 
            isActive: true 
        });

        if (!resume) {
            return res.json({
                success: true,
                hasResume: false,
                message: 'No resume uploaded yet'
            });
        }

        res.json({
            success: true,
            hasResume: true,
            resume: {
                id: resume._id,
                originalName: resume.originalFilename,
                fileSize: formatFileSize(resume.fileSize),
                fileType: resume.fileType,
                uploadDate: resume.uploadDate,
                downloadUrl: `/api/resume/download/${resume._id}`
            }
        });
    } catch (error) {
        console.error('❌ Get resume error:', error);
        res.status(500).json({ 
            success: false, 
            error: 'Failed to get resume info' 
        });
    }
});

// Download resume
app.get('/api/resume/download/:id', authMiddleware, async (req, res) => {
    try {
        const resume = await Resume.findOne({ 
            _id: req.params.id, 
            userId: req.user.userId 
        });

        if (!resume) {
            return res.status(404).json({ 
                success: false, 
                error: 'Resume not found' 
            });
        }

        if (!fs.existsSync(resume.filePath)) {
            return res.status(404).json({ 
                success: false, 
                error: 'Resume file not found on server' 
            });
        }

        res.download(resume.filePath, resume.originalFilename);
    } catch (error) {
        console.error('❌ Download resume error:', error);
        res.status(500).json({ 
            success: false, 
            error: 'Failed to download resume' 
        });
    }
});

// Delete resume
app.delete('/api/resume/:id', authMiddleware, async (req, res) => {
    try {
        const resume = await Resume.findOne({ 
            _id: req.params.id, 
            userId: req.user.userId 
        });

        if (!resume) {
            return res.status(404).json({ 
                success: false, 
                error: 'Resume not found' 
            });
        }

        // Delete file from filesystem
        if (fs.existsSync(resume.filePath)) {
            fs.unlinkSync(resume.filePath);
        }

        // Delete from database
        await Resume.deleteOne({ _id: resume._id });

        res.json({
            success: true,
            message: 'Resume deleted successfully'
        });
    } catch (error) {
        console.error('❌ Delete resume error:', error);
        res.status(500).json({ 
            success: false, 
            error: 'Failed to delete resume' 
        });
    }
});

// =============== AI FEEDBACK ROUTES ===============
// Generate AI Feedback for completed interview - ✅ FIXED VERSION
app.post('/api/ai/interview/:id/feedback', authMiddleware, async (req, res) => {
    try {
        const interviewId = req.params.id;
        const userId = req.user.userId;
        const { questions, answers, totalTime, subjects } = req.body;
        
        console.log('🤖 AI Feedback Request:', { 
            interviewId, 
            userId, 
            questionsCount: questions?.length,
            answersCount: Object.keys(answers || {}).length 
        });
        
        // Find the interview
        const interview = await Interview.findOne({
            _id: interviewId,
            userId: userId
        });
        
        if (!interview) {
            return res.status(404).json({
                success: false,
                error: 'Interview not found'
            });
        }
        
        // Check if interview is completed
        if (interview.status !== 'completed') {
            return res.status(400).json({
                success: false,
                error: 'Interview must be completed before generating feedback'
            });
        }
        
        // Generate AI feedback - ✅ ALREADY IMPORTED AT TOP
        const aiService = new AIFeedbackService();
        
        console.log('🧠 Generating AI feedback...');
        const feedback = await aiService.generateFeedback(
            questions || interview.questions,
            answers || interview.answers,
            totalTime || 0,
            subjects || interview.subjects
        );
        
        // ✅ FIXED: Save feedback in correct format
        interview.aiEvaluation = {
            overallScore: feedback.overallScore,
            strengths: feedback.strengths || [],
            improvements: feedback.improvements || [],
            communicationPoints: feedback.communicationPoints || [],
            recommendations: feedback.recommendations || [], // ✅ CORRECT FIELD NAME
            questionFeedback: feedback.questionFeedback || [],
            generatedAt: new Date()
        };
        
        // ✅ FIXED: Save question-by-question feedback to questions
        if (feedback.questionFeedback && feedback.questionFeedback.length > 0) {
            interview.questions = interview.questions.map((q, index) => {
                // Find matching feedback using flexible ID matching
                const questionFeedback = feedback.questionFeedback.find(f => {
                    const feedbackId = f.questionId;
                    const questionId = q.id || q._id || (index + 1);
                    
                    // Handle both string and number IDs
                    if (!feedbackId || !questionId) return false;
                    
                    return feedbackId.toString() === questionId.toString() ||
                           parseInt(feedbackId) === parseInt(questionId);
                });
                
                // Create new question object with feedback
                const questionObj = q.toObject ? q.toObject() : q;
                return {
                    ...questionObj,
                    aiFeedback: questionFeedback || null
                };
            });
        }
        
        await interview.save();
        
        console.log('✅ AI Feedback generated successfully');
        
        // ✅ FIXED: Return correct response format
        res.json({
            success: true,
            feedback: {
                overallScore: feedback.overallScore,
                strengths: feedback.strengths || [],
                improvements: feedback.improvements || [],
                communicationPoints: feedback.communicationPoints || [],
                recommendations: feedback.recommendations || [], // ✅ CORRECT
                questionFeedback: feedback.questionFeedback || [],
                generatedAt: new Date()
            },
            message: 'AI feedback generated successfully'
        });
        
    } catch (error) {
        console.error('❌ AI Feedback error:', error);
        
        // Return fallback feedback if AI service fails
        const aiService = new AIFeedbackService();
        const fallbackFeedback = aiService.getFallbackFeedback();
        
        res.json({
            success: true,
            feedback: {
                overallScore: fallbackFeedback.overallScore,
                strengths: fallbackFeedback.strengths,
                improvements: fallbackFeedback.improvements,
                communicationPoints: fallbackFeedback.communicationPoints,
                recommendations: fallbackFeedback.recommendations, // ✅ CORRECT
                questionFeedback: fallbackFeedback.questionFeedback || [],
                generatedAt: new Date()
            },
            message: 'AI feedback generated (fallback mode)'
        });
    }
});

// Get AI Feedback for interview - ✅ FIXED VERSION
app.get('/api/ai/interview/:id/feedback', authMiddleware, async (req, res) => {
    try {
        const interviewId = req.params.id;
        const userId = req.user.userId;
        
        const interview = await Interview.findOne({
            _id: interviewId,
            userId: userId
        });
        
        if (!interview) {
            return res.status(404).json({
                success: false,
                error: 'Interview not found'
            });
        }
        
        if (!interview.aiEvaluation) {
            return res.status(404).json({
                success: false,
                error: 'No AI feedback found for this interview'
            });
        }
        
        // ✅ FIXED: Map correctly for frontend
        res.json({
            success: true,
            feedback: {
                overallScore: interview.aiEvaluation.overallScore,
                strengths: interview.aiEvaluation.strengths || [],
                improvements: interview.aiEvaluation.improvements || [],
                communicationPoints: interview.aiEvaluation.communicationPoints || [],
                recommendations: interview.aiEvaluation.recommendations || interview.aiEvaluation.suggestions || [], // ✅ HANDLES BOTH
                questionFeedback: interview.aiEvaluation.questionFeedback || [],
                generatedAt: interview.aiEvaluation.generatedAt
            }
        });
        
    } catch (error) {
        console.error('❌ Get feedback error:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to get AI feedback'
        });
    }
});

// =============== ERROR HANDLING ===============
// 404 handler
app.use('*', (req, res) => {
    console.log(`❌ 404 Route not found: ${req.method} ${req.originalUrl}`);
    res.status(404).json({ 
        success: false, 
        error: 'Route not found',
        requested: `${req.method} ${req.originalUrl}`
    });
});

// Global error handler
app.use((err, req, res, next) => {
    console.error('❌ Unhandled error:', err);
    
    // Handle multer errors
    if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
            return res.status(400).json({
                success: false,
                error: 'File too large. Maximum size is 5MB.'
            });
        }
        return res.status(400).json({
            success: false,
            error: `File upload error: ${err.message}`
        });
    }
    
    res.status(500).json({ 
        success: false, 
        error: 'Internal server error' 
    });
});

// =============== START SERVER ===============
app.listen(PORT, () => {
    console.log(`🚀 Server running on port ${PORT}`);
    console.log(`🌐 API: http://localhost:${PORT}`);
    console.log(`🌍 CORS enabled for: ${CLIENT_URL}`);
    console.log(`📧 Email service: ${process.env.GMAIL_USER ? 'Configured' : 'Not configured'}`);
    console.log(`🔐 OTP Password Reset: ✅ ACTIVE`);
    console.log(`🤖 AI Feedback Service: ✅ LOADED`);
    console.log(`📊 Dashboard System: ✅ COMPLETE WITH TECHNICAL DASHBOARD`);
    console.log(`🔥 Streak Tracking: ✅ ENABLED`);
});