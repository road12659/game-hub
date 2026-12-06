import type { ReactNode } from 'react';

interface StatusBadgeProps {
  label: string;
  color: string;
  dot?: string;
}

export default function StatusBadge({ label, color, dot }: StatusBadgeProps) {
  return (
    <span className={`badge ${color}`}>
      {dot && <span className={`w-1.5 h-1.5 rounded-full ${dot} ${label === 'Registration Open' ? 'animate-pulse' : ''}`} />}
      {label}
    </span>
  );
}

interface InfoRowProps {
  icon: ReactNode;
  label: string;
  value: ReactNode;
}

export function InfoRow({ icon, label, value }: InfoRowProps) {
  return (
    <div className="flex items-start gap-3 py-2.5">
      <div className="text-gray-500 mt-0.5">{icon}</div>
      <div className="flex-1 min-w-0">
        <p className="text-xs text-gray-500 uppercase tracking-wide">{label}</p>
        <p className="text-sm text-gray-200 font-medium">{value}</p>
      </div>
    </div>
  );
}
