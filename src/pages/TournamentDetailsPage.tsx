import { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  Trophy, Users, Calendar, DollarSign, Gamepad2, FileText, Shield,
  CheckCircle2, XCircle, AlertCircle, ArrowLeft, User as UserIcon, Clock
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import type { Tournament, TournamentStats, TournamentRegistration, Game } from '@/types';
import {
  tournamentStatusConfig, formatCurrency, formatDate, formatDateTime,
  isRegistrationOpen, formatLabel
} from '@/lib/utils';
import StatusBadge, { InfoRow } from '@/components/StatusBadge';
import LoadingSpinner from '@/components/LoadingSpinner';
import RegistrationModal from '@/components/RegistrationModal';

export default function TournamentDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user, profile } = useAuth();
  const [tournament, setTournament] = useState<Tournament | null>(null);
  const [game, setGame] = useState<Game | null>(null);
  const [stats, setStats] = useState<TournamentStats | null>(null);
  const [userRegistration, setUserRegistration] = useState<TournamentRegistration | null>(null);
  const [loading, setLoading] = useState(true);
  const [showRegModal, setShowRegModal] = useState(false);
  const [organizerName, setOrganizerName] = useState<string | null>(null);

  const fetchTournament = useCallback(async () => {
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

    // Fetch stats
    const { data: statsData } = await supabase
      .from('tournament_stats')
      .select('*')
      .eq('tournament_id', id)
      .maybeSingle();
    setStats(statsData as TournamentStats | null);

    // Fetch organizer name
    if (t.organizer_id) {
      const { data: orgData } = await supabase
        .from('public_profiles')
        .select('display_name, username')
        .eq('id', t.organizer_id)
        .maybeSingle();
      setOrganizerName(orgData?.display_name ?? orgData?.username ?? null);
    }

    // Check if user is already registered
    if (user) {
      const { data: regData } = await supabase
        .from('tournament_registrations')
        .select('*')
        .eq('tournament_id', id)
        .eq('player_id', user.id)
        .maybeSingle();
      setUserRegistration(regData as TournamentRegistration | null);
    }

    setLoading(false);
  }, [id, user]);

  useEffect(() => {
    fetchTournament();
  }, [fetchTournament]);

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <LoadingSpinner />
      </div>
    );
  }

  if (!tournament) {
    return (
      <div className="container-page section-padding py-20 text-center">
        <Trophy className="w-12 h-12 text-gray-600 mx-auto mb-4" />
        <h1 className="text-2xl font-bold text-white mb-2">Tournament Not Found</h1>
        <p className="text-gray-400 mb-6">This tournament may have been removed or is not published.</p>
        <Link to="/tournaments" className="btn-primary">
          <ArrowLeft className="w-4 h-4" /> Back to Tournaments
        </Link>
      </div>
    );
  }

  const statusConfig = tournamentStatusConfig(tournament.status);
  const regOpen = isRegistrationOpen(tournament.status, tournament.reg_opens_at, tournament.reg_closes_at);
  const gameColor = game?.color ?? '#3b82f6';
  const registeredCount = stats?.registered_count ?? 0;
  const slotsLeft = tournament.max_participants - registeredCount;
  const isFull = slotsLeft <= 0;
  const canRegister = regOpen && !isFull && !userRegistration;

  const handleRegisterClick = () => {
    if (!user) {
      navigate('/login', { state: { from: `/tournaments/${id}` } });
      return;
    }
    setShowRegModal(true);
  };

  return (
    <div className="animate-fade-in">
      {/* Banner */}
      <div className="relative h-48 sm:h-64 overflow-hidden bg-arena-800">
        {tournament.banner_url ? (
          <img src={tournament.banner_url} alt={tournament.title} className="w-full h-full object-cover" />
        ) : (
          <div
            className="w-full h-full flex items-center justify-center"
            style={{ background: `linear-gradient(135deg, ${gameColor}33, ${gameColor}08)` }}
          >
            <Gamepad2 className="w-20 h-20" style={{ color: gameColor }} />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-arena-950 to-transparent" />
      </div>

      <div className="container-page section-padding -mt-16 relative">
        {/* Back link */}
        <Link to="/tournaments" className="inline-flex items-center gap-1.5 text-sm text-gray-400 hover:text-white mb-4 transition-colors">
          <ArrowLeft className="w-4 h-4" /> All Tournaments
        </Link>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main content */}
          <div className="lg:col-span-2 space-y-6">
            {/* Title section */}
            <div className="card p-6">
              <div className="flex flex-wrap items-start gap-3 mb-4">
                <StatusBadge label={statusConfig.label} color={statusConfig.color} dot={statusConfig.dot} />
                <span className="badge text-white" style={{ backgroundColor: `${gameColor}dd` }}>
                  {game?.name}
                </span>
                <span className="badge bg-arena-700 text-gray-300">{formatLabel(tournament.format)}</span>
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-white mb-3">{tournament.title}</h1>
              {tournament.description && (
                <p className="text-gray-400 leading-relaxed">{tournament.description}</p>
              )}
            </div>

            {/* Rules */}
            {tournament.rules && (
              <div className="card p-6">
                <h2 className="font-display text-lg font-semibold text-white mb-3 flex items-center gap-2">
                  <Shield className="w-5 h-5 text-neon-400" /> Rules & Regulations
                </h2>
                <div className="text-sm text-gray-400 leading-relaxed whitespace-pre-wrap">{tournament.rules}</div>
              </div>
            )}

            {/* Requirements */}
            {tournament.requirements && (
              <div className="card p-6">
                <h2 className="font-display text-lg font-semibold text-white mb-3 flex items-center gap-2">
                  <FileText className="w-5 h-5 text-neon-400" /> Entry Requirements
                </h2>
                <div className="text-sm text-gray-400 leading-relaxed whitespace-pre-wrap">{tournament.requirements}</div>
              </div>
            )}

            {/* Prize info */}
            {tournament.prize_info && (
              <div className="card p-6">
                <h2 className="font-display text-lg font-semibold text-white mb-3 flex items-center gap-2">
                  <Trophy className="w-5 h-5 text-neon-400" /> Prize Information
                </h2>
                <div className="text-sm text-gray-400 leading-relaxed whitespace-pre-wrap">{tournament.prize_info}</div>
              </div>
            )}
          </div>

          {/* Sidebar */}
          <div className="space-y-4">
            {/* Registration card */}
            <div className="card p-6 sticky top-20">
              <h3 className="font-display text-base font-semibold text-white mb-4">Tournament Info</h3>

              <div className="divide-y divide-arena-800">
                <InfoRow icon={<DollarSign className="w-4 h-4" />} label="Entry Fee" value={
                  <span className={tournament.entry_fee === 0 ? 'text-emerald-400' : ''}>{formatCurrency(tournament.entry_fee)}</span>
                } />
                <InfoRow icon={<Calendar className="w-4 h-4" />} label="Start Date" value={formatDate(tournament.starts_at)} />
                <InfoRow icon={<Clock className="w-4 h-4" />} label="Registration Closes" value={formatDateTime(tournament.reg_closes_at)} />
                <InfoRow icon={<Users className="w-4 h-4" />} label="Participants" value={`${registeredCount} / ${tournament.max_participants}`} />
                <InfoRow icon={<Trophy className="w-4 h-4" />} label="Format" value={formatLabel(tournament.format)} />
                <InfoRow icon={<UserIcon className="w-4 h-4" />} label="Organizer" value={organizerName ?? 'Gaming Arena'} />
              </div>

              {/* Slots bar */}
              <div className="mt-4">
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="text-gray-500">Slots filled</span>
                  <span className="text-gray-300">{registeredCount}/{tournament.max_participants}</span>
                </div>
                <div className="h-2 bg-arena-800 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${Math.min((registeredCount / tournament.max_participants) * 100, 100)}%`,
                      backgroundColor: isFull ? '#ef4444' : gameColor,
                    }}
                  />
                </div>
                {isFull ? (
                  <p className="text-xs text-red-400 mt-1.5 flex items-center gap-1"><XCircle className="w-3 h-3" /> Tournament is full</p>
                ) : (
                  <p className="text-xs text-emerald-400 mt-1.5 flex items-center gap-1"><CheckCircle2 className="w-3 h-3" /> {slotsLeft} slots remaining</p>
                )}
              </div>

              {/* Registration status / button */}
              <div className="mt-5">
                {userRegistration ? (
                  <div className="space-y-2">
                    <div className={`badge w-full justify-center ${userRegistration.status === 'approved' ? 'bg-emerald-900/50 text-emerald-300' : userRegistration.status === 'rejected' ? 'bg-red-900/50 text-red-300' : 'bg-amber-900/50 text-amber-300'}`}>
                      {userRegistration.status === 'approved' ? <CheckCircle2 className="w-4 h-4" /> : userRegistration.status === 'rejected' ? <XCircle className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
                      Registration {userRegistration.status.charAt(0).toUpperCase() + userRegistration.status.slice(1)}
                    </div>
                    <Link to="/dashboard" className="btn-secondary w-full text-center text-sm">View Dashboard</Link>
                  </div>
                ) : canRegister ? (
                  <button onClick={handleRegisterClick} className="btn-primary w-full">
                    <Trophy className="w-4 h-4" /> Register Now
                  </button>
                ) : !regOpen ? (
                  <button disabled className="btn-secondary w-full cursor-not-allowed">
                    Registration Closed
                  </button>
                ) : isFull ? (
                  <button disabled className="btn-secondary w-full cursor-not-allowed">
                    Tournament Full
                  </button>
                ) : !user ? (
                  <button onClick={handleRegisterClick} className="btn-primary w-full">
                    Sign In to Register
                  </button>
                ) : null}
              </div>

              {/* Profile completion warning */}
              {user && canRegister && profile && !profile.display_name && (
                <p className="text-xs text-amber-400 mt-3 flex items-start gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
                  Complete your profile before registering for a better experience.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Registration modal */}
      {showRegModal && tournament && game && (
        <RegistrationModal
          tournament={tournament}
          game={game}
          onClose={() => setShowRegModal(false)}
          onRegistered={() => {
            setShowRegModal(false);
            fetchTournament();
          }}
        />
      )}
    </div>
  );
}
