import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Target,
  Home,
  Users,
  Calendar,
  Trophy,
  BarChart3,
  LogOut,
  User
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

interface LayoutProps {
  children: React.ReactNode;
}

const navItems = {
  player: [
    { path: '/player', label: 'Enter Scores', icon: Home },
    { path: '/player/history', label: 'My Rounds', icon: BarChart3 },
  ],
  coach: [
    { path: '/coach', label: 'Dashboard', icon: Home },
    { path: '/coach/roster', label: 'Roster', icon: Users },
    { path: '/coach/matches', label: 'Matches', icon: Calendar },
    { path: '/coach/leaderboard', label: 'Leaderboard', icon: Trophy },
    { path: '/coach/stats', label: 'Statistics', icon: BarChart3 },
  ],
};

export function Layout({ children }: LayoutProps) {
  const { profile, signOut } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const role = profile?.role || 'player';
  const items = navItems[role];

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-golf-700 text-white shadow-lg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <Link to={`/${role}`} className="flex items-center gap-3">
              <div className="w-10 h-10 bg-white/20 rounded-full flex items-center justify-center">
                <Target className="w-5 h-5 text-white" />
              </div>
              <div>
                <h1 className="text-lg font-bold">Golf Team Tracker</h1>
                <p className="text-xs text-golf-200">High School Statistics</p>
              </div>
            </Link>

            <div className="flex items-center gap-4">
              <div className="hidden sm:flex items-center gap-2 bg-white/10 px-3 py-1.5 rounded-full">
                <User className="w-4 h-4" />
                <span className="text-sm font-medium">{profile?.name}</span>
                <span className="text-xs text-golf-200 capitalize">({role})</span>
              </div>
              <button
                onClick={handleSignOut}
                className="flex items-center gap-2 px-3 py-2 bg-white/10 hover:bg-white/20 rounded-lg transition-colors"
              >
                <LogOut className="w-4 h-4" />
                <span className="hidden sm:inline text-sm">Sign Out</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      <nav className="bg-white border-b border-gray-200 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex overflow-x-auto scrollbar-hide -mx-4 px-4 sm:mx-0 sm:px-0">
            {items.map((item) => {
              const Icon = item.icon;
              const isActive = location.pathname === item.path;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`flex items-center gap-2 px-4 py-3 border-b-2 transition-all whitespace-nowrap ${
                    isActive
                      ? 'border-golf-600 text-golf-700 font-medium'
                      : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span className="text-sm">{item.label}</span>
                </Link>
              );
            })}
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {children}
      </main>

      <footer className="bg-white border-t border-gray-200 py-4 mt-auto">
        <div className="max-w-7xl mx-auto px-4 text-center text-sm text-gray-500">
          Golf Team Tracker - Built for High School Teams
        </div>
      </footer>
    </div>
  );
}
