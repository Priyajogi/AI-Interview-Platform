// src/components/AllInterviewsPage.js
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axiosInstance from '../api/axiosConfig';
import './AllInterviewsPage.css';

const AllInterviewsPage = () => {
  const navigate = useNavigate();
  const [interviews, setInterviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  
  useEffect(() => {
    fetchAllInterviews();
  }, []);
  
  const fetchAllInterviews = async () => {
    try {
      setLoading(true);
      const response = await axiosInstance.get('/all-interviews');
      
      if (response.data.success) {
        setInterviews(response.data.interviews);
      } else {
        throw new Error('Failed to fetch interviews');
      }
    } catch (err) {
      console.error('Error fetching interviews:', err);
      setError('Failed to load interviews');
    } finally {
      setLoading(false);
    }
  };
  
  const handleViewInterview = (id) => {
    navigate(`/interview/${id}`);
  };
  
  const handleViewAIFeedback = (id) => {
    navigate(`/interview/${id}/feedback`);
  };
  
  const handleBackToDashboard = () => {
    navigate('/dashboard');
  };
  
  if (loading) {
    return (
      <div className="loading-container">
        <div className="spinner"></div>
        <p>Loading interviews...</p>
      </div>
    );
  }
  
  if (error) {
    return (
      <div className="error-container">
        <h2>Error</h2>
        <p>{error}</p>
        <button onClick={fetchAllInterviews}>Retry</button>
        <button onClick={handleBackToDashboard}>Back to Dashboard</button>
      </div>
    );
  }
  
  return (
    <div className="all-interviews-page">
      <header className="page-header">
        <button onClick={handleBackToDashboard} className="back-btn">
          ← Back to Dashboard
        </button>
        <h1>All Interviews ({interviews.length})</h1>
        <button onClick={fetchAllInterviews} className="refresh-btn">
          🔄 Refresh
        </button>
      </header>
      
      {interviews.length === 0 ? (
        <div className="no-interviews">
          <p>No interviews found. Start your first practice!</p>
          <button onClick={() => navigate('/interview')} className="start-btn">
            🎤 Start Interview
          </button>
        </div>
      ) : (
        <div className="interviews-grid">
          {interviews.map((interview) => (
            <div key={interview.id} className="interview-card">
              <div className="interview-header">
                <div className="interview-type" style={{ 
                  background: interview.type === 'Technical' ? '#f6ad55' : 
                             interview.type === 'Behavioral' ? '#fc8181' : 
                             interview.type === 'AI Generated' ? '#667eea' : '#4fd1c5'
                }}>
                  {interview.type}
                </div>
                <div className="interview-date">{interview.date}</div>
              </div>
              
              <div className="interview-body">
                <div className="score-section">
                  <div className="score-label">Score</div>
                  <div className="score-value">{interview.score}%</div>
                  <div className="score-bar">
                    <div 
                      className="score-fill"
                      style={{ width: `${interview.score}%` }}
                    ></div>
                  </div>
                </div>
                
                <div className="interview-details">
                  <div className="detail-item">
                    <span className="detail-label">Status:</span>
                    <span className="detail-value">{interview.status}</span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-label">Questions:</span>
                    <span className="detail-value">{interview.questionsCount}</span>
                  </div>
                  <div className="detail-item">
                    <span className="detail-label">Subjects:</span>
                    <span className="detail-value">
                      {interview.subjects?.join(', ') || 'General'}
                    </span>
                  </div>
                </div>
                
                <div className="interview-actions">
                  <button 
                    className="view-details-btn"
                    onClick={() => handleViewInterview(interview.id)}
                  >
                    View Details
                  </button>
                  
                  {interview.hasFeedback && (
                    <button 
                      className="ai-feedback-btn"
                      onClick={() => handleViewAIFeedback(interview.id)}
                    >
                      AI Feedback
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default AllInterviewsPage;