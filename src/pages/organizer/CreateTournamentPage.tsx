import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Save, AlertCircle, Trophy, Calendar, Users, DollarSign } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import type { Game, TournamentFormat, TournamentStatus } from '@/types';
import LoadingSpinner from '@/components/LoadingSpinner';

export default function CreateTournamentPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [games, setGames] = useState<Game[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    title: '',
    game_id: '',
    description: '',
    format: 'single_elimination' as TournamentFormat,
    status: 'draft' as TournamentStatus,
    max_participants: 16,
    entry_fee: 0,
    prize_info: '',
    rules: '',
    requirements: '',
    banner_url: '',
    reg_opens_at: '',
    reg_closes_at: '',
    starts_at: '',
    is_published: false,
  });

  useEffect(() => {
    const fetchGames = async () => {
      const { data } = await supabase.from('games').select('*').eq('is_active', true).order('sort_order');
      setGames((data as Game[]) ?? []);
      if (data && data.length > 0) {
        setFormData((prev) => ({ ...prev, game_id: data[0].id }));
      }
      setLoading(false);
    };
    fetchGames();
  }, []);

  const handleInputChange = (field: string, value: string | number | boolean) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const toISO = (localDateTime: string): string | null => {
    if (!localDateTime) return null;
    return new Date(localDateTime).toISOString();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setError(null);

    if (!formData.title.trim()) {
      setError('Tournament title is required.');
      return;
    }
    if (!formData.game_id) {
      setError('Please select a game.');
      return;
    }
    if (formData.max_participants < 2) {
      setError('Tournament must allow at least 2 participants.');
      return;
    }

    setSaving(true);

    const { data, error: insertError } = await supabase
      .from('tournaments')
      .insert({
        organizer_id: user.id,
        game_id: formData.game_id,
        title: formData.title.trim(),
        description: formData.description.trim() || null,
        banner_url: formData.banner_url.trim() || null,
        format: formData.format,
        status: formData.status,
        max_participants: formData.max_participants,
        entry_fee: formData.entry_fee,
        prize_info: formData.prize_info.trim() || null,
        rules: formData.rules.trim() || null,
        requirements: formData.requirements.trim() || null,
        reg_opens_at: toISO(formData.reg_opens_at),
        reg_closes_at: toISO(formData.reg_closes_at),
        starts_at: toISO(formData.starts_at),
        is_published: formData.is_published,
      })
      .select('id')
      .single();

    if (insertError) {
      setError(insertError.message);
      setSaving(false);
      return;
    }

    navigate(`/organizer/tournaments/${data.id}`);
  };

  if (loading) {
    return (
      <div className="container-page section-padding py-12">
        <LoadingSpinner label="Loading..." />
      </div>
    );
  }

  const inputClass = 'input';
  const labelClass = 'label';

  return (
    <div className="animate-fade-in">
      <div className="bg-arena-900/50 border-b border-arena-800">
        <div className="container-page section-padding py-8">
          <button onClick={() => navigate('/organizer')} className="inline-flex items-center gap-1.5 text-sm text-gray-400 hover:text-white mb-3 transition-colors">
            <ArrowLeft className="w-4 h-4" /> Dashboard
          </button>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">Create Tournament</h1>
          <p className="text-gray-400 text-sm mt-1">Set up a new competition for players to join</p>
        </div>
      </div>

      <div className="container-page section-padding py-8 max-w-3xl">
        <form onSubmit={handleSubmit} className="space-y-6">
          {error && (
            <div className="flex items-start gap-2 p-3 rounded-lg bg-red-900/30 border border-red-800/50 text-sm text-red-300">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              {error}
            </div>
          )}

          {/* Basic info */}
          <div className="card p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold text-white flex items-center gap-2">
              <Trophy className="w-5 h-5 text-neon-400" /> Basic Information
            </h2>

            <div>
              <label className={labelClass}>Tournament Title <span className="text-red-400">*</span></label>
              <input
                type="text"
                className={inputClass}
                value={formData.title}
                onChange={(e) => handleInputChange('title', e.target.value)}
                placeholder="e.g. Accra eFootball Championship"
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>Game <span className="text-red-400">*</span></label>
                <select className={inputClass} value={formData.game_id} onChange={(e) => handleInputChange('game_id', e.target.value)} required>
                  {games.map((g) => (
                    <option key={g.id} value={g.id}>{g.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelClass}>Format</label>
                <select className={inputClass} value={formData.format} onChange={(e) => handleInputChange('format', e.target.value)}>
                  <option value="single_elimination">Single Elimination</option>
                  <option value="double_elimination">Double Elimination</option>
                  <option value="round_robin">Round Robin</option>
                </select>
              </div>
            </div>

            <div>
              <label className={labelClass}>Description</label>
              <textarea
                className={`${inputClass} min-h-[80px] resize-y`}
                value={formData.description}
                onChange={(e) => handleInputChange('description', e.target.value)}
                placeholder="Describe the tournament..."
              />
            </div>

            <div>
              <label className={labelClass}>Banner Image URL</label>
              <input
                type="url"
                className={inputClass}
                value={formData.banner_url}
                onChange={(e) => handleInputChange('banner_url', e.target.value)}
                placeholder="https://..."
              />
            </div>
          </div>

          {/* Schedule & capacity */}
          <div className="card p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold text-white flex items-center gap-2">
              <Calendar className="w-5 h-5 text-neon-400" /> Schedule & Capacity
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>Registration Opens</label>
                <input
                  type="datetime-local"
                  className={inputClass}
                  value={formData.reg_opens_at}
                  onChange={(e) => handleInputChange('reg_opens_at', e.target.value)}
                />
              </div>
              <div>
                <label className={labelClass}>Registration Closes</label>
                <input
                  type="datetime-local"
                  className={inputClass}
                  value={formData.reg_closes_at}
                  onChange={(e) => handleInputChange('reg_closes_at', e.target.value)}
                />
              </div>
              <div>
                <label className={labelClass}>Tournament Start</label>
                <input
                  type="datetime-local"
                  className={inputClass}
                  value={formData.starts_at}
                  onChange={(e) => handleInputChange('starts_at', e.target.value)}
                />
              </div>
              <div>
                <label className={labelClass}>Max Participants</label>
                <input
                  type="number"
                  min={2}
                  className={inputClass}
                  value={formData.max_participants}
                  onChange={(e) => handleInputChange('max_participants', parseInt(e.target.value) || 2)}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>Entry Fee (GHS)</label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  className={inputClass}
                  value={formData.entry_fee}
                  onChange={(e) => handleInputChange('entry_fee', parseFloat(e.target.value) || 0)}
                />
                <p className="text-xs text-gray-500 mt-1.5 flex items-center gap-1.5">
                  <DollarSign className="w-3 h-3" /> Set to 0 for free entry
                </p>
              </div>
              <div>
                <label className={labelClass}>Status</label>
                <select className={inputClass} value={formData.status} onChange={(e) => handleInputChange('status', e.target.value)}>
                  <option value="draft">Draft</option>
                  <option value="upcoming">Upcoming</option>
                  <option value="registration_open">Registration Open</option>
                  <option value="ongoing">Ongoing</option>
                  <option value="completed">Completed</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>
            </div>

            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={formData.is_published}
                onChange={(e) => handleInputChange('is_published', e.target.checked)}
                className="w-4 h-4 rounded border-arena-600 bg-arena-850 text-neon-500 focus:ring-neon-500"
              />
              <div>
                <span className="text-sm font-medium text-gray-200">Publish tournament</span>
                <p className="text-xs text-gray-500">Published tournaments are visible to players. Unpublished ones are only visible to you.</p>
              </div>
            </label>
          </div>

          {/* Details */}
          <div className="card p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold text-white flex items-center gap-2">
              <Users className="w-5 h-5 text-neon-400" /> Tournament Details
            </h2>

            <div>
              <label className={labelClass}>Prize Information</label>
              <textarea
                className={`${inputClass} min-h-[60px] resize-y`}
                value={formData.prize_info}
                onChange={(e) => handleInputChange('prize_info', e.target.value)}
                placeholder="Describe prizes, e.g. 1st: GHS 500, 2nd: GHS 200..."
              />
            </div>

            <div>
              <label className={labelClass}>Rules & Regulations</label>
              <textarea
                className={`${inputClass} min-h-[100px] resize-y`}
                value={formData.rules}
                onChange={(e) => handleInputChange('rules', e.target.value)}
                placeholder="Match rules, fair play guidelines, disqualification conditions..."
              />
            </div>

            <div>
              <label className={labelClass}>Entry Requirements</label>
              <textarea
                className={`${inputClass} min-h-[80px] resize-y`}
                value={formData.requirements}
                onChange={(e) => handleInputChange('requirements', e.target.value)}
                placeholder="What players need to join, e.g. stable internet, specific rank level..."
              />
            </div>
          </div>

          <div className="flex gap-3">
            <button type="button" onClick={() => navigate('/organizer')} className="btn-secondary flex-1">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary flex-1">
              <Save className="w-4 h-4" /> {saving ? 'Creating...' : 'Create Tournament'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
