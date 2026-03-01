import React, { useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { GoogleOAuthProvider } from '@react-oauth/google';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import Layout from './components/Layout';
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import SignupPage from './pages/Signup';
import ForgotPassword from './pages/ForgotPassword';
import Dashboard from './components/Dashboard';
import Interview from './components/Interview';
import InterviewPage from './components/InterviewPage';
import './App.css';

// FIXED Protected Route Component
const ProtectedRoute = ({ children }) => {
  const { user, loading } = useAuth();
  
  // Show loading while authentication is being determined
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="spinner-border animate-spin inline-block w-12 h-12 border-4 rounded-full border-blue-600 border-t-transparent"></div>
          <p className="mt-4 text-gray-600">Loading session...</p>
        </div>
      </div>
    );
  }
  
  // Only check user AFTER loading is complete
  return user ? children : <Navigate to="/login" replace state={{ from: window.location.pathname }} />;
};

function App() {
  const googleClientId = process.env.REACT_APP_GOOGLE_CLIENT_ID;
  
  useEffect(() => {
    console.log('🔍 Google Client ID Debug:');
    console.log('- Full ID:', googleClientId);
    console.log('- Is defined?', !!googleClientId);
    console.log('- Contains "YOUR_CLIENT_ID"?', googleClientId?.includes('YOUR_CLIENT_ID'));
    console.log('- Starts with 1069247?', googleClientId?.startsWith('1069247'));
  }, [googleClientId]);

  // Check if Google Client ID is properly configured
  if (!googleClientId || googleClientId === "YOUR_CLIENT_ID_HERE") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100">
        <div className="bg-white p-8 rounded-lg shadow-md text-center max-w-md">
          <h1 className="text-2xl font-bold text-red-600 mb-4">Configuration Error</h1>
          <p className="text-gray-700 mb-4">Google Client ID is not properly configured.</p>
          <p className="text-gray-600 text-sm mb-2">Please check your .env.local file</p>
          <code className="block mt-4 p-3 bg-gray-100 rounded text-left text-sm font-mono">
            REACT_APP_GOOGLE_CLIENT_ID={googleClientId || 'NOT SET'}
          </code>
          <div className="mt-6 p-4 bg-yellow-50 border-l-4 border-yellow-400">
            <p className="text-yellow-700 text-sm">
              <strong>Solution:</strong> Create a `.env.local` file in your React project root with:
              <code className="block mt-2 p-2 bg-gray-800 text-white rounded">
                REACT_APP_GOOGLE_CLIENT_ID=1069247518900-acfsebk9lsm0thqt16jh2q7hftv52q34.apps.googleusercontent.com
              </code>
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <GoogleOAuthProvider 
      clientId={googleClientId}
      onScriptLoadError={() => console.error('Google OAuth script failed to load')}
      onScriptLoadSuccess={() => console.log('Google OAuth script loaded successfully')}
    >
      <AuthProvider>
        <ThemeProvider>
          <Router>
            <Layout>
              <div className="App">
                <Routes>
                  {/* ========== PUBLIC ROUTES ========== */}
                  <Route path="/" element={<LandingPage />} />
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/signup" element={<SignupPage />} />
                  <Route path="/forgot-password" element={<ForgotPassword />} />
                  
                  {/* ========== PROTECTED ROUTES ========== */}
                  <Route path="/dashboard" element={
                    <ProtectedRoute>
                      <Dashboard />
                    </ProtectedRoute>
                  } />
                  
                  {/* ========== INTERVIEW FLOW ========== */}
                  {/* 1. Interview Selection Page (Subject & Resume Selection) */}
                  <Route path="/interview" element={
                    <ProtectedRoute>
                      <Interview />
                    </ProtectedRoute>
                  } />
                  
                  {/* 2. AI Interview Session Page (Handles ALL interviews - both old and new) */}
                  <Route path="/interview/:sessionId" element={
                    <ProtectedRoute>
                      <InterviewPage />
                    </ProtectedRoute>
                  } />
                  
                  {/* 3. Compatibility route - Redirect old category-based interviews to AI system */}
                  <Route path="/interview-category/:categoryId" element={
                    <ProtectedRoute>
                      <Navigate to="/interview" replace />
                    </ProtectedRoute>
                  } />
                  
                  {/* ========== COMPATIBILITY ROUTES ========== */}
                  {/* Redirect old routes to new system */}
                  <Route path="/quick-interview" element={
                    <ProtectedRoute>
                      <Navigate to="/interview" replace />
                    </ProtectedRoute>
                  } />
                  
                  <Route path="/mock-interview" element={
                    <ProtectedRoute>
                      <Navigate to="/interview" replace />
                    </ProtectedRoute>
                  } />
                  
                  <Route path="/timer-test" element={
                    <ProtectedRoute>
                      <Navigate to="/interview" replace />
                    </ProtectedRoute>
                  } />
                  
                  {/* ========== DEFAULT REDIRECT ========== */}
                  <Route path="*" element={<Navigate to="/" />} />
                </Routes>
              </div>
            </Layout>
          </Router>
        </ThemeProvider>
      </AuthProvider>
    </GoogleOAuthProvider>
  );
}

export default App;