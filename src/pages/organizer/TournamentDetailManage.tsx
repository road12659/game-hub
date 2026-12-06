import { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  ArrowLeft, Trophy, Users, Gamepad2, Save, AlertCircle, CheckCircle2,
  Calendar, DollarSign, Settings, UserCheck, Swords, Eye, Trash2
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import type { Tournament, TournamentStats, Game, TournamentStatus } from '@/types';
import {
  tournamentStatusConfig, formatCurrency, formatDate, formatDateTime, formatLabel
} from '@/lib/utils';
import StatusBadge, { InfoRow } from '@/components/StatusBadge';
import LoadingSpinner from '@/components/LoadingSpinner';

export default function TournamentDetailManage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [tournament, setTournament] = useState<Tournament | null>(null);
  const [game, setGame] = useState<Game | null>(null);
  const [stats, setStats] = useState<TournamentStats | null>(null);
  const [editing, setEditing] = useState(false);

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    status: 'draft' as TournamentStatus,
    max_participants: 16,
    entry_fee: 0,
    prize_info: '',
    rules: '',
    requirements: '',
    banner_url: '',
    is_published: false,
  });

  const fetchData = useCallback(async () => {
    if (!id) return;
    setLoading(true);

    const { data: tData } = await supabase
      .from('tournaments')
      .select('*, game:games(*)')
      .eq('id', id)
      .maybeSingle();

    if (!tData) {
      setLoading(false);
      return;
    }

    const t = tData as Tournament & { game: Game };
    setTournament(t);
    setGame(t.game);
    setFormData({
      title: t.title,
      description: t.description ?? '',
      status: t.status,
      max_participants: t.max_participants,
      entry_fee: Number(t.entry_fee),
      prize_info: t.prize_info ?? '',
      rules: t.rules ?? '',
      requirements: t.requirements ?? '',
      banner_url: t.banner_url ?? '',
      is_published: t.is_published,
    });

    const { data: statsData } = await supabase
      .from('tournament_stats')
      .select('*')
      .eq('tournament_id', id)
      .maybeSingle();
    setStats(statsData as TournamentStats | null);

    setLoading(false);
  }, [id]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id) return;
    setError(null);
    setSuccess(false);
    setSaving(true);

    const { error: updateError } = await supabase
      .from('tournaments')
      .update({
        title: formData.title.trim(),
        description: formData.description.trim() || null,
        status: formData.status,
        max_participants: formData.max_participants,
        entry_fee: formData.entry_fee,
        prize_info: formData.prize_info.trim() || null,
        rules: formData.rules.trim() || null,
        requirements: formData.requirements.trim() || null,
        banner_url: formData.banner_url.trim() || null,
        is_published: formData.is_published,
      })
      .eq('id', id);

    if (updateError) {
      setError(updateError.message);
      setSaving(false);
      return;
    }

    await fetchData();
    setSuccess(true);
    setSaving(false);
    setEditing(false);
    setTimeout(() => setSuccess(false), 3000);
  };

  const handleDelete = async () => {
    if (!id || !tournament) return;
    if (!confirm(`Delete "${tournament.title}"? This will also remove all registrations and matches. This cannot be undone.`)) return;

    const { error: deleteError } = await supabase.from('tournaments').delete().eq('id', id);
    if (deleteError) {
      setError(deleteError.message);
      return;
    }
    navigate('/organizer/tournaments');
  };

  if (loading) {
    return (
      <div className="container-page section-padding py-12">
        <LoadingSpinner label="Loading tournament..." />
      </div>
    );
  }

  if (!tournament) {
    return (
      <div className="container-page section-padding py-20 text-center">
        <Trophy className="w-12 h-12 text-gray-600 mx-auto mb-4" />
        <h1 className="text-2xl font-bold text-white mb-2">Tournament Not Found</h1>
        <Link to="/organizer/tournaments" className="btn-primary mt-4">
          <ArrowLeft className="w-4 h-4" /> Back to Tournaments
        </Link>
      </div>
    );
  }

  const config = tournamentStatusConfig(tournament.status);
  const registeredCount = stats?.registered_count ?? 0;
  const approvedCount = stats?.approved_count ?? 0;

  return (
    <div className="animate-fade-in">
      <div className="bg-arena-900/50 border-b border-arena-800">
        <div className="container-page section-padding py-6">
          <div className="flex items-center gap-2 text-sm text-gray-500 mb-3">
            <Link to="/organizer/tournaments" className="hover:text-white transition-colors">Tournaments</Link>
            <span>/</span>
            <span className="text-gray-300">{tournament.title}</span>
          </div>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-2 flex-wrap">
                <StatusBadge label={config.label} color={config.color} dot={config.dot} />
                {!tournament.is_published && <span className="badge bg-gray-700 text-gray-400">Unpublished</span>}
                <span className="badge bg-arena-700 text-gray-300">{formatLabel(tournament.format)}</span>
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">{tournament.title}</h1>
            </div>
            <div className="flex gap-2">
              <Link to={`/tournaments/${tournament.id}`} className="btn-secondary text-sm">
                <Eye className="w-4 h-4" /> Public View
              </Link>
              <button onClick={() => setEditing(!editing)} className="btn-secondary text-sm">
                <Settings className="w-4 h-4" /> {editing ? 'Cancel Edit' : 'Edit'}
              </button>
            </div>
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
        {success && (
          <div className="flex items-start gap-2 p-3 rounded-lg bg-emerald-900/30 border border-emerald-800/50 text-sm text-emerald-300">
            <CheckCircle2 className="w-4 h-4 flex-shrink-0 mt-0.5" />
            Tournament updated successfully.
          </div>
        )}

        {/* Quick links */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Link to={`/organizer/tournaments/${tournament.id}/registrations`} className="card p-5 group flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-emerald-500/10 flex items-center justify-center text-emerald-400 group-hover:scale-110 transition-transform">
              <UserCheck className="w-6 h-6" />
            </div>
            <div className="flex-1">
              <h3 className="font-display text-base font-semibold text-white">Registrations</h3>
              <p className="text-sm text-gray-500">{registeredCount} total, {approvedCount} approved</p>
            </div>
          </Link>
          <Link to={`/organizer/tournaments/${tournament.id}/matches`} className="card p-5 group flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-flame-500/10 flex items-center justify-center text-flame-400 group-hover:scale-110 transition-transform">
              <Swords className="w-6 h-6" />
            </div>
            <div className="flex-1">
              <h3 className="font-display text-base font-semibold text-white">Matches</h3>
              <p className="text-sm text-gray-500">Create and manage match brackets</p>
            </div>
          </Link>
        </div>

        {editing ? (
          <form onSubmit={handleSave} className="card p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold text-white">Edit Tournament</h2>

            <div>
              <label className="label">Title</label>
              <input type="text" className="input" value={formData.title} onChange={(e) => setFormData({ ...formData, title: e.target.value })} required />
            </div>

            <div>
              <label className="label">Description</label>
              <textarea className="input min-h-[80px] resize-y" value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="label">Status</label>
                <select className="input" value={formData.status} onChange={(e) => setFormData({ ...formData, status: e.target.value as TournamentStatus })}>
                  <option value="draft">Draft</option>
                  <option value="upcoming">Upcoming</option>
                  <option value="registration_open">Registration Open</option>
                  <option value="ongoing">Ongoing</option>
                  <option value="completed">Completed</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>
              <div>
                <label className="label">Max Participants</label>
                <input type="number" min={2} className="input" value={formData.max_participants} onChange={(e) => setFormData({ ...formData, max_participants: parseInt(e.target.value) || 2 })} />
              </div>
              <div>
                <label className="label">Entry Fee (GHS)</label>
                <input type="number" min={0} step="0.01" className="input" value={formData.entry_fee} onChange={(e) => setFormData({ ...formData, entry_fee: parseFloat(e.target.value) || 0 })} />
              </div>
            </div>

            <div>
              <label className="label">Banner URL</label>
              <input type="url" className="input" value={formData.banner_url} onChange={(e) => setFormData({ ...formData, banner_url: e.target.value })} />
            </div>

            <div>
              <label className="label">Prize Info</label>
              <textarea className="input min-h-[60px] resize-y" value={formData.prize_info} onChange={(e) => setFormData({ ...formData, prize_info: e.target.value })} />
            </div>

            <div>
              <label className="label">Rules</label>
              <textarea className="input min-h-[100px] resize-y" value={formData.rules} onChange={(e) => setFormData({ ...formData, rules: e.target.value })} />
            </div>

            <div>
              <label className="label">Requirements</label>
              <textarea className="input min-h-[80px] resize-y" value={formData.requirements} onChange={(e) => setFormData({ ...formData, requirements: e.target.value })} />
            </div>

            <label className="flex items-center gap-3 cursor-pointer">
              <input type="checkbox" checked={formData.is_published} onChange={(e) => setFormData({ ...formData, is_published: e.target.checked })} className="w-4 h-4 rounded border-arena-600 bg-arena-850 text-neon-500 focus:ring-neon-500" />
              <span className="text-sm font-medium text-gray-200">Published (visible to players)</span>
            </label>

            <div className="flex gap-3 pt-2">
              <button type="button" onClick={() => setEditing(false)} className="btn-secondary flex-1">Cancel</button>
              <button type="submit" disabled={saving} className="btn-primary flex-1">
                <Save className="w-4 h-4" /> {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        ) : (
          <>
            {/* Info card */}
            <div className="card p-6">
              <h2 className="font-display text-lg font-semibold text-white mb-4">Tournament Info</h2>
              <div className="divide-y divide-arena-800">
                <InfoRow icon={<Gamepad2 className="w-4 h-4" />} label="Game" value={game?.name ?? 'Unknown'} />
                <InfoRow icon={<DollarSign className="w-4 h-4" />} label="Entry Fee" value={formatCurrency(tournament.entry_fee)} />
                <InfoRow icon={<Calendar className="w-4 h-4" />} label="Start Date" value={formatDate(tournament.starts_at)} />
                <InfoRow icon={<Calendar className="w-4 h-4" />} label="Registration Closes" value={formatDateTime(tournament.reg_closes_at)} />
                <InfoRow icon={<Users className="w-4 h-4" />} label="Participants" value={`${registeredCount} / ${tournament.max_participants} (${approvedCount} approved)`} />
                <InfoRow icon={<Trophy className="w-4 h-4" />} label="Format" value={formatLabel(tournament.format)} />
              </div>
            </div>

            {tournament.description && (
              <div className="card p-6">
                <h2 className="font-display text-lg font-semibold text-white mb-3">Description</h2>
                <p className="text-sm text-gray-400 leading-relaxed whitespace-pre-wrap">{tournament.description}</p>
              </div>
            )}

            {tournament.prize_info && (
              <div className="card p-6">
                <h2 className="font-display text-lg font-semibold text-white mb-3 flex items-center gap-2">
                  <Trophy className="w-5 h-5 text-neon-400" /> Prize Info
                </h2>
                <p className="text-sm text-gray-400 leading-relaxed whitespace-pre-wrap">{tournament.prize_info}</p>
              </div>
            )}

            {tournament.rules && (
              <div className="card p-6">
                <h2 className="font-display text-lg font-semibold text-white mb-3">Rules</h2>
                <p className="text-sm text-gray-400 leading-relaxed whitespace-pre-wrap">{tournament.rules}</p>
              </div>
            )}

            {tournament.requirements && (
              <div className="card p-6">
                <h2 className="font-display text-lg font-semibold text-white mb-3">Requirements</h2>
                <p className="text-sm text-gray-400 leading-relaxed whitespace-pre-wrap">{tournament.requirements}</p>
              </div>
            )}

            {/* Danger zone */}
            <div className="card p-6 border-red-900/30">
              <h2 className="font-display text-lg font-semibold text-red-300 mb-2">Danger Zone</h2>
              <p className="text-xs text-gray-500 mb-4">Deleting a tournament removes all registrations and matches permanently.</p>
              <button onClick={handleDelete} className="btn-danger text-sm">
                <Trash2 className="w-4 h-4" /> Delete Tournament
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
