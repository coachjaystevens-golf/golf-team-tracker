import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { Auth } from './components/Auth';
import { Layout } from './components/Layout';
import { PlayerDashboard } from './components/PlayerDashboard';
import { PlayerHistory } from './components/PlayerHistory';
import { CoachDashboard } from './components/CoachDashboard';
import { RosterManagement } from './components/RosterManagement';
import { MatchCreator } from './components/MatchCreator';
import { LiveLeaderboard } from './components/LiveLeaderboard';
import { CumulativeStats } from './components/CumulativeStats';

function ProtectedRoute({ children, allowedRole }: { children: React.ReactNode; allowedRole?: 'player' | 'coach' }) {
  const { user, profile, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="w-8 h-8 border-4 border-golf-200 border-t-golf-600 rounded-full animate-spin" />
      </div>
    );
  }

  if (!user || !profile) {
    return <Navigate to="/" replace />;
  }

  if (allowedRole && profile.role !== allowedRole) {
    return <Navigate to={profile.role === 'coach' ? '/coach' : '/player'} replace />;
  }

  return <Layout>{children}</Layout>;
}

function AppRoutes() {
  const { user, profile, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="w-8 h-8 border-4 border-golf-200 border-t-golf-600 rounded-full animate-spin" />
      </div>
    );
  }

  if (!user || !profile) {
    return <Auth />;
  }

  return (
    <Routes>
      <Route
        path="/player"
        element={
          <ProtectedRoute allowedRole="player">
            <PlayerDashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/player/history"
        element={
          <ProtectedRoute allowedRole="player">
            <PlayerHistory />
          </ProtectedRoute>
        }
      />
      <Route
        path="/coach"
        element={
          <ProtectedRoute allowedRole="coach">
            <CoachDashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/coach/roster"
        element={
          <ProtectedRoute allowedRole="coach">
            <RosterManagement />
          </ProtectedRoute>
        }
      />
      <Route
        path="/coach/matches"
        element={
          <ProtectedRoute allowedRole="coach">
            <MatchCreator />
          </ProtectedRoute>
        }
      />
      <Route
        path="/coach/leaderboard"
        element={
          <ProtectedRoute allowedRole="coach">
            <LiveLeaderboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/coach/stats"
        element={
          <ProtectedRoute allowedRole="coach">
            <CumulativeStats />
          </ProtectedRoute>
        }
      />
      <Route
        path="*"
        element={<Navigate to={profile.role === 'coach' ? '/coach' : '/player'} replace />}
      />
    </Routes>
  );
}

function App() {
  return (
    <AuthProvider>
      <Router>
        <AppRoutes />
      </Router>
    </AuthProvider>
  );
}

export default App;
