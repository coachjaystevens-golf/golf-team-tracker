import React, { useState, useEffect } from 'react';
import { supabase, Match, MatchHole } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import {
  Plus,
  Calendar,
  MapPin,
  Users,
  Edit3,
  Trash2,
  Eye,
  EyeOff,
  MoreVertical,
  Settings,
  AlertTriangle,
  ChevronDown,
  ChevronUp
} from 'lucide-react';

const DEFAULT_PAR = [4, 4, 3, 4, 5, 4, 3, 4, 4, 4, 4, 3, 5, 4, 4, 3, 4, 5];

export function MatchCreator() {
  const { profile } = useAuth();
  const [matches, setMatches] = useState<Match[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditHolesModal, setShowEditHolesModal] = useState<string | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<string | null>(null);
  const [expandedMatch, setExpandedMatch] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [matchHoles, setMatchHoles] = useState<{ [matchId: string]: MatchHole[] }>({});
  const [roundCounts, setRoundCounts] = useState<{ [matchId: string]: number }>({});

  const [newMatch, setNewMatch] = useState({
    date: new Date().toISOString().split('T')[0],
    course_name: '',
    opponent: '',
    is18Holes: true,
  });

  const [editingHoles, setEditingHoles] = useState<number[]>(DEFAULT_PAR);

  useEffect(() => {
    loadMatches();
  }, []);

  const loadMatches = async () => {
    const { data, error } = await supabase
      .from('matches')
      .select('*')
      .order('date', { ascending: false });

    if (!error && data) {
      setMatches(data as Match[]);

      // Load holes and round counts for each match
      const holesMap: { [key: string]: MatchHole[] } = {};
      const countsMap: { [key: string]: number } = {};

      for (const match of data) {
        const { data: holes } = await supabase
          .from('match_holes')
          .select('*')
          .eq('match_id', match.id)
          .order('hole_number');
        holesMap[match.id] = (holes || []) as MatchHole[];

        const { count } = await supabase
          .from('rounds')
          .select('*', { count: 'exact', head: true })
          .eq('match_id', match.id);
        countsMap[match.id] = count || 0;
      }

      setMatchHoles(holesMap);
      setRoundCounts(countsMap);
    }
    setLoading(false);
  };

  const handleCreateMatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setSaving(true);

    try {
      const { data: match, error: matchError } = await supabase
        .from('matches')
        .insert({
          date: newMatch.date,
          course_name: newMatch.course_name,
          opponent: newMatch.opponent,
          created_by: profile.id,
        })
        .select()
        .single();

      if (matchError) throw matchError;

      // Create holes for this match
      const holesToInsert = [];
      for (let i = 1; i <= (newMatch.is18Holes ? 18 : 9); i++) {
        holesToInsert.push({
          match_id: match!.id,
          hole_number: i,
          par: DEFAULT_PAR[i - 1],
        });
      }
      await supabase.from('match_holes').insert(holesToInsert);

      setShowCreateModal(false);
      setNewMatch({
        date: new Date().toISOString().split('T')[0],
        course_name: '',
        opponent: '',
        is18Holes: true,
      });
      loadMatches();
    } catch (err) {
      console.error('Error creating match:', err);
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateHoles = async (matchId: string) => {
    setSaving(true);
    try {
      for (let i = 0; i < editingHoles.length; i++) {
        await supabase
          .from('match_holes')
          .update({ par: editingHoles[i] })
          .eq('match_id', matchId)
          .eq('hole_number', i + 1);
      }
      setShowEditHolesModal(null);
      loadMatches();
    } catch (err) {
      console.error('Error updating holes:', err);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (matchId: string, currentStatus: boolean) => {
    await supabase
      .from('matches')
      .update({ is_active: !currentStatus })
      .eq('id', matchId);
    loadMatches();
  };

  const handleDeleteMatch = async (matchId: string) => {
    setSaving(true);
    try {
      await supabase.from('matches').delete().eq('id', matchId);
      setShowDeleteConfirm(null);
      loadMatches();
    } catch (err) {
      console.error('Error deleting match:', err);
    } finally {
      setSaving(false);
    }
  };

  const openEditHoles = (matchId: string) => {
    const holes = matchHoles[matchId] || [];
    const pars = holes.length > 0
      ? holes.map((h) => h.par)
      : DEFAULT_PAR;
    setEditingHoles(pars);
    setShowEditHolesModal(matchId);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-golf-200 border-t-golf-600 rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Match Management</h1>
          <p className="text-gray-600">Create and configure matches</p>
        </div>
        <button
          onClick={() => setShowCreateModal(true)}
          className="btn-primary flex items-center gap-2"
        >
          <Plus className="w-4 h-4" />
          New Match
        </button>
      </div>

      {matches.length === 0 ? (
        <div className="card p-8 text-center">
          <Calendar className="w-12 h-12 text-gray-300 mx-auto mb-4" />
          <p className="text-gray-500 mb-2">No matches created yet</p>
          <p className="text-sm text-gray-400 mb-4">Create your first match to get started</p>
          <button onClick={() => setShowCreateModal(true)} className="btn-primary">
            <Plus className="w-4 h-4 mr-2 inline" />
            Create Match
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {matches.map((match) => {
            const holes = matchHoles[match.id] || [];
            const roundCount = roundCounts[match.id] || 0;
            const totalPar = holes.reduce((sum, h) => sum + h.par, 0);
            const isExpanded = expandedMatch === match.id;

            return (
              <div key={match.id} className="card overflow-hidden">
                <div
                  className="p-4 cursor-pointer hover:bg-gray-50 transition-colors"
                  onClick={() => setExpandedMatch(isExpanded ? null : match.id)}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${
                        match.is_active ? 'bg-golf-100' : 'bg-gray-100'
                      }`}>
                        <Calendar className={`w-6 h-6 ${match.is_active ? 'text-golf-600' : 'text-gray-400'}`} />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="font-semibold text-gray-900">vs {match.opponent}</h3>
                          {!match.is_active && (
                            <span className="px-2 py-0.5 bg-gray-100 text-gray-500 text-xs rounded-full">
                              Inactive
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-3 mt-1 text-sm text-gray-500">
                          <span className="flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5" />
                            {match.course_name}
                          </span>
                          <span>|</span>
                          <span>{new Date(match.date).toLocaleDateString()}</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="text-right mr-4">
                        <div className="text-sm font-medium text-gray-900">{roundCount} rounds</div>
                        <div className="text-xs text-gray-500">Par {totalPar || '-'}</div>
                      </div>
                      {isExpanded ? (
                        <ChevronUp className="w-5 h-5 text-gray-400" />
                      ) : (
                        <ChevronDown className="w-5 h-5 text-gray-400" />
                      )}
                    </div>
                  </div>
                </div>

                {isExpanded && (
                  <div className="border-t border-gray-100 p-4 animate-fade-in">
                    {/* Hole Configuration */}
                    <div className="mb-4">
                      <h4 className="text-sm font-medium text-gray-700 mb-2">Course Par</h4>
                      <div className="grid grid-cols-9 gap-1 sm:gap-2 mb-3">
                        {Array.from({ length: holes.length || 18 }, (_, i) => i + 1).map((hole) => {
                          const holeData = holes.find((h) => h.hole_number === hole);
                          return (
                            <div key={hole} className="text-center p-1.5 bg-gray-50 rounded">
                              <div className="text-xs text-gray-500">{hole}</div>
                              <div className="text-sm font-semibold text-gray-700">
                                {holeData?.par || '-'}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                      <div className="flex gap-3 mb-4">
                        {holes.length > 9 && (
                          <div className="flex-1 text-center p-2 bg-golf-50 rounded">
                            <span className="text-xs text-golf-600 mr-2">OUT:</span>
                            <span className="font-bold text-golf-700">
                              {holes.filter(h => h.hole_number <= 9).reduce((sum, h) => sum + h.par, 0)}
                            </span>
                          </div>
                        )}
                        <div className="flex-1 text-center p-2 bg-golf-100 rounded">
                          <span className="text-xs text-golf-700 mr-2">TOTAL:</span>
                          <span className="font-bold text-golf-800">{totalPar}</span>
                        </div>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex flex-wrap gap-2">
                      <button
                        onClick={() => handleToggleActive(match.id, match.is_active)}
                        className="btn-secondary text-sm flex items-center gap-2"
                      >
                        {match.is_active ? (
                          <>
                            <EyeOff className="w-4 h-4" />
                            Deactivate
                          </>
                        ) : (
                          <>
                            <Eye className="w-4 h-4" />
                            Activate
                          </>
                        )}
                      </button>
                      <button
                        onClick={() => openEditHoles(match.id)}
                        className="btn-secondary text-sm flex items-center gap-2"
                      >
                        <Settings className="w-4 h-4" />
                        Edit Pars
                      </button>
                      <button
                        onClick={() => setShowDeleteConfirm(match.id)}
                        className="btn-danger text-sm flex items-center gap-2"
                        disabled={roundCount > 0}
                        title={roundCount > 0 ? 'Cannot delete match with recorded rounds' : 'Delete match'}
                      >
                        <Trash2 className="w-4 h-4" />
                        Delete
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Create Match Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full animate-fade-in">
            <div className="p-6 border-b border-gray-100">
              <h2 className="text-xl font-bold text-gray-900">Create New Match</h2>
              <p className="text-gray-600 text-sm mt-1">
                Set up a match for players to enter scores
              </p>
            </div>
            <form onSubmit={handleCreateMatch} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Match Date
                </label>
                <input
                  type="date"
                  value={newMatch.date}
                  onChange={(e) => setNewMatch({ ...newMatch, date: e.target.value })}
                  className="input-field"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Course Name
                </label>
                <input
                  type="text"
                  value={newMatch.course_name}
                  onChange={(e) => setNewMatch({ ...newMatch, course_name: e.target.value })}
                  className="input-field"
                  placeholder="e.g., Pine Valley GC"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Opponent
                </label>
                <input
                  type="text"
                  value={newMatch.opponent}
                  onChange={(e) => setNewMatch({ ...newMatch, opponent: e.target.value })}
                  className="input-field"
                  placeholder="e.g., Central High School"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Course Length
                </label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setNewMatch({ ...newMatch, is18Holes: false })}
                    className={`flex-1 py-2 rounded-lg text-sm font-medium transition-all ${
                      !newMatch.is18Holes
                        ? 'bg-golf-600 text-white'
                        : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                    }`}
                  >
                    9 Holes
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewMatch({ ...newMatch, is18Holes: true })}
                    className={`flex-1 py-2 rounded-lg text-sm font-medium transition-all ${
                      newMatch.is18Holes
                        ? 'bg-golf-600 text-white'
                        : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                    }`}
                  >
                    18 Holes
                  </button>
                </div>
              </div>
              <div className="flex gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="btn-secondary flex-1"
                  disabled={saving}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-primary flex-1 flex justify-center"
                  disabled={saving}
                >
                  {saving ? <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" /> : 'Create Match'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Holes Modal */}
      {showEditHolesModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-2xl w-full max-h-[90vh] overflow-auto animate-fade-in">
            <div className="p-6 border-b border-gray-100 sticky top-0 bg-white">
              <h2 className="text-xl font-bold text-gray-900">Edit Course Par</h2>
              <p className="text-gray-600 text-sm mt-1">
                Set the par for each hole
              </p>
            </div>
            <div className="p-6">
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-3 mb-6">
                {editingHoles.map((par, index) => (
                  <div key={index} className="text-center">
                    <label className="block text-xs text-gray-500 mb-1">Hole {index + 1}</label>
                    <select
                      value={par}
                      onChange={(e) => {
                        const newPars = [...editingHoles];
                        newPars[index] = parseInt(e.target.value);
                        setEditingHoles(newPars);
                      }}
                      className="w-full py-2 px-2 border border-gray-300 rounded-lg text-center font-semibold focus:ring-2 focus:ring-golf-500 focus:border-golf-500"
                    >
                      <option value={3}>Par 3</option>
                      <option value={4}>Par 4</option>
                      <option value={5}>Par 5</option>
                    </select>
                  </div>
                ))}
              </div>
              <div className="flex gap-3">
                <button
                  onClick={() => setShowEditHolesModal(null)}
                  className="btn-secondary flex-1"
                  disabled={saving}
                >
                  Cancel
                </button>
                <button
                  onClick={() => handleUpdateHoles(showEditHolesModal)}
                  className="btn-primary flex-1 flex justify-center"
                  disabled={saving}
                >
                  {saving ? <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" /> : 'Save Changes'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-sm w-full animate-fade-in">
            <div className="p-6">
              <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <AlertTriangle className="w-6 h-6 text-red-600" />
              </div>
              <h2 className="text-xl font-bold text-gray-900 text-center mb-2">
                Delete Match?
              </h2>
              <p className="text-gray-600 text-center text-sm">
                This will permanently delete this match. This action cannot be undone.
              </p>
              <div className="flex gap-3 mt-6">
                <button
                  onClick={() => setShowDeleteConfirm(null)}
                  className="btn-secondary flex-1"
                  disabled={saving}
                >
                  Cancel
                </button>
                <button
                  onClick={() => handleDeleteMatch(showDeleteConfirm)}
                  className="btn-danger flex-1 flex justify-center"
                  disabled={saving}
                >
                  {saving ? <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" /> : 'Delete'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
