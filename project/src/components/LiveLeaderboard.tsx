import React, { useState, useEffect, useCallback } from 'react';
import { supabase, Match, Round, Profile, HoleScore, MatchHole } from '../lib/supabase';
import {
  Trophy,
  Calendar,
  MapPin,
  Medal,
  TrendingUp,
  TrendingDown,
  Minus,
  Users,
  Activity,
  Award
} from 'lucide-react';
import { useLocation } from 'react-router-dom';

interface LeaderboardEntry {
  player: Profile;
  round: Round;
  scores: HoleScore[];
  totalScore: number;
  totalPar: number;
  diff: number;
  thru: number;
}

export function LiveLeaderboard() {
  const location = useLocation();
  const [matches, setMatches] = useState<Match[]>([]);
  const [selectedMatch, setSelectedMatch] = useState<Match | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [matchHoles, setMatchHoles] = useState<MatchHole[]>([]);
  const [loading, setLoading] = useState(true);
  const [teamScore, setTeamScore] = useState<number | null>(null);
  const [top4Scores, setTop4Scores] = useState<LeaderboardEntry[]>([]);

  useEffect(() => {
    loadActiveMatches();
  }, []);

  // Auto-select match from navigation state
  useEffect(() => {
    const state = location.state as { matchId?: string } | null;
    if (state?.matchId && matches.length > 0) {
      const match = matches.find((m) => m.id === state.matchId);
      if (match) {
        selectMatch(match);
      }
    }
  }, [location.state, matches]);

  // Set up real-time subscription when a match is selected
  useEffect(() => {
    if (!selectedMatch) return;

    const channel = supabase
      .channel(`leaderboard-${selectedMatch.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'hole_scores',
        },
        () => {
          loadLeaderboard(selectedMatch.id);
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'rounds',
          filter: `match_id=eq.${selectedMatch.id}`,
        },
        () => {
          loadLeaderboard(selectedMatch.id);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [selectedMatch]);

  const loadActiveMatches = async () => {
    const { data, error } = await supabase
      .from('matches')
      .select('*')
      .order('date', { ascending: false });

    if (!error && data) {
      setMatches(data as Match[]);
      // Auto-select the first active match
      const activeMatch = (data as Match[]).find((m) => m.is_active);
      if (activeMatch) {
        selectMatch(activeMatch);
      }
    }
    setLoading(false);
  };

  const selectMatch = async (match: Match) => {
    setSelectedMatch(match);
    setLoading(true);

    // Load holes
    const { data: holes } = await supabase
      .from('match_holes')
      .select('*')
      .eq('match_id', match.id)
      .order('hole_number');

    setMatchHoles((holes || []) as MatchHole[]);
    await loadLeaderboard(match.id);
    setLoading(false);
  };

  const loadLeaderboard = useCallback(async (matchId: string) => {
    // Get all rounds for this match
    const { data: rounds } = await supabase
      .from('rounds')
      .select('*')
      .eq('match_id', matchId);

    if (!rounds || rounds.length === 0) {
      setLeaderboard([]);
      setTeamScore(null);
      setTop4Scores([]);
      return;
    }

    // Get player profiles
    const playerIds = rounds.map((r) => r.player_id);
    const { data: players } = await supabase
      .from('profiles')
      .select('*')
      .in('id', playerIds);

    const playersMap = new Map((players || []).map((p) => [p.id, p]));

    // Get all scores
    const roundIds = rounds.map((r) => r.id);
    const { data: allScores } = await supabase
      .from('hole_scores')
      .select('*')
      .in('round_id', roundIds);

    const scoresByRound = new Map<string, HoleScore[]>();
    (allScores || []).forEach((s) => {
      if (!scoresByRound.has(s.round_id)) {
        scoresByRound.set(s.round_id, []);
      }
      scoresByRound.get(s.round_id)!.push(s as HoleScore);
    });

    // Build leaderboard entries
    const entries: LeaderboardEntry[] = rounds.map((round) => {
      const scores = (scoresByRound.get(round.id) || []).sort((a, b) => a.hole_number - b.hole_number);
      const maxHole = round.is_18_holes ? 18 : 9;
      const filteredScores = scores.filter((s) => s.hole_number <= maxHole);
      const totalScore = filteredScores.reduce((sum, s) => sum + s.score, 0);
      const totalPar = matchHoles
        .filter((h) => h.hole_number <= maxHole)
        .reduce((sum, h) => sum + h.par, 0);
      const thru = filteredScores.length;
      const diff = totalPar > 0 ? totalScore - totalPar : 0;

      return {
        player: playersMap.get(round.player_id) || { id: round.player_id, name: 'Unknown', role: 'player', created_at: '' },
        round,
        scores: filteredScores,
        totalScore,
        totalPar,
        diff,
        thru,
      };
    });

    // Sort by score (completed rounds first, then by score)
    entries.sort((a, b) => {
      const aComplete = a.round.is_completed;
      const bComplete = b.round.is_completed;
      if (aComplete && !bComplete) return -1;
      if (!aComplete && bComplete) return 1;
      if (a.thru !== b.thru) return b.thru - a.thru;
      return a.totalScore - b.totalScore;
    });

    setLeaderboard(entries);

    // Calculate team score (top 4 lowest completed rounds)
    const completedRounds = entries.filter((e) => e.round.is_completed && e.thru > 0);
    const sortedByScore = [...completedRounds].sort((a, b) => a.totalScore - b.totalScore);
    const top4 = sortedByScore.slice(0, 4);
    setTop4Scores(top4);

    if (top4.length >= 4) {
      const teamTotal = top4.reduce((sum, e) => sum + e.totalScore, 0);
      setTeamScore(teamTotal);
    } else {
      setTeamScore(null);
    }
  }, [matchHoles]);

  const getDiffDisplay = (diff: number) => {
    if (diff === 0) return 'E';
    return diff > 0 ? `+${diff}` : diff.toString();
  };

  const getDiffStyle = (diff: number) => {
    if (diff < 0) return 'text-golf-600';
    if (diff === 0) return 'text-gray-600';
    return 'text-red-600';
  };

  const getDiffIcon = (diff: number) => {
    if (diff < 0) return <TrendingDown className="w-4 h-4" />;
    if (diff === 0) return <Minus className="w-4 h-4" />;
    return <TrendingUp className="w-4 h-4" />;
  };

  const getPosStyle = (index: number) => {
    if (index === 0) return 'bg-yellow-400 text-yellow-900';
    if (index === 1) return 'bg-gray-200 text-gray-700';
    if (index === 2) return 'bg-amber-600 text-amber-100';
    return 'bg-gray-100 text-gray-600';
  };

  if (loading && matches.length === 0) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-golf-200 border-t-golf-600 rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto animate-fade-in">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
          <Trophy className="w-6 h-6 text-golf-600" />
          Live Leaderboard
        </h1>
        <p className="text-gray-600">Real-time scores from the course</p>
      </div>

      {/* Match Selector */}
      <div className="card p-4 mb-6">
        <label className="block text-sm font-medium text-gray-700 mb-2">Select Match</label>
        <select
          value={selectedMatch?.id || ''}
          onChange={(e) => {
            const match = matches.find((m) => m.id === e.target.value);
            if (match) selectMatch(match);
          }}
          className="select-field"
        >
          <option value="">Choose a match...</option>
          {matches.map((match) => (
            <option key={match.id} value={match.id}>
              vs {match.opponent} - {new Date(match.date).toLocaleDateString()} ({match.course_name})
            </option>
          ))}
        </select>
      </div>

      {!selectedMatch ? (
        <div className="card p-8 text-center">
          <Trophy className="w-12 h-12 text-gray-300 mx-auto mb-4" />
          <p className="text-gray-500">Select a match to view the leaderboard</p>
        </div>
      ) : (
        <>
          {/* Match Info Header */}
          <div className="card p-4 mb-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold text-gray-900">vs {selectedMatch.opponent}</h2>
                <div className="flex flex-wrap items-center gap-3 mt-1 text-sm text-gray-500">
                  <span className="flex items-center gap-1">
                    <Calendar className="w-4 h-4" />
                    {new Date(selectedMatch.date).toLocaleDateString()}
                  </span>
                  <span className="flex items-center gap-1">
                    <MapPin className="w-4 h-4" />
                    {selectedMatch.course_name}
                  </span>
                  <span className="flex items-center gap-1">
                    <Activity className="w-4 h-4 animate-pulse text-golf-500" />
                    Live
                  </span>
                </div>
              </div>
              <div className="text-right">
                <p className="text-sm text-gray-500">Course Par</p>
                <p className="text-2xl font-bold text-golf-600">
                  {matchHoles.reduce((sum, h) => sum + h.par, 0) || '-'}
                </p>
              </div>
            </div>
          </div>

          {/* Team Score */}
          <div className="card p-6 mb-6 bg-gradient-to-br from-golf-50 to-golf-100 border-golf-200">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-golf-800 flex items-center gap-2">
                <Users className="w-5 h-5" />
                Team Score (Top 4)
              </h3>
              {teamScore && (
                <div className="text-3xl font-bold text-golf-700">{teamScore}</div>
              )}
            </div>
            {top4Scores.length > 0 ? (
              <div className="space-y-2">
                {top4Scores.map((entry, index) => (
                  <div key={entry.round.id} className="flex items-center justify-between px-4 py-2 bg-white/70 rounded-lg">
                    <div className="flex items-center gap-3">
                      <div className={`w-7 h-7 rounded-full flex items-center justify-center text-sm font-bold ${getPosStyle(index)}`}>
                        {index + 1}
                      </div>
                      <span className="font-medium">{entry.player.name}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-sm text-gray-500">Thru {entry.thru}</span>
                      <span className="font-bold text-golf-700">{entry.totalScore}</span>
                      <span className={`text-sm ${getDiffStyle(entry.diff)}`}>
                        ({getDiffDisplay(entry.diff)})
                      </span>
                    </div>
                  </div>
                ))}
                {!teamScore && (
                  <p className="text-sm text-golf-600 italic mt-2">
                    Need 4 completed rounds for team score
                  </p>
                )}
              </div>
            ) : (
              <p className="text-sm text-golf-600 italic">
                No completed rounds yet. Team score requires 4 completed rounds.
              </p>
            )}
          </div>

          {/* Leaderboard Table */}
          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Pos</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Player</th>
                    <th className="px-4 py-3 text-center text-xs font-semibold text-gray-600 uppercase">Thru</th>
                    <th className="px-4 py-3 text-center text-xs font-semibold text-gray-600 uppercase">Score</th>
                    <th className="px-4 py-3 text-center text-xs font-semibold text-gray-600 uppercase">+/-</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {leaderboard.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-gray-500">
                        No scores recorded yet
                      </td>
                    </tr>
                  ) : (
                    leaderboard.map((entry, index) => (
                      <tr
                        key={entry.round.id}
                        className={`hover:bg-gray-50 transition-colors ${
                          entry.round.is_completed ? 'bg-golf-50/30' : ''
                        }`}
                      >
                        <td className="px-4 py-3">
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${getPosStyle(index)}`}>
                            {index + 1}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 bg-golf-100 rounded-full flex items-center justify-center">
                              <span className="text-golf-700 font-semibold">
                                {entry.player.name.charAt(0)}
                              </span>
                            </div>
                            <div>
                              <div className="font-medium text-gray-900">{entry.player.name}</div>
                              {entry.round.is_completed && (
                                <span className="text-xs text-golf-600 font-medium">Completed</span>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-center">
                          <span className="text-gray-600">{entry.thru}</span>
                        </td>
                        <td className="px-4 py-3 text-center">
                          <span className="font-bold text-lg text-gray-900">{entry.totalScore}</span>
                        </td>
                        <td className="px-4 py-3 text-center">
                          <div className={`flex items-center justify-center gap-1 ${getDiffStyle(entry.diff)}`}>
                            {getDiffIcon(entry.diff)}
                            <span className="font-semibold">{getDiffDisplay(entry.diff)}</span>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Hole-by-Hole Breakdown */}
          {leaderboard.length > 0 && matchHoles.length > 0 && (
            <div className="card mt-6 p-4">
              <h3 className="font-semibold text-gray-900 mb-4">Hole-by-Hole Scores</h3>
              <div className="overflow-x-auto -mx-4 px-4">
                <table className="w-full min-w-[800px]">
                  <thead>
                    <tr className="text-xs">
                      <th className="text-left py-2 px-2 font-medium text-gray-500">Player</th>
                      {matchHoles.map((hole) => (
                        <th key={hole.id} className="text-center py-2 px-1 font-medium text-gray-500">
                          <div>{hole.hole_number}</div>
                          <div className="text-gray-400">Par {hole.par}</div>
                        </th>
                      ))}
                      <th className="text-center py-2 px-2 font-bold text-gray-700">Total</th>
                    </tr>
                  </thead>
                  <tbody className="text-sm">
                    {leaderboard.map((entry) => (
                      <tr key={entry.round.id} className="border-t border-gray-100 hover:bg-gray-50">
                        <td className="py-2 px-2 font-medium text-gray-900">{entry.player.name}</td>
                        {matchHoles.map((hole) => {
                          const score = entry.scores.find((s) => s.hole_number === hole.hole_number);
                          const diff = (score?.score || 0) - hole.par;
                          let scoreClass = 'bg-gray-100 text-gray-700';
                          if (score) {
                            if (diff <= -2) scoreClass = 'bg-golf-600 text-white';
                            else if (diff === -1) scoreClass = 'bg-blue-100 text-blue-700';
                            else if (diff === 0) scoreClass = 'bg-gray-100 text-gray-700';
                            else if (diff === 1) scoreClass = 'bg-yellow-100 text-yellow-700';
                            else scoreClass = 'bg-red-100 text-red-700';
                          }
                          return (
                            <td key={hole.id} className="text-center py-1 px-1">
                              <span className={`inline-block w-7 h-7 leading-7 rounded-lg text-xs font-semibold ${scoreClass}`}>
                                {score?.score || '-'}
                              </span>
                            </td>
                          );
                        })}
                        <td className="text-center py-2 px-2 font-bold text-gray-900">
                          {entry.totalScore}
                          <span className={`ml-1 text-xs font-medium ${getDiffStyle(entry.diff)}`}>
                            ({getDiffDisplay(entry.diff)})
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
