import React, { useState, useEffect } from 'react';
import { supabase, Round, HoleScore, Match, MatchHole } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { Calendar, MapPin, Trophy, ChevronDown, ChevronUp } from 'lucide-react';

interface RoundWithDetails extends Round {
  match: Match;
  scores: HoleScore[];
}

export function PlayerHistory() {
  const { profile } = useAuth();
  const [rounds, setRounds] = useState<RoundWithDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedRound, setExpandedRound] = useState<string | null>(null);
  const [matchHoles, setMatchHoles] = useState<{ [matchId: string]: MatchHole[] }>({});

  useEffect(() => {
    if (profile) {
      loadRounds();
    }
  }, [profile]);

  const loadRounds = async () => {
    if (!profile) return;

    const { data: roundsData, error } = await supabase
      .from('rounds')
      .select(`
        *,
        matches (*),
        hole_scores (*)
      `)
      .eq('player_id', profile.id)
      .order('submitted_at', { ascending: false });

    if (!error && roundsData) {
      const formatted = roundsData.map((r: any) => ({
        ...r,
        match: r.matches,
        scores: r.hole_scores || [],
      }));
      setRounds(formatted);

      // Load holes for all matches
      const matchIds = [...new Set(formatted.map((r) => r.match_id))];
      for (const matchId of matchIds) {
        const { data: holes } = await supabase
          .from('match_holes')
          .select('*')
          .eq('match_id', matchId)
          .order('hole_number');
        if (holes) {
          setMatchHoles((prev) => ({ ...prev, [matchId]: holes as MatchHole[] }));
        }
      }
    }
    setLoading(false);
  };

  const getTotalScore = (round: RoundWithDetails) => {
    const maxHole = round.is_18_holes ? 18 : 9;
    return round.scores
      .filter((s) => s.hole_number <= maxHole)
      .reduce((sum, s) => sum + s.score, 0);
  };

  const getTotalPar = (matchId: string, is18Holes: boolean) => {
    const holes = matchHoles[matchId] || [];
    const maxHole = is18Holes ? 18 : 9;
    return holes.filter((h) => h.hole_number <= maxHole).reduce((sum, h) => sum + h.par, 0);
  };

  const getScoreClass = (score: number, par: number) => {
    const diff = score - par;
    if (diff <= -2) return 'bg-golf-600 text-white';
    if (diff === -1) return 'bg-blue-100 text-blue-700';
    if (diff === 0) return 'bg-gray-100 text-gray-700';
    if (diff === 1) return 'bg-yellow-100 text-yellow-700';
    return 'bg-red-100 text-red-700';
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-golf-200 border-t-golf-600 rounded-full animate-spin" />
      </div>
    );
  }

  if (rounds.length === 0) {
    return (
      <div className="max-w-2xl mx-auto">
        <h2 className="text-2xl font-bold text-gray-900 mb-2">My Rounds</h2>
        <div className="card p-8 text-center">
          <Trophy className="w-12 h-12 text-gray-300 mx-auto mb-4" />
          <p className="text-gray-500">No rounds recorded yet</p>
          <p className="text-sm text-gray-400 mt-1">Enter scores for a match to see your history here</p>
        </div>
      </div>
    );
  }

  // Calculate season stats
  const totalScores = rounds.map((r) => getTotalScore(r)).filter((s) => s > 0);
  const avgScore = totalScores.length > 0
    ? Math.round((totalScores.reduce((a, b) => a + b, 0) / totalScores.length) * 10) / 10
    : 0;
  const lowRound = totalScores.length > 0 ? Math.min(...totalScores) : 0;
  const highRound = totalScores.length > 0 ? Math.max(...totalScores) : 0;

  return (
    <div className="max-w-2xl mx-auto">
      <h2 className="text-2xl font-bold text-gray-900 mb-6">My Rounds</h2>

      {/* Quick Stats */}
      <div className="grid grid-cols-3 gap-3 mb-6">
        <div className="card p-4 text-center">
          <div className="text-2xl font-bold text-golf-600">{avgScore}</div>
          <div className="text-sm text-gray-500">Avg Score</div>
        </div>
        <div className="card p-4 text-center">
          <div className="text-2xl font-bold text-golf-700">{lowRound || '-'}</div>
          <div className="text-sm text-gray-500">Best Round</div>
        </div>
        <div className="card p-4 text-center">
          <div className="text-2xl font-bold text-gray-700">{rounds.length}</div>
          <div className="text-sm text-gray-500">Rounds</div>
        </div>
      </div>

      {/* Rounds List */}
      <div className="space-y-3">
        {rounds.map((round) => {
          const total = getTotalScore(round);
          const par = getTotalPar(round.match_id, round.is_18_holes);
          const diff = total - par;
          const isExpanded = expandedRound === round.id;

          return (
            <div key={round.id} className="card overflow-hidden">
              <button
                onClick={() => setExpandedRound(isExpanded ? null : round.id)}
                className="w-full p-4 flex items-center justify-between hover:bg-gray-50 transition-colors"
              >
                <div className="flex items-center gap-4">
                  <div className={`w-14 h-14 rounded-xl flex items-center justify-center ${
                    diff < 0 ? 'bg-golf-100' : diff === 0 ? 'bg-gray-100' : 'bg-yellow-50'
                  }`}>
                    <div className="text-center">
                      <div className={`text-lg font-bold ${
                        diff < 0 ? 'text-golf-700' : diff === 0 ? 'text-gray-700' : 'text-yellow-700'
                      }`}>
                        {total}
                      </div>
                      <div className={`text-xs ${
                        diff < 0 ? 'text-golf-600' : diff === 0 ? 'text-gray-500' : 'text-yellow-600'
                      }`}>
                        {diff === 0 ? 'E' : (diff > 0 ? '+' : '') + diff}
                      </div>
                    </div>
                  </div>
                  <div className="text-left">
                    <div className="font-semibold text-gray-900">vs {round.match?.opponent || 'Unknown'}</div>
                    <div className="flex items-center gap-3 mt-1 text-sm text-gray-500">
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5" />
                        {new Date(round.match?.date || round.submitted_at).toLocaleDateString()}
                      </span>
                      <span className="flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5" />
                        {round.match?.course_name || 'Unknown Course'}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm text-gray-500">{round.is_18_holes ? '18' : '9'} holes</span>
                  {isExpanded ? (
                    <ChevronUp className="w-5 h-5 text-gray-400" />
                  ) : (
                    <ChevronDown className="w-5 h-5 text-gray-400" />
                  )}
                </div>
              </button>

              {isExpanded && (
                <div className="border-t border-gray-100 p-4 animate-fade-in">
                  <div className="grid grid-cols-9 gap-1 sm:gap-2">
                    {Array.from({ length: round.is_18_holes ? 18 : 9 }, (_, i) => i + 1).map((hole) => {
                      const score = round.scores.find((s) => s.hole_number === hole);
                      const holeData = matchHoles[round.match_id]?.find((h) => h.hole_number === hole);
                      const par = holeData?.par || 4;
                      const isOut = hole <= 9;
                      const showOutTotals = hole === 9 && round.is_18_holes;
                      const showTotal = hole === (round.is_18_holes ? 18 : 9);

                      return (
                        <React.Fragment key={hole}>
                          <div className="text-center p-1 sm:p-2 rounded bg-gray-50">
                            <div className="text-xs text-gray-500">H{hole}</div>
                            <div className="text-xs font-medium text-gray-400">{par}</div>
                            <div className={`text-sm sm:text-base font-bold ${
                              score ? getScoreClass(score.score, par) : 'text-gray-300'
                            }`}>
                              {score?.score || '-'}
                            </div>
                          </div>
                          {showOutTotals && (
                            <div className="col-span-9 text-center p-2 rounded bg-golf-50 my-1">
                              <span className="text-xs text-golf-600 mr-2">OUT:</span>
                              <span className="font-bold text-golf-700">
                                {round.scores.filter((s) => s.hole_number <= 9).reduce((sum, s) => sum + s.score, 0)}
                              </span>
                            </div>
                          )}
                          {showTotal && (
                            <div className={`col-span-9 text-center p-2 rounded ${round.is_18_holes ? 'bg-golf-100' : 'bg-golf-50'} my-1`}>
                              <span className="text-xs text-golf-700 mr-2">TOTAL:</span>
                              <span className="font-bold text-golf-800">{total}</span>
                              <span className="ml-2 text-sm text-golf-600">
                                ({diff === 0 ? 'E' : (diff > 0 ? '+' : '') + diff})
                              </span>
                            </div>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
