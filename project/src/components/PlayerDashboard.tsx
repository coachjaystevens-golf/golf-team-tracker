import React, { useState, useEffect, useCallback } from 'react';
import { supabase, Match, MatchHole, Round, HoleScore } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import {
  Save,
  CheckCircle,
  ArrowLeft,
  ArrowRight,
  Clock,
  Calendar,
  MapPin
} from 'lucide-react';

type ScoreInput = { [holeNumber: number]: number };

export function PlayerDashboard() {
  const { profile } = useAuth();
  const [matches, setMatches] = useState<Match[]>([]);
  const [selectedMatch, setSelectedMatch] = useState<Match | null>(null);
  const [matchHoles, setMatchHoles] = useState<MatchHole[]>([]);
  const [is18Holes, setIs18Holes] = useState(true);
  const [scores, setScores] = useState<ScoreInput>({});
  const [currentHole, setCurrentHole] = useState(1);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [existingRound, setExistingRound] = useState<Round | null>(null);
  const [existingScores, setExistingScores] = useState<HoleScore[]>([]);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    loadActiveMatches();
  }, []);

  const loadActiveMatches = async () => {
    const { data, error } = await supabase
      .from('matches')
      .select('*')
      .eq('is_active', true)
      .order('date', { ascending: false });

    if (!error && data) {
      setMatches(data as Match[]);
    }
    setLoading(false);
  };

  const loadMatchData = useCallback(async (match: Match) => {
    setSelectedMatch(match);
    setLoading(true);

    const { data: holes } = await supabase
      .from('match_holes')
      .select('*')
      .eq('match_id', match.id)
      .order('hole_number');

    if (holes && holes.length > 0) {
      setMatchHoles(holes as MatchHole[]);
      setIs18Holes(holes.length === 18);
    } else {
      // Create default holes if not exist
      const defaultHoles: Partial<MatchHole>[] = [];
      const defaultPar = [4, 4, 3, 4, 5, 4, 3, 4, 4, 4, 4, 3, 5, 4, 4, 3, 4, 5];
      for (let i = 1; i <= 18; i++) {
        defaultHoles.push({
          match_id: match.id,
          hole_number: i,
          par: defaultPar[i - 1],
        });
      }
      await supabase.from('match_holes').insert(defaultHoles);
      const { data: newHoles } = await supabase
        .from('match_holes')
        .select('*')
        .eq('match_id', match.id)
        .order('hole_number');
      setMatchHoles((newHoles || []) as MatchHole[]);
    }

    // Check for existing round
    if (profile) {
      const { data: round } = await supabase
        .from('rounds')
        .select('*')
        .eq('match_id', match.id)
        .eq('player_id', profile.id)
        .single();

      if (round) {
        setExistingRound(round as Round);
        setIs18Holes(round.is_18_holes);
        const { data: roundScores } = await supabase
          .from('hole_scores')
          .select('*')
          .eq('round_id', round.id);
        if (roundScores) {
          setExistingScores(roundScores as HoleScore[]);
          const scoreMap: ScoreInput = {};
          roundScores.forEach((s) => {
            scoreMap[s.hole_number] = s.score;
          });
          setScores(scoreMap);
        }
      } else {
        setExistingRound(null);
        setExistingScores([]);
        setScores({});
      }
    }

    setLoading(false);
  }, [profile]);

  const handleScoreChange = (hole: number, value: number) => {
    const newScore = Math.max(1, Math.min(15, value || 1));
    setScores((prev) => ({ ...prev, [hole]: newScore }));
  };

  const handleSave = async (markComplete: boolean = false) => {
    if (!profile || !selectedMatch) return;

    setSaving(true);
    try {
      let roundId: string;

      if (existingRound) {
        roundId = existingRound.id;
        await supabase
          .from('rounds')
          .update({
            is_completed: markComplete,
            is_18_holes: is18Holes,
          })
          .eq('id', existingRound.id);
      } else {
        const { data: newRound, error } = await supabase
          .from('rounds')
          .insert({
            match_id: selectedMatch.id,
            player_id: profile.id,
            is_18_holes: is18Holes,
            is_completed: markComplete,
          })
          .select()
          .single();

        if (error) throw error;
        roundId = newRound!.id;
        setExistingRound(newRound as Round);
      }

      // Delete existing scores and re-insert
      await supabase.from('hole_scores').delete().eq('round_id', roundId);

      const maxHoles = is18Holes ? 18 : 9;
      const scoresToInsert = Object.entries(scores)
        .filter(([hole]) => parseInt(hole) <= maxHoles)
        .map(([hole, score]) => ({
          round_id: roundId,
          hole_number: parseInt(hole),
          score,
        }));

      if (scoresToInsert.length > 0) {
        const { error: insertError } = await supabase
          .from('hole_scores')
          .insert(scoresToInsert);
        if (insertError) throw insertError;
      }

      setSuccess(true);
      setTimeout(() => setSuccess(false), 2000);
    } catch (err) {
      console.error('Error saving scores:', err);
    } finally {
      setSaving(false);
    }
  };

  const getTotalScore = () => {
    const maxHoles = is18Holes ? 18 : 9;
    return Object.entries(scores)
      .filter(([hole]) => parseInt(hole) <= maxHoles)
      .reduce((sum, [, score]) => sum + score, 0);
  };

  const getTotalPar = () => {
    const maxHoles = is18Holes ? 18 : 9;
    return matchHoles
      .filter((h) => h.hole_number <= maxHoles)
      .reduce((sum, h) => sum + h.par, 0);
  };

  const getScoreClass = (score: number, par: number) => {
    const diff = score - par;
    if (diff <= -2) return 'bg-golf-600 text-white';
    if (diff === -1) return 'bg-blue-100 text-blue-700';
    if (diff === 0) return 'bg-gray-100 text-gray-700';
    if (diff === 1) return 'bg-yellow-100 text-yellow-700';
    return 'bg-red-100 text-red-700';
  };

  const getScoreLabel = (score: number, par: number) => {
    const diff = score - par;
    if (score === 1) return 'Ace!';
    if (diff <= -2) return 'Eagle';
    if (diff === -1) return 'Birdie';
    if (diff === 0) return 'Par';
    if (diff === 1) return 'Bogey';
    if (diff === 2) return 'Double';
    return '+' + diff;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-golf-200 border-t-golf-600 rounded-full animate-spin" />
      </div>
    );
  }

  if (!selectedMatch) {
    return (
      <div className="max-w-2xl mx-auto">
        <h2 className="text-2xl font-bold text-gray-900 mb-2">Enter Scores</h2>
        <p className="text-gray-600 mb-6">Select a match to enter your hole-by-hole scores</p>

        {matches.length === 0 ? (
          <div className="card p-8 text-center">
            <Calendar className="w-12 h-12 text-gray-300 mx-auto mb-4" />
            <p className="text-gray-500">No active matches available</p>
            <p className="text-sm text-gray-400 mt-1">Your coach will create matches for score entry</p>
          </div>
        ) : (
          <div className="space-y-3">
            {matches.map((match) => (
              <button
                key={match.id}
                onClick={() => loadMatchData(match)}
                className="card p-4 w-full text-left hover:border-golf-300 hover:shadow-md transition-all group"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-semibold text-gray-900 group-hover:text-golf-700">
                      vs {match.opponent}
                    </h3>
                    <div className="flex items-center gap-3 mt-1 text-sm text-gray-500">
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5" />
                        {new Date(match.date).toLocaleDateString()}
                      </span>
                      <span className="flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5" />
                        {match.course_name}
                      </span>
                    </div>
                  </div>
                  <ArrowRight className="w-5 h-5 text-gray-400 group-hover:text-golf-600" />
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  const maxHoles = is18Holes ? 18 : 9;
  const currentPar = matchHoles.find((h) => h.hole_number === currentHole)?.par || 4;
  const currentScore = scores[currentHole] || currentPar;

  return (
    <div className="max-w-2xl mx-auto animate-fade-in">
      <button
        onClick={() => {
          setSelectedMatch(null);
          setScores({});
          setCurrentHole(1);
        }}
        className="flex items-center gap-2 text-gray-600 hover:text-gray-900 mb-4"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to matches
      </button>

      <div className="card p-4 mb-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-gray-900">vs {selectedMatch.opponent}</h2>
            <div className="flex items-center gap-3 mt-1 text-sm text-gray-500">
              <span>{new Date(selectedMatch.date).toLocaleDateString()}</span>
              <span>|</span>
              <span>{selectedMatch.course_name}</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setIs18Holes(false)}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                !is18Holes
                  ? 'bg-golf-600 text-white'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              9 Holes
            </button>
            <button
              onClick={() => setIs18Holes(true)}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                is18Holes
                  ? 'bg-golf-600 text-white'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              18 Holes
            </button>
          </div>
        </div>
      </div>

      {/* Hole Navigation */}
      <div className="card p-4 mb-6">
        <div className="flex overflow-x-auto gap-2 pb-2 scrollbar-hide">
          {Array.from({ length: maxHoles }, (_, i) => i + 1).map((hole) => {
            const par = matchHoles.find((h) => h.hole_number === hole)?.par || 4;
            const score = scores[hole];
            const isFilled = score !== undefined;
            const diff = score ? score - par : 0;

            return (
              <button
                key={hole}
                onClick={() => setCurrentHole(hole)}
                className={`flex-shrink-0 w-14 h-14 rounded-xl flex flex-col items-center justify-center transition-all ${
                  currentHole === hole
                    ? 'bg-golf-600 text-white ring-2 ring-golf-300 ring-offset-2'
                    : isFilled
                    ? getScoreClass(score!, par)
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                <span className="text-xs opacity-75">H{hole}</span>
                <span className="text-lg font-bold">{score || par}</span>
              </button>
            );
          })}
        </div>
        <div className="flex justify-between mt-3 text-sm">
          <span className="text-gray-500">
            Filled: {Object.keys(scores).filter((h) => parseInt(h) <= maxHoles).length}/{maxHoles}
          </span>
          <span className="font-semibold text-gray-900">
            Total: {getTotalScore()} ({getTotalScore() > getTotalPar() ? '+' : ''}
            {getTotalScore() - getTotalPar()})
          </span>
        </div>
      </div>

      {/* Score Entry */}
      <div className="card p-6 mb-6">
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-24 h-24 bg-gray-100 rounded-full mb-3">
            <span className="text-4xl font-bold text-gray-900">{currentHole}</span>
          </div>
          <div className="text-sm text-gray-500">Par {currentPar}</div>
        </div>

        <div className="mb-6">
          <label className="block text-sm font-medium text-gray-700 text-center mb-3">
            Your Score
          </label>
          <div className="flex items-center justify-center gap-4">
            <button
              onClick={() => handleScoreChange(currentHole, currentScore - 1)}
              className="w-14 h-14 rounded-full bg-gray-200 hover:bg-gray-300 flex items-center justify-center text-2xl font-bold text-gray-700 transition-all active:scale-95"
            >
              -
            </button>
            <div className={`w-28 h-28 rounded-2xl flex items-center justify-center text-5xl font-bold ${getScoreClass(currentScore, currentPar)}`}>
              {currentScore}
            </div>
            <button
              onClick={() => handleScoreChange(currentHole, currentScore + 1)}
              className="w-14 h-14 rounded-full bg-gray-200 hover:bg-gray-300 flex items-center justify-center text-2xl font-bold text-gray-700 transition-all active:scale-95"
            >
              +
            </button>
          </div>
          <div className="text-center mt-3">
            <span className={`text-sm font-medium px-3 py-1 rounded-full ${
              currentScore === 1 ? 'bg-purple-100 text-purple-700' :
              currentScore - currentPar <= -2 ? 'bg-golf-100 text-golf-700' :
              getScoreClass(currentScore, currentPar)
            }`}>
              {getScoreLabel(currentScore, currentPar)}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-4 gap-3 mb-6">
          {[1, 2, 3, 4].map((offset) => {
            const scoreVal = currentPar - 1 + offset;
            const par = matchHoles.find((h) => h.hole_number === currentHole)?.par || 4;
            return (
              <button
                key={offset}
                onClick={() => handleScoreChange(currentHole, scoreVal)}
                className={`h-14 rounded-lg font-bold transition-all ${
                  currentScore === scoreVal
                    ? 'ring-2 ring-golf-500 ' + getScoreClass(scoreVal, par)
                    : 'bg-gray-100 hover:bg-gray-200 text-gray-700'
                }`}
              >
                {scoreVal}
              </button>
            );
          })}
        </div>

        <div className="flex gap-3">
          <button
            onClick={() => setCurrentHole(Math.max(1, currentHole - 1))}
            disabled={currentHole === 1}
            className="btn-secondary flex-1 flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <ArrowLeft className="w-4 h-4" />
            Previous
          </button>
          <button
            onClick={() => setCurrentHole(Math.min(maxHoles, currentHole + 1))}
            disabled={currentHole === maxHoles}
            className="btn-secondary flex-1 flex items-center justify-center gap-2 disabled:opacity-50"
          >
            Next
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Score Summary Grid */}
      <div className="card p-4 mb-6">
        <h3 className="font-semibold text-gray-900 mb-3">Score Summary</h3>
        <div className="grid grid-cols-9 gap-1 sm:gap-2">
          {Array.from({ length: maxHoles }, (_, i) => i + 1).map((hole) => {
            const par = matchHoles.find((h) => h.hole_number === hole)?.par || 4;
            const score = scores[hole] || '-';
            const isOut = hole <= 9;
            const showOutTotals = hole === 9 && maxHoles === 18;
            const showInTotals = hole === 18;
            const showTotalOnly = hole === 9 && maxHoles === 9;

            return (
              <React.Fragment key={hole}>
                <div className="text-center p-1 sm:p-2 rounded bg-gray-50">
                  <div className="text-xs text-gray-500">H{hole}</div>
                  <div className="text-xs font-medium text-gray-400">{par}</div>
                  <div className={`text-sm sm:text-base font-bold ${
                    score !== '-' ? getScoreClass(score as number, par) : ''
                  }`}>
                    {score}
                  </div>
                </div>
                {showOutTotals && (
                  <div className="col-span-9 flex gap-1 sm:gap-2 my-2">
                    <div className="flex-1 text-center p-2 rounded bg-golf-50">
                      <div className="text-xs text-golf-600">OUT</div>
                      <div className="text-sm font-bold text-golf-700">
                        {Object.entries(scores)
                          .filter(([h]) => parseInt(h) <= 9)
                          .reduce((sum, [, s]) => sum + s, 0) || '-'}
                      </div>
                    </div>
                  </div>
                )}
                {showInTotals && (
                  <div className="col-span-9 flex gap-1 sm:gap-2 my-2">
                    <div className="flex-1 text-center p-2 rounded bg-golf-50">
                      <div className="text-xs text-golf-600">IN</div>
                      <div className="text-sm font-bold text-golf-700">
                        {Object.entries(scores)
                          .filter(([h]) => parseInt(h) > 9)
                          .reduce((sum, [, s]) => sum + s, 0) || '-'}
                      </div>
                    </div>
                    <div className="flex-1 text-center p-2 rounded bg-golf-100">
                      <div className="text-xs text-golf-700">TOTAL</div>
                      <div className="text-lg font-bold text-golf-800">{getTotalScore() || '-'}</div>
                    </div>
                  </div>
                )}
                {showTotalOnly && (
                  <div className="col-span-9 text-center p-2 rounded bg-golf-100 mt-2">
                    <div className="text-xs text-golf-700">TOTAL</div>
                    <div className="text-lg font-bold text-golf-800">{getTotalScore() || '-'}</div>
                  </div>
                )}
              </React.Fragment>
            );
          })}
        </div>
      </div>

      {/* Save Actions */}
      <div className="flex flex-col sm:flex-row gap-3">
        <button
          onClick={() => handleSave(false)}
          disabled={saving || Object.keys(scores).length === 0}
          className="btn-secondary flex-1 flex items-center justify-center gap-2 disabled:opacity-50"
        >
          {saving ? (
            <div className="w-5 h-5 border-2 border-gray-400 border-t-transparent rounded-full animate-spin" />
          ) : (
            <>
              <Clock className="w-5 h-5" />
              Save Progress
            </>
          )}
        </button>
        <button
          onClick={() => handleSave(true)}
          disabled={saving}
          className="btn-primary flex-1 flex items-center justify-center gap-2 disabled:opacity-50"
        >
          {saving ? (
            <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
          ) : success ? (
            <>
              <CheckCircle className="w-5 h-5" />
              Saved!
            </>
          ) : (
            <>
              <Save className="w-5 h-5" />
              Submit Round
            </>
          )}
        </button>
      </div>
    </div>
  );
}
