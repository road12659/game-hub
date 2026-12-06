import { Loader2 } from 'lucide-react';

export default function LoadingSpinner({ label }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 gap-3">
      <Loader2 className="w-8 h-8 text-neon-500 animate-spin" />
      {label && <p className="text-sm text-gray-400">{label}</p>}
    </div>
  );
}
