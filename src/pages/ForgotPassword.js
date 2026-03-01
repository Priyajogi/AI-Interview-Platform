// src/pages/ForgotPassword.js - UPDATED ENDPOINTS
import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import './ForgotPassword.css';

const ForgotPassword = () => {
  const navigate = useNavigate();
  const [step, setStep] = useState(1); // 1: Enter email, 2: Enter OTP, 3: Reset password
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [otpExpiry, setOtpExpiry] = useState(null);
  const [showPassword, setShowPassword] = useState(false);
  
  const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

  // Step 1: Request OTP
  const handleRequestOTP = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMessage('');

    if (!email) {
      setError('Please enter your email address');
      return;
    }

    setIsLoading(true);

    try {
      // CHANGED: Use /forgot-password (not /forgot-password-otp)
      const response = await fetch(`${API_URL}/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email })
      });

      const data = await response.json();

      if (!data.success) {
        setError(data.error || 'Failed to send OTP');
        return;
      }

      setSuccessMessage(`OTP sent to ${email}. Check your inbox!`);
      setStep(2); // Move to OTP verification step
      setOtpExpiry(data.otpExpiresIn);

      // Start OTP expiry countdown
      if (data.otpExpiresIn) {
        let minutes = data.otpExpiresIn;
        const countdown = setInterval(() => {
          minutes--;
          if (minutes <= 0) {
            clearInterval(countdown);
            setError('OTP has expired. Please request a new one.');
            setStep(1);
          }
        }, 60000);
      }

    } catch (err) {
      console.error(err);
      setError('Server error. Please try again later.');
    } finally {
      setIsLoading(false);
    }
  };

  // Step 2: Verify OTP
  const handleVerifyOTP = async (e) => {
    e.preventDefault();
    setError('');

    if (!otp || otp.length !== 6) {
      setError('Please enter a valid 6-digit OTP');
      return;
    }

    setIsLoading(true);

    try {
      const response = await fetch(`${API_URL}/verify-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, otp })
      });

      const data = await response.json();

      if (!data.success) {
        setError(data.error || 'Invalid OTP');
        return;
      }

      setResetToken(data.resetToken);
      setStep(3); // Move to password reset step
      setSuccessMessage('OTP verified! Now set your new password.');

    } catch (err) {
      console.error(err);
      setError('Server error. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  // Step 3: Reset Password
  const handleResetPassword = async (e) => {
    e.preventDefault();
    setError('');

    // Validation
    if (!password || !confirmPassword) {
      setError('Please fill in all fields');
      return;
    }

    if (password.length < 8) {
      setError('Password must be at least 8 characters');
      return;
    }

    if (!/[A-Z]/.test(password)) {
      setError('Password must contain at least one uppercase letter');
      return;
    }

    if (!/[a-z]/.test(password)) {
      setError('Password must contain at least one lowercase letter');
      return;
    }

    if (!/\d/.test(password)) {
      setError('Password must contain at least one number');
      return;
    }

    if (!/[!@#$%^&*(),.?":{}|<>]/.test(password)) {
      setError('Password must contain at least one special character (!@#$%^&*)');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    setIsLoading(true);

    try {
      // CHANGED: Use /reset-password (not /reset-password-otp)
      const response = await fetch(`${API_URL}/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resetToken, password, confirmPassword })
      });

      const data = await response.json();

      if (!data.success) {
        setError(data.error || 'Failed to reset password');
        return;
      }

      setSuccessMessage('Password reset successful! Redirecting to login...');
      
      // Redirect to login after 3 seconds
      setTimeout(() => {
        navigate('/login');
      }, 3000);

    } catch (err) {
      console.error(err);
      setError('Server error. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  // Render different forms based on step
  const renderStep1 = () => (
    <>
      <div className="forgot-password-header">
        <h1>Forgot Password?</h1>
        <p>Enter your email address and we'll send you a 6-digit OTP to reset your password.</p>
      </div>

      <form onSubmit={handleRequestOTP} className="forgot-password-form">
        {error && <div className="error-message">{error}</div>}
        {successMessage && <div className="success-message">{successMessage}</div>}
        
        <div className="form-group">
          <label htmlFor="email">Email Address</label>
          <input
            type="email"
            id="email"
            placeholder="Enter your email address"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={isLoading}
            required
          />
        </div>

        <button 
          type="submit" 
          className="btn-reset"
          disabled={isLoading}
        >
          {isLoading ? 'Sending OTP...' : 'Send OTP'}
        </button>
      </form>
    </>
  );

  const renderStep2 = () => (
    <>
      <div className="forgot-password-header">
        <h1>Verify OTP</h1>
        <p>Enter the 6-digit OTP sent to <strong>{email}</strong></p>
        {otpExpiry && <p className="otp-expiry">OTP expires in {otpExpiry} minutes</p>}
      </div>

      <form onSubmit={handleVerifyOTP} className="forgot-password-form">
        {error && <div className="error-message">{error}</div>}
        {successMessage && <div className="success-message">{successMessage}</div>}
        
        <div className="form-group">
          <label htmlFor="otp">6-Digit OTP</label>
          <input
            type="text"
            id="otp"
            placeholder="Enter 6-digit OTP"
            value={otp}
            onChange={(e) => {
              const value = e.target.value.replace(/\D/g, '').slice(0, 6);
              setOtp(value);
            }}
            disabled={isLoading}
            required
            maxLength={6}
            pattern="\d{6}"
            inputMode="numeric"
          />
          <small className="hint">Enter the 6-digit code from your email</small>
        </div>

        <div className="otp-actions">
          <button 
            type="submit" 
            className="btn-reset"
            disabled={isLoading}
          >
            {isLoading ? 'Verifying...' : 'Verify OTP'}
          </button>
          <button 
            type="button" 
            className="btn-secondary"
            onClick={() => {
              setStep(1);
              setOtp('');
              setError('');
            }}
            disabled={isLoading}
          >
            Change Email
          </button>
          <button 
            type="button" 
            className="btn-text"
            onClick={handleRequestOTP}
            disabled={isLoading}
          >
            Resend OTP
          </button>
        </div>
      </form>
    </>
  );

  const renderStep3 = () => (
    <>
      <div className="forgot-password-header">
        <h1>Set New Password</h1>
        <p>Create a new strong password for your account</p>
        <p className="reset-email">Account: <strong>{email}</strong></p>
      </div>

      <form onSubmit={handleResetPassword} className="forgot-password-form">
        {error && <div className="error-message">{error}</div>}
        {successMessage && <div className="success-message">{successMessage}</div>}
        
        <div className="form-group">
          <label htmlFor="password">New Password</label>
          <div className="password-input-container">
            <input
              type={showPassword ? 'text' : 'password'}
              id="password"
              placeholder="Enter new password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={isLoading}
              required
              autoComplete="new-password"
            />
            <button
              type="button"
              className="toggle-password"
              onClick={() => setShowPassword(!showPassword)}
              tabIndex="-1"
            >
              {showPassword ? '🙈' : '👁️'}
            </button>
          </div>
          
          <div className="password-requirements">
            <p className="requirements-title">Password Requirements:</p>
            <ul>
              <li className={password.length >= 8 ? 'valid' : ''}>At least 8 characters</li>
              <li className={/[A-Z]/.test(password) ? 'valid' : ''}>One uppercase letter</li>
              <li className={/[a-z]/.test(password) ? 'valid' : ''}>One lowercase letter</li>
              <li className={/\d/.test(password) ? 'valid' : ''}>One number</li>
              <li className={/[!@#$%^&*(),.?":{}|<>]/.test(password) ? 'valid' : ''}>One special character</li>
            </ul>
          </div>
        </div>

        <div className="form-group">
          <label htmlFor="confirmPassword">Confirm New Password</label>
          <input
            type={showPassword ? 'text' : 'password'}
            id="confirmPassword"
            placeholder="Re-enter your new password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            disabled={isLoading}
            required
            autoComplete="new-password"
          />
          {confirmPassword && (
            <div className={`password-match ${password === confirmPassword ? 'valid' : 'invalid'}`}>
              {password === confirmPassword ? '✅ Passwords match' : '❌ Passwords do not match'}
            </div>
          )}
        </div>

        <button 
          type="submit" 
          className="btn-reset"
          disabled={isLoading}
        >
          {isLoading ? 'Resetting Password...' : 'Reset Password'}
        </button>
      </form>
    </>
  );

  return (
    <div className="forgot-password-page">
      <div className="forgot-password-container">
        <div className="forgot-password-card">
          <div className="logo" onClick={() => navigate('/')}>
            <span className="logo-icon">🤖</span>
            <h2>AI Interview Coach</h2>
          </div>
          
          <div className="forgot-password-content">
            {step === 1 && renderStep1()}
            {step === 2 && renderStep2()}
            {step === 3 && renderStep3()}
            
            {(step === 1 || step === 2) && (
              <div className="back-to-login">
                <Link to="/login" className="back-link">
                  ← Back to Login
                </Link>
              </div>
            )}
          </div>
          
          <div className="forgot-password-footer">
            <p>
              Remember your password?{' '}
              <Link to="/login" className="login-link">
                Sign in here
              </Link>
            </p>
          </div>
        </div>
        
        <div className="forgot-password-info">
          <h3>Password Reset Security</h3>
          <div className="security-tips">
            <div className="tip">
              <span>🔢</span>
              <div>
                <strong>OTP Verification</strong>
                <p>6-digit code sent to your email</p>
              </div>
            </div>
            <div className="tip">
              <span>⏱️</span>
              <div>
                <strong>Time Limited</strong>
                <p>OTP expires in 10 minutes</p>
              </div>
            </div>
            <div className="tip">
              <span>📱</span>
              <div>
                <strong>Mobile Friendly</strong>
                <p>No link opening required</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ForgotPassword;