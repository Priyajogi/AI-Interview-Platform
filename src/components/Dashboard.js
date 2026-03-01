// src/components/Dashboard.js
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, 
  PieChart, Pie, Cell, ResponsiveContainer,
  AreaChart, Area, Legend,
  RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar,
  ComposedChart
} from 'recharts';
import axiosInstance from '../api/axiosConfig';
import './Dashboard.css';

// Memoized StatBox Component
const StatBox = React.memo(({ icon, value, label, index }) => {
  const colors = ['#667eea', '#4fd1c5', '#f6ad55', '#fc8181'];
  const bgColors = ['rgba(102, 126, 234, 0.1)', 'rgba(79, 209, 197, 0.1)', 'rgba(246, 173, 85, 0.1)', 'rgba(252, 129, 129, 0.1)'];
  
  return (
    <div className="stat-box" style={{ borderTop: `4px solid ${colors[index]}` }}>
      <div className="stat-icon" style={{ background: bgColors[index], color: colors[index] }}>
        {icon}
      </div>
      <div className="stat-content">
        <h2>{value}</h2>
        <p>{label}</p>
      </div>
    </div>
  );
});

StatBox.displayName = 'StatBox';

const Dashboard = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  
  // Modal states
  const [showPerformanceModal, setShowPerformanceModal] = useState(false);
  const [showWeakAreasModal, setShowWeakAreasModal] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [showFeedbackModal, setShowFeedbackModal] = useState(false);
  const [showInterviewDetailsModal, setShowInterviewDetailsModal] = useState(false);
  const [showAllInterviewsModal, setShowAllInterviewsModal] = useState(false); // NEW
  
  // Selected interview states
  const [selectedInterviewForFeedback, setSelectedInterviewForFeedback] = useState(null);
  const [selectedInterviewForDetails, setSelectedInterviewForDetails] = useState(null);
  const [loadingFeedback, setLoadingFeedback] = useState(false);
  const [loadingDetails, setLoadingDetails] = useState(false);
  
  // Report states
  const [selectedInterview, setSelectedInterview] = useState(null);
  const [interviewList, setInterviewList] = useState([]);
  const [loadingInterviews, setLoadingInterviews] = useState(false);
  const [reportFormat, setReportFormat] = useState('pdf');
  const [downloadOptions, setDownloadOptions] = useState({
    fullFeedback: true,
    questionsAnswers: true,
    performanceSummary: true,
    rawData: false
  });
  
  // All interviews state
  const [allInterviews, setAllInterviews] = useState([]);
  const [loadingAllInterviews, setLoadingAllInterviews] = useState(false);
  
  const [activeTab, setActiveTab] = useState('overview');
  const [dashboardData, setDashboardData] = useState({
    user: { name: '', streak: 0 },
    stats: { totalInterviews: 0, avgScore: 0, bestScore: 0, improvement: 0 },
    performanceData: [],
    pieData: [],
    categoryData: [],
    recentInterviews: [],
    tips: []
  });

  // Memoized default data functions
  const getDefaultPerformanceData = useCallback(() => [
    { name: 'W1', score: 65, color: '#667eea' },
    { name: 'W2', score: 72, color: '#4fd1c5' },
    { name: 'W3', score: 78, color: '#f6ad55' },
    { name: 'W4', score: 82, color: '#fc8181' },
    { name: 'W5', score: 85, color: '#9f7aea' },
    { name: 'W6', score: 82, color: '#667eea' }
  ], []);

  const getDefaultPieData = useCallback(() => [
    { name: 'Technical', value: 35, color: '#667eea' },
    { name: 'Behavioral', value: 30, color: '#4fd1c5' },
    { name: 'HR', value: 20, color: '#f6ad55' },
    { name: 'Scenario', value: 15, color: '#fc8181' }
  ], []);

  const getDefaultCategoryData = useCallback(() => [
    { name: 'Technical', score: 75, questions: 25, color: '#667eea' },
    { name: 'Behavioral', score: 82, questions: 18, color: '#4fd1c5' },
    { name: 'HR', score: 88, questions: 15, color: '#f6ad55' }
  ], []);

  const getDefaultTips = useCallback(() => [
    { id: 1, title: 'Technical Skills', description: 'Focus on system design questions.', icon: '🎯', color: '#667eea' },
    { id: 2, title: 'Communication', description: 'Practice speaking clearly and concisely.', icon: '💬', color: '#4fd1c5' },
    { id: 3, title: 'Time Management', description: 'Work on answering within 2-3 minutes.', icon: '⏱️', color: '#f6ad55' },
    { id: 4, title: 'Consistency', description: 'Maintain your streak!', icon: '📈', color: '#fc8181' }
  ], []);

  // Get user data from localStorage as fallback
  const getStoredUserData = useCallback(() => {
    try {
      const storedUser = JSON.parse(localStorage.getItem('interviewAppUser'));
      return {
        name: storedUser?.name || '',
        streak: storedUser?.streak || 0
      };
    } catch {
      return { name: '', streak: 0 };
    }
  }, []);

  const getDefaultData = useCallback(() => ({
    user: getStoredUserData(),
    stats: { totalInterviews: 0, avgScore: 0, bestScore: 0, improvement: 0 },
    performanceData: getDefaultPerformanceData(),
    pieData: getDefaultPieData(),
    categoryData: getDefaultCategoryData(),
    recentInterviews: [],
    tips: getDefaultTips()
  }), [getDefaultPerformanceData, getDefaultPieData, getDefaultCategoryData, getDefaultTips, getStoredUserData]);

  // Fetch dashboard data from backend
  const fetchDashboardData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      
      const storedUser = getStoredUserData();
      
      const response = await axiosInstance.get('/dashboard');
      
      if (response.data && response.data.success) {
        const backendData = response.data.data;
        
        setDashboardData({
          user: backendData.user || storedUser || { name: '', streak: 0 },
          stats: backendData.stats || { 
            totalInterviews: 0, 
            avgScore: 0, 
            bestScore: 0, 
            improvement: 0 
          },
          performanceData: Array.isArray(backendData.performanceData) ? backendData.performanceData : getDefaultPerformanceData(),
          pieData: backendData.pieData || getDefaultPieData(),
          categoryData: backendData.categoryData || getDefaultCategoryData(),
          recentInterviews: backendData.recentInterviews || [],
          tips: backendData.tips || getDefaultTips()
        });
      } else {
        throw new Error('Invalid response format from server');
      }
    } catch (err) {
      console.error('❌ Fetch error details:', err);
      setError('Failed to load dashboard data. Using sample data.');
      setDashboardData(getDefaultData());
    } finally {
      setLoading(false);
    }
  }, [getDefaultData, getDefaultPerformanceData, getDefaultPieData, getDefaultCategoryData, getDefaultTips, getStoredUserData]);

  // Fetch all interviews for the modal
  const fetchAllInterviews = useCallback(async () => {
    setLoadingAllInterviews(true);
    try {
      const response = await axiosInstance.get('/all-interviews');
      if (response.data && response.data.success) {
        setAllInterviews(response.data.interviews || []);
      }
    } catch (err) {
      console.error('Error fetching all interviews:', err);
    } finally {
      setLoadingAllInterviews(false);
    }
  }, []);

  // Fetch single interview details with AI feedback
  const fetchInterviewDetails = useCallback(async (interviewId) => {
    try {
      console.log('Fetching details for interview ID:', interviewId);
      const response = await axiosInstance.get(`/ai/interview-details/${interviewId}`);
      console.log('API Response:', response.data);
      
      if (response.data && response.data.success) {
        return response.data.interview;
      }
      return null;
    } catch (err) {
      console.error('Error fetching interview details:', err);
      return null;
    }
  }, []);

  // Logout handler
  const handleLogout = useCallback(async () => {
    try {
      localStorage.removeItem('enc_token');
      localStorage.removeItem('interviewAppUser');
      
      await axiosInstance.post('/logout').catch(err => {
        console.warn('Logout API call failed:', err);
      });
      
      navigate('/login', { replace: true });
    } catch (err) {
      console.error('Logout error:', err);
      localStorage.removeItem('enc_token');
      localStorage.removeItem('interviewAppUser');
      navigate('/login', { replace: true });
    }
  }, [navigate]);

  // Fetch data on component mount
  useEffect(() => {
    fetchDashboardData();
    
    const intervalId = setInterval(() => {
      fetchDashboardData();
    }, 300000);

    return () => clearInterval(intervalId);
  }, [fetchDashboardData]);

  // Navigation handlers
  const handleStartInterview = useCallback(() => {
    navigate('/interview');
  }, [navigate]);

  const handleRefresh = useCallback(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  // Modal handlers
  const openPerformanceModal = useCallback(() => {
    setShowPerformanceModal(true);
    setActiveTab('overview');
  }, []);

  const closePerformanceModal = useCallback(() => {
    setShowPerformanceModal(false);
  }, []);

  const openWeakAreasModal = useCallback(() => {
    setShowWeakAreasModal(true);
  }, []);

  const closeWeakAreasModal = useCallback(() => {
    setShowWeakAreasModal(false);
  }, []);

  const openReportModal = useCallback(() => {
    setShowReportModal(true);
    setSelectedInterview(null);
    fetchAllInterviews(); // Reuse for report modal
  }, [fetchAllInterviews]);

  const closeReportModal = useCallback(() => {
    setShowReportModal(false);
    setSelectedInterview(null);
  }, []);

  // NEW: All Interviews modal handlers
  const openAllInterviewsModal = useCallback(() => {
    setShowAllInterviewsModal(true);
    fetchAllInterviews(); // Fetch all interviews
  }, [fetchAllInterviews]);

  const closeAllInterviewsModal = useCallback(() => {
    setShowAllInterviewsModal(false);
  }, []);

  // Recent Interviews modal handlers
  const handleViewAIFeedback = useCallback(async (interview) => {
    if (!interview || !interview.id) {
      console.error('Invalid interview object:', interview);
      alert('Cannot load feedback: Invalid interview data');
      return;
    }
    
    setLoadingFeedback(true);
    try {
      console.log('Fetching AI feedback for interview:', interview.id);
      const fullInterview = await fetchInterviewDetails(interview.id);
      
      if (fullInterview) {
        console.log('Full interview data received:', fullInterview);
        setSelectedInterviewForFeedback(fullInterview);
        setShowFeedbackModal(true);
      } else {
        alert('Could not load AI feedback. Please try again.');
      }
    } catch (err) {
      console.error('Error fetching feedback:', err);
      alert('Failed to load AI feedback. Please try again.');
    } finally {
      setLoadingFeedback(false);
    }
  }, [fetchInterviewDetails]);

  const handleViewInterviewDetails = useCallback(async (interview) => {
    if (!interview || !interview.id) {
      console.error('Invalid interview object:', interview);
      alert('Cannot load details: Invalid interview data');
      return;
    }
    
    setLoadingDetails(true);
    try {
      console.log('Fetching details for interview:', interview.id);
      const fullInterview = await fetchInterviewDetails(interview.id);
      
      if (fullInterview) {
        console.log('Full interview details received:', fullInterview);
        setSelectedInterviewForDetails(fullInterview);
        setShowInterviewDetailsModal(true);
      } else {
        alert('Could not load interview details. Please try again.');
      }
    } catch (err) {
      console.error('Error fetching details:', err);
      alert('Failed to load interview details. Please try again.');
    } finally {
      setLoadingDetails(false);
    }
  }, [fetchInterviewDetails]);

  const closeFeedbackModal = useCallback(() => {
    setShowFeedbackModal(false);
    setSelectedInterviewForFeedback(null);
  }, []);

  const closeInterviewDetailsModal = useCallback(() => {
    setShowInterviewDetailsModal(false);
    setSelectedInterviewForDetails(null);
  }, []);

  // Handle interview selection for report
  const handleInterviewSelect = useCallback(async (interview) => {
    const fullInterview = await fetchInterviewDetails(interview.id);
    if (fullInterview) {
      setSelectedInterview(fullInterview);
    }
  }, [fetchInterviewDetails]);

  // Handle download option toggle
  const handleDownloadOptionToggle = useCallback((option) => {
    setDownloadOptions(prev => ({
      ...prev,
      [option]: !prev[option]
    }));
  }, []);

  // Generate PDF Report
  const generatePDFReport = useCallback((data) => {
    // Create HTML content for the report
    const htmlContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Interview Report - ${data.interview.type}</title>
        <style>
          body { font-family: Arial, sans-serif; margin: 40px; }
          h1 { color: #667eea; }
          .header { border-bottom: 2px solid #667eea; padding-bottom: 10px; }
          .score { font-size: 24px; font-weight: bold; color: ${data.interview.score >= 70 ? '#48bb78' : data.interview.score >= 50 ? '#ed8936' : '#f56565'}; }
          .section { margin: 20px 0; }
          .section h2 { color: #4a5568; }
          .feedback-item { margin: 10px 0; padding: 10px; background: #f7fafc; border-radius: 5px; }
          table { width: 100%; border-collapse: collapse; }
          th, td { border: 1px solid #e2e8f0; padding: 8px; text-align: left; }
          th { background: #edf2f7; }
          .footer { margin-top: 30px; font-size: 12px; color: #718096; text-align: center; }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>🤖 AI Interview Report</h1>
          <p>Generated: ${new Date(data.generatedAt).toLocaleString()}</p>
        </div>
        
        <div class="section">
          <h2>Interview Details</h2>
          <p><strong>Type:</strong> ${data.interview.type}</p>
          <p><strong>Date:</strong> ${data.interview.date}</p>
          <p><strong>Score:</strong> <span class="score">${data.interview.score}%</span></p>
          <p><strong>Subjects:</strong> ${data.interview.subjects?.join(', ') || 'N/A'}</p>
        </div>

        ${data.feedback ? `
        <div class="section">
          <h2>🤖 AI Feedback</h2>
          <div class="feedback-item">
            <h3>Overall Score: ${data.feedback.overallScore}%</h3>
            
            <h4>✅ Strengths</h4>
            <ul>
              ${(data.feedback.strengths || []).map(s => `<li>${s}</li>`).join('')}
            </ul>
            
            <h4>📈 Areas to Improve</h4>
            <ul>
              ${(data.feedback.improvements || []).map(s => `<li>${s}</li>`).join('')}
            </ul>
            
            <h4>💡 Recommendations</h4>
            <ul>
              ${(data.feedback.recommendations || []).map(s => `<li>${s}</li>`).join('')}
            </ul>
          </div>
        </div>
        ` : ''}

        ${data.questions ? `
        <div class="section">
          <h2>📝 Questions & Answers</h2>
          <table>
            <tr>
              <th>#</th>
              <th>Question</th>
              <th>Your Answer</th>
            </tr>
            ${(data.questions.list || []).map((q, index) => `
              <tr>
                <td>${index + 1}</td>
                <td>${q.question}</td>
                <td>${data.questions.answers[q.id] || 'No answer'}</td>
              </tr>
            `).join('')}
          </table>
        </div>
        ` : ''}

        ${data.summary ? `
        <div class="section">
          <h2>📊 Performance Summary</h2>
          <p><strong>Total Questions:</strong> ${data.summary.totalQuestions}</p>
          <p><strong>Final Score:</strong> ${data.summary.score}%</p>
          <p><strong>Subjects Covered:</strong> ${data.summary.subjects.join(', ')}</p>
        </div>
        ` : ''}

        ${data.rawData ? `
        <div class="section">
          <h2>📋 Raw Data</h2>
          <pre style="background: #f7fafc; padding: 10px; overflow: auto;">${JSON.stringify(data.rawData, null, 2)}</pre>
        </div>
        ` : ''}

        <div class="footer">
          <p>Generated by AI Interview Coach • ${new Date().getFullYear()}</p>
        </div>
      </body>
      </html>
    `;

    // Create blob and download
    const blob = new Blob([htmlContent], { type: 'text/html' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `interview-report-${data.interview.type}-${new Date().toISOString().split('T')[0]}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
  }, []);

  // Generate CSV Report
  const generateCSVReport = useCallback((data) => {
    let csvContent = '';
    
    // Interview Info
    csvContent += 'INTERVIEW REPORT\n';
    csvContent += `Generated,${new Date(data.generatedAt).toLocaleString()}\n`;
    csvContent += `Type,${data.interview.type}\n`;
    csvContent += `Date,${data.interview.date}\n`;
    csvContent += `Score,${data.interview.score}%\n`;
    csvContent += `Subjects,${data.interview.subjects?.join('; ') || 'N/A'}\n\n`;

    // AI Feedback
    if (data.feedback) {
      csvContent += 'AI FEEDBACK\n';
      csvContent += `Overall Score,${data.feedback.overallScore}%\n`;
      
      csvContent += 'Strengths\n';
      (data.feedback.strengths || []).forEach(s => csvContent += `,${s}\n`);
      
      csvContent += 'Areas to Improve\n';
      (data.feedback.improvements || []).forEach(s => csvContent += `,${s}\n`);
      
      csvContent += 'Recommendations\n';
      (data.feedback.recommendations || []).forEach(s => csvContent += `,${s}\n`);
      csvContent += '\n';
    }

    // Questions & Answers
    if (data.questions) {
      csvContent += 'QUESTIONS AND ANSWERS\n';
      csvContent += 'Question ID,Question,Your Answer\n';
      (data.questions.list || []).forEach((q, index) => {
        csvContent += `${index + 1},"${q.question.replace(/"/g, '""')}","${(data.questions.answers[q.id] || 'No answer').replace(/"/g, '""')}"\n`;
      });
      csvContent += '\n';
    }

    // Performance Summary
    if (data.summary) {
      csvContent += 'PERFORMANCE SUMMARY\n';
      csvContent += `Total Questions,${data.summary.totalQuestions}\n`;
      csvContent += `Final Score,${data.summary.score}%\n`;
      csvContent += `Subjects Covered,"${data.summary.subjects.join(', ')}"\n`;
    }

    // Create blob and download
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `interview-report-${data.interview.type}-${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
  }, []);

  // Handle report generation
  const handleGenerateReport = useCallback(() => {
    if (!selectedInterview) {
      alert('Please select an interview first');
      return;
    }

    // Count selected options
    const selectedCount = Object.values(downloadOptions).filter(Boolean).length;
    
    if (selectedCount === 0) {
      alert('Please select at least one item to download');
      return;
    }

    // Create report data
    const reportData = {
      interview: {
        id: selectedInterview.id,
        type: selectedInterview.type,
        date: selectedInterview.date,
        score: selectedInterview.score,
        subjects: selectedInterview.subjects || []
      },
      feedback: downloadOptions.fullFeedback ? selectedInterview.aiFeedback : null,
      questions: downloadOptions.questionsAnswers ? {
        list: selectedInterview.questions || [],
        answers: selectedInterview.answers || {}
      } : null,
      summary: downloadOptions.performanceSummary ? {
        totalQuestions: selectedInterview.questions?.length || 0,
        score: selectedInterview.score,
        subjects: selectedInterview.subjects || []
      } : null,
      rawData: downloadOptions.rawData ? selectedInterview : null,
      generatedAt: new Date().toISOString()
    };

    // Generate file based on format
    if (reportFormat === 'pdf') {
      generatePDFReport(reportData);
    } else if (reportFormat === 'csv') {
      generateCSVReport(reportData);
    }

    closeReportModal();
  }, [selectedInterview, reportFormat, downloadOptions, generatePDFReport, generateCSVReport, closeReportModal]);

  // Calculate weak areas (score < 70)
  const weakAreas = useMemo(() => {
    return dashboardData.categoryData.filter(cat => cat.score < 70);
  }, [dashboardData.categoryData]);

  // Memoized quick actions data
  const quickActions = useMemo(() => [
    { id: 1, icon: '🎤', label: 'Practice Interview', color: '#667eea', action: handleStartInterview },
    { id: 2, icon: '🎯', label: 'Weak Areas', color: '#f72585', action: openWeakAreasModal },
    { id: 3, icon: '📊', label: 'Analytics', color: '#f6ad55', action: openPerformanceModal },
    { id: 4, icon: '📄', label: 'Generate Report', color: '#4fd1c5', action: openReportModal }
  ], [handleStartInterview, openWeakAreasModal, openPerformanceModal, openReportModal]);

  // Custom label for pie chart
  const renderCustomizedLabel = useCallback(({ cx, cy, midAngle, innerRadius, outerRadius, percent }) => {
    const RADIAN = Math.PI / 180;
    const radius = innerRadius + (outerRadius - innerRadius) * 0.5;
    const x = cx + radius * Math.cos(-midAngle * RADIAN);
    const y = cy + radius * Math.sin(-midAngle * RADIAN);

    return (
      <text x={x} y={y} fill="white" textAnchor="middle" dominantBaseline="central" fontSize="10" fontWeight="bold">
        {`${(percent * 100).toFixed(0)}%`}
      </text>
    );
  }, []);

  // Loading state
  if (loading) {
    return (
      <div className="dashboard-loading" role="status" aria-live="polite">
        <div className="loading-spinner">
          <div className="spinner" aria-hidden="true"></div>
          <p>Loading your dashboard data...</p>
        </div>
      </div>
    );
  }

  // Error state
  if (error && !dashboardData.user.name) {
    return (
      <div className="dashboard-error">
        <div className="error-content">
          <h2>⚠️ Error Loading Dashboard</h2>
          <p>{error}</p>
          <button onClick={handleRefresh} className="retry-btn">
            🔄 Retry
          </button>
        </div>
      </div>
    );
  }

  const { user, stats, performanceData, pieData, categoryData, recentInterviews, tips } = dashboardData;

  return (
    <div className="dashboard">
      {/* Header Section */}
      <header className="dashboard-header">
        <div className="header-left">
          <h1>🎯 Hey {user.name || 'there'}! Ready to ace another interview?</h1>
          <p className="subtitle">Let's track your progress and level up your interview skills! 💪</p>
          <button onClick={handleRefresh} className="refresh-btn" aria-label="Refresh dashboard data">
            🔄 Refresh Data
          </button>
        </div>
        <div className="header-right">
          <div className="streak-badge" aria-label={`${user.streak} day streak`}>
            <span className="fire-icon">🔥</span>
            <span>🔥 {user.streak} Day Streak - Keep the fire burning!</span>
          </div>
          <div className="header-actions">
            <button 
              className="primary-btn"
              onClick={handleStartInterview}
              aria-label="Start practice interview"
            >
              <span className="btn-icon">🚀</span>
              Start Practice Interview
            </button>
            <button 
              className="logout-btn"
              onClick={handleLogout}
              aria-label="Logout"
            >
              🚪 Logout
            </button>
          </div>
        </div>
      </header>

      <section className="stats-section" aria-label="Statistics overview">
        <StatBox 
          icon="📊"
          value={stats.totalInterviews}
          label="Total Interviews"
          index={0}
        />
        <StatBox 
          icon="📈"
          value={`${stats.avgScore}%`}
          label="Average Score"
          index={1}
        />
        <StatBox 
          icon="🏆"
          value={`${stats.bestScore}%`}
          label="Best Score"
          index={2}
        />
        <StatBox 
          icon="🔥"
          value={stats.improvement}
          label="Improvement"
          index={3}
        />
      </section>

      <main className="content-section">
        {/* Performance Chart Box */}
        <article className="content-box chart-box same-height">
          <div className="box-header">
            <h3>
              <span className="box-icon">📈</span>
              Performance Trend
            </h3>
            <button 
              className="view-btn"
              onClick={openPerformanceModal}
              aria-label="View detailed analytics"
            >
              View Details →
            </button>
          </div>
          <div className="chart-container-same">
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={performanceData} aria-label="Performance trend chart">
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" stroke="#718096" fontSize={11} />
                <YAxis stroke="#718096" fontSize={11} domain={[0, 100]} />
                <Tooltip 
                  contentStyle={{ 
                    background: 'white',
                    border: 'none',
                    borderRadius: '8px',
                    boxShadow: '0 4px 12px rgba(0, 0, 0, 0.1)'
                  }}
                  labelStyle={{ color: '#667eea', fontWeight: 'bold', fontSize: '12px' }}
                />
                <Bar 
                  dataKey="score" 
                  name="Score (%)" 
                  radius={[6, 6, 0, 0]}
                  background={{ fill: '#f1f5f9' }}
                >
                  {performanceData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color || '#667eea'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </article>

        {/* Recent Interviews Box */}
        <article className="content-box interviews-box same-height">
          <div className="box-header">
            <h3>
              <span className="box-icon">🕐</span>
              Recent Interviews
            </h3>
            <button 
              className="view-btn"
              onClick={openAllInterviewsModal} // UPDATED: Now opens modal
              aria-label="View all interviews"
            >
              View All →
            </button>
          </div>
          <div className="interviews-container-same">
            {recentInterviews.length > 0 ? (
              recentInterviews.map((interview) => (
                <div key={interview.id} className="interview-card-same">
                  <div className="interview-header-same">
                    <div className="interview-type-same" style={{ 
                      background: (pieData.find(p => p.name === interview.type)?.color || '#667eea') + '20',
                      color: pieData.find(p => p.name === interview.type)?.color || '#667eea'
                    }}>
                      {interview.type}
                    </div>
                    <div className="interview-date-same">{interview.date}</div>
                  </div>
                  <div className="interview-body-same">
                    <div className="score-display-same">
                      <div className="score-value-same">{interview.score}%</div>
                      <div className="score-bar-same">
                        <div 
                          className="score-fill-same"
                          style={{ 
                            width: `${interview.score}%`,
                            background: `linear-gradient(90deg, ${pieData.find(p => p.name === interview.type)?.color || '#667eea'}, ${(pieData.find(p => p.name === interview.type)?.color || '#667eea')}80)`
                          }}
                        ></div>
                      </div>
                    </div>
                    <div className="interview-actions-same">
                      <button 
                        className="view-details-btn-same"
                        onClick={() => handleViewInterviewDetails(interview)}
                        disabled={loadingDetails}
                        aria-label={`View details for ${interview.type} interview`}
                      >
                        {loadingDetails ? 'Loading...' : 'Details'}
                      </button>
                      {interview.hasFeedback && (
                        <button 
                          className="ai-feedback-btn-same"
                          onClick={() => handleViewAIFeedback(interview)}
                          disabled={loadingFeedback}
                          aria-label={`View AI feedback for ${interview.type} interview`}
                        >
                          {loadingFeedback ? 'Loading...' : 'AI Feedback'}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className="no-interviews">
                <p>No interviews yet. Start your first practice!</p>
                <button onClick={handleStartInterview} className="start-first-btn">
                  🎤 Start First Interview
                </button>
              </div>
            )}
          </div>
        </article>

        {/* Category Performance Box */}
        <article className="content-box category-box same-height">
          <div className="box-header">
            <h3>
              <span className="box-icon">🎯</span>
              Category Performance
            </h3>
          </div>
          <div className="categories-container-same">
            {categoryData.length > 0 ? (
              categoryData.map((category, index) => (
                <div key={index} className="category-item-same">
                  <div className="category-header-same">
                    <div className="category-name-same">
                      <span 
                        className="category-dot-same" 
                        style={{ background: category.color }}
                      ></span>
                      {category.name}
                    </div>
                    <div className="category-score-same">{category.score}%</div>
                  </div>
                  <div className="progress-container-same">
                    <div 
                      className="progress-fill-same"
                      style={{ 
                        width: `${category.score}%`,
                        background: `linear-gradient(90deg, ${category.color}, ${category.color}80)`
                      }}
                    ></div>
                  </div>
                  <div className="category-footer-same">
                    <span className="question-count-same">
                      📝 {category.questions} questions
                    </span>
                  </div>
                </div>
              ))
            ) : (
              <div className="no-category-data">
                <p>Complete interviews to see category performance</p>
              </div>
            )}
          </div>
        </article>

        {/* Pie Chart Box */}
        <article className="content-box pie-box same-height">
          <div className="box-header">
            <h3>
              <span className="box-icon">📊</span>
              Score Distribution
            </h3>
          </div>
          <div className="pie-chart-container-same">
            <div className="pie-chart-wrapper-same">
              <ResponsiveContainer width="100%" height={180}>
                <PieChart>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={45}
                    outerRadius={70}
                    paddingAngle={2}
                    dataKey="value"
                    label={renderCustomizedLabel}
                    labelLine={false}
                  >
                    {pieData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip 
                    formatter={(value) => [`${value}%`, 'Percentage']}
                    contentStyle={{ 
                      background: 'white',
                      border: 'none',
                      borderRadius: '8px',
                      boxShadow: '0 4px 12px rgba(0, 0, 0, 0.1)'
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="pie-legend-same">
              {pieData.slice(0, 4).map((item, index) => (
                <div key={index} className="legend-item-same">
                  <div className="legend-color-same" style={{ background: item.color }}></div>
                  <div className="legend-label-same">{item.name}</div>
                  <div className="legend-value-same">{item.value}%</div>
                </div>
              ))}
            </div>
          </div>
        </article>
      </main>

      {/* PERFORMANCE MODAL */}
      {showPerformanceModal && (
        <div className="analytics-modal-overlay" onClick={closePerformanceModal}>
          <div className="analytics-modal-content" onClick={(e) => e.stopPropagation()}>
            
            {/* Modal Header with Gradient */}
            <div className="analytics-modal-header">
              <div className="header-content">
                <h2>
                  <span className="header-icon">📊</span>
                  Performance Analytics
                </h2>
                <p>Your detailed performance insights and statistics</p>
              </div>
              <button className="analytics-close-btn" onClick={closePerformanceModal}>
                <span>×</span>
              </button>
            </div>

            {/* Tab Navigation */}
            <div className="analytics-tabs">
              <button 
                className={`tab-btn ${activeTab === 'overview' ? 'active' : ''}`}
                onClick={() => setActiveTab('overview')}
              >
                <span className="tab-icon">📈</span>
                Overview
              </button>
              <button 
                className={`tab-btn ${activeTab === 'trends' ? 'active' : ''}`}
                onClick={() => setActiveTab('trends')}
              >
                <span className="tab-icon">📊</span>
                Trends
              </button>
              <button 
                className={`tab-btn ${activeTab === 'categories' ? 'active' : ''}`}
                onClick={() => setActiveTab('categories')}
              >
                <span className="tab-icon">🎯</span>
                Categories
              </button>
              <button 
                className={`tab-btn ${activeTab === 'insights' ? 'active' : ''}`}
                onClick={() => setActiveTab('insights')}
              >
                <span className="tab-icon">💡</span>
                Insights
              </button>
            </div>

            <div className="analytics-modal-body">
              {/* OVERVIEW TAB */}
              {activeTab === 'overview' && (
                <div className="analytics-tab-pane overview-pane">
                  {/* KPI Cards */}
                  <div className="kpi-grid">
                    <div className="kpi-card average">
                      <div className="kpi-icon">📊</div>
                      <div className="kpi-content">
                        <span className="kpi-label">Average Score</span>
                        <span className="kpi-value">{stats.avgScore}%</span>
                      </div>
                      <div className="kpi-trend positive">
                        <span>↑ 5%</span>
                      </div>
                    </div>
                    <div className="kpi-card best">
                      <div className="kpi-icon">🏆</div>
                      <div className="kpi-content">
                        <span className="kpi-label">Best Score</span>
                        <span className="kpi-value">{stats.bestScore}%</span>
                      </div>
                    </div>
                    <div className="kpi-card total">
                      <div className="kpi-icon">📋</div>
                      <div className="kpi-content">
                        <span className="kpi-label">Total Interviews</span>
                        <span className="kpi-value">{stats.totalInterviews}</span>
                      </div>
                    </div>
                    <div className="kpi-card improvement">
                      <div className="kpi-icon">📈</div>
                      <div className="kpi-content">
                        <span className="kpi-label">Improvement</span>
                        <span className="kpi-value">{stats.improvement}</span>
                      </div>
                    </div>
                  </div>

                  {/* Main Chart - Area Chart */}
                  <div className="chart-card">
                    <div className="chart-card-header">
                      <h3>
                        <span className="card-icon">📈</span>
                        Performance Trajectory
                      </h3>
                      <div className="chart-legend">
                        <span className="legend-dot" style={{ background: '#667eea' }}></span>
                        <span>Score Trend</span>
                      </div>
                    </div>
                    <div className="chart-container">
                      <ResponsiveContainer width="100%" height={250}>
                        <AreaChart data={performanceData}>
                          <defs>
                            <linearGradient id="scoreGradient" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#667eea" stopOpacity={0.8}/>
                              <stop offset="95%" stopColor="#667eea" stopOpacity={0.2}/>
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis dataKey="name" stroke="#718096" />
                          <YAxis domain={[0, 100]} stroke="#718096" />
                          <Tooltip 
                            contentStyle={{
                              background: 'white',
                              border: 'none',
                              borderRadius: '12px',
                              boxShadow: '0 10px 25px rgba(0,0,0,0.1)',
                              padding: '12px'
                            }}
                          />
                          <Area 
                            type="monotone" 
                            dataKey="score" 
                            stroke="#667eea" 
                            strokeWidth={3}
                            fill="url(#scoreGradient)" 
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {/* Quick Stats */}
                  <div className="quick-stats-grid">
                    <div className="stat-chip">
                      <span className="chip-icon">📅</span>
                      <span>Last 6 weeks</span>
                    </div>
                    <div className="stat-chip">
                      <span className="chip-icon">📊</span>
                      <span>Peak: Week {performanceData.reduce((best, week, i) => week.score > (performanceData[best]?.score || 0) ? i : best, 0) + 1}</span>
                    </div>
                    <div className="stat-chip">
                      <span className="chip-icon">⚡</span>
                      <span>Weak Areas: {weakAreas.length}</span>
                    </div>
                  </div>
                </div>
              )}

              {/* TRENDS TAB */}
              {activeTab === 'trends' && (
                <div className="analytics-tab-pane trends-pane">
                  <div className="trends-header">
                    <h3>Performance Trends Over Time</h3>
                    <p>Track your progress week by week</p>
                  </div>

                  {/* Composed Chart */}
                  <div className="chart-card">
                    <ResponsiveContainer width="100%" height={300}>
                      <ComposedChart data={performanceData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="name" stroke="#718096" />
                        <YAxis domain={[0, 100]} stroke="#718096" />
                        <Tooltip 
                          contentStyle={{
                            background: 'white',
                            borderRadius: '12px',
                            boxShadow: '0 10px 25px rgba(0,0,0,0.1)',
                            border: 'none'
                          }}
                        />
                        <Legend />
                        <Bar dataKey="score" fill="#667eea" radius={[6, 6, 0, 0]} barSize={30} />
                      </ComposedChart>
                    </ResponsiveContainer>
                  </div>

                  {/* Trend Analysis Cards */}
                  <div className="trend-analysis-grid">
                    <div className="analysis-card positive">
                      <div className="analysis-icon">📈</div>
                      <div className="analysis-content">
                        <h4>Upward Trend</h4>
                        <p>Your scores are improving consistently</p>
                        <div className="trend-badge">+12% this month</div>
                      </div>
                    </div>
                    <div className="analysis-card consistency">
                      <div className="analysis-icon">⚡</div>
                      <div className="analysis-content">
                        <h4>Consistency Score</h4>
                        <p>You maintain stable performance</p>
                        <div className="trend-badge">High (85%)</div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* CATEGORIES TAB */}
              {activeTab === 'categories' && (
                <div className="analytics-tab-pane categories-pane">
                  <div className="categories-header">
                    <h3>Category Performance Breakdown</h3>
                    <p>See how you perform across different areas</p>
                  </div>

                  <div className="categories-grid">
                    {categoryData.map((category, index) => (
                      <div key={index} className="category-progress-card">
                        <div className="category-progress-header">
                          <span className="category-name">{category.name}</span>
                          <span className="category-score">{category.score}%</span>
                        </div>
                        <div className="category-progress-bar">
                          <div 
                            className="category-progress-fill"
                            style={{ 
                              width: `${category.score}%`,
                              background: `linear-gradient(90deg, ${category.color}, ${category.color}80)`
                            }}
                          ></div>
                        </div>
                        <div className="category-stats">
                          <span>📝 {category.questions} questions</span>
                          <span className={`status-tag ${category.score >= 70 ? 'good' : category.score >= 50 ? 'average' : 'poor'}`}>
                            {category.score >= 70 ? 'Strong' : category.score >= 50 ? 'Developing' : 'Needs Work'}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Radar Chart for Category Comparison */}
                  <div className="radar-chart-card">
                    <h4>Category Comparison</h4>
                    <ResponsiveContainer width="100%" height={250}>
                      <RadarChart outerRadius={90} data={categoryData}>
                        <PolarGrid />
                        <PolarAngleAxis dataKey="name" />
                        <PolarRadiusAxis angle={30} domain={[0, 100]} />
                        <Radar name="Score" dataKey="score" stroke="#667eea" fill="#667eea" fillOpacity={0.6} />
                      </RadarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              )}

              {/* INSIGHTS TAB */}
              {activeTab === 'insights' && (
                <div className="analytics-tab-pane insights-pane">
                  <div className="insights-header">
                    <h3>Smart Insights & Recommendations</h3>
                    <p>Personalized tips based on your performance</p>
                  </div>

                  <div className="insights-grid">
                    {tips.map((tip) => (
                      <div key={tip.id} className="insight-card" style={{ borderLeftColor: tip.color }}>
                        <div className="insight-icon" style={{ background: `${tip.color}20`, color: tip.color }}>
                          {tip.icon}
                        </div>
                        <div className="insight-content">
                          <h4>{tip.title}</h4>
                          <p>{tip.description}</p>
                          <button className="insight-action" style={{ color: tip.color }} onClick={handleStartInterview}>
                            Practice Now →
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Progress Summary */}
                  <div className="progress-summary-card">
                    <h4>📊 Progress Summary</h4>
                    <div className="summary-stats">
                      <div className="summary-stat">
                        <span className="stat-label">Total Practice Time</span>
                        <span className="stat-value">{(stats.totalInterviews || 0) * 15} min</span>
                      </div>
                      <div className="summary-stat">
                        <span className="stat-label">Questions Answered</span>
                        <span className="stat-value">
                          {categoryData.reduce((sum, cat) => sum + (cat.questions || 0), 0)}
                        </span>
                      </div>
                      <div className="summary-stat">
                        <span className="stat-label">Streak</span>
                        <span className="stat-value">{user.streak} days 🔥</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="analytics-modal-footer">
              <button className="footer-btn secondary" onClick={closePerformanceModal}>
                Close
              </button>
              <button className="footer-btn primary" onClick={() => {
                closePerformanceModal();
                openReportModal();
              }}>
                <span>📄</span>
                Export Data
              </button>
            </div>
          </div>
        </div>
      )}

      {/* WEAK AREAS MODAL */}
      {showWeakAreasModal && (
        <div className="weak-areas-modal-overlay" onClick={closeWeakAreasModal}>
          <div className="weak-areas-modal-content" onClick={(e) => e.stopPropagation()}>
            
            {/* Modal Header */}
            <div className="weak-areas-modal-header">
              <div className="header-content">
                <h2>
                  <span className="header-icon">🎯</span>
                  Areas for Improvement
                </h2>
                <p>Categories where your score is below 70%</p>
              </div>
              <button className="weak-areas-close-btn" onClick={closeWeakAreasModal}>
                <span>×</span>
              </button>
            </div>

            <div className="weak-areas-modal-body">
              {weakAreas.length > 0 ? (
                <div className="weak-areas-list">
                  {weakAreas.map((area, index) => {
                    // Determine icon based on category name
                    let icon = '📚';
                    if (area.name.includes('Operating')) icon = '💻';
                    else if (area.name.includes('Data')) icon = '📊';
                    else if (area.name.includes('Database')) icon = '🗄️';
                    else if (area.name.includes('Network')) icon = '🌐';
                    else if (area.name.includes('OOP')) icon = '🏗️';
                    else if (area.name.includes('Behavioral')) icon = '💬';
                    
                    return (
                      <div key={index} className="weak-area-item">
                        <div className="weak-area-header">
                          <div className="weak-area-title">
                            <span className="weak-area-icon" style={{ background: area.color }}>
                              {icon}
                            </span>
                            <div>
                              <h3>{area.name}</h3>
                              <div className="weak-areas-stats">
                                <span>📝 {area.questions} questions</span>
                              </div>
                            </div>
                          </div>
                          <div className="weak-area-score">
                            <div className="score-circle" style={{ borderColor: area.color }}>
                              <span className="score-number">{area.score}%</span>
                            </div>
                          </div>
                        </div>
                        
                        <div className="weak-area-progress">
                          <div 
                            className="weak-area-progress-fill"
                            style={{ 
                              width: `${area.score}%`,
                              background: `linear-gradient(90deg, ${area.color}, ${area.color}80)`
                            }}
                          ></div>
                        </div>
                        
                        <div className="weak-area-footer">
                          <button 
                            className="weak-area-practice-btn"
                            style={{ background: area.color }}
                            onClick={() => {
                              closeWeakAreasModal();
                              // Map category name to subject ID
                              let subjectId = 'os';
                              if (area.name.includes('Data')) subjectId = 'dsa';
                              else if (area.name.includes('Database')) subjectId = 'dbms';
                              else if (area.name.includes('Network')) subjectId = 'cn';
                              else if (area.name.includes('OOP')) subjectId = 'oop';
                              else if (area.name.includes('Behavioral')) subjectId = 'behavioral';
                              else if (area.name.includes('Basic')) subjectId = 'basic';
                              
                              navigate('/interview', { 
                                state: { 
                                  preselectedSubjects: [subjectId],
                                  focusArea: subjectId
                                } 
                              });
                            }}
                          >
                            Practice Now →
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="no-weak-areas">
                  <div className="celebration-icon">🎉</div>
                  <h3>Great job!</h3>
                  <p>You have no weak areas below 70%.</p>
                  <p className="sub-text">Keep up the excellent work!</p>
                  <button className="practice-more-btn" onClick={() => {
                    closeWeakAreasModal();
                    handleStartInterview();
                  }}>
                    Practice More Interviews
                  </button>
                </div>
              )}
            </div>

            <div className="weak-areas-modal-footer">
              <button className="footer-btn secondary" onClick={closeWeakAreasModal}>
                Close
              </button>
              <button className="footer-btn primary" onClick={() => {
                closeWeakAreasModal();
                handleStartInterview();
              }}>
                <span>🎤</span>
                Practice All
              </button>
            </div>
          </div>
        </div>
      )}

      {/* GENERATE REPORT MODAL */}
      {showReportModal && (
        <div className="report-modal-overlay" onClick={closeReportModal}>
          <div className="report-modal-content" onClick={(e) => e.stopPropagation()}>
            
            {/* Modal Header */}
            <div className="report-modal-header">
              <div className="header-content">
                <h2>
                  <span className="header-icon">📄</span>
                  Generate Interview Report
                </h2>
                <p>Select an interview to generate a detailed report</p>
              </div>
              <button className="report-close-btn" onClick={closeReportModal}>
                <span>×</span>
              </button>
            </div>

            <div className="report-modal-body">
              {/* STEP 1: Select Interview */}
              <div className="report-step">
                <div className="step-number">1</div>
                <div className="step-content">
                  <h3>Select Interview</h3>
                  <p>Choose an interview to generate report for</p>
                  
                  <div className="interview-list">
                    {loadingInterviews ? (
                      <div className="loading-spinner-small">Loading interviews...</div>
                    ) : interviewList.length > 0 ? (
                      interviewList.map((interview) => (
                        <div 
                          key={interview.id} 
                          className={`interview-select-item ${selectedInterview?.id === interview.id ? 'selected' : ''}`}
                          onClick={() => handleInterviewSelect(interview)}
                        >
                          <div className="interview-select-info">
                            <span className="interview-select-type">{interview.type}</span>
                            <span className="interview-select-date">{interview.date}</span>
                          </div>
                          <div className="interview-select-score" style={{
                            color: interview.score >= 70 ? '#48bb78' : interview.score >= 50 ? '#ed8936' : '#f56565'
                          }}>
                            {interview.score}%
                          </div>
                          {interview.hasFeedback && (
                            <span className="feedback-badge">AI Feedback</span>
                          )}
                        </div>
                      ))
                    ) : (
                      <div className="no-interviews-message">No interviews found</div>
                    )}
                  </div>
                </div>
              </div>

              {/* STEP 2: AI Feedback Preview (shows when interview selected) */}
              {selectedInterview && (
                <div className="report-step">
                  <div className="step-number">2</div>
                  <div className="step-content">
                    <h3>AI Feedback Preview</h3>
                    
                    <div className="feedback-preview">
                      <div className="preview-score">
                        <div className="preview-score-circle" style={{
                          background: `linear-gradient(135deg, 
                            ${selectedInterview.score >= 70 ? '#48bb78' : 
                              selectedInterview.score >= 50 ? '#ed8936' : '#f56565'} 0%, 
                            ${selectedInterview.score >= 70 ? '#38a169' : 
                              selectedInterview.score >= 50 ? '#dd6b20' : '#e53e3e'} 100%)`
                        }}>
                          <span className="preview-score-number">{selectedInterview.score}%</span>
                        </div>
                        <div className="preview-score-details">
                          <h4>Overall Score</h4>
                          <p>{selectedInterview.type} Interview • {selectedInterview.date}</p>
                        </div>
                      </div>

                      {selectedInterview.aiFeedback && (
                        <>
                          <div className="preview-section">
                            <h5>✅ Strengths</h5>
                            <ul>
                              {(selectedInterview.aiFeedback.strengths || []).slice(0, 2).map((s, i) => (
                                <li key={i}>{s}</li>
                              ))}
                            </ul>
                          </div>

                          <div className="preview-section">
                            <h5>📈 Areas to Improve</h5>
                            <ul>
                              {(selectedInterview.aiFeedback.improvements || []).slice(0, 2).map((s, i) => (
                                <li key={i}>{s}</li>
                              ))}
                            </ul>
                          </div>

                          <div className="preview-section">
                            <h5>💡 Recommendations</h5>
                            <ul>
                              {(selectedInterview.aiFeedback.recommendations || []).slice(0, 2).map((s, i) => (
                                <li key={i}>{s}</li>
                              ))}
                            </ul>
                          </div>

                          <div className="preview-footer">
                            <span className="preview-more">+ more details in full report</span>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* STEP 3: Download Options */}
              {selectedInterview && (
                <div className="report-step">
                  <div className="step-number">3</div>
                  <div className="step-content">
                    <h3>Select Download Options</h3>
                    
                    <div className="format-selector">
                      <label className={`format-option ${reportFormat === 'pdf' ? 'selected' : ''}`}>
                        <input 
                          type="radio" 
                          name="format" 
                          value="pdf" 
                          checked={reportFormat === 'pdf'} 
                          onChange={() => setReportFormat('pdf')} 
                        />
                        <span className="format-content">
                          <span className="format-icon">📕</span>
                          <span className="format-text">
                            <strong>PDF Document</strong>
                            <small>Beautiful formatted report</small>
                          </span>
                        </span>
                      </label>
                      
                      <label className={`format-option ${reportFormat === 'csv' ? 'selected' : ''}`}>
                        <input 
                          type="radio" 
                          name="format" 
                          value="csv" 
                          checked={reportFormat === 'csv'} 
                          onChange={() => setReportFormat('csv')} 
                        />
                        <span className="format-content">
                          <span className="format-icon">📊</span>
                          <span className="format-text">
                            <strong>CSV / Excel</strong>
                            <small>Raw data for analysis</small>
                          </span>
                        </span>
                      </label>
                    </div>

                    <div className="download-options">
                      <label className="download-option">
                        <input 
                          type="checkbox" 
                          checked={downloadOptions.fullFeedback} 
                          onChange={() => handleDownloadOptionToggle('fullFeedback')} 
                        />
                        <span className="option-content">
                          <span className="option-icon">🤖</span>
                          <span className="option-text">
                            <strong>Full AI Feedback</strong>
                            <small>Complete analysis with strengths, improvements, recommendations</small>
                          </span>
                        </span>
                      </label>

                      <label className="download-option">
                        <input 
                          type="checkbox" 
                          checked={downloadOptions.questionsAnswers} 
                          onChange={() => handleDownloadOptionToggle('questionsAnswers')} 
                        />
                        <span className="option-content">
                          <span className="option-icon">📝</span>
                          <span className="option-text">
                            <strong>Questions & Answers</strong>
                            <small>All questions with your answers and AI feedback</small>
                          </span>
                        </span>
                      </label>

                      <label className="download-option">
                        <input 
                          type="checkbox" 
                          checked={downloadOptions.performanceSummary} 
                          onChange={() => handleDownloadOptionToggle('performanceSummary')} 
                        />
                        <span className="option-content">
                          <span className="option-icon">📊</span>
                          <span className="option-text">
                            <strong>Performance Summary</strong>
                            <small>Score breakdown and category performance</small>
                          </span>
                        </span>
                      </label>

                      <label className="download-option">
                        <input 
                          type="checkbox" 
                          checked={downloadOptions.rawData} 
                          onChange={() => handleDownloadOptionToggle('rawData')} 
                        />
                        <span className="option-content">
                          <span className="option-icon">📋</span>
                          <span className="option-text">
                            <strong>Raw Data (JSON)</strong>
                            <small>Complete interview data in JSON format</small>
                          </span>
                        </span>
                      </label>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="report-modal-footer">
              <button className="footer-btn secondary" onClick={closeReportModal}>
                Cancel
              </button>
              <button 
                className="footer-btn primary" 
                onClick={handleGenerateReport}
                disabled={!selectedInterview}
              >
                <span>📥</span>
                Generate & Download
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ALL INTERVIEWS MODAL - NEW */}
      {showAllInterviewsModal && (
        <div className="all-interviews-modal-overlay" onClick={closeAllInterviewsModal}>
          <div className="all-interviews-modal-content" onClick={(e) => e.stopPropagation()}>
            
            {/* Modal Header */}
            <div className="all-interviews-modal-header">
              <div className="header-content">
                <h2>
                  <span className="header-icon">📋</span>
                  All Interviews
                </h2>
                <p>Your complete interview history</p>
              </div>
              <button className="all-interviews-close-btn" onClick={closeAllInterviewsModal}>
                <span>×</span>
              </button>
            </div>

            <div className="all-interviews-modal-body">
              {loadingAllInterviews ? (
                <div className="loading-spinner">Loading interviews...</div>
              ) : allInterviews.length > 0 ? (
                <div className="all-interviews-grid">
                  {allInterviews.map((interview) => (
                    <div key={interview.id} className="all-interviews-card">
                      <div className="all-interviews-card-header">
                        <div className="interview-type-badge" style={{
                          background: interview.type === 'Technical' ? '#f6ad55' : 
                                     interview.type === 'Behavioral' ? '#fc8181' : 
                                     interview.type === 'AI Generated' ? '#667eea' : '#4fd1c5'
                        }}>
                          {interview.type}
                        </div>
                        <div className="interview-date">{interview.date}</div>
                      </div>
                      
                      <div className="all-interviews-card-body">
                        <div className="interview-score-display">
                          <div className="score-label">Score</div>
                          <div className="score-value" style={{
                            color: interview.score >= 70 ? '#48bb78' : 
                                   interview.score >= 50 ? '#ed8936' : '#f56565'
                          }}>
                            {interview.score}%
                          </div>
                          <div className="score-bar">
                            <div 
                              className="score-fill"
                              style={{ 
                                width: `${interview.score}%`,
                                background: interview.score >= 70 ? '#48bb78' : 
                                           interview.score >= 50 ? '#ed8936' : '#f56565'
                              }}
                            ></div>
                          </div>
                        </div>
                        
                        <div className="interview-meta">
                          <div className="meta-item">
                            <span className="meta-label">Questions:</span>
                            <span className="meta-value">{interview.questionsCount}</span>
                          </div>
                          <div className="meta-item">
                            <span className="meta-label">Status:</span>
                            <span className="meta-value">{interview.status}</span>
                          </div>
                          {interview.subjects && interview.subjects.length > 0 && (
                            <div className="meta-item subjects">
                              <span className="meta-label">Subjects:</span>
                              <div className="subject-tags">
                                {interview.subjects.slice(0, 2).map((subject, idx) => (
                                  <span key={idx} className="subject-tag">{subject}</span>
                                ))}
                                {interview.subjects.length > 2 && (
                                  <span className="subject-tag more">+{interview.subjects.length - 2}</span>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                        
                        <div className="all-interviews-card-actions">
                          <button 
                            className="view-btn-small"
                            onClick={() => {
                              closeAllInterviewsModal();
                              handleViewInterviewDetails(interview);
                            }}
                          >
                            View Details
                          </button>
                          {interview.hasFeedback && (
                            <button 
                              className="feedback-btn-small"
                              onClick={() => {
                                closeAllInterviewsModal();
                                handleViewAIFeedback(interview);
                              }}
                            >
                              AI Feedback
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="no-interviews-message">
                  <p>No interviews found. Start your first practice!</p>
                  <button 
                    className="start-interview-btn"
                    onClick={() => {
                      closeAllInterviewsModal();
                      handleStartInterview();
                    }}
                  >
                    Start Interview
                  </button>
                </div>
              )}
            </div>

            <div className="all-interviews-modal-footer">
              <button className="footer-btn secondary" onClick={closeAllInterviewsModal}>
                Close
              </button>
              <button className="footer-btn primary" onClick={handleStartInterview}>
                <span>🎤</span>
                New Interview
              </button>
            </div>
          </div>
        </div>
      )}

      {/* AI FEEDBACK MODAL */}
      {showFeedbackModal && selectedInterviewForFeedback && (
        <div className="feedback-modal-overlay" onClick={closeFeedbackModal}>
          <div className="feedback-modal-content" onClick={(e) => e.stopPropagation()}>
            
            {/* Modal Header */}
            <div className="feedback-modal-header">
              <div className="header-content">
                <h2>
                  <span className="header-icon">🤖</span>
                  AI Feedback
                </h2>
                <p>{selectedInterviewForFeedback.type} • {selectedInterviewForFeedback.date}</p>
              </div>
              <button className="feedback-close-btn" onClick={closeFeedbackModal}>
                <span>×</span>
              </button>
            </div>

            <div className="feedback-modal-body">
              {/* Overall Score */}
              <div className="feedback-score-section">
                <div className="score-circle-large" style={{
                  background: `linear-gradient(135deg, 
                    ${selectedInterviewForFeedback.score >= 70 ? '#48bb78' : 
                      selectedInterviewForFeedback.score >= 50 ? '#ed8936' : '#f56565'} 0%, 
                    ${selectedInterviewForFeedback.score >= 70 ? '#38a169' : 
                      selectedInterviewForFeedback.score >= 50 ? '#dd6b20' : '#e53e3e'} 100%)`
                }}>
                  <span className="score-number-large">{selectedInterviewForFeedback.score}%</span>
                </div>
                <div className="score-details">
                  <h3>Overall Performance</h3>
                  <p>Interview completed on {selectedInterviewForFeedback.date}</p>
                </div>
              </div>

              {/* AI Feedback Content */}
              {selectedInterviewForFeedback.aiFeedback ? (
                <>
                  {/* Strengths */}
                  {selectedInterviewForFeedback.aiFeedback.strengths && selectedInterviewForFeedback.aiFeedback.strengths.length > 0 && (
                    <div className="feedback-section">
                      <h4>
                        <span className="section-icon">✅</span>
                        Strengths
                      </h4>
                      <ul className="feedback-list">
                        {selectedInterviewForFeedback.aiFeedback.strengths.map((strength, index) => (
                          <li key={index}>{strength}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Areas to Improve */}
                  {selectedInterviewForFeedback.aiFeedback.improvements && selectedInterviewForFeedback.aiFeedback.improvements.length > 0 && (
                    <div className="feedback-section">
                      <h4>
                        <span className="section-icon">📈</span>
                        Areas to Improve
                      </h4>
                      <ul className="feedback-list">
                        {selectedInterviewForFeedback.aiFeedback.improvements.map((improvement, index) => (
                          <li key={index}>{improvement}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Communication Points */}
                  {selectedInterviewForFeedback.aiFeedback.communicationPoints && selectedInterviewForFeedback.aiFeedback.communicationPoints.length > 0 && (
                    <div className="feedback-section">
                      <h4>
                        <span className="section-icon">🗣️</span>
                        Communication Analysis
                      </h4>
                      <ul className="feedback-list">
                        {selectedInterviewForFeedback.aiFeedback.communicationPoints.map((point, index) => (
                          <li key={index}>
                            <strong>{point.point}:</strong> {point.feedback}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Recommendations */}
                  {selectedInterviewForFeedback.aiFeedback.recommendations && selectedInterviewForFeedback.aiFeedback.recommendations.length > 0 && (
                    <div className="feedback-section">
                      <h4>
                        <span className="section-icon">💡</span>
                        Recommendations
                      </h4>
                      <ul className="feedback-list">
                        {selectedInterviewForFeedback.aiFeedback.recommendations.map((rec, index) => (
                          <li key={index}>{rec}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </>
              ) : (
                <div className="no-feedback">
                  <p>No AI feedback available for this interview.</p>
                </div>
              )}
            </div>

            <div className="feedback-modal-footer">
              <button className="footer-btn secondary" onClick={closeFeedbackModal}>
                Close
              </button>
              <button 
                className="footer-btn primary" 
                onClick={() => {
                  closeFeedbackModal();
                  setSelectedInterview(selectedInterviewForFeedback);
                  setShowReportModal(true);
                }}
              >
                <span>📄</span>
                Generate Full Report
              </button>
            </div>
          </div>
        </div>
      )}

      {/* INTERVIEW DETAILS MODAL */}
      {showInterviewDetailsModal && selectedInterviewForDetails && (
        <div className="details-modal-overlay" onClick={closeInterviewDetailsModal}>
          <div className="details-modal-content" onClick={(e) => e.stopPropagation()}>
            
            {/* Modal Header */}
            <div className="details-modal-header">
              <div className="header-content">
                <h2>
                  <span className="header-icon">📋</span>
                  Interview Details
                </h2>
                <p>{selectedInterviewForDetails.type} • {selectedInterviewForDetails.date}</p>
              </div>
              <button className="details-close-btn" onClick={closeInterviewDetailsModal}>
                <span>×</span>
              </button>
            </div>

            <div className="details-modal-body">
              {/* Interview Summary */}
              <div className="details-summary">
                <div className="summary-item">
                  <span className="summary-label">Score</span>
                  <span className="summary-value" style={{
                    color: selectedInterviewForDetails.score >= 70 ? '#48bb78' : 
                           selectedInterviewForDetails.score >= 50 ? '#ed8936' : '#f56565'
                  }}>
                    {selectedInterviewForDetails.score}%
                  </span>
                </div>
                <div className="summary-item">
                  <span className="summary-label">Duration</span>
                  <span className="summary-value">{selectedInterviewForDetails.duration || '00:00'}</span>
                </div>
                <div className="summary-item">
                  <span className="summary-label">Questions</span>
                  <span className="summary-value">{selectedInterviewForDetails.questions?.length || 0}</span>
                </div>
                <div className="summary-item">
                  <span className="summary-label">Subjects</span>
                  <span className="summary-value">
                    {(selectedInterviewForDetails.subjects || []).join(', ') || 'General'}
                  </span>
                </div>
              </div>

              {/* Questions and Answers */}
              <div className="questions-section">
                <h3>Questions & Answers</h3>
                
                {selectedInterviewForDetails.questions && selectedInterviewForDetails.questions.length > 0 ? (
                  selectedInterviewForDetails.questions.map((q, index) => {
                    const answer = selectedInterviewForDetails.answers?.[q.id] || 'No answer provided';
                    return (
                      <div key={index} className="question-item">
                        <div className="question-header">
                          <span className="question-number">Q{index + 1}</span>
                          {q.difficulty && (
                            <span className={`difficulty-badge ${q.difficulty}`}>
                              {q.difficulty}
                            </span>
                          )}
                        </div>
                        <div className="question-text">{q.question}</div>
                        <div className="answer-section">
                          <div className="answer-label">Your Answer:</div>
                          <div className="answer-text">{answer}</div>
                        </div>
                        {q.aiFeedback && (
                          <div className="question-feedback">
                            <div className="feedback-label">AI Feedback:</div>
                            <div className="feedback-text">{q.aiFeedback}</div>
                          </div>
                        )}
                      </div>
                    );
                  })
                ) : (
                  <div className="no-questions">
                    <p>No questions available for this interview.</p>
                  </div>
                )}
              </div>
            </div>

            <div className="details-modal-footer">
              <button className="footer-btn secondary" onClick={closeInterviewDetailsModal}>
                Close
              </button>
              <button 
                className="footer-btn primary" 
                onClick={() => {
                  closeInterviewDetailsModal();
                  // Retry the same interview
                  navigate('/interview', {
                    state: {
                      preselectedSubjects: selectedInterviewForDetails.subjects,
                      interviewType: selectedInterviewForDetails.type.toLowerCase().replace(' ', '-')
                    }
                  });
                }}
              >
                <span>🔄</span>
                Retry Interview
              </button>
              {selectedInterviewForDetails.hasFeedback && (
                <button 
                  className="footer-btn secondary"
                  onClick={() => {
                    closeInterviewDetailsModal();
                    handleViewAIFeedback(selectedInterviewForDetails);
                  }}
                >
                  <span>🤖</span>
                  View AI Feedback
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Improvement Tips Section */}
      <section className="tips-section" aria-label="Improvement tips">
        <div className="section-header">
          <h2>
            <span className="section-icon">💡</span>
            Tips for Improvement
          </h2>
          <p className="section-subtitle">Personalized recommendations based on your performance</p>
        </div>
        <div className="tips-grid">
          {tips.map((tip) => (
            <div key={tip.id} className="tip-card" style={{ borderLeft: `4px solid ${tip.color}` }}>
              <div className="tip-icon" style={{ background: tip.color }}>
                {tip.icon}
              </div>
              <div className="tip-content">
                <h4>{tip.title}</h4>
                <p>{tip.description}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Quick Actions Section */}
      <section className="actions-section" aria-label="Quick actions">
        <div className="section-header">
          <h2>
            <span className="section-icon">⚡</span>
            Quick Actions
          </h2>
          <p className="section-subtitle">Take action to improve your skills</p>
        </div>
        <div className="actions-grid">
          {quickActions.map((action) => (
            <button 
              key={action.id}
              className="action-button"
              style={{ 
                background: action.color,
                boxShadow: `0 4px 15px ${action.color}40`
              }}
              onClick={action.action}
              aria-label={`${action.label} action`}
            >
              <span className="action-icon">{action.icon}</span>
              <span className="action-label">{action.label}</span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
};

export default Dashboard;