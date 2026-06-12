import React, { useState, useEffect } from 'react';
import { supabase, Profile, Round, HoleScore, MatchHole, PlayerStats } from '../lib/supabase';
import {
  BarChart3,
  TrendingUp,
  TrendingDown,
  TrendingUp as TrendingFlat,
  Trophy,
  Target,
  Calendar,
  SortAsc,
  SortDesc,
  Users
} from 'lucide-react';

type SortField = 'scoring_average' | 'par3_average' | 'par4_average' | 'par5_average' | 'lowest_round';
type SortDirection = 'asc' | 'desc';

export function CumulativeStats() {
  const [players, setPlayers] = useState<PlayerStats[]>([]);
  const [loading, setLoading] = useState(true);
  const [sortField, setSortField] = useState<SortField>('scoring_average');
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');
  const [selectedPlayer, setSelectedPlayer] = useState<PlayerStats | null>(null);

  useEffect(() => {
    loadStats();
  }, []);

  const loadStats = async () => {
    // Get all players
    const { data: profiles } = await supabase
      .from('profiles')
      .select('*')
      .eq('role', 'player')
      .order('name');

    if (!profiles) {
      setLoading(false);
      return;
    }

    // Get all rounds
    const { data: rounds } = await supabase
      .from('rounds')
      .select('*, matches(*)');

    // Get all hole scores
    const roundIds = (rounds || []).map((r) => r.id);
    const { data: allScores } = await supabase
      .from('hole_scores')
      .select('*')
      .in('round_id', roundIds);

    // Get all match holes
    const matchIds = [...new Set((rounds || []).map((r) => r.match_id))];
    const { data: allHoles } = await supabase
      .from('match_holes')
      .select('*')
      .in('match_id', matchIds);

    // Build stats for each player
    const statsList: PlayerStats[] = [];

    for (const player of profiles as Profile[]) {
      const playerRounds = (rounds || []).filter((r) => r.player_id === player.id);
      const roundsWithScores: { round: Round; scores: HoleScore[] }[] = [];

      for (const round of playerRounds) {
        const scores = (allScores || []).filter((s) => s.round_id === round.id) as HoleScore[];
        if (scores.length > 0) {
          roundsWithScores.push({ round, scores });
        }
      }

      if (roundsWithScores.length === 0) {
        statsList.push({
          player_id: player.id,
          player_name: player.name,
          rounds_played: 0,
          scoring_average: 0,
          par3_average: 0,
          par4_average: 0,
          par5_average: 0,
          lowest_round: null,
          par3_holes: 0,
          par4_holes: 0,
          par5_holes: 0,
        });
        continue;
      }

      // Calculate stats
      let totalStrokes = 0;
      let totalPar3Strokes = 0;
      let totalPar4Strokes = 0;
      let totalPar5Strokes = 0;
      let par3Holes = 0;
      let par4Holes = 0;
      let par5Holes = 0;
      let lowestRound: number | null = null;

      for (const { round, scores } of roundsWithScores) {
        const maxHole = round.is_18_holes ? 18 : 9;
        const roundScores = scores.filter((s) => s.hole_number <= maxHole);
        const roundTotal = roundScores.reduce((sum, s) => sum + s.score, 0);

        if (roundTotal > 0) {
          if (lowestRound === null || roundTotal < lowestRound) {
            lowestRound = roundTotal;
          }
          totalStrokes += roundTotal;
        }

        // Calculate par-specific averages
        for (const score of roundScores) {
          // Find the par for this hole
          const matchHoles = (allHoles || []).filter((h) => h.match_id === round.match_id);
          const holeInfo = matchHoles.find((h) => h.hole_number === score.hole_number);

          if (holeInfo) {
            if (holeInfo.par === 3) {
              totalPar3Strokes += score.score;
              par3Holes++;
            } else if (holeInfo.par === 4) {
              totalPar4Strokes += score.score;
              par4Holes++;
            } else if (holeInfo.par === 5) {
              totalPar5Strokes += score.score;
              par5Holes++;
            }
          }
        }
      }

      const avg18 = totalStrokes / roundsWithScores.length;
      // Normalize to 18-hole equivalent
      const scoringAvg = roundsWithScores.length > 0
        ? Math.round(avg18 * 10) / 10
        : 0;

      statsList.push({
        player_id: player.id,
        player_name: player.name,
        rounds_played: roundsWithScores.length,
        scoring_average: scoringAvg,
        par3_average: par3Holes > 0 ? Math.round((totalPar3Strokes / par3Holes) * 100) / 100 : 0,
        par4_average: par4Holes > 0 ? Math.round((totalPar4Strokes / par4Holes) * 100) / 100 : 0,
        par5_average: par5Holes > 0 ? Math.round((totalPar5Strokes / par5Holes) * 100) / 100 : 0,
        lowest_round: lowestRound,
        par3_holes: par3Holes,
        par4_holes: par4Holes,
        par5_holes: par5Holes,
      });
    }

    setPlayers(statsList);
    setLoading(false);
  };

  const sortedPlayers = [...players].sort((a, b) => {
    // Put players with no rounds at the bottom
    if (a.rounds_played === 0 && b.rounds_played === 0) return 0;
    if (a.rounds_played === 0) return 1;
    if (b.rounds_played === 0) return -1;

    let aVal = a[sortField];
    let bVal = b[sortField];

    if (aVal === null) aVal = 999;
    if (bVal === null) bVal = 999;

    if (sortDirection === 'asc') {
      return (aVal as number) - (bVal as number);
    }
    return (bVal as number) - (aVal as number);
  });

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  const getSortIcon = (field: SortField) => {
    if (sortField !== field) return null;
    return sortDirection === 'asc' ? (
      <SortAsc className="w-4 h-4 inline ml-1" />
    ) : (
      <SortDesc className="w-4 h-4 inline ml-1" />
    );
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-golf-200 border-t-golf-600 rounded-full animate-spin" />
      </div>
    );
  }

  const playersWithRounds = players.filter((p) => p.rounds_played > 0);

  return (
    <div className="max-w-6xl mx-auto animate-fade-in">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
          <BarChart3 className="w-6 h-6 text-golf-600" />
          Season Statistics
        </h1>
        <p className="text-gray-600">Cumulative performance metrics for all players</p>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="card p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">Total Players</p>
              <p className="text-2xl font-bold text-gray-900">{players.length}</p>
            </div>
            <Users className="w-6 h-6 text-gray-400" />
          </div>
        </div>
        <div className="card p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">Active Players</p>
              <p className="text-2xl font-bold text-golf-600">{playersWithRounds.length}</p>
            </div>
            <TrendingUp className="w-6 h-6 text-golf-400" />
          </div>
        </div>
        <div className="card p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">Total Rounds</p>
              <p className="text-2xl font-bold text-gray-900">
                {players.reduce((sum, p) => sum + p.rounds_played, 0)}
              </p>
            </div>
            <Calendar className="w-6 h-6 text-gray-400" />
          </div>
        </div>
        <div className="card p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-500">Best Round</p>
              <p className="text-2xl font-bold text-golf-600">
                {Math.min(...playersWithRounds.map((p) => p.lowest_round || 999)) || '-'}
              </p>
            </div>
            <Trophy className="w-6 h-6 text-golf-400" />
          </div>
        </div>
      </div>

      {/* Main Stats Table */}
      <div className="card overflow-hidden mb-6">
        <div className="px-4 py-3 bg-gray-50 border-b border-gray-200">
          <h2 className="font-semibold text-gray-900">Player Performance</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200">
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase">Player</th>
                <th
                  onClick={() => handleSort('scoring_average')}
                  className="px-4 py-3 text-center text-xs font-semibold text-gray-600 uppercase cursor-pointer hover:bg-gray-100"
                >
                  Avg Score{getSortIcon('scoring_average')}
                </th>
                <th
                  onClick={() => handleSort('par3_average')}
                  className="px-4 py-3 text-center text-xs font-semibold text-gray-600 uppercase cursor-pointer hover:bg-gray-100"
                >
                  Par 3{getSortIcon('par3_average')}
                </th>
                <th
                  onClick={() => handleSort('par4_average')}
                  className="px-4 py-3 text-center text-xs font-semibold text-gray-600 uppercase cursor-pointer hover:bg-gray-100"
                >
                  Par 4{getSortIcon('par4_average')}
                </th>
                <th
                  onClick={() => handleSort('par5_average')}
                  className="px-4 py-3 text-center text-xs font-semibold text-gray-600 uppercase cursor-pointer hover:bg-gray-100"
                >
                  Par 5{getSortIcon('par5_average')}
                </th>
                <th
                  onClick={() => handleSort('lowest_round')}
                  className="px-4 py-3 text-center text-xs font-semibold text-gray-600 uppercase cursor-pointer hover:bg-gray-100"
                >
                  Best{getSortIcon('lowest_round')}
                </th>
                <th className="px-4 py-3 text-center text-xs font-semibold text-gray-600 uppercase">Rounds</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {sortedPlayers.map((player, index) => (
                <tr
                  key={player.player_id}
                  className={`hover:bg-gray-50 cursor-pointer transition-colors ${
                    player.rounds_played === 0 ? 'opacity-60' : ''
                  }`}
                  onClick={() => setSelectedPlayer(player)}
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${
                        index === 0 && player.rounds_played > 0 ? 'bg-yellow-400 text-yellow-900' :
                        index === 1 && player.rounds_played > 0 ? 'bg-gray-200 text-gray-700' :
                        index === 2 && player.rounds_played > 0 ? 'bg-amber-600 text-amber-100' :
                        'bg-gray-100 text-gray-600'
                      }`}>
                        {player.rounds_played > 0 ? index + 1 : '-'}
                      </div>
                      <span className="font-medium text-gray-900">{player.player_name}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span className={`font-bold ${
                      player.scoring_average > 0 && player.scoring_average < 80 ? 'text-golf-600' :
                      player.scoring_average > 0 && player.scoring_average < 90 ? 'text-gray-700' :
                      player.scoring_average > 0 ? 'text-red-600' : 'text-gray-400'
                    }`}>
                      {player.scoring_average || '-'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-center">
                    <div>
                      <span className={`font-semibold ${player.par3_average > 0 ? 'text-gray-700' : 'text-gray-400'}`}>
                        {player.par3_average || '-'}
                      </span>
                      {player.par3_holes > 0 && (
                        <span className="text-xs text-gray-400 ml-1">
                          ({player.par3_holes} holes)
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-center">
                    <div>
                      <span className={`font-semibold ${player.par4_average > 0 ? 'text-gray-700' : 'text-gray-400'}`}>
                        {player.par4_average || '-'}
                      </span>
                      {player.par4_holes > 0 && (
                        <span className="text-xs text-gray-400 ml-1">
                          ({player.par4_holes})
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-center">
                    <div>
                      <span className={`font-semibold ${player.par5_average > 0 ? 'text-gray-700' : 'text-gray-400'}`}>
                        {player.par5_average || '-'}
                      </span>
                      {player.par5_holes > 0 && (
                        <span className="text-xs text-gray-400 ml-1">
                          ({player.par5_holes})
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span className={`font-bold ${player.lowest_round ? 'text-golf-600' : 'text-gray-400'}`}>
                      {player.lowest_round || '-'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span className="text-gray-600">{player.rounds_played}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Par Performance Summary */}
      {playersWithRounds.length > 0 && (
        <div className="grid md:grid-cols-3 gap-4 mb-6">
          <div className="card p-4">
            <div className="flex items-center gap-3 mb-3">
              <Target className="w-5 h-5 text-blue-500" />
              <h3 className="font-semibold text-gray-900">Par 3 Performance</h3>
            </div>
            <div className="space-y-2">
              {sortedPlayers.filter(p => p.par3_holes > 0).slice(0, 3).map((player, idx) => (
                <div key={player.player_id} className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2">
                    <span className={`w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold ${
                      idx === 0 ? 'bg-blue-500 text-white' : 'bg-gray-100 text-gray-600'
                    }`}>
                      {idx + 1}
                    </span>
                    {player.player_name}
                  </span>
                  <span className="font-semibold">{player.par3_average}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="card p-4">
            <div className="flex items-center gap-3 mb-3">
              <Target className="w-5 h-5 text-green-500" />
              <h3 className="font-semibold text-gray-900">Par 4 Performance</h3>
            </div>
            <div className="space-y-2">
              {sortedPlayers.filter(p => p.par4_holes > 0).sort((a, b) => a.par4_average - b.par4_average).slice(0, 3).map((player, idx) => (
                <div key={player.player_id} className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2">
                    <span className={`w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold ${
                      idx === 0 ? 'bg-green-500 text-white' : 'bg-gray-100 text-gray-600'
                    }`}>
                      {idx + 1}
                    </span>
                    {player.player_name}
                  </span>
                  <span className="font-semibold">{player.par4_average}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="card p-4">
            <div className="flex items-center gap-3 mb-3">
              <Target className="w-5 h-5 text-yellow-500" />
              <h3 className="font-semibold text-gray-900">Par 5 Performance</h3>
            </div>
            <div className="space-y-2">
              {sortedPlayers.filter(p => p.par5_holes > 0).sort((a, b) => a.par5_average - b.par5_average).slice(0, 3).map((player, idx) => (
                <div key={player.player_id} className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2">
                    <span className={`w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold ${
                      idx === 0 ? 'bg-yellow-500 text-white' : 'bg-gray-100 text-gray-600'
                    }`}>
                      {idx + 1}
                    </span>
                    {player.player_name}
                  </span>
                  <span className="font-semibold">{player.par5_average}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
