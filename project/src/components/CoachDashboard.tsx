import React, { useState, useEffect } from 'react';
import { supabase, Match, Round, Profile } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import {
  Users,
  Calendar,
  Trophy,
  TrendingUp,
  Clock,
  ChevronRight,
  Activity
} from 'lucide-react';
import { Link } from 'react-router-dom';

export function CoachDashboard() {
  const { profile } = useAuth();
  const [stats, setStats] = useState({
    totalPlayers: 0,
    activeMatches: 0,
    recentRounds: 0,
    bestScore: null as number | null,
  });
  const [recentMatches, setRecentMatches] = useState<Match[]>([]);
  const [recentRounds, setRecentRounds] = useState<(Round & { player: Profile; match: Match })[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadDashboardData();
  }, [profile]);

  const loadDashboardData = async () => {
    if (!profile) return;

    // Get total players
    const { count: playerCount } = await supabase
      .from('profiles')
      .select('*', { count: 'exact', head: true })
      .eq('role', 'player');

    // Get active matches
    const { data: matches } = await supabase
      .from('matches')
      .select('*')
      .eq('is_active', true)
      .order('date', { ascending: false });

    // Get recent rounds with player info
    const { data: rounds } = await supabase
      .from('rounds')
      .select(`
        *,
        profiles!rounds_player_id_fkey (*),
        matches (*)
      `)
      .order('submitted_at', { ascending: false })
      .limit(10);

    // Get best score this season
    const { data: allRounds } = await supabase
      .from('rounds')
      .select('id, is_18_holes');

    let bestScore: number | null = null;
    if (allRounds && allRounds.length > 0) {
      for (const round of allRounds) {
        const { data: scores } = await supabase
          .from('hole_scores')
          .select('score')
          .eq('round_id', round.id);
        if (scores && scores.length > 0) {
          const maxHole = round.is_18_holes ? 18 : 9;
          const total = scores
            .filter((_, i) => scores[i] && scores[i].hole_number <= maxHole)
            .reduce((sum, s) => sum + s.score, 0);
          if (total > 0 && (bestScore === null || total < bestScore)) {
            bestScore = total;
          }
        }
      }
    }

    setStats({
      totalPlayers: playerCount || 0,
      activeMatches: matches?.length || 0,
      recentRounds: rounds?.length || 0,
      bestScore,
    });

    setRecentMatches((matches || []) as Match[]);
    setRecentRounds(
      (rounds || []).map((r: any) => ({
        ...r,
        player: r.profiles,
        match: r.matches,
      }))
    );

    setLoading(false);
  };

  const getRoundTotal = async (roundId: string, is18Holes: boolean) => {
    const { data: scores } = await supabase
      .from('hole_scores')
      .select('score, hole_number')
      .eq('round_id', roundId);
    if (!scores) return 0;
    const maxHole = is18Holes ? 18 : 9;
    return scores.filter((s) => s.hole_number <= maxHole).reduce((sum, s) => sum + s.score, 0);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-golf-200 border-t-golf-600 rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="animate-fade-in">
      {/* Welcome Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">
          Welcome back, {profile?.name}
        </h1>
        <p className="text-gray-600 mt-1">Here's your team overview</p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <div className="card p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">Players</p>
              <p className="text-3xl font-bold text-gray-900 mt-1">{stats.totalPlayers}</p>
            </div>
            <div className="w-12 h-12 bg-golf-100 rounded-xl flex items-center justify-center">
              <Users className="w-6 h-6 text-golf-600" />
            </div>
          </div>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">Active Matches</p>
              <p className="text-3xl font-bold text-gray-900 mt-1">{stats.activeMatches}</p>
            </div>
            <div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center">
              <Calendar className="w-6 h-6 text-blue-600" />
            </div>
          </div>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">Rounds Recorded</p>
              <p className="text-3xl font-bold text-gray-900 mt-1">{stats.recentRounds}</p>
            </div>
            <div className="w-12 h-12 bg-yellow-100 rounded-xl flex items-center justify-center">
              <Trophy className="w-6 h-6 text-yellow-600" />
            </div>
          </div>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">Best Score</p>
              <p className="text-3xl font-bold text-golf-600 mt-1">{stats.bestScore || '-'}</p>
            </div>
            <div className="w-12 h-12 bg-golf-100 rounded-xl flex items-center justify-center">
              <TrendingUp className="w-6 h-6 text-golf-600" />
            </div>
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="grid md:grid-cols-2 gap-4 mb-8">
        <Link to="/coach/matches" className="card p-5 hover:border-golf-300 hover:shadow-md transition-all group">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-golf-100 rounded-xl flex items-center justify-center group-hover:bg-golf-200 transition-colors">
                <Calendar className="w-6 h-6 text-golf-600" />
              </div>
              <div>
                <h3 className="font-semibold text-gray-900 group-hover:text-golf-700">Manage Matches</h3>
                <p className="text-sm text-gray-500">Create and configure matches</p>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-gray-400 group-hover:text-golf-600" />
          </div>
        </Link>

        <Link to="/coach/roster" className="card p-5 hover:border-golf-300 hover:shadow-md transition-all group">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center group-hover:bg-blue-200 transition-colors">
                <Users className="w-6 h-6 text-blue-600" />
              </div>
              <div>
                <h3 className="font-semibold text-gray-900 group-hover:text-blue-700">Manage Roster</h3>
                <p className="text-sm text-gray-500">Add and remove players</p>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-gray-400 group-hover:text-blue-600" />
          </div>
        </Link>
      </div>

      {/* Recent Activity */}
      <div className="grid lg:grid-cols-2 gap-6">
        {/* Active Matches */}
        <div className="card">
          <div className="px-5 py-4 border-b border-gray-100">
            <h2 className="font-semibold text-gray-900 flex items-center gap-2">
              <Calendar className="w-5 h-5 text-golf-600" />
              Active Matches
            </h2>
          </div>
          <div className="p-5">
            {recentMatches.length === 0 ? (
              <div className="text-center py-6">
                <Calendar className="w-10 h-10 text-gray-300 mx-auto mb-3" />
                <p className="text-gray-500">No active matches</p>
                <Link to="/coach/matches" className="text-sm text-golf-600 hover:text-golf-700 mt-1 inline-block">
                  Create a match
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                {recentMatches.slice(0, 3).map((match) => (
                  <div key={match.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                    <div>
                      <p className="font-medium text-gray-900">vs {match.opponent}</p>
                      <p className="text-sm text-gray-500">{match.course_name}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-medium text-gray-900">
                        {new Date(match.date).toLocaleDateString()}
                      </p>
                      <Link
                        to="/coach/leaderboard"
                        state={{ matchId: match.id }}
                        className="text-xs text-golf-600 hover:text-golf-700"
                      >
                        View Scores
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Recent Score Submissions */}
        <div className="card">
          <div className="px-5 py-4 border-b border-gray-100">
            <h2 className="font-semibold text-gray-900 flex items-center gap-2">
              <Activity className="w-5 h-5 text-golf-600" />
              Recent Submissions
            </h2>
          </div>
          <div className="p-5">
            {recentRounds.length === 0 ? (
              <div className="text-center py-6">
                <Clock className="w-10 h-10 text-gray-300 mx-auto mb-3" />
                <p className="text-gray-500">No rounds recorded yet</p>
              </div>
            ) : (
              <div className="space-y-3">
                {recentRounds.slice(0, 5).map((round) => (
                  <div key={round.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                    <div>
                      <p className="font-medium text-gray-900">{round.player?.name || 'Unknown'}</p>
                      <p className="text-sm text-gray-500">
                        {round.match?.opponent} - {round.is_18_holes ? '18' : '9'} holes
                      </p>
                    </div>
                    <div className="text-right">
                      <div className="flex items-center gap-1 text-xs text-gray-400">
                        <Clock className="w-3 h-3" />
                        {new Date(round.submitted_at).toLocaleDateString()}
                      </div>
                      {round.is_completed && (
                        <span className="text-xs text-golf-600 font-medium">Complete</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Quick Links to Stats */}
      <div className="mt-6">
        <Link
          to="/coach/stats"
          className="btn-primary inline-flex items-center gap-2"
        >
          <TrendingUp className="w-4 h-4" />
          View Full Statistics
        </Link>
      </div>
    </div>
  );
}
