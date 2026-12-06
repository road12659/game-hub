import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Trophy, Calendar, Swords, CheckCircle2, AlertCircle,
  Clock, Gamepad2, User, ArrowRight, TrendingUp
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import type { TournamentRegistration, Tournament, Game, Match } from '@/types';
import {
  registrationStatusConfig, tournamentStatusConfig, matchStatusConfig,
  formatDate, formatDateTime, getInitials
} from '@/lib/utils';
import LoadingSpinner from '@/components/LoadingSpinner';
import EmptyState from '@/components/EmptyState';
import StatusBadge from '@/components/StatusBadge';

interface RegistrationWithTournament extends TournamentRegistration {
  tournament: Tournament & { game?: Game };
}

export default function PlayerDashboard() {
  const { user, profile } = useAuth();
  const [loading, setLoading] = useState(true);
  const [registrations, setRegistrations] = useState<RegistrationWithTournament[]>([]);
  const [matches, setMatches] = useState<Match[]>([]);
  const [stats, setStats] = useState({ totalTournaments: 0, approved: 0, pending: 0, matchesPlayed: 0, wins: 0 });

  const fetchData = useCallback(async () => {
    if (!user) return;
    setLoading(true);

    const [regsRes, matchesRes] = await Promise.all([
      supabase
        .from('tournament_registrations')
        .select('*, tournament:tournaments(*, game:games(*))')
        .eq('player_id', user.id)
        .order('registered_at', { ascending: false }),
      supabase
        .from('matches')
        .select('*, result:match_results(*)')
        .or(`player_a_id.eq.${user.id},player_b_id.eq.${user.id}`)
        .order('created_at', { ascending: false })
        .limit(5),
    ]);

    const regs = (regsRes.data as RegistrationWithTournament[]) ?? [];
    const ms = (matchesRes.data as Match[]) ?? [];
    setRegistrations(regs);
    setMatches(ms);

    const approved = regs.filter((r) => r.status === 'approved').length;
    const pending = regs.filter((r) => r.status === 'pending').length;
    const matchesPlayed = ms.filter((m) => m.status === 'completed').length;
    const wins = ms.filter((m) => m.result?.winner_id === user.id).length;
    setStats({
      totalTournaments: regs.length,
      approved,
      pending,
      matchesPlayed,
      wins,
    });

    setLoading(false);
  }, [user]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  if (loading) {
    return (
      <div className="container-page section-padding py-12">
        <LoadingSpinner label="Loading your dashboard..." />
      </div>
    );
  }

  const winRate = stats.matchesPlayed > 0 ? Math.round((stats.wins / stats.matchesPlayed) * 100) : 0;
  const upcomingMatches = matches.filter((m) => m.status === 'scheduled' || m.status === 'awaiting_players' || m.status === 'in_progress');

  return (
    <div className="animate-fade-in">
      {/* Header */}
      <div className="bg-arena-900/50 border-b border-arena-800">
        <div className="container-page section-padding py-8">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-neon-500 to-electric-600 flex items-center justify-center text-arena-950 text-xl font-bold flex-shrink-0">
              {getInitials(profile?.display_name ?? null)}
            </div>
            <div className="min-w-0">
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
                Welcome, {profile?.display_name ?? 'Player'}
              </h1>
              <p className="text-gray-400 text-sm mt-0.5">Your tournament dashboard</p>
            </div>
          </div>
        </div>
      </div>

      <div className="container-page section-padding py-8 space-y-8">
        {/* Stats grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { icon: <Trophy className="w-5 h-5" />, label: 'Tournaments', value: stats.totalTournaments, color: 'text-neon-400' },
            { icon: <CheckCircle2 className="w-5 h-5" />, label: 'Approved', value: stats.approved, color: 'text-emerald-400' },
            { icon: <Swords className="w-5 h-5" />, label: 'Matches Played', value: stats.matchesPlayed, color: 'text-flame-400' },
            { icon: <TrendingUp className="w-5 h-5" />, label: 'Win Rate', value: `${winRate}%`, color: 'text-electric-400' },
          ].map((stat, i) => (
            <div key={i} className="card p-5">
              <div className={`mb-3 ${stat.color}`}>{stat.icon}</div>
              <p className="font-display text-2xl font-bold text-white">{stat.value}</p>
              <p className="text-xs text-gray-500 mt-0.5">{stat.label}</p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* My Registrations */}
          <div className="card p-6">
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-display text-lg font-semibold text-white flex items-center gap-2">
                <Trophy className="w-5 h-5 text-neon-400" /> My Tournaments
              </h2>
              <Link to="/tournaments" className="text-xs text-neon-400 hover:text-neon-300 flex items-center gap-1">
                Browse <ArrowRight className="w-3 h-3" />
              </Link>
            </div>

            {registrations.length === 0 ? (
              <EmptyState
                icon={<Trophy className="w-8 h-8" />}
                title="No Tournaments Yet"
                description="Browse available tournaments and register to start competing."
                action={<Link to="/tournaments" className="btn-primary text-sm">Find Tournaments</Link>}
              />
            ) : (
              <div className="space-y-3">
                {registrations.slice(0, 5).map((reg) => {
                  const regConfig = registrationStatusConfig(reg.status);
                  const tStatusConfig = tournamentStatusConfig(reg.tournament.status);
                  return (
                    <Link
                      key={reg.id}
                      to={`/tournaments/${reg.tournament.id}`}
                      className="block p-3 rounded-lg bg-arena-850 border border-arena-800 hover:border-arena-600 transition-colors group"
                    >
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <h3 className="text-sm font-semibold text-white group-hover:text-neon-400 transition-colors line-clamp-1">
                          {reg.tournament.title}
                        </h3>
                        <span className={`badge flex-shrink-0 ${regConfig.color}`}>{regConfig.label}</span>
                      </div>
                      <div className="flex items-center gap-3 text-xs text-gray-500">
                        <span className="flex items-center gap-1">
                          <Gamepad2 className="w-3 h-3" style={{ color: reg.tournament.game?.color }} />
                          {reg.tournament.game?.name}
                        </span>
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3 h-3" /> {formatDate(reg.tournament.starts_at)}
                        </span>
                        <StatusBadge label={tStatusConfig.label} color={tStatusConfig.color} dot={tStatusConfig.dot} />
                      </div>
                    </Link>
                  );
                })}
                {registrations.length > 5 && (
                  <Link to="/match-history" className="block text-center text-xs text-neon-400 hover:text-neon-300 pt-2">
                    View all {registrations.length} registrations
                  </Link>
                )}
              </div>
            )}
          </div>

          {/* Upcoming Matches */}
          <div className="card p-6">
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-display text-lg font-semibold text-white flex items-center gap-2">
                <Swords className="w-5 h-5 text-flame-400" /> Upcoming Matches
              </h2>
              <Link to="/match-history" className="text-xs text-neon-400 hover:text-neon-300 flex items-center gap-1">
                History <ArrowRight className="w-3 h-3" />
              </Link>
            </div>

            {upcomingMatches.length === 0 ? (
              <EmptyState
                icon={<Swords className="w-8 h-8" />}
                title="No Upcoming Matches"
                description="Your scheduled matches will appear here once the organizer sets them up."
              />
            ) : (
              <div className="space-y-3">
                {upcomingMatches.map((match) => {
                  const config = matchStatusConfig(match.status);
                  const isPlayerA = match.player_a_id === user?.id;
                  const opponent = isPlayerA ? match.player_b : match.player_a;
                  return (
                    <div key={match.id} className="p-3 rounded-lg bg-arena-850 border border-arena-800">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs text-gray-500">Round {match.round}</span>
                        <span className={`badge ${config.color}`}>{config.label}</span>
                      </div>
                      <div className="flex items-center gap-2 text-sm">
                        <span className="font-medium text-white">You</span>
                        <span className="text-gray-600">vs</span>
                        <span className="font-medium text-gray-300">{opponent ? 'Opponent' : 'TBD'}</span>
                      </div>
                      {match.scheduled_at && (
                        <p className="text-xs text-gray-500 mt-2 flex items-center gap-1">
                          <Clock className="w-3 h-3" /> {formatDateTime(match.scheduled_at)}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Profile completion nudge */}
        {profile && !profile.display_name && (
          <div className="card p-5 flex items-center gap-4 border-neon-700/30">
            <div className="w-10 h-10 rounded-lg bg-neon-500/10 flex items-center justify-center text-neon-400 flex-shrink-0">
              <AlertCircle className="w-5 h-5" />
            </div>
            <div className="flex-1">
              <h3 className="text-sm font-semibold text-white">Complete your profile</h3>
              <p className="text-xs text-gray-500 mt-0.5">Add your display name and gamer tags to get the most out of Gaming Arena.</p>
            </div>
            <Link to="/profile" className="btn-secondary text-sm flex-shrink-0">
              <User className="w-4 h-4" /> Edit Profile
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
