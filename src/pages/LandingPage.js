import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import './LandingPage.css';

const LandingPage = () => {
  const navigate = useNavigate();
  const [dashboardTab, setDashboardTab] = useState('analytics');
  const [showFeatures, setShowFeatures] = useState(false);

  const handleGetStarted = () => {
    navigate('/signup');
  };

  const handleWatchDemo = () => {
    navigate('/demo');
  };

  const toggleDashboardTab = (tab) => {
    setDashboardTab(tab);
  };

  const toggleFeatures = () => {
    setShowFeatures(!showFeatures);
  };

  // Function to render stars with realistic ratings
  const renderStars = (rating) => {
    const stars = [];
    const fullStars = Math.floor(rating);
    const hasHalfStar = rating % 1 >= 0.5;
    
    for (let i = 0; i < fullStars; i++) {
      stars.push(<span key={i} className="star full">★</span>);
    }
    
    if (hasHalfStar) {
      stars.push(<span key="half" className="star half">★</span>);
    }
    
    const emptyStars = 5 - Math.ceil(rating);
    for (let i = 0; i < emptyStars; i++) {
      stars.push(<span key={`empty-${i}`} className="star empty">★</span>);
    }
    
    return (
      <div className="star-rating">
        {stars}
        <span className="rating-number">{rating.toFixed(1)}</span>
      </div>
    );
  };

  return (
    <div className="landing-page">
      {/* Background Overlay */}
      <div className="background-overlay"></div>
      
      {/* Hero Section */}
      <section className="hero-section">
        <div className="hero-content">
          <div className="hero-text">
            <div className="hero-badge badge-highlight">
              <span className="badge-icon">🏆</span>
              <span className="badge-text">TRUSTED BY 5,000+ USERS</span>
            </div>
            <h1 className="hero-title">
              Ace Your Interviews with <span className="highlight-gradient">AI-Powered Practice</span>
            </h1>
            <p className="hero-description">
              Get <span className="text-emphasis">instant, personalized feedback</span> on your interview answers. 
              Improve your communication, confidence, and technical skills with our intelligent coaching platform.
            </p>
            
            <div className="hero-buttons">
              <button 
                className="btn-primary btn-glow" 
                onClick={handleGetStarted}
              >
                <span className="btn-icon">🚀</span>
                <span className="btn-text">Start Practicing Now</span>
                <span className="btn-badge">FREE</span>
              </button>
              <button 
                className="btn-secondary" 
                onClick={handleWatchDemo}
              >
                <span className="btn-icon">🎬</span>
                Watch Demo
              </button>
            </div>
            
            <div className="hero-highlights">
              <div className="highlight-item">
                <span className="checkmark-icon">✓</span>
                <span>No credit card required</span>
              </div>
              <div className="highlight-item">
                <span className="checkmark-icon">✓</span>
                <span>Get started instantly</span>
              </div>
              <div className="highlight-item">
                <span className="checkmark-icon">✓</span>
                <span>Cancel anytime</span>
              </div>
            </div>
            
            <div className="hero-stats">
              <div className="stat-item">
                <div className="stat-number">5,000+</div>
                <div className="stat-label">Users Practiced</div>
              </div>
              <div className="stat-item">
                <div className="stat-number">98%</div>
                <div className="stat-label">Success Rate</div>
              </div>
              <div className="stat-item">
                <div className="stat-number">4.7★</div>
                <div className="stat-label">Avg. Rating</div>
              </div>
            </div>
          </div>
          
          {/* Interactive Dashboard Preview */}
          <div className="hero-image">
            <div className="dashboard-preview interactive">
              <div className="preview-header">
                <div className="preview-title">🤖AI Interview Dashboard</div>
                <div className="preview-badge interactive-badge">Interactive Preview</div>
              </div>
              
              {/* Dashboard Tabs */}
              <div className="dashboard-tabs">
                <button 
                  className={`dashboard-tab ${dashboardTab === 'analytics' ? 'active' : ''}`}
                  onClick={() => toggleDashboardTab('analytics')}
                >
                  📊 Analytics
                </button>
                <button 
                  className={`dashboard-tab ${dashboardTab === 'feedback' ? 'active' : ''}`}
                  onClick={() => toggleDashboardTab('feedback')}
                >
                  💬 Feedback
                </button>
                <button 
                  className={`dashboard-tab ${dashboardTab === 'progress' ? 'active' : ''}`}
                  onClick={() => toggleDashboardTab('progress')}
                >
                  📈 Progress
                </button>
              </div>
              
              {/* Dashboard Content */}
              <div className="dashboard-content">
                {dashboardTab === 'analytics' && (
                  <div className="tab-content">
                    <div className="analytics-stats">
                      <div className="analytics-stat">
                        <div className="stat-circle">
                          <span className="stat-value">85%</span>
                        </div>
                        <span className="stat-label">Overall Score</span>
                      </div>
                      <div className="analytics-stat">
                        <div className="stat-circle positive">
                          <span className="stat-value">+12%</span>
                        </div>
                        <span className="stat-label">Improvement</span>
                      </div>
                      <div className="analytics-stat">
                        <div className="stat-circle">
                          <span className="stat-value">24</span>
                        </div>
                        <span className="stat-label">Sessions</span>
                      </div>
                    </div>
                    
                    <div className="progress-bars">
                      <div className="progress-item">
                        <div className="progress-label">
                          <span>Communication</span>
                          <span>78%</span>
                        </div>
                        <div className="progress-bar">
                          <div className="progress-fill communication"></div>
                        </div>
                      </div>
                      <div className="progress-item">
                        <div className="progress-label">
                          <span>Confidence</span>
                          <span>85%</span>
                        </div>
                        <div className="progress-bar">
                          <div className="progress-fill confidence"></div>
                        </div>
                      </div>
                      <div className="progress-item">
                        <div className="progress-label">
                          <span>Content</span>
                          <span>92%</span>
                        </div>
                        <div className="progress-bar">
                          <div className="progress-fill content"></div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
                
                {dashboardTab === 'feedback' && (
                  <div className="tab-content">
                    <div className="feedback-item">
                      <div className="feedback-category">
                        <span className="category-icon">💬</span>
                        <span>Communication</span>
                      </div>
                      <p className="feedback-text">
                        "Great eye contact and clear speech. Try to reduce filler words like 'um' and 'uh'."
                      </p>
                    </div>
                    <div className="feedback-item">
                      <div className="feedback-category">
                        <span className="category-icon">🧠</span>
                        <span>Content</span>
                      </div>
                      <p className="feedback-text">
                        "Excellent technical knowledge. Consider structuring your answers with STAR method."
                      </p>
                    </div>
                    <div className="feedback-item">
                      <div className="feedback-category">
                        <span className="category-icon">😊</span>
                        <span>Confidence</span>
                      </div>
                      <p className="feedback-text">
                        "Good posture and vocal projection. Smile more naturally during responses."
                      </p>
                    </div>
                  </div>
                )}
                
                {dashboardTab === 'progress' && (
                  <div className="tab-content">
                    <div className="progress-chart">
                      <div className="chart-line">
                        <div className="chart-point" style={{left: '10%', bottom: '30%'}}>Week 1</div>
                        <div className="chart-point" style={{left: '30%', bottom: '50%'}}>Week 2</div>
                        <div className="chart-point" style={{left: '50%', bottom: '65%'}}>Week 3</div>
                        <div className="chart-point" style={{left: '70%', bottom: '85%'}}>Week 4</div>
                      </div>
                      <div className="chart-labels">
                        <span>Start</span>
                        <span>Current</span>
                      </div>
                    </div>
                    <div className="progress-summary">
                      <div className="summary-item">
                        <span className="summary-icon">📈</span>
                        <div>
                          <div className="summary-value">+35%</div>
                          <div className="summary-label">Improvement in 4 weeks</div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
              
              {/* Interactive Features Toggle */}
              <div className="features-toggle">
                <button className="toggle-btn" onClick={toggleFeatures}>
                  <span className="toggle-icon">{showFeatures ? '▲' : '▼'}</span>
                  <span>Show Features</span>
                </button>
                
                {showFeatures && (
                  <div className="features-grid-mini">
                    <div className="feature-mini">
                      <span className="feature-mini-icon">🤖</span>
                      <span>AI Interviews</span>
                    </div>
                    <div className="feature-mini">
                      <span className="feature-mini-icon">📊</span>
                      <span>Live Analytics</span>
                    </div>
                    <div className="feature-mini">
                      <span className="feature-mini-icon">🎯</span>
                      <span>Smart Feedback</span>
                    </div>
                    <div className="feature-mini">
                      <span className="feature-mini-icon">📈</span>
                      <span>Progress Tracking</span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="features-section">
        <div className="section-header">
          <h2 className="section-title">Why Choose AI Interview Coach?</h2>
          <p className="section-subtitle">Everything you need to ace your next interview</p>
        </div>
        <div className="features-grid">
          <div className="feature-card">
            <div className="feature-icon-container">
              <div className="feature-icon-wrapper">
                <span className="feature-icon">🤖</span>
              </div>
            </div>
            <h3>Smart AI Interviews</h3>
            <p>Practice with intelligent AI that adapts to your responses and provides real-time feedback</p>
          </div>
          <div className="feature-card">
            <div className="feature-icon-container">
              <div className="feature-icon-wrapper">
                <span className="feature-icon">📊</span>
              </div>
            </div>
            <h3>Detailed Analytics</h3>
            <p>Get comprehensive insights on your performance with visual charts and progress tracking</p>
          </div>
          <div className="feature-card">
            <div className="feature-icon-container">
              <div className="feature-icon-wrapper">
                <span className="feature-icon">🎯</span>
              </div>
            </div>
            <h3>Personalized Feedback</h3>
            <p>Receive tailored suggestions to improve communication, confidence, and content</p>
          </div>
          <div className="feature-card">
            <div className="feature-icon-container">
              <div className="feature-icon-wrapper">
                <span className="feature-icon">📈</span>
              </div>
            </div>
            <h3>Progress Tracking</h3>
            <p>Monitor your improvement journey with detailed reports and milestone achievements</p>
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section id="how-it-works" className="how-it-works-section">
        <div className="section-header">
          <h2 className="section-title">How It Works</h2>
          <p className="section-subtitle">Get interview-ready in just 3 simple steps</p>
        </div>
        <div className="steps-container">
          <div className="step">
            <div className="step-icon-container">
              <div className="step-number">1</div>
              <div className="step-icon">🎤</div>
            </div>
            <h3>Choose & Practice</h3>
            <p>Select from 100+ interview scenarios and record your answers with our AI interviewer.</p>
          </div>
          <div className="step">
            <div className="step-icon-container">
              <div className="step-number">2</div>
              <div className="step-icon">💬</div>
            </div>
            <h3>Get AI Feedback</h3>
            <p>Receive instant analysis on your content, delivery, and communication skills.</p>
          </div>
          <div className="step">
            <div className="step-icon-container">
              <div className="step-number">3</div>
              <div className="step-icon">📈</div>
            </div>
            <h3>Improve & Track</h3>
            <p>Follow personalized suggestions and track your progress with detailed analytics.</p>
          </div>
        </div>
      </section>

      {/* Testimonials Section */}
      <section id="testimonials" className="testimonials-section">
        <div className="section-header">
          <h2 className="section-title">What Our Users Say</h2>
          <p className="section-subtitle">Real stories from real users who landed their dream jobs</p>
        </div>
        
        <div className="testimonials-grid">
          {/* Testimonial 1 - 5 stars */}
          <div className="testimonial-card">
            {renderStars(5)}
            <p className="testimonial-text">
              "This platform completely transformed my interview skills. 
              After 2 weeks of practice, I landed my dream job at Google!"
            </p>
            <div className="testimonial-author">
              <div className="author-avatar">
                <span>SR</span>
                <div className="verified-badge">✓</div>
              </div>
              <div className="author-info">
                <h4>Sarah Rodriguez</h4>
                <p>Software Engineer @ Google</p>
              </div>
            </div>
          </div>

          {/* Testimonial 2 - 4.5 stars */}
          <div className="testimonial-card">
            {renderStars(4.5)}
            <p className="testimonial-text">
              "The AI feedback is incredibly detailed. It pointed out habits 
              I didn't even know I had. My confidence has skyrocketed!"
            </p>
            <div className="testimonial-author">
              <div className="author-avatar">
                <span>MJ</span>
              </div>
              <div className="author-info">
                <h4>Michael Johnson</h4>
                <p>Product Manager @ Meta</p>
              </div>
            </div>
          </div>

          {/* Testimonial 3 - 4 stars */}
          <div className="testimonial-card">
            {renderStars(4)}
            <p className="testimonial-text">
              "As a career coach, I recommend this to all my clients. 
              The progress tracking and PDF reports are invaluable tools."
            </p>
            <div className="testimonial-author">
              <div className="author-avatar">
                <span>PC</span>
              </div>
              <div className="author-info">
                <h4>Priya Chen</h4>
                <p>Career Coach & Mentor</p>
              </div>
            </div>
          </div>

          {/* Testimonial 4 - 4.5 stars */}
          <div className="testimonial-card">
            {renderStars(4.5)}
            <p className="testimonial-text">
              "From nervous wreck to confident speaker! The practice sessions 
              prepared me perfectly for my FAANG interviews."
            </p>
            <div className="testimonial-author">
              <div className="author-avatar">
                <span>AK</span>
                <div className="verified-badge">✓</div>
              </div>
              <div className="author-info">
                <h4>Alex Kim</h4>
                <p>Recent Graduate @ Microsoft</p>
              </div>
            </div>
          </div>
        </div>

        {/* Prominent CTA Section */}  
      </section>
      
      {/* Footer */}
      <footer className="landing-footer">
        <div className="footer-content">
          <div className="footer-logo">
            
            <h3>🤖 AI Interview Coach</h3>
            <p className="footer-tagline"></p>
          </div>
          <div className="footer-bottom">
            <p>© 2025 AI Interview Coach. All rights reserved.</p>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;