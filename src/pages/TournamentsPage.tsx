import { useEffect, useState, useMemo, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, SlidersHorizontal, X, Trophy } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import type { Game, TournamentWithStats } from '@/types';
import TournamentCard from '@/components/TournamentCard';
import LoadingSpinner from '@/components/LoadingSpinner';
import EmptyState from '@/components/EmptyState';

type SortOption = 'starts_at_asc' | 'starts_at_desc' | 'title_asc' | 'participants_desc';

export default function TournamentsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [tournaments, setTournaments] = useState<TournamentWithStats[]>([]);
  const [games, setGames] = useState<Game[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  const gameFilter = searchParams.get('game') ?? 'all';
  const statusFilter = searchParams.get('status') ?? 'all';
  const feeFilter = searchParams.get('fee') ?? 'all';
  const sort = (searchParams.get('sort') as SortOption) ?? 'starts_at_asc';

  useEffect(() => {
    const fetchGames = async () => {
      const { data } = await supabase.from('games').select('*').eq('is_active', true).order('sort_order');
      setGames(data as Game[] ?? []);
    };
    fetchGames();
  }, []);

  const fetchTournaments = useCallback(async () => {
    setLoading(true);
    let query = supabase
      .from('tournaments')
      .select('*, game:games(*)')
      .eq('is_published', true);

    if (gameFilter !== 'all') {
      const game = games.find((g) => g.slug === gameFilter);
      if (game) query = query.eq('game_id', game.id);
    }

    if (statusFilter !== 'all') {
      query = query.eq('status', statusFilter);
    }

    if (feeFilter === 'free') {
      query = query.eq('entry_fee', 0);
    } else if (feeFilter === 'paid') {
      query = query.gt('entry_fee', 0);
    }

    switch (sort) {
      case 'starts_at_asc': query = query.order('starts_at', { ascending: true, nullsFirst: false }); break;
      case 'starts_at_desc': query = query.order('starts_at', { ascending: false, nullsFirst: false }); break;
      case 'title_asc': query = query.order('title', { ascending: true }); break;
      case 'participants_desc': query = query.order('max_participants', { ascending: false }); break;
    }

    const { data } = await query;
    setTournaments((data as TournamentWithStats[]) ?? []);
    setLoading(false);
  }, [gameFilter, statusFilter, feeFilter, sort, games]);

  useEffect(() => {
    if (games.length > 0) fetchTournaments();
  }, [fetchTournaments, games.length]);

  const filtered = useMemo(() => {
    if (!search.trim()) return tournaments;
    const q = search.toLowerCase();
    return tournaments.filter(
      (t) => t.title.toLowerCase().includes(q) || t.game?.name.toLowerCase().includes(q)
    );
  }, [tournaments, search]);

  const updateParam = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    if (value === 'all') next.delete(key);
    else next.set(key, value);
    setSearchParams(next);
  };

  const clearFilters = () => {
    setSearchParams(new URLSearchParams());
    setSearch('');
  };

  const hasActiveFilters = gameFilter !== 'all' || statusFilter !== 'all' || feeFilter !== 'all' || search;

  const statusOptions: { value: string; label: string }[] = [
    { value: 'all', label: 'All Statuses' },
    { value: 'upcoming', label: 'Upcoming' },
    { value: 'registration_open', label: 'Registration Open' },
    { value: 'ongoing', label: 'Ongoing' },
    { value: 'completed', label: 'Completed' },
  ];

  return (
    <div className="animate-fade-in">
      {/* Header */}
      <div className="bg-arena-900/50 border-b border-arena-800">
        <div className="container-page section-padding py-8">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">Tournaments</h1>
          <p className="text-gray-400 text-sm mt-1">Browse and join competitive tournaments</p>
        </div>
      </div>

      <div className="container-page section-padding py-8">
        {/* Search & Filter Bar */}
        <div className="flex flex-col sm:flex-row gap-3 mb-6">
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
          <button
            onClick={() => setShowFilters(!showFilters)}
            className="btn-secondary sm:w-auto"
          >
            <SlidersHorizontal className="w-4 h-4" /> Filters
            {hasActiveFilters && <span className="w-2 h-2 rounded-full bg-neon-400" />}
          </button>
        </div>

        {/* Filter Panel */}
        {showFilters && (
          <div className="card p-4 mb-6 animate-slide-up">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Game filter */}
              <div>
                <label className="label">Game</label>
                <select className="input" value={gameFilter} onChange={(e) => updateParam('game', e.target.value)}>
                  <option value="all">All Games</option>
                  {games.map((g) => (
                    <option key={g.id} value={g.slug}>{g.name}</option>
                  ))}
                </select>
              </div>
              {/* Status filter */}
              <div>
                <label className="label">Status</label>
                <select className="input" value={statusFilter} onChange={(e) => updateParam('status', e.target.value)}>
                  {statusOptions.map((s) => (
                    <option key={s.value} value={s.value}>{s.label}</option>
                  ))}
                </select>
              </div>
              {/* Fee filter */}
              <div>
                <label className="label">Entry Fee</label>
                <select className="input" value={feeFilter} onChange={(e) => updateParam('fee', e.target.value)}>
                  <option value="all">All Tournaments</option>
                  <option value="free">Free Entry</option>
                  <option value="paid">Paid Entry</option>
                </select>
              </div>
              {/* Sort */}
              <div>
                <label className="label">Sort By</label>
                <select className="input" value={sort} onChange={(e) => updateParam('sort', e.target.value)}>
                  <option value="starts_at_asc">Start Date (Earliest)</option>
                  <option value="starts_at_desc">Start Date (Latest)</option>
                  <option value="title_asc">Title (A-Z)</option>
                  <option value="participants_desc">Most Participants</option>
                </select>
              </div>
            </div>
            {hasActiveFilters && (
              <button onClick={clearFilters} className="btn-ghost mt-3 text-xs">
                <X className="w-3.5 h-3.5" /> Clear all filters
              </button>
            )}
          </div>
        )}

        {/* Results */}
        {loading ? (
          <LoadingSpinner label="Loading tournaments..." />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<Trophy className="w-8 h-8" />}
            title="No Tournaments Found"
            description="Try adjusting your filters or check back later for new competitions."
          />
        ) : (
          <>
            <p className="text-sm text-gray-500 mb-4">{filtered.length} tournament{filtered.length !== 1 ? 's' : ''} found</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {filtered.map((t) => (
                <TournamentCard key={t.id} tournament={t} />
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
