import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Trophy, Users, Gamepad2, Settings, Search } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import type { Tournament, TournamentStats, Game } from '@/types';
import { tournamentStatusConfig, formatCurrency, formatDate } from '@/lib/utils';
import StatusBadge from '@/components/StatusBadge';
import LoadingSpinner from '@/components/LoadingSpinner';
import EmptyState from '@/components/EmptyState';

interface OrganizerTournament extends Tournament {
  game?: Game;
  stats?: TournamentStats;
}

type FilterTab = 'all' | 'draft' | 'active' | 'completed';

export default function ManageTournamentsPage() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [tournaments, setTournaments] = useState<OrganizerTournament[]>([]);
  const [filter, setFilter] = useState<FilterTab>('all');
  const [search, setSearch] = useState('');

  const fetchTournaments = useCallback(async () => {
    if (!user) return;
    setLoading(true);

    const { data: tData } = await supabase
      .from('tournaments')
      .select('*, game:games(*)')
      .eq('organizer_id', user.id)
      .order('created_at', { ascending: false });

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
    setLoading(false);
  }, [user]);

  useEffect(() => {
    fetchTournaments();
  }, [fetchTournaments]);

  const filtered = tournaments.filter((t) => {
    if (search.trim()) {
      const q = search.toLowerCase();
      if (!t.title.toLowerCase().includes(q) && !t.game?.name.toLowerCase().includes(q)) return false;
    }
    if (filter === 'draft') return t.status === 'draft' || !t.is_published;
    if (filter === 'active') return t.status === 'registration_open' || t.status === 'ongoing' || t.status === 'upcoming';
    if (filter === 'completed') return t.status === 'completed' || t.status === 'cancelled';
    return true;
  });

  return (
    <div className="animate-fade-in">
      <div className="bg-arena-900/50 border-b border-arena-800">
        <div className="container-page section-padding py-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">Manage Tournaments</h1>
            <p className="text-gray-400 text-sm mt-1">Oversee all your tournaments</p>
          </div>
          <Link to="/organizer/tournaments/create" className="btn-primary">
            <Plus className="w-4 h-4" /> Create New
          </Link>
        </div>
      </div>

      <div className="container-page section-padding py-8 space-y-6">
        {/* Search & filters */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
            <input
              type="text"
              placeholder="Search tournaments..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="input pl-10"
            />
          </div>
          <div className="flex gap-2 overflow-x-auto">
            {([
              { value: 'all', label: 'All' },
              { value: 'draft', label: 'Drafts' },
              { value: 'active', label: 'Active' },
              { value: 'completed', label: 'Completed' },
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

        {/* Tournaments */}
        {loading ? (
          <LoadingSpinner label="Loading tournaments..." />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<Trophy className="w-8 h-8" />}
            title={search ? "No Tournaments Found" : "No Tournaments Yet"}
            description={search ? "Try a different search term." : "Create your first tournament to get started."}
            action={!search && <Link to="/organizer/tournaments/create" className="btn-primary text-sm">Create Tournament</Link>}
          />
        ) : (
          <div className="space-y-3">
            {filtered.map((t) => {
              const config = tournamentStatusConfig(t.status);
              const count = t.stats?.registered_count ?? 0;
              const approved = t.stats?.approved_count ?? 0;
              return (
                <div key={t.id} className="card p-4">
                  <div className="flex items-start justify-between gap-4 flex-wrap">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-2 flex-wrap">
                        <StatusBadge label={config.label} color={config.color} dot={config.dot} />
                        {!t.is_published && (
                          <span className="badge bg-gray-700 text-gray-400">Unpublished</span>
                        )}
                        <span className="badge text-white" style={{ backgroundColor: `${t.game?.color ?? '#3b82f6'}dd` }}>
                          <Gamepad2 className="w-3 h-3" /> {t.game?.name}
                        </span>
                      </div>
                      <h3 className="font-display text-base font-semibold text-white mb-2">{t.title}</h3>
                      <div className="flex items-center gap-4 text-xs text-gray-500 flex-wrap">
                        <span className="flex items-center gap-1">
                          <Users className="w-3.5 h-3.5" /> {count}/{t.max_participants} ({approved} approved)
                        </span>
                        <span className="flex items-center gap-1">
                          <Trophy className="w-3.5 h-3.5" /> {formatCurrency(t.entry_fee)}
                        </span>
                        <span>{formatDate(t.starts_at)}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <Link to={`/organizer/tournaments/${t.id}`} className="btn-secondary text-sm">
                        <Settings className="w-4 h-4" /> Manage
                      </Link>
                    </div>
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
