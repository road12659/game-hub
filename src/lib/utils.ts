import type { TournamentStatus, RegistrationStatus, MatchStatus } from '@/types';

export function formatDate(dateStr: string | null): string {
  if (!dateStr) return 'TBD';
  const date = new Date(dateStr);
  return date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(dateStr: string | null): string {
  if (!dateStr) return 'TBD';
  const date = new Date(dateStr);
  return date.toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function timeAgo(dateStr: string): string {
  const date = new Date(dateStr);
  const seconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return formatDate(dateStr);
}

export function formatCurrency(amount: number): string {
  if (amount === 0) return 'Free';
  return `GHS ${amount.toLocaleString('en-GH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function tournamentStatusConfig(status: TournamentStatus) {
  const configs: Record<TournamentStatus, { label: string; color: string; dot: string }> = {
    draft: { label: 'Draft', color: 'bg-gray-700 text-gray-300', dot: 'bg-gray-400' },
    upcoming: { label: 'Upcoming', color: 'bg-blue-900/50 text-blue-300', dot: 'bg-blue-400' },
    registration_open: { label: 'Registration Open', color: 'bg-emerald-900/50 text-emerald-300', dot: 'bg-emerald-400' },
    ongoing: { label: 'Ongoing', color: 'bg-amber-900/50 text-amber-300', dot: 'bg-amber-400' },
    completed: { label: 'Completed', color: 'bg-arena-700 text-gray-400', dot: 'bg-gray-500' },
    cancelled: { label: 'Cancelled', color: 'bg-red-900/50 text-red-300', dot: 'bg-red-400' },
  };
  return configs[status] ?? configs.draft;
}

export function registrationStatusConfig(status: RegistrationStatus) {
  const configs: Record<RegistrationStatus, { label: string; color: string }> = {
    pending: { label: 'Pending', color: 'bg-amber-900/50 text-amber-300' },
    approved: { label: 'Approved', color: 'bg-emerald-900/50 text-emerald-300' },
    rejected: { label: 'Rejected', color: 'bg-red-900/50 text-red-300' },
    withdrawn: { label: 'Withdrawn', color: 'bg-gray-700 text-gray-400' },
  };
  return configs[status] ?? configs.pending;
}

export function matchStatusConfig(status: MatchStatus) {
  const configs: Record<MatchStatus, { label: string; color: string }> = {
    scheduled: { label: 'Scheduled', color: 'bg-blue-900/50 text-blue-300' },
    awaiting_players: { label: 'Awaiting Players', color: 'bg-amber-900/50 text-amber-300' },
    in_progress: { label: 'In Progress', color: 'bg-orange-900/50 text-orange-300' },
    awaiting_result: { label: 'Awaiting Result', color: 'bg-purple-900/50 text-purple-300' },
    completed: { label: 'Completed', color: 'bg-emerald-900/50 text-emerald-300' },
  };
  return configs[status] ?? configs.scheduled;
}

export function formatLabel(format: string): string {
  return format
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

export function isRegistrationOpen(
  status: TournamentStatus,
  regOpensAt: string | null,
  regClosesAt: string | null,
): boolean {
  if (status !== 'registration_open') return false;
  const now = new Date();
  if (regOpensAt && new Date(regOpensAt) > now) return false;
  if (regClosesAt && new Date(regClosesAt) < now) return false;
  return true;
}

export function getInitials(name: string | null): string {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return name.slice(0, 2).toUpperCase();
}
