import { useState } from 'react';
import { X, Trophy, AlertCircle, CheckCircle2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import type { Tournament, Game } from '@/types';
import { formatCurrency, formatDate } from '@/lib/utils';

interface RegistrationModalProps {
  tournament: Tournament;
  game: Game;
  onClose: () => void;
  onRegistered: () => void;
}

export default function RegistrationModal({ tournament, game, onClose, onRegistered }: RegistrationModalProps) {
  const { user, profile } = useAuth();
  const [formData, setFormData] = useState({
    display_name: profile?.display_name ?? '',
    gamer_tag: '',
    game_specific_id: '',
    contact_number: profile?.phone ?? '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  // Determine which fields are relevant for the game
  const gameFieldText: Record<string, { tag: string; id: string; tagHint: string; idHint: string }> = {
    efootball: { tag: 'eFootball Gamer Tag', id: 'eFootball ID', tagHint: 'Your eFootball in-game name', idHint: 'Your eFootball ID number' },
    codm: { tag: 'CODM Username', id: 'CODM Player ID', tagHint: 'Your CODM in-game name', idHint: 'Your CODM Player ID' },
    fcmobile: { tag: 'FC Mobile Username', id: 'FC Mobile Player ID', tagHint: 'Your FC Mobile in-game name', idHint: 'Your FC Mobile player ID' },
  };
  const fieldText = gameFieldText[game.slug] ?? {
    tag: `${game.name} In-Game Name`,
    id: `${game.name} Player ID`,
    tagHint: `Your ${game.name} in-game name`,
    idHint: `Your ${game.name} player ID`,
  };
  const gamerTagLabel = fieldText.tag;
  const gameIdLabel = fieldText.id;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setError(null);
    setSubmitting(true);

    if (!formData.display_name.trim()) {
      setError('Display name is required.');
      setSubmitting(false);
      return;
    }
    if (!formData.gamer_tag.trim()) {
      setError(`${gamerTagLabel} is required.`);
      setSubmitting(false);
      return;
    }
    if (!formData.contact_number.trim()) {
      setError('Contact number is required for tournament coordination.');
      setSubmitting(false);
      return;
    }

    // Check for existing registration
    const { data: existing } = await supabase
      .from('tournament_registrations')
      .select('id, status')
      .eq('tournament_id', tournament.id)
      .eq('player_id', user.id)
      .maybeSingle();

    if (existing) {
      setError('You are already registered for this tournament.');
      setSubmitting(false);
      return;
    }

    // Check capacity
    const { data: stats } = await supabase
      .from('tournament_stats')
      .select('*')
      .eq('tournament_id', tournament.id)
      .maybeSingle();

    const registeredCount = stats?.registered_count ?? 0;
    if (registeredCount >= tournament.max_participants) {
      setError('This tournament is now full.');
      setSubmitting(false);
      return;
    }

    // Check deadline
    if (tournament.reg_closes_at && new Date(tournament.reg_closes_at) < new Date()) {
      setError('Registration deadline has passed.');
      setSubmitting(false);
      return;
    }

    // Submit registration
    const { error: insertError } = await supabase
      .from('tournament_registrations')
      .insert({
        tournament_id: tournament.id,
        player_id: user.id,
        display_name: formData.display_name.trim(),
        gamer_tag: formData.gamer_tag.trim(),
        game_specific_id: formData.game_specific_id.trim() || null,
        contact_number: formData.contact_number.trim(),
        status: 'pending',
      });

    if (insertError) {
      if (insertError.code === '23505') {
        setError('You are already registered for this tournament.');
      } else {
        setError(insertError.message);
      }
      setSubmitting(false);
      return;
    }

    // Create notification for organizer
    await supabase.from('notifications').insert({
      user_id: tournament.organizer_id,
      type: 'new_registration',
      title: 'New Tournament Registration',
      message: `${formData.display_name} has registered for ${tournament.title}`,
      data: { tournament_id: tournament.id },
    });

    setSuccess(true);
    setSubmitting(false);

    setTimeout(() => {
      onRegistered();
    }, 1800);
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-fade-in" onClick={onClose}>
      <div
        className="bg-arena-900 border border-arena-700 rounded-2xl w-full max-w-md max-h-[90vh] overflow-y-auto animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        {success ? (
          <div className="p-8 text-center">
            <div className="w-16 h-16 rounded-full bg-emerald-900/40 flex items-center justify-center mx-auto mb-4">
              <CheckCircle2 className="w-8 h-8 text-emerald-400" />
            </div>
            <h3 className="font-display text-xl font-bold text-white mb-2">Registration Submitted!</h3>
            <p className="text-sm text-gray-400">
              Your registration for <span className="text-white font-medium">{tournament.title}</span> is pending approval.
              You'll be notified when the organizer reviews it.
            </p>
          </div>
        ) : (
          <>
            {/* Header */}
            <div className="flex items-center justify-between p-5 border-b border-arena-800">
              <div>
                <h3 className="font-display text-lg font-bold text-white">Register for Tournament</h3>
                <p className="text-xs text-gray-500 mt-0.5">{tournament.title}</p>
              </div>
              <button onClick={onClose} className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-arena-800 transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Tournament summary */}
            <div className="px-5 py-3 bg-arena-850 border-b border-arena-800 flex items-center gap-4 text-xs text-gray-400">
              <span className="flex items-center gap-1"><Trophy className="w-3.5 h-3.5" /> {game.name}</span>
              <span className="flex items-center gap-1">{formatCurrency(tournament.entry_fee)}</span>
              <span>{formatDate(tournament.starts_at)}</span>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              {error && (
                <div className="flex items-start gap-2 p-3 rounded-lg bg-red-900/30 border border-red-800/50 text-sm text-red-300">
                  <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                  {error}
                </div>
              )}

              <div>
                <label className="label">Display Name <span className="text-red-400">*</span></label>
                <input
                  type="text"
                  className="input"
                  value={formData.display_name}
                  onChange={(e) => setFormData({ ...formData, display_name: e.target.value })}
                  placeholder="Your display name"
                />
              </div>

              <div>
                <label className="label">{gamerTagLabel} <span className="text-red-400">*</span></label>
                <input
                  type="text"
                  className="input"
                  value={formData.gamer_tag}
                  onChange={(e) => setFormData({ ...formData, gamer_tag: e.target.value })}
                  placeholder={fieldText.tagHint}
                />
              </div>

              <div>
                <label className="label">{gameIdLabel}</label>
                <input
                  type="text"
                  className="input"
                  value={formData.game_specific_id}
                  onChange={(e) => setFormData({ ...formData, game_specific_id: e.target.value })}
                  placeholder={fieldText.idHint}
                />
              </div>

              <div>
                <label className="label">Contact Number <span className="text-red-400">*</span></label>
                <input
                  type="tel"
                  className="input"
                  value={formData.contact_number}
                  onChange={(e) => setFormData({ ...formData, contact_number: e.target.value })}
                  placeholder="e.g. +233 24 123 4567"
                />
                <p className="text-xs text-gray-500 mt-1.5 flex items-start gap-1.5">
                  <AlertCircle className="w-3 h-3 flex-shrink-0 mt-0.5" />
                  Your contact number is private and only visible to tournament organizers for match coordination.
                </p>
              </div>

              <div className="flex gap-3 pt-2">
                <button type="button" onClick={onClose} className="btn-secondary flex-1">Cancel</button>
                <button type="submit" disabled={submitting} className="btn-primary flex-1">
                  {submitting ? 'Submitting...' : 'Submit Registration'}
                </button>
              </div>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
