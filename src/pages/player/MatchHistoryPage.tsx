import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Swords, Trophy, Clock, CheckCircle2, XCircle, Calendar, Gamepad2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import type { Match, Tournament, Game } from '@/types';
import { matchStatusConfig, formatDate } from '@/lib/utils';
import LoadingSpinner from '@/components/LoadingSpinner';
import EmptyState from '@/components/EmptyState';

interface MatchWithRelations extends Match {
  tournament: Tournament & { game?: Game };
}

type FilterStatus = 'all' | 'upcoming' | 'completed';

export default function MatchHistoryPage() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [matches, setMatches] = useState<MatchWithRelations[]>([]);
  const [filter, setFilter] = useState<FilterStatus>('all');

  const fetchMatches = useCallback(async () => {
    if (!user) return;
    setLoading(true);

    const { data } = await supabase
      .from('matches')
      .select('*, result:match_results(*), tournament:tournaments(*, game:games(*))')
      .or(`player_a_id.eq.${user.id},player_b_id.eq.${user.id}`)
      .order('created_at', { ascending: false });

    setMatches((data as MatchWithRelations[]) ?? []);
    setLoading(false);
  }, [user]);

  useEffect(() => {
    fetchMatches();
  }, [fetchMatches]);

  const filtered = matches.filter((m) => {
    if (filter === 'upcoming') return m.status !== 'completed';
    if (filter === 'completed') return m.status === 'completed';
    return true;
  });

  const stats = {
    total: matches.length,
    wins: matches.filter((m) => m.result?.winner_id === user?.id).length,
    completed: matches.filter((m) => m.status === 'completed').length,
  };

  if (loading) {
    return (
      <div className="container-page section-padding py-12">
        <LoadingSpinner label="Loading match history..." />
      </div>
    );
  }

  return (
    <div className="animate-fade-in">
      <div className="bg-arena-900/50 border-b border-arena-800">
        <div className="container-page section-padding py-8">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">Match History</h1>
          <p className="text-gray-400 text-sm mt-1">Your complete match record across all tournaments</p>
        </div>
      </div>

      <div className="container-page section-padding py-8 space-y-6">
        {/* Stats */}
        <div className="grid grid-cols-3 gap-4">
          {[
            { icon: <Swords className="w-5 h-5" />, label: 'Total Matches', value: stats.total, color: 'text-neon-400' },
            { icon: <Trophy className="w-5 h-5" />, label: 'Wins', value: stats.wins, color: 'text-emerald-400' },
            { icon: <CheckCircle2 className="w-5 h-5" />, label: 'Completed', value: stats.completed, color: 'text-flame-400' },
          ].map((stat, i) => (
            <div key={i} className="card p-4 text-center">
              <div className={`flex justify-center mb-2 ${stat.color}`}>{stat.icon}</div>
              <p className="font-display text-xl font-bold text-white">{stat.value}</p>
              <p className="text-xs text-gray-500 mt-0.5">{stat.label}</p>
            </div>
          ))}
        </div>

        {/* Filter tabs */}
        <div className="flex gap-2">
          {([
            { value: 'all', label: 'All Matches' },
            { value: 'upcoming', label: 'Upcoming' },
            { value: 'completed', label: 'Completed' },
          ] as { value: FilterStatus; label: string }[]).map((tab) => (
            <button
              key={tab.value}
              onClick={() => setFilter(tab.value)}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                filter === tab.value
                  ? 'bg-arena-800 text-white border border-arena-600'
                  : 'text-gray-400 hover:text-white hover:bg-arena-800/50'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Matches list */}
        {filtered.length === 0 ? (
          <EmptyState
            icon={<Swords className="w-8 h-8" />}
            title="No Matches Found"
            description="Your matches will appear here once organizers schedule them for your tournaments."
            action={<Link to="/tournaments" className="btn-primary text-sm">Find Tournaments</Link>}
          />
        ) : (
          <div className="space-y-3">
            {filtered.map((match) => {
              const config = matchStatusConfig(match.status);
              const isPlayerA = match.player_a_id === user?.id;
              const opponent = isPlayerA ? match.player_b : match.player_a;
              const result = match.result;
              const isWinner = result?.winner_id === user?.id;
              const isLoser = result && result.winner_id && result.winner_id !== user?.id;
              const scoreA = result?.player_a_score;
              const scoreB = result?.player_b_score;
              const myScore = isPlayerA ? scoreA : scoreB;
              const oppScore = isPlayerA ? scoreB : scoreA;

              return (
                <Link
                  key={match.id}
                  to={`/tournaments/${match.tournament.id}`}
                  className="card p-4 group block"
                >
                  <div className="flex items-center justify-between gap-4">
                    {/* Match info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-2">
                        <span className="badge bg-arena-800 text-gray-400">Round {match.round}</span>
                        <span className={`badge ${config.color}`}>{config.label}</span>
                        {isWinner && <span className="badge bg-emerald-900/50 text-emerald-300"><Trophy className="w-3 h-3" /> Won</span>}
                        {isLoser && <span className="badge bg-red-900/50 text-red-300"><XCircle className="w-3 h-3" /> Lost</span>}
                      </div>

                      <p className="text-sm font-semibold text-white group-hover:text-neon-400 transition-colors line-clamp-1 mb-1">
                        {match.tournament.title}
                      </p>

                      <div className="flex items-center gap-3 text-xs text-gray-500">
                        <span className="flex items-center gap-1">
                          <Gamepad2 className="w-3 h-3" style={{ color: match.tournament.game?.color }} />
                          {match.tournament.game?.name}
                        </span>
                        {match.scheduled_at && (
                          <span className="flex items-center gap-1">
                            <Calendar className="w-3 h-3" /> {formatDate(match.scheduled_at)}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Score / Opponent */}
                    <div className="flex-shrink-0 text-right">
                      {match.status === 'completed' && myScore != null && oppScore != null ? (
                        <div className="flex items-center gap-2">
                          <span className={`font-display text-lg font-bold ${isWinner ? 'text-emerald-400' : 'text-gray-400'}`}>
                            {myScore}
                          </span>
                          <span className="text-gray-600 text-sm">-</span>
                          <span className={`font-display text-lg font-bold ${isLoser ? 'text-emerald-400' : 'text-gray-400'}`}>
                            {oppScore}
                          </span>
                        </div>
                      ) : (
                        <div className="text-sm">
                          <p className="text-gray-500 text-xs">vs</p>
                          <p className="font-medium text-gray-300">{opponent ? 'Opponent' : 'TBD'}</p>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Instructions */}
                  {match.instructions && (
                    <div className="mt-3 pt-3 border-t border-arena-800 text-xs text-gray-500 flex items-start gap-1.5">
                      <Clock className="w-3 h-3 flex-shrink-0 mt-0.5" />
                      <span>{match.instructions}</span>
                    </div>
                  )}
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
