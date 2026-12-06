import { useEffect, useState, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  Swords, Plus, Save, X, Trophy, Clock,
  CheckCircle2, AlertCircle, Gamepad2, Trash2
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import type { Match, MatchResult, Tournament, PublicProfile, TournamentRegistration } from '@/types';
import { matchStatusConfig, formatDateTime } from '@/lib/utils';
import LoadingSpinner from '@/components/LoadingSpinner';
import EmptyState from '@/components/EmptyState';

type MatchWithRelations = Match & {
  player_a?: PublicProfile | null;
  player_b?: PublicProfile | null;
  result?: MatchResult | null;
};

export default function ManageMatchesPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tournament, setTournament] = useState<Tournament | null>(null);
  const [matches, setMatches] = useState<MatchWithRelations[]>([]);
  const [approvedPlayers, setApprovedPlayers] = useState<TournamentRegistration[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [resultModal, setResultModal] = useState<MatchWithRelations | null>(null);

  const [newMatch, setNewMatch] = useState({
    round: 1,
    player_a_id: '',
    player_b_id: '',
    scheduled_at: '',
    status: 'scheduled' as Match['status'],
    instructions: '',
  });

  const [resultData, setResultData] = useState({
    player_a_score: 0,
    player_b_score: 0,
    verification_status: 'approved' as MatchResult['verification_status'],
  });

  const fetchData = useCallback(async () => {
    if (!id) return;
    setLoading(true);

    const { data: tData } = await supabase
      .from('tournaments')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    setTournament(tData as Tournament | null);

    const [matchesRes, regsRes] = await Promise.all([
      supabase
        .from('matches')
        .select('*, player_a:public_profiles!matches_player_a_id_fkey(*), player_b:public_profiles!matches_player_b_id_fkey(*), result:match_results(*)')
        .eq('tournament_id', id)
        .order('round', { ascending: true })
        .order('created_at', { ascending: true }),
      supabase
        .from('tournament_registrations')
        .select('id, player_id, display_name, gamer_tag')
        .eq('tournament_id', id)
        .eq('status', 'approved')
        .order('display_name', { ascending: true }),
    ]);

    setMatches((matchesRes.data as MatchWithRelations[]) ?? []);
    setApprovedPlayers((regsRes.data as TournamentRegistration[]) ?? []);
    setLoading(false);
  }, [id]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleCreateMatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id) return;
    setError(null);
    setSaving(true);

    if (!newMatch.player_a_id || !newMatch.player_b_id) {
      setError('Please select both players.');
      setSaving(false);
      return;
    }
    if (newMatch.player_a_id === newMatch.player_b_id) {
      setError('A player cannot play against themselves.');
      setSaving(false);
      return;
    }

    const { error: insertError } = await supabase.from('matches').insert({
      tournament_id: id,
      round: newMatch.round,
      player_a_id: newMatch.player_a_id || null,
      player_b_id: newMatch.player_b_id || null,
      scheduled_at: newMatch.scheduled_at ? new Date(newMatch.scheduled_at).toISOString() : null,
      status: newMatch.status,
      instructions: newMatch.instructions.trim() || null,
    });

    if (insertError) {
      setError(insertError.message);
      setSaving(false);
      return;
    }

    setNewMatch({ round: 1, player_a_id: '', player_b_id: '', scheduled_at: '', status: 'scheduled', instructions: '' });
    setShowCreate(false);
    setSaving(false);
    await fetchData();
  };

  const openResultModal = (match: MatchWithRelations) => {
    setResultModal(match);
    setResultData({
      player_a_score: match.result?.player_a_score ?? 0,
      player_b_score: match.result?.player_b_score ?? 0,
      verification_status: match.result?.verification_status ?? 'approved',
    });
  };

  const handleSaveResult = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resultModal || !user) return;
    setError(null);
    setSaving(true);

    const winnerId = resultData.player_a_score > resultData.player_b_score
      ? resultModal.player_a_id
      : resultData.player_b_score > resultData.player_a_score
        ? resultModal.player_b_id
        : null;

    if (resultModal.result) {
      const { error: updateErr } = await supabase
        .from('match_results')
        .update({
          player_a_score: resultData.player_a_score,
          player_b_score: resultData.player_b_score,
          winner_id: winnerId,
          verified_at: new Date().toISOString(),
          verified_by: user.id,
          verification_status: resultData.verification_status,
        })
        .eq('match_id', resultModal.id);

      if (updateErr) {
        setError(updateErr.message);
        setSaving(false);
        return;
      }
    } else {
      const { error: insertErr } = await supabase
        .from('match_results')
        .insert({
          match_id: resultModal.id,
          player_a_score: resultData.player_a_score,
          player_b_score: resultData.player_b_score,
          winner_id: winnerId,
          submitted_by: user.id,
          verified_at: new Date().toISOString(),
          verified_by: user.id,
          verification_status: resultData.verification_status,
        });

      if (insertErr) {
        setError(insertErr.message);
        setSaving(false);
        return;
      }
    }

    await supabase
      .from('matches')
      .update({ status: 'completed' })
      .eq('id', resultModal.id);

    // Notify both players
    const playerIds = [resultModal.player_a_id, resultModal.player_b_id].filter(Boolean) as string[];
    for (const pid of playerIds) {
      await supabase.from('notifications').insert({
        user_id: pid,
        type: 'match_result',
        title: 'Match Result Posted',
        message: `Your match in ${tournament?.title ?? 'the tournament'} has been recorded.`,
        data: { tournament_id: id, match_id: resultModal.id },
      });
    }

    setResultModal(null);
    setSaving(false);
    await fetchData();
  };

  const handleDeleteMatch = async (matchId: string) => {
    if (!confirm('Delete this match? This will also remove any recorded result.')) return;
    const { error: delError } = await supabase.from('matches').delete().eq('id', matchId);
    if (delError) {
      setError(delError.message);
      return;
    }
    await fetchData();
  };

  const rounds = [...new Set(matches.map((m) => m.round))].sort((a, b) => a - b);

  if (loading) {
    return (
      <div className="container-page section-padding py-12">
        <LoadingSpinner label="Loading matches..." />
      </div>
    );
  }

  return (
    <div className="animate-fade-in">
      <div className="bg-arena-900/50 border-b border-arena-800">
        <div className="container-page section-padding py-6">
          <div className="flex items-center gap-2 text-sm text-gray-500 mb-3">
            <Link to="/organizer/tournaments" className="hover:text-white transition-colors">Tournaments</Link>
            <span>/</span>
            <Link to={`/organizer/tournaments/${id}`} className="hover:text-white transition-colors truncate max-w-[200px]">{tournament?.title}</Link>
            <span>/</span>
            <span className="text-gray-300">Matches</span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">Matches</h1>
              <p className="text-gray-400 text-sm mt-1">{tournament?.title}</p>
            </div>
            <button onClick={() => setShowCreate(!showCreate)} className="btn-primary">
              <Plus className="w-4 h-4" /> Create Match
            </button>
          </div>
        </div>
      </div>

      <div className="container-page section-padding py-8 space-y-6">
        {error && (
          <div className="flex items-start gap-2 p-3 rounded-lg bg-red-900/30 border border-red-800/50 text-sm text-red-300">
            <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
            {error}
          </div>
        )}

        {approvedPlayers.length < 2 && (
          <div className="card p-5 flex items-center gap-4 border-amber-800/30">
            <div className="w-10 h-10 rounded-lg bg-amber-500/10 flex items-center justify-center text-amber-400 flex-shrink-0">
              <AlertCircle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-white">Not enough approved players</h3>
              <p className="text-xs text-gray-500 mt-0.5">You need at least 2 approved registrations to create matches. Currently: {approvedPlayers.length}.</p>
            </div>
          </div>
        )}

        {/* Create match form */}
        {showCreate && (
          <form onSubmit={handleCreateMatch} className="card p-6 space-y-4 animate-slide-up">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-white">New Match</h2>
              <button type="button" onClick={() => setShowCreate(false)} className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-arena-800">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="label">Player A</label>
                <select className="input" value={newMatch.player_a_id} onChange={(e) => setNewMatch({ ...newMatch, player_a_id: e.target.value })}>
                  <option value="">Select player...</option>
                  {approvedPlayers.map((p) => (
                    <option key={p.player_id} value={p.player_id}>{p.display_name} ({p.gamer_tag})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label">Player B</label>
                <select className="input" value={newMatch.player_b_id} onChange={(e) => setNewMatch({ ...newMatch, player_b_id: e.target.value })}>
                  <option value="">Select player...</option>
                  {approvedPlayers.map((p) => (
                    <option key={p.player_id} value={p.player_id}>{p.display_name} ({p.gamer_tag})</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="label">Round</label>
                <input type="number" min={1} className="input" value={newMatch.round} onChange={(e) => setNewMatch({ ...newMatch, round: parseInt(e.target.value) || 1 })} />
              </div>
              <div>
                <label className="label">Scheduled At</label>
                <input type="datetime-local" className="input" value={newMatch.scheduled_at} onChange={(e) => setNewMatch({ ...newMatch, scheduled_at: e.target.value })} />
              </div>
              <div>
                <label className="label">Status</label>
                <select className="input" value={newMatch.status} onChange={(e) => setNewMatch({ ...newMatch, status: e.target.value as Match['status'] })}>
                  <option value="scheduled">Scheduled</option>
                  <option value="awaiting_players">Awaiting Players</option>
                  <option value="in_progress">In Progress</option>
                  <option value="awaiting_result">Awaiting Result</option>
                </select>
              </div>
            </div>

            <div>
              <label className="label">Instructions</label>
              <textarea className="input min-h-[60px] resize-y" value={newMatch.instructions} onChange={(e) => setNewMatch({ ...newMatch, instructions: e.target.value })} placeholder="Match instructions for players..." />
            </div>

            <button type="submit" disabled={saving} className="btn-primary">
              <Save className="w-4 h-4" /> {saving ? 'Creating...' : 'Create Match'}
            </button>
          </form>
        )}

        {/* Matches by round */}
        {matches.length === 0 ? (
          <EmptyState
            icon={<Swords className="w-8 h-8" />}
            title="No Matches Yet"
            description="Create matches to build your tournament bracket. You can assign approved players to each match."
            action={approvedPlayers.length >= 2 && !showCreate ? <button onClick={() => setShowCreate(true)} className="btn-primary text-sm">Create First Match</button> : undefined}
          />
        ) : (
          <div className="space-y-6">
            {rounds.map((round) => (
              <div key={round}>
                <h2 className="font-display text-lg font-semibold text-white mb-3 flex items-center gap-2">
                  <Trophy className="w-5 h-5 text-neon-400" /> Round {round}
                  <span className="text-xs text-gray-500 font-normal">({matches.filter((m) => m.round === round).length} match{matches.filter((m) => m.round === round).length !== 1 ? 'es' : ''})</span>
                </h2>
                <div className="space-y-3">
                  {matches.filter((m) => m.round === round).map((match) => {
                    const config = matchStatusConfig(match.status);
                    const result = match.result;
                    return (
                      <div key={match.id} className="card p-4">
                        <div className="flex items-center justify-between gap-4 flex-wrap">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-2">
                              <span className={`badge ${config.color}`}>{config.label}</span>
                              {result && <span className={`badge ${result.verification_status === 'approved' ? 'bg-emerald-900/50 text-emerald-300' : 'bg-amber-900/50 text-amber-300'}`}>Result: {result.verification_status}</span>}
                            </div>
                            <div className="flex items-center gap-3 flex-wrap">
                              <div className="text-sm">
                                <span className="font-medium text-white">{match.player_a?.display_name ?? 'TBD'}</span>
                                {result && (
                                  <span className={`ml-2 font-display font-bold ${result.winner_id === match.player_a_id ? 'text-emerald-400' : 'text-gray-500'}`}>
                                    {result.player_a_score}
                                  </span>
                                )}
                              </div>
                              <span className="text-gray-600 text-xs">vs</span>
                              <div className="text-sm">
                                <span className="font-medium text-white">{match.player_b?.display_name ?? 'TBD'}</span>
                                {result && (
                                  <span className={`ml-2 font-display font-bold ${result.winner_id === match.player_b_id ? 'text-emerald-400' : 'text-gray-500'}`}>
                                    {result.player_b_score}
                                  </span>
                                )}
                              </div>
                            </div>
                            {match.scheduled_at && (
                              <p className="text-xs text-gray-500 mt-2 flex items-center gap-1">
                                <Clock className="w-3 h-3" /> {formatDateTime(match.scheduled_at)}
                              </p>
                            )}
                          </div>

                          <div className="flex gap-2 flex-shrink-0">
                            <button onClick={() => openResultModal(match)} className="btn-secondary text-xs px-3 py-2">
                              <Trophy className="w-3.5 h-3.5" /> {result ? 'Edit Result' : 'Record Result'}
                            </button>
                            <button onClick={() => handleDeleteMatch(match.id)} className="btn-secondary text-xs px-3 py-2 text-red-400 hover:text-red-300">
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Result modal */}
      {resultModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in" onClick={() => setResultModal(null)}>
          <div className="bg-arena-900 border border-arena-700 rounded-2xl w-full max-w-md animate-slide-up" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between p-5 border-b border-arena-800">
              <h3 className="font-display text-lg font-bold text-white">Record Match Result</h3>
              <button onClick={() => setResultModal(null)} className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-arena-800">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveResult} className="p-5 space-y-4">
              {error && (
                <div className="flex items-start gap-2 p-3 rounded-lg bg-red-900/30 border border-red-800/50 text-sm text-red-300">
                  <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                  {error}
                </div>
              )}

              <div className="text-xs text-gray-500 flex items-center gap-1.5">
                <Gamepad2 className="w-3.5 h-3.5" /> Round {resultModal.round}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="label">{resultModal.player_a?.display_name ?? 'Player A'}</label>
                  <input
                    type="number"
                    min={0}
                    className="input text-center text-lg font-display font-bold"
                    value={resultData.player_a_score}
                    onChange={(e) => setResultData({ ...resultData, player_a_score: parseInt(e.target.value) || 0 })}
                  />
                </div>
                <div>
                  <label className="label">{resultModal.player_b?.display_name ?? 'Player B'}</label>
                  <input
                    type="number"
                    min={0}
                    className="input text-center text-lg font-display font-bold"
                    value={resultData.player_b_score}
                    onChange={(e) => setResultData({ ...resultData, player_b_score: parseInt(e.target.value) || 0 })}
                  />
                </div>
              </div>

              {resultData.player_a_score !== resultData.player_b_score && (
                <div className="p-3 rounded-lg bg-arena-850 border border-arena-700 text-sm text-gray-300 flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-emerald-400" />
                  Winner: {resultData.player_a_score > resultData.player_b_score ? resultModal.player_a?.display_name : resultModal.player_b?.display_name}
                </div>
              )}

              <div>
                <label className="label">Verification Status</label>
                <select className="input" value={resultData.verification_status} onChange={(e) => setResultData({ ...resultData, verification_status: e.target.value as MatchResult['verification_status'] })}>
                  <option value="approved">Approved</option>
                  <option value="pending">Pending</option>
                  <option value="confirmed">Confirmed</option>
                  <option value="disputed">Disputed</option>
                  <option value="rejected">Rejected</option>
                </select>
              </div>

              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setResultModal(null)} className="btn-secondary flex-1">Cancel</button>
                <button type="submit" disabled={saving} className="btn-primary flex-1">
                  <CheckCircle2 className="w-4 h-4" /> {saving ? 'Saving...' : 'Save Result'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
