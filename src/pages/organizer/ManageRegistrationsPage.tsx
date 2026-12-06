import { useEffect, useState, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  UserCheck, Users, Search, CheckCircle2, XCircle,
  Clock, Mail, Phone, Gamepad2, UserX
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import type { TournamentRegistration, Tournament } from '@/types';
import { registrationStatusConfig, formatDateTime } from '@/lib/utils';
import LoadingSpinner from '@/components/LoadingSpinner';
import EmptyState from '@/components/EmptyState';

interface RegWithPlayer extends Omit<TournamentRegistration, 'player'> {
  player?: { id: string; display_name: string | null; username: string | null } | null;
}

type FilterTab = 'all' | 'pending' | 'approved' | 'rejected';

export default function ManageRegistrationsPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [acting, setActing] = useState<string | null>(null);
  const [tournament, setTournament] = useState<Tournament | null>(null);
  const [registrations, setRegistrations] = useState<RegWithPlayer[]>([]);
  const [filter, setFilter] = useState<FilterTab>('all');
  const [search, setSearch] = useState('');

  const fetchData = useCallback(async () => {
    if (!id) return;
    setLoading(true);

    const { data: tData } = await supabase
      .from('tournaments')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    setTournament(tData as Tournament | null);

    const { data: regsData } = await supabase
      .from('tournament_registrations')
      .select('*, player:public_profiles(id, display_name, username)')
      .eq('tournament_id', id)
      .order('registered_at', { ascending: false });

    setRegistrations((regsData as RegWithPlayer[]) ?? []);
    setLoading(false);
  }, [id]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const updateStatus = async (regId: string, status: 'approved' | 'rejected' | 'withdrawn') => {
    if (!user || !id) return;
    setActing(regId);

    const { error: updateError } = await supabase
      .from('tournament_registrations')
      .update({
        status,
        reviewed_at: new Date().toISOString(),
        reviewed_by: user.id,
      })
      .eq('id', regId);

    if (updateError) {
      setActing(null);
      return;
    }

    const reg = registrations.find((r) => r.id === regId);
    if (reg) {
      await supabase.from('notifications').insert({
        user_id: reg.player_id,
        type: 'registration_update',
        title: `Registration ${status.charAt(0).toUpperCase() + status.slice(1)}`,
        message: `Your registration for ${tournament?.title ?? 'the tournament'} has been ${status}.`,
        data: { tournament_id: id, status },
      });
    }

    await fetchData();
    setActing(null);
  };

  const filtered = registrations.filter((r) => {
    if (search.trim()) {
      const q = search.toLowerCase();
      if (!r.display_name.toLowerCase().includes(q) && !r.gamer_tag.toLowerCase().includes(q)) return false;
    }
    if (filter === 'pending') return r.status === 'pending';
    if (filter === 'approved') return r.status === 'approved';
    if (filter === 'rejected') return r.status === 'rejected';
    return true;
  });

  const counts = {
    total: registrations.length,
    pending: registrations.filter((r) => r.status === 'pending').length,
    approved: registrations.filter((r) => r.status === 'approved').length,
    rejected: registrations.filter((r) => r.status === 'rejected').length,
  };

  if (loading) {
    return (
      <div className="container-page section-padding py-12">
        <LoadingSpinner label="Loading registrations..." />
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
            <span className="text-gray-300">Registrations</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">Registrations</h1>
          <p className="text-gray-400 text-sm mt-1">{tournament?.title}</p>
        </div>
      </div>

      <div className="container-page section-padding py-8 space-y-6">
        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { icon: <Users className="w-5 h-5" />, label: 'Total', value: counts.total, color: 'text-neon-400' },
            { icon: <Clock className="w-5 h-5" />, label: 'Pending', value: counts.pending, color: 'text-amber-400' },
            { icon: <CheckCircle2 className="w-5 h-5" />, label: 'Approved', value: counts.approved, color: 'text-emerald-400' },
            { icon: <XCircle className="w-5 h-5" />, label: 'Rejected', value: counts.rejected, color: 'text-red-400' },
          ].map((stat, i) => (
            <div key={i} className="card p-4">
              <div className={`mb-2 ${stat.color}`}>{stat.icon}</div>
              <p className="font-display text-xl font-bold text-white">{stat.value}</p>
              <p className="text-xs text-gray-500 mt-0.5">{stat.label}</p>
            </div>
          ))}
        </div>

        {/* Search & filters */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
            <input
              type="text"
              placeholder="Search by name or gamer tag..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="input pl-10"
            />
          </div>
          <div className="flex gap-2 overflow-x-auto">
            {([
              { value: 'all', label: 'All' },
              { value: 'pending', label: 'Pending' },
              { value: 'approved', label: 'Approved' },
              { value: 'rejected', label: 'Rejected' },
            ] as { value: FilterTab; label: string }[]).map((tab) => (
              <button
                key={tab.value}
                onClick={() => setFilter(tab.value)}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  filter === tab.value
                    ? 'bg-arena-800 text-white border border-arena-600'
                    : 'text-gray-400 hover:text-white hover:bg-arena-800/50'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Registrations list */}
        {filtered.length === 0 ? (
          <EmptyState
            icon={<UserCheck className="w-8 h-8" />}
            title="No Registrations"
            description={search ? "Try a different search term." : "No players have registered for this tournament yet."}
          />
        ) : (
          <div className="space-y-3">
            {filtered.map((reg) => {
              const config = registrationStatusConfig(reg.status);
              return (
                <div key={reg.id} className="card p-4">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    {/* Player info */}
                    <div className="flex items-start gap-3 flex-1 min-w-0">
                      <div className="w-10 h-10 rounded-full bg-gradient-to-br from-neon-500 to-electric-600 flex items-center justify-center text-arena-950 text-sm font-bold flex-shrink-0">
                        {reg.display_name?.[0]?.toUpperCase() ?? '?'}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <h3 className="text-sm font-semibold text-white">{reg.display_name}</h3>
                          <span className={`badge text-[10px] ${config.color}`}>{config.label}</span>
                        </div>
                        <div className="space-y-1 text-xs text-gray-500">
                          <p className="flex items-center gap-1.5">
                            <Gamepad2 className="w-3 h-3" /> {reg.gamer_tag}
                            {reg.game_specific_id && <span className="text-gray-600">({reg.game_specific_id})</span>}
                          </p>
                          <p className="flex items-center gap-1.5">
                            <Phone className="w-3 h-3" /> {reg.contact_number}
                          </p>
                          <p className="flex items-center gap-1.5">
                            <Clock className="w-3 h-3" /> Registered {formatDateTime(reg.registered_at)}
                          </p>
                          {reg.player?.username && (
                            <Link to={`/profile/${reg.player.id}`} className="inline-flex items-center gap-1 text-neon-400 hover:text-neon-300">
                              <Mail className="w-3 h-3" /> View Profile
                            </Link>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Actions */}
                    {reg.status === 'pending' && (
                      <div className="flex gap-2 flex-shrink-0">
                        <button
                          onClick={() => updateStatus(reg.id, 'approved')}
                          disabled={acting === reg.id}
                          className="btn-primary text-xs px-3 py-2"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                        </button>
                        <button
                          onClick={() => updateStatus(reg.id, 'rejected')}
                          disabled={acting === reg.id}
                          className="btn-secondary text-xs px-3 py-2"
                        >
                          <XCircle className="w-3.5 h-3.5" /> Reject
                        </button>
                      </div>
                    )}
                    {reg.status === 'approved' && (
                      <button
                        onClick={() => updateStatus(reg.id, 'rejected')}
                        disabled={acting === reg.id}
                        className="btn-secondary text-xs px-3 py-2"
                      >
                        <UserX className="w-3.5 h-3.5" /> Revoke
                      </button>
                    )}
                    {reg.status === 'rejected' && (
                      <button
                        onClick={() => updateStatus(reg.id, 'approved')}
                        disabled={acting === reg.id}
                        className="btn-primary text-xs px-3 py-2"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
