import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Trophy, Users, Calendar, Plus, ArrowRight, Gamepad2,
  CheckCircle2, TrendingUp, Settings
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import type { Tournament, TournamentStats, Game } from '@/types';
import {
  tournamentStatusConfig, formatCurrency
} from '@/lib/utils';
import StatusBadge from '@/components/StatusBadge';
import LoadingSpinner from '@/components/LoadingSpinner';
import EmptyState from '@/components/EmptyState';

interface OrganizerTournament extends Tournament {
  game?: Game;
  stats?: TournamentStats;
}

export default function OrganizerDashboard() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [tournaments, setTournaments] = useState<OrganizerTournament[]>([]);
  const [recentRegs, setRecentRegs] = useState<{ id: string; display_name: string; tournament_title: string; status: string; registered_at: string }[]>([]);

  const fetchData = useCallback(async () => {
    if (!user) return;
    setLoading(true);

    const { data: tData } = await supabase
      .from('tournaments')
      .select('*, game:games(*)')
      .eq('organizer_id', user.id)
      .order('created_at', { ascending: false })
      .limit(5);

    const tList = (tData as Tournament[]) ?? [];

    const statsPromises = tList.map((t) =>
      supabase.from('tournament_stats').select('*').eq('tournament_id', t.id).maybeSingle()
    );
    const statsResults = await Promise.all(statsPromises);
    const enriched = tList.map((t, i) => ({
      ...t,
      stats: statsResults[i].data as TournamentStats | undefined,
    }));
    setTournaments(enriched);

    const { data: regsData } = await supabase
      .from('tournament_registrations')
      .select('id, display_name, status, registered_at, tournament:tournaments(title)')
      .in('tournament_id', tList.map((t) => t.id))
      .order('registered_at', { ascending: false })
      .limit(5);

    type RecentRegRow = {
      id: string;
      display_name: string;
      status: string;
      registered_at: string;
      tournament: { title: string } | null;
    };
    const regs = (regsData as unknown as RecentRegRow[] | null) ?? [];
    setRecentRegs(regs.map((r) => ({
      id: r.id,
      display_name: r.display_name,
      status: r.status,
      registered_at: r.registered_at,
      tournament_title: r.tournament?.title ?? 'Unknown',
    })));

    setLoading(false);
  }, [user]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  if (loading) {
    return (
      <div className="container-page section-padding py-12">
        <LoadingSpinner label="Loading organizer dashboard..." />
      </div>
    );
  }

  const totalRegs = tournaments.reduce((sum, t) => sum + (t.stats?.registered_count ?? 0), 0);
  const activeCount = tournaments.filter((t) => t.status === 'ongoing' || t.status === 'registration_open').length;

  return (
    <div className="animate-fade-in">
      <div className="bg-arena-900/50 border-b border-arena-800">
        <div className="container-page section-padding py-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">Organizer Dashboard</h1>
            <p className="text-gray-400 text-sm mt-1">Manage your tournaments and registrations</p>
          </div>
          <Link to="/organizer/tournaments/create" className="btn-primary">
            <Plus className="w-4 h-4" /> Create Tournament
          </Link>
        </div>
      </div>

      <div className="container-page section-padding py-8 space-y-8">
        {/* Stats */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { icon: <Trophy className="w-5 h-5" />, label: 'Total Tournaments', value: tournaments.length, color: 'text-neon-400' },
            { icon: <Users className="w-5 h-5" />, label: 'Total Registrations', value: totalRegs, color: 'text-emerald-400' },
            { icon: <TrendingUp className="w-5 h-5" />, label: 'Active Now', value: activeCount, color: 'text-flame-400' },
            { icon: <CheckCircle2 className="w-5 h-5" />, label: 'Published', value: tournaments.filter((t) => t.is_published).length, color: 'text-electric-400' },
          ].map((stat, i) => (
            <div key={i} className="card p-5">
              <div className={`mb-3 ${stat.color}`}>{stat.icon}</div>
              <p className="font-display text-2xl font-bold text-white">{stat.value}</p>
              <p className="text-xs text-gray-500 mt-0.5">{stat.label}</p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Recent tournaments */}
          <div className="card p-6">
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-display text-lg font-semibold text-white flex items-center gap-2">
                <Trophy className="w-5 h-5 text-neon-400" /> My Tournaments
              </h2>
              <Link to="/organizer/tournaments" className="text-xs text-neon-400 hover:text-neon-300 flex items-center gap-1">
                Manage All <ArrowRight className="w-3 h-3" />
              </Link>
            </div>

            {tournaments.length === 0 ? (
              <EmptyState
                icon={<Trophy className="w-8 h-8" />}
                title="No Tournaments Yet"
                description="Create your first tournament to start accepting registrations."
                action={<Link to="/organizer/tournaments/create" className="btn-primary text-sm">Create Tournament</Link>}
              />
            ) : (
              <div className="space-y-3">
                {tournaments.map((t) => {
                  const config = tournamentStatusConfig(t.status);
                  const count = t.stats?.registered_count ?? 0;
                  return (
                    <Link
                      key={t.id}
                      to={`/organizer/tournaments/${t.id}`}
                      className="block p-3 rounded-lg bg-arena-850 border border-arena-800 hover:border-arena-600 transition-colors group"
                    >
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <h3 className="text-sm font-semibold text-white group-hover:text-neon-400 transition-colors line-clamp-1">
                          {t.title}
                        </h3>
                        <StatusBadge label={config.label} color={config.color} dot={config.dot} />
                      </div>
                      <div className="flex items-center gap-3 text-xs text-gray-500">
                        <span className="flex items-center gap-1">
                          <Gamepad2 className="w-3 h-3" style={{ color: t.game?.color }} />
                          {t.game?.name}
                        </span>
                        <span className="flex items-center gap-1">
                          <Users className="w-3 h-3" /> {count}/{t.max_participants}
                        </span>
                        <span>{formatCurrency(t.entry_fee)}</span>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>

          {/* Recent registrations */}
          <div className="card p-6">
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-display text-lg font-semibold text-white flex items-center gap-2">
                <Users className="w-5 h-5 text-emerald-400" /> Recent Registrations
              </h2>
            </div>

            {recentRegs.length === 0 ? (
              <EmptyState
                icon={<Users className="w-8 h-8" />}
                title="No Registrations Yet"
                description="Player registrations will appear here once your tournaments are open."
              />
            ) : (
              <div className="space-y-3">
                {recentRegs.map((reg) => (
                  <div key={reg.id} className="flex items-center gap-3 p-3 rounded-lg bg-arena-850 border border-arena-800">
                    <div className="w-8 h-8 rounded-full bg-arena-700 flex items-center justify-center text-xs font-bold text-gray-300 flex-shrink-0">
                      {reg.display_name?.[0]?.toUpperCase() ?? '?'}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-white line-clamp-1">{reg.display_name}</p>
                      <p className="text-xs text-gray-500 line-clamp-1">{reg.tournament_title}</p>
                    </div>
                    <span className={`badge flex-shrink-0 text-[10px] ${
                      reg.status === 'approved' ? 'bg-emerald-900/50 text-emerald-300' :
                      reg.status === 'rejected' ? 'bg-red-900/50 text-red-300' :
                      reg.status === 'withdrawn' ? 'bg-gray-700 text-gray-400' :
                      'bg-amber-900/50 text-amber-300'
                    }`}>
                      {reg.status.charAt(0).toUpperCase() + reg.status.slice(1)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Quick actions */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Link to="/organizer/tournaments/create" className="card p-5 group flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-neon-500/10 flex items-center justify-center text-neon-400 group-hover:scale-110 transition-transform">
              <Plus className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-white">New Tournament</h3>
              <p className="text-xs text-gray-500">Set up a new competition</p>
            </div>
          </Link>
          <Link to="/organizer/tournaments" className="card p-5 group flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-emerald-500/10 flex items-center justify-center text-emerald-400 group-hover:scale-110 transition-transform">
              <Settings className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-white">Manage Tournaments</h3>
              <p className="text-xs text-gray-500">Edit and oversee events</p>
            </div>
          </Link>
          <Link to="/tournaments" className="card p-5 group flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-flame-500/10 flex items-center justify-center text-flame-400 group-hover:scale-110 transition-transform">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-white">Public View</h3>
              <p className="text-xs text-gray-500">See tournaments as players do</p>
            </div>
          </Link>
        </div>
      </div>
    </div>
  );
}
