// server/services/AIFeedbackService.js
require('dotenv').config();

class AIFeedbackService {
  constructor() {
    this.apiKey = process.env.GROQ_API_KEY;
    this.baseURL = 'https://api.groq.com/openai/v1/chat/completions';
  }

  async generateFeedback(questions, answers, totalTime, subjects) {
    try {
      console.log('🤖 Generating AI feedback...');
      
      // Prepare Q&A pairs
      const qaPairs = questions.map(q => ({
        question: q.question,
        category: q.category,
        difficulty: q.difficulty,
        answer: answers[q.id] || answers[q.id.toString()] || 'No answer provided'
      }));

      const prompt = this.buildFeedbackPrompt(qaPairs, totalTime, subjects);
      const feedback = await this.callGroqAPI(prompt);
      
      return this.parseFeedback(feedback);
      
    } catch (error) {
      console.error('AI Feedback error:', error);
      return this.getFallbackFeedback();
    }
  }

  buildFeedbackPrompt(qaPairs, totalTime, subjects) {
    const formattedQAs = qaPairs.map((qa, index) => `
Question ${index + 1} (${qa.difficulty} ${qa.category}):
"${qa.question}"
Your Answer: "${qa.answer}"
`).join('\n');

    return `As an expert technical interview coach, analyze these interview responses and provide detailed feedback.

INTERVIEW DETAILS:
- Subjects: ${subjects.join(', ')}
- Total Time: ${Math.floor(totalTime / 60)} minutes ${totalTime % 60} seconds
- Questions Answered: ${qaPairs.length}

QUESTIONS AND ANSWERS:
${formattedQAs}

ANALYSIS REQUESTED:
1. Overall performance score (0-100) - be strict but fair
2. 3-4 key strengths observed
3. 3-4 areas for improvement
4. Key Communication Points: Focus on 3-4 most important communication aspects that need attention
   
5. For EACH question, provide:
   - The user's original answer
   - An improved version with more depth/examples
6. 4-5 actionable recommendations for next time

CRITICAL: Return ONLY valid JSON in this exact format:
{
  "overallScore": 85,
  "strengths": ["strength1", "strength2", "strength3"],
  "improvements": ["improvement1", "improvement2", "improvement3"],
  "communicationPoints": [
    {
      "point": "Clarity & Structure",
      "feedback": "Brief specific feedback about clarity and structure...",
      "importance": "high" // or "medium" or "low"
    }
  ],
  "questionFeedback": [
    {
      "questionId": 1,
      "userAnswer": "User's original answer here",
      "improvedAnswer": "Detailed improved answer here with examples and structure"
    }
  ],
  "recommendations": ["rec1", "rec2", "rec3", "rec4"]
}`;
  }

  async callGroqAPI(prompt) {
    const response = await fetch(this.baseURL, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: 'llama-3.1-8b-instant',
        messages: [
          {
            role: 'system',
            content: 'You are an expert technical interview coach. Be constructive, specific, and actionable. Provide honest feedback that helps improvement. Keep communication points concise and focused on the most critical areas.'
          },
          { role: 'user', content: prompt }
        ],
        temperature: 0.7,
        max_tokens: 3000,
        response_format: { type: "json_object" }
      })
    });

    if (!response.ok) {
      throw new Error(`Groq API error: ${response.status}`);
    }

    const data = await response.json();
    return data.choices[0].message.content;
  }

  parseFeedback(content) {
    try {
      return JSON.parse(content);
    } catch (error) {
      console.error('Feedback parse error:', error);
      return this.getFallbackFeedback();
    }
  }

  getFallbackFeedback() {
    return {
      overallScore: 75,
      strengths: [
        "Good understanding of basic concepts",
        "Clear communication of simple ideas",
        "Attempts to structure answers logically"
      ],
      improvements: [
        "Need more depth in technical explanations",
        "Add real-world examples to answers",
        "Practice time management on complex questions"
      ],
      communicationPoints: [
        {
          point: "Clarity & Structure",
          feedback: "Organize answers with clear introduction, main points, and conclusion",
          importance: "high"
        },
        {
          point: "Technical Depth",
          feedback: "Add more technical details and implementation specifics",
          importance: "high"
        },
        {
          point: "Confidence",
          feedback: "Speak with more authority and conviction",
          importance: "medium"
        }
      ],
      questionFeedback: [],
      recommendations: [
        "Practice explaining concepts to non-technical people",
        "Record and review your answers for clarity",
        "Study standard answer structures",
        "Prepare 3 examples for each common topic"
      ]
    };
  }
}

module.exports = AIFeedbackService;