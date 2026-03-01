require('dotenv').config();
const fs = require('fs');
const path = require('path');
const pdf = require('pdf-parse');

class GroqQuestionService {
  constructor() {
    this.apiKey = process.env.GROQ_API_KEY;
    this.baseURL = 'https://api.groq.com/openai/v1/chat/completions';

    if (!this.isValidAPIKey()) {
      console.warn('⚠️ GROQ_API_KEY not found or invalid');
    } else {
      console.log('✅ Groq Question Service Initialized');
    }
  }

  /* =====================================================
     MAIN ENTRY
  ===================================================== */
  async generateQuestions(subjects, interviewType, userId = null, resumePath = null) {
    try {
      console.log('🤖 Starting question generation:', {
        subjects,
        interviewType,
        hasResume: !!resumePath,
        apiKeyValid: this.isValidAPIKey()
      });

      if (!this.isValidAPIKey()) {
        console.log('🔄 Using fallback (invalid API key)');
        return this.getFallbackResponse(subjects, interviewType, resumePath);
      }

      let questions;

      if (resumePath && fs.existsSync(resumePath)) {
        console.log('📄 Generating resume-based questions');
        questions = await this.generateResumeBasedQuestions(resumePath, interviewType);
      } else {
        console.log('📚 Generating subject-based questions');
        questions = await this.generateSubjectBasedQuestions(subjects, interviewType);
      }

      console.log('✅ Generation complete:', {
        questionCount: questions.length,
        isAI: true
      });

      return {
        success: true,
        questions,
        isAI: true,
        source: resumePath ? 'resume' : 'subjects',
        model: 'llama-3.1-8b-instant'
      };

    } catch (error) {
      console.error('❌ Groq generation failed:', {
        message: error.message,
        stack: error.stack
      });
      return this.getFallbackResponse(subjects, interviewType, resumePath);
    }
  }

  /* =====================================================
     RESUME BASED
  ===================================================== */
  async generateResumeBasedQuestions(resumePath, interviewType) {
    const resumeText = await this.extractResumeText(resumePath);
    if (!resumeText || resumeText.length < 100) {
      console.log('📄 Resume text too short or empty, using fallback');
      return this.getResumeFallbackQuestions(this.getQuestionCount(interviewType));
    }

    console.log(`📄 Extracted resume text (${resumeText.length} chars)`);
    const prompt = this.buildResumePrompt(resumeText, interviewType);
    const response = await this.callGroqAPI(prompt, true);
    return this.parseQuestionResponse(response, this.getQuestionCount(interviewType));
  }

  async extractResumeText(filePath) {
    try {
      const ext = path.extname(filePath).toLowerCase();
      console.log(`📄 Extracting resume text from: ${filePath} (${ext})`);
      
      if (ext === '.pdf') {
        const dataBuffer = fs.readFileSync(filePath);
        const data = await pdf(dataBuffer);
        const text = data.text || '';
        console.log(`📄 PDF extracted: ${text.length} characters`);
        return text;
      }
      
      const text = fs.readFileSync(filePath, 'utf8').substring(0, 3000);
      console.log(`📄 Text file extracted: ${text.length} characters`);
      return text;
    } catch (error) {
      console.error('❌ Resume extraction failed:', error.message);
      return '';
    }
  }

  buildResumePrompt(resumeText, interviewType) {
    const count = this.getQuestionCount(interviewType);
    return `
You are an expert technical interviewer. Generate EXACTLY ${count} interview questions based on this resume.

RESUME CONTENT:
${resumeText.substring(0, 2000)}

IMPORTANT: Return ONLY a valid JSON array with this exact structure:
[
  {
    "id": 1,
    "question": "Your question here?",
    "type": "technical|behavioral|project",
    "category": "Resume-Based",
    "difficulty": "easy|medium|hard",
    "timeLimit": 60,
    "basedOn": "Which specific part of resume this question is based on"
  }
]

Rules:
1. Questions should cover technical skills, projects, and experiences mentioned
2. Include ${Math.ceil(count * 0.6)} technical questions and ${Math.ceil(count * 0.4)} behavioral/project questions
3. Mix difficulties: ${Math.ceil(count * 0.3)} easy, ${Math.ceil(count * 0.4)} medium, ${Math.ceil(count * 0.3)} hard
4. Make questions specific to the resume content
`;
  }

  /* =====================================================
     SUBJECT BASED
  ===================================================== */
  async generateSubjectBasedQuestions(subjects, interviewType) {
    const prompt = this.buildSubjectPrompt(subjects, interviewType);
    const response = await this.callGroqAPI(prompt);
    return this.parseQuestionResponse(response, this.getQuestionCount(interviewType));
  }

  buildSubjectPrompt(subjects, interviewType) {
    const count = this.getQuestionCount(interviewType);
    return `
You are an expert technical interviewer. Generate EXACTLY ${count} interview questions on: ${subjects.join(', ')}.

IMPORTANT: Return ONLY a valid JSON array with this exact structure:
[
  {
    "id": 1,
    "question": "Your question here?",
    "type": "technical",
    "category": "${subjects[0] || 'General'}",
    "difficulty": "easy|medium|hard",
    "timeLimit": 60,
    "basedOn": ""
  }
]

Rules:
1. Make questions varied and practical
2. Mix difficulties: ${Math.ceil(count * 0.3)} easy, ${Math.ceil(count * 0.4)} medium, ${Math.ceil(count * 0.3)} hard
3. Include different types: ${subjects.length > 1 ? 'cover all selected subjects' : 'cover different aspects of the subject'}
4. Questions should be answerable in 1-2 minutes each
`;
  }

  /* =====================================================
     GROQ API
  ===================================================== */
  async callGroqAPI(prompt, isResume = false) {
    // Add better validation before making the call
    if (!this.isValidAPIKey()) {
      console.warn('⚠️ Invalid API key, using fallback');
      throw new Error('Invalid API key');
    }

    try {
      console.log('🤖 Calling Groq API...', {
        promptLength: prompt.length,
        isResume: isResume,
        apiKeyStart: this.apiKey ? `${this.apiKey.substring(0, 10)}...` : 'none'
      });

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 30000); // 30 second timeout

      const res = await fetch(this.baseURL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          model: 'llama-3.1-8b-instant',
          messages: [
            { 
              role: 'system', 
              content: 'You are a helpful assistant that generates interview questions. Return ONLY valid JSON array.' 
            },
            { role: 'user', content: prompt }
          ],
          temperature: isResume ? 0.7 : 0.8,
          max_tokens: 2000,
          response_format: { type: "json_object" }
        }),
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      console.log('📥 Groq API Response Status:', res.status, res.statusText);

      if (!res.ok) {
        const errorText = await res.text();
        console.error('❌ Groq API Error Response:', errorText);
        
        if (res.status === 401) {
          throw new Error('Invalid API key or unauthorized');
        } else if (res.status === 429) {
          throw new Error('Rate limited. Please try again later.');
        } else if (res.status >= 500) {
          throw new Error('Groq API server error');
        } else {
          throw new Error(`Groq API failed: ${res.status} ${res.statusText}`);
        }
      }

      const data = await res.json();
      console.log('✅ Groq API Success:', {
        hasChoices: !!data.choices,
        contentLength: data.choices?.[0]?.message?.content?.length || 0
      });
      
      if (!data.choices || !data.choices[0] || !data.choices[0].message) {
        throw new Error('Invalid response format from Groq API');
      }
      
      return data.choices[0].message.content;
    } catch (error) {
      console.error('❌ Groq API call failed:', error.message);
      
      if (error.name === 'AbortError') {
        throw new Error('Groq API request timeout (30s)');
      }
      
      if (error.message.includes('fetch failed')) {
        throw new Error('Network error. Check if Groq API is accessible.');
      }
      
      throw error;
    }
  }

  /* =====================================================
     PARSING + VALIDATION
  ===================================================== */
  parseQuestionResponse(content, expectedCount) {
    try {
      console.log('📝 Parsing AI response...');
      
      // Clean the content first
      const cleanedContent = content.trim();
      
      // Try to extract JSON if it's wrapped in markdown
      let jsonStr = cleanedContent;
      if (cleanedContent.includes('```json')) {
        const match = cleanedContent.match(/```json\n([\s\S]*?)\n```/);
        if (match && match[1]) {
          jsonStr = match[1].trim();
        }
      } else if (cleanedContent.includes('```')) {
        const match = cleanedContent.match(/```\n([\s\S]*?)\n```/);
        if (match && match[1]) {
          jsonStr = match[1].trim();
        }
      }
      
      console.log('Cleaned JSON string length:', jsonStr.length);
      
      const parsed = JSON.parse(jsonStr);
      let arr = [];
      
      // Handle different response formats
      if (Array.isArray(parsed)) {
        arr = parsed;
      } else if (parsed.questions && Array.isArray(parsed.questions)) {
        arr = parsed.questions;
      } else if (parsed.interviewQuestions && Array.isArray(parsed.interviewQuestions)) {
        arr = parsed.interviewQuestions;
      } else if (typeof parsed === 'object') {
        // Convert object values to array if needed
        arr = Object.values(parsed).filter(item => 
          typeof item === 'object' && item.question
        );
      }
      
      console.log(`✅ Parsed ${arr.length} questions from AI response`);
      return this.validateAndLimitQuestions(arr, expectedCount);
    } catch (parseError) {
      console.error('❌ JSON parsing failed:', parseError.message);
      console.log('Raw content sample:', content.substring(0, 500));
      
      // Try to extract questions from text
      const extracted = this.extractQuestionsFromText(content);
      console.log(`Extracted ${extracted.length} questions from text`);
      return this.validateAndLimitQuestions(extracted, expectedCount);
    }
  }

  validateAndLimitQuestions(questions, expectedCount) {
    const validQuestions = questions
      .filter(q => q && (q.question || q.text))
      .slice(0, expectedCount)
      .map((q, i) => ({
        id: q.id || i + 1,
        question: q.question || q.text || `Question ${i + 1}`,
        type: this.normalizeType(q.type) || 'technical',
        category: q.category || 'General',
        difficulty: this.normalizeDifficulty(q.difficulty) || 'medium',
        timeLimit: typeof q.timeLimit === 'number' ? q.timeLimit : 60,
        basedOn: q.basedOn || q.reference || ''
      }));
    
    console.log(`✅ Validated ${validQuestions.length} questions`);
    return validQuestions;
  }

  normalizeType(type) {
    if (!type) return 'technical';
    const t = type.toLowerCase();
    if (t.includes('behavior') || t.includes('soft')) return 'behavioral';
    if (t.includes('project') || t.includes('experience')) return 'project';
    if (t.includes('scenario') || t.includes('situational')) return 'scenario';
    if (t.includes('hr') || t.includes('human')) return 'hr';
    return 'technical';
  }

  normalizeDifficulty(diff) {
    if (!diff) return 'medium';
    const d = diff.toLowerCase();
    if (d.includes('easy') || d === 'beginner') return 'easy';
    if (d.includes('hard') || d === 'expert' || d === 'advanced') return 'hard';
    if (d.includes('medium') || d === 'intermediate') return 'medium';
    return 'medium';
  }

  extractQuestionsFromText(text) {
    const lines = text.split('\n');
    const questions = [];
    
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if ((line.includes('?') || line.startsWith('Q:')) && line.length > 10) {
        let questionText = line.replace(/^Q\d*[:.]\s*/, '').replace(/^-\s*/, '').trim();
        
        // Try to get the next line if the question continues
        if (questionText.length < 50 && i + 1 < lines.length) {
          const nextLine = lines[i + 1].trim();
          if (nextLine && !nextLine.includes('?') && !nextLine.startsWith('A:')) {
            questionText += ' ' + nextLine;
            i++; // Skip next line since we used it
          }
        }
        
        if (questionText.length > 10) {
          questions.push({
            question: questionText,
            type: 'technical',
            category: 'Extracted',
            difficulty: 'medium',
            timeLimit: 60
          });
        }
      }
    }
    
    return questions;
  }

  /* =====================================================
     FALLBACKS
  ===================================================== */
  getFallbackResponse(subjects, interviewType, resumePath) {
    console.log('🔄 Using fallback questions');
    const questions = resumePath
      ? this.getResumeFallbackQuestions(this.getQuestionCount(interviewType))
      : this.getSubjectFallbackQuestions(subjects, interviewType);

    return {
      success: true,
      questions,
      isAI: false,
      source: 'fallback',
      model: 'fallback'
    };
  }

  getResumeFallbackQuestions(count) {
    const questions = [
      { id: 1, question: "Explain a project from your resume that you're most proud of.", type: "project", category: "Resume", difficulty: "medium", timeLimit: 90 },
      { id: 2, question: "Which technical skill on your resume are you strongest in, and give an example of how you used it?", type: "technical", category: "Resume", difficulty: "medium", timeLimit: 75 },
      { id: 3, question: "Describe a challenge you solved in a previous role mentioned on your resume.", type: "behavioral", category: "Resume", difficulty: "medium", timeLimit: 75 },
      { id: 4, question: "What programming languages/frameworks from your resume do you have the most experience with?", type: "technical", category: "Resume", difficulty: "easy", timeLimit: 60 },
      { id: 5, question: "How does your education/background prepare you for technical roles?", type: "behavioral", category: "Resume", difficulty: "medium", timeLimit: 75 }
    ];
    
    return questions.slice(0, count);
  }

  getSubjectFallbackQuestions(subjects, interviewType) {
    const count = this.getQuestionCount(interviewType);
    const questions = [];
    
    for (let i = 0; i < count; i++) {
      const subject = subjects[i % subjects.length] || 'core concepts';
      const difficulties = ['easy', 'medium', 'hard'];
      const difficulty = difficulties[i % 3];
      
      questions.push({
        id: i + 1,
        question: `Explain ${subject} ${this.getQuestionTemplate(subject, i)}?`,
        type: 'technical',
        category: subject.charAt(0).toUpperCase() + subject.slice(1),
        difficulty: difficulty,
        timeLimit: difficulty === 'easy' ? 60 : difficulty === 'medium' ? 75 : 90
      });
    }
    
    return questions;
  }

  getQuestionTemplate(subject, index) {
    const templates = [
      `concept ${index + 1}`,
      `key principle ${index + 1}`,
      `main advantage ${index + 1}`,
      `practical application ${index + 1}`,
      `common challenge ${index + 1}`,
      `best practice ${index + 1}`
    ];
    return templates[index % templates.length];
  }

  /* =====================================================
     UTILS
  ===================================================== */
  getQuestionCount(type) {
    const counts = { quick: 5, timed: 10, mock: 15 };
    return counts[type] || 5;
  }

  isValidAPIKey() {
    return this.apiKey && this.apiKey.startsWith('gsk_') && this.apiKey.length > 30;
  }
}

module.exports = GroqQuestionService;