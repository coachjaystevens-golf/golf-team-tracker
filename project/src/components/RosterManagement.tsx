import React, { useState, useEffect } from 'react';
import { supabase, Profile } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import {
  UserPlus,
  Trash2,
  Search,
  Mail,
  Shield,
  Target,
  Calendar,
  AlertTriangle
} from 'lucide-react';

export function RosterManagement() {
  const { profile } = useAuth();
  const [players, setPlayers] = useState<Profile[]>([]);
  const [coaches, setCoaches] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<string | null>(null);
  const [newPlayer, setNewPlayer] = useState({ name: '', email: '', role: 'player' as 'player' | 'coach' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    loadRoster();
  }, []);

  const loadRoster = async () => {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .order('name');

    if (!error && data) {
      setPlayers((data as Profile[]).filter((p) => p.role === 'player'));
      setCoaches((data as Profile[]).filter((p) => p.role === 'coach'));
    }
    setLoading(false);
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);

    // Generate a temporary password
    const tempPassword = Math.random().toString(36).slice(-10) + 'A1!';

    try {
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: newPlayer.email,
        password: tempPassword,
        options: {
          data: { name: newPlayer.name, role: newPlayer.role },
        },
      });

      if (signUpError) throw signUpError;

      if (data.user) {
        const { error: profileError } = await supabase.from('profiles').insert({
          id: data.user.id,
          name: newPlayer.name,
          role: newPlayer.role,
        });

        if (profileError) throw profileError;
      }

      setSuccess(`${newPlayer.name} has been added to the team. They can log in with their email and set their password.`);
      setNewPlayer({ name: '', email: '', role: 'player' });
      setShowAddModal(false);
      loadRoster();
      setTimeout(() => setSuccess(null), 5000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add member');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteMember = async (memberId: string) => {
    setSaving(true);
    try {
      // First delete the profile (this will cascade to rounds)
      const { error: profileError } = await supabase
        .from('profiles')
        .delete()
        .eq('id', memberId);

      if (profileError) throw profileError;

      setShowDeleteConfirm(null);
      loadRoster();
      setSuccess('Member removed from roster');
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove member');
    } finally {
      setSaving(false);
    }
  };

  const filteredPlayers = players.filter((p) =>
    p.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredCoaches = coaches.filter((p) =>
    p.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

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
          <h1 className="text-2xl font-bold text-gray-900">Team Roster</h1>
          <p className="text-gray-600">Manage players and coaches</p>
        </div>
        <button
          onClick={() => setShowAddModal(true)}
          className="btn-primary flex items-center gap-2"
        >
          <UserPlus className="w-4 h-4" />
          Add Member
        </button>
      </div>

      {success && (
        <div className="mb-4 p-4 bg-golf-50 border border-golf-200 rounded-lg text-golf-700">
          {success}
        </div>
      )}

      {error && (
        <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700">
          {error}
          <button onClick={() => setError(null)} className="ml-4 text-red-900 hover:text-red-700">
            Dismiss
          </button>
        </div>
      )}

      {/* Search */}
      <div className="card p-4 mb-6">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
          <input
            type="text"
            placeholder="Search by name..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="input-field pl-10"
          />
        </div>
      </div>

      {/* Players Section */}
      <div className="mb-8">
        <h2 className="text-lg font-semibold text-gray-900 mb-3 flex items-center gap-2">
          <Target className="w-5 h-5 text-golf-600" />
          Players ({filteredPlayers.length})
        </h2>
        <div className="space-y-2">
          {filteredPlayers.length === 0 ? (
            <div className="card p-6 text-center">
              <GolfBall className="w-10 h-10 text-gray-300 mx-auto mb-3" />
              <p className="text-gray-500">No players found</p>
            </div>
          ) : (
            filteredPlayers.map((player) => (
              <div key={player.id} className="card p-4 flex items-center justify-between hover:border-gray-200 transition-colors">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-golf-100 rounded-full flex items-center justify-center">
                    <span className="text-golf-700 font-semibold text-lg">
                      {player.name.charAt(0).toUpperCase()}
                    </span>
                  </div>
                  <div>
                    <h3 className="font-medium text-gray-900">{player.name}</h3>
                    <p className="text-sm text-gray-500 flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" />
                      Joined {new Date(player.created_at).toLocaleDateString()}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setShowDeleteConfirm(player.id)}
                  disabled={player.id === profile?.id}
                  className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  title="Remove from team"
                >
                  <Trash2 className="w-5 h-5" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Coaches Section */}
      <div>
        <h2 className="text-lg font-semibold text-gray-900 mb-3 flex items-center gap-2">
          <Shield className="w-5 h-5 text-blue-600" />
          Coaches ({filteredCoaches.length})
        </h2>
        <div className="space-y-2">
          {filteredCoaches.length === 0 ? (
            <div className="card p-6 text-center">
              <Shield className="w-10 h-10 text-gray-300 mx-auto mb-3" />
              <p className="text-gray-500">No coaches found</p>
            </div>
          ) : (
            filteredCoaches.map((coach) => (
              <div key={coach.id} className="card p-4 flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center">
                    <span className="text-blue-700 font-semibold text-lg">
                      {coach.name.charAt(0).toUpperCase()}
                    </span>
                  </div>
                  <div>
                    <h3 className="font-medium text-gray-900">{coach.name}</h3>
                    <p className="text-sm text-gray-500 flex items-center gap-1">
                      <Shield className="w-3.5 h-3.5" />
                      Coach
                    </p>
                  </div>
                </div>
                {coach.id !== profile?.id && (
                  <button
                    onClick={() => setShowDeleteConfirm(coach.id)}
                    className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                    title="Remove from team"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      {/* Add Member Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full animate-fade-in">
            <div className="p-6 border-b border-gray-100">
              <h2 className="text-xl font-bold text-gray-900">Add Team Member</h2>
              <p className="text-gray-600 text-sm mt-1">
                Create an account for a new player or coach
              </p>
            </div>
            <form onSubmit={handleAddMember} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  value={newPlayer.name}
                  onChange={(e) => setNewPlayer({ ...newPlayer, name: e.target.value })}
                  className="input-field"
                  placeholder="Enter their name"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  value={newPlayer.email}
                  onChange={(e) => setNewPlayer({ ...newPlayer, email: e.target.value })}
                  className="input-field"
                  placeholder="their@email.com"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Role
                </label>
                <select
                  value={newPlayer.role}
                  onChange={(e) => setNewPlayer({ ...newPlayer, role: e.target.value as 'player' | 'coach' })}
                  className="select-field"
                >
                  <option value="player">Player</option>
                  <option value="coach">Coach</option>
                </select>
              </div>
              <div className="flex gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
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
                  {saving ? <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" /> : 'Add Member'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-sm w-full animate-fade-in">
            <div className="p-6">
              <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <AlertTriangle className="w-6 h-6 text-red-600" />
              </div>
              <h2 className="text-xl font-bold text-gray-900 text-center mb-2">
                Remove from Team?
              </h2>
              <p className="text-gray-600 text-center text-sm">
                This will delete their account and all associated scores. This action cannot be undone.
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
                  onClick={() => handleDeleteMember(showDeleteConfirm)}
                  className="btn-danger flex-1 flex justify-center"
                  disabled={saving}
                >
                  {saving ? <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" /> : 'Remove'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
