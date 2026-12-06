import { Link } from 'react-router-dom';
import { Users, Calendar, Trophy, DollarSign, Gamepad2 } from 'lucide-react';
import type { TournamentWithStats } from '@/types';
import { tournamentStatusConfig, formatCurrency, formatDate, isRegistrationOpen } from '@/lib/utils';
import StatusBadge from '@/components/StatusBadge';

interface TournamentCardProps {
  tournament: TournamentWithStats;
  registeredCount?: number;
}

export default function TournamentCard({ tournament, registeredCount }: TournamentCardProps) {
  const statusConfig = tournamentStatusConfig(tournament.status);
  const gameColor = tournament.game?.color ?? '#3b82f6';
  const regOpen = isRegistrationOpen(tournament.status, tournament.reg_opens_at, tournament.reg_closes_at);
  const count = registeredCount ?? tournament.stats?.registered_count ?? 0;
  const slotsLeft = tournament.max_participants - count;
  const isFull = slotsLeft <= 0;

  return (
    <Link
      to={`/tournaments/${tournament.id}`}
      className="card group block animate-fade-in"
    >
      {/* Banner */}
      <div className="relative h-32 overflow-hidden bg-arena-800">
        {tournament.banner_url ? (
          <img
            src={tournament.banner_url}
            alt={tournament.title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          />
        ) : (
          <div
            className="w-full h-full flex items-center justify-center"
            style={{ background: `linear-gradient(135deg, ${gameColor}33, ${gameColor}11)` }}
          >
            <Gamepad2 className="w-12 h-12" style={{ color: gameColor }} />
          </div>
        )}
        <div className="absolute top-3 left-3">
          <StatusBadge label={statusConfig.label} color={statusConfig.color} dot={statusConfig.dot} />
        </div>
        <div className="absolute top-3 right-3">
          <span
            className="badge text-white"
            style={{ backgroundColor: `${gameColor}dd` }}
          >
            {tournament.game?.name ?? 'Unknown'}
          </span>
        </div>
      </div>

      {/* Body */}
      <div className="p-4 space-y-3">
        <h3 className="font-display text-base font-semibold text-white group-hover:text-neon-400 transition-colors line-clamp-1">
          {tournament.title}
        </h3>

        <div className="grid grid-cols-2 gap-3 text-xs">
          <div className="flex items-center gap-1.5 text-gray-400">
            <DollarSign className="w-3.5 h-3.5 text-gray-500" />
            <span className={tournament.entry_fee === 0 ? 'text-emerald-400 font-medium' : ''}>
              {formatCurrency(tournament.entry_fee)}
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-gray-400">
            <Calendar className="w-3.5 h-3.5 text-gray-500" />
            {formatDate(tournament.starts_at)}
          </div>
          <div className="flex items-center gap-1.5 text-gray-400">
            <Users className="w-3.5 h-3.5 text-gray-500" />
            <span>{count}/{tournament.max_participants}</span>
          </div>
          <div className="flex items-center gap-1.5 text-gray-400">
            <Trophy className="w-3.5 h-3.5 text-gray-500" />
            <span className="capitalize">{tournament.format.split('_')[0]}</span>
          </div>
        </div>

        {/* Slots indicator */}
        {regOpen && (
          <div className="pt-2 border-t border-arena-800">
            {isFull ? (
              <p className="text-xs text-red-400 font-medium">Tournament Full</p>
            ) : (
              <p className="text-xs text-emerald-400 font-medium">{slotsLeft} slots remaining</p>
            )}
          </div>
        )}
      </div>
    </Link>
  );
}
