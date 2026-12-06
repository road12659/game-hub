import { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  User, Gamepad2, Mail, Phone, MapPin, Save, AlertCircle,
  CheckCircle2, Shield, Calendar, Trophy
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import type { Game, PublicProfile } from '@/types';
import { getInitials, formatDate } from '@/lib/utils';
import LoadingSpinner from '@/components/LoadingSpinner';
import EmptyState from '@/components/EmptyState';

export default function ProfilePage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user, profile, refreshProfile } = useAuth();
  const isOwnProfile = !id || id === user?.id;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [games, setGames] = useState<Game[]>([]);
  const [publicProfile, setPublicProfile] = useState<PublicProfile | null>(null);
  const [regCount, setRegCount] = useState(0);

  const [formData, setFormData] = useState({
    display_name: '',
    username: '',
    bio: '',
    country: 'Ghana',
    avatar_url: '',
    preferred_game_id: '',
    efootball_gamer_tag: '',
    efootball_id: '',
    codm_username: '',
    codm_player_id: '',
    fcmobile_username: '',
    fcmobile_player_id: '',
    platform: '',
    phone: '',
  });

  useEffect(() => {
    const fetchGames = async () => {
      const { data } = await supabase.from('games').select('*').eq('is_active', true).order('sort_order');
      setGames((data as Game[]) ?? []);
    };
    fetchGames();
  }, []);

  const fetchOwnProfile = useCallback(async () => {
    if (!profile) return;
    setFormData({
      display_name: profile.display_name ?? '',
      username: profile.username ?? '',
      bio: profile.bio ?? '',
      country: profile.country ?? 'Ghana',
      avatar_url: profile.avatar_url ?? '',
      preferred_game_id: profile.preferred_game_id ?? '',
      efootball_gamer_tag: profile.efootball_gamer_tag ?? '',
      efootball_id: profile.efootball_id ?? '',
      codm_username: profile.codm_username ?? '',
      codm_player_id: profile.codm_player_id ?? '',
      fcmobile_username: profile.fcmobile_username ?? '',
      fcmobile_player_id: profile.fcmobile_player_id ?? '',
      platform: profile.platform ?? '',
      phone: profile.phone ?? '',
    });
    setLoading(false);
  }, [profile]);

  const fetchPublicProfile = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    const { data } = await supabase
      .from('public_profiles')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    setPublicProfile(data as PublicProfile | null);

    const { count } = await supabase
      .from('tournament_registrations')
      .select('id', { count: 'exact', head: true })
      .eq('player_id', id)
      .in('status', ['approved', 'pending']);
    setRegCount(count ?? 0);
    setLoading(false);
  }, [id]);

  useEffect(() => {
    if (isOwnProfile) {
      fetchOwnProfile();
    } else {
      fetchPublicProfile();
    }
  }, [isOwnProfile, fetchOwnProfile, fetchPublicProfile]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setError(null);
    setSuccess(false);
    setSaving(true);

    const updates: Record<string, string | null> = {
      display_name: formData.display_name.trim() || null,
      username: formData.username.trim() || null,
      bio: formData.bio.trim() || null,
      country: formData.country.trim() || null,
      avatar_url: formData.avatar_url.trim() || null,
      preferred_game_id: formData.preferred_game_id || null,
      efootball_gamer_tag: formData.efootball_gamer_tag.trim() || null,
      efootball_id: formData.efootball_id.trim() || null,
      codm_username: formData.codm_username.trim() || null,
      codm_player_id: formData.codm_player_id.trim() || null,
      fcmobile_username: formData.fcmobile_username.trim() || null,
      fcmobile_player_id: formData.fcmobile_player_id.trim() || null,
      platform: formData.platform.trim() || null,
      phone: formData.phone.trim() || null,
    };

    const { error: updateError } = await supabase
      .from('profiles')
      .update(updates)
      .eq('id', user.id);

    if (updateError) {
      if (updateError.code === '23505') {
        setError('That username is already taken.');
      } else {
        setError(updateError.message);
      }
      setSaving(false);
      return;
    }

    await refreshProfile();
    setSuccess(true);
    setSaving(false);
    setTimeout(() => setSuccess(false), 3000);
  };

  if (loading) {
    return (
      <div className="container-page section-padding py-12">
        <LoadingSpinner label="Loading profile..." />
      </div>
    );
  }

  // Public profile view
  if (!isOwnProfile) {
    if (!publicProfile) {
      return (
        <div className="container-page section-padding py-20">
          <EmptyState
            icon={<User className="w-8 h-8" />}
            title="Profile Not Found"
            description="This player profile doesn't exist or is not publicly visible."
          />
        </div>
      );
    }

    const preferredGame = games.find((g) => g.id === publicProfile.preferred_game_id);

    return (
      <div className="animate-fade-in">
        <div className="bg-arena-900/50 border-b border-arena-800">
          <div className="container-page section-padding py-8">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-xl bg-gradient-to-br from-neon-500 to-electric-600 flex items-center justify-center text-arena-950 text-2xl font-bold flex-shrink-0">
                {getInitials(publicProfile.display_name)}
              </div>
              <div className="min-w-0">
                <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
                  {publicProfile.display_name ?? 'Anonymous Player'}
                </h1>
                {publicProfile.username && (
                  <p className="text-gray-400 text-sm">@{publicProfile.username}</p>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="container-page section-padding py-8 max-w-3xl">
          <div className="card p-6 space-y-4">
            {publicProfile.bio && (
              <div>
                <h3 className="text-xs text-gray-500 uppercase tracking-wide mb-1.5">Bio</h3>
                <p className="text-sm text-gray-300 leading-relaxed">{publicProfile.bio}</p>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              {publicProfile.country && (
                <div className="flex items-center gap-2 text-sm">
                  <MapPin className="w-4 h-4 text-gray-500" />
                  <span className="text-gray-300">{publicProfile.country}</span>
                </div>
              )}
              {preferredGame && (
                <div className="flex items-center gap-2 text-sm">
                  <Gamepad2 className="w-4 h-4" style={{ color: preferredGame.color }} />
                  <span className="text-gray-300">{preferredGame.name}</span>
                </div>
              )}
              {publicProfile.platform && (
                <div className="flex items-center gap-2 text-sm">
                  <Shield className="w-4 h-4 text-gray-500" />
                  <span className="text-gray-300">{publicProfile.platform}</span>
                </div>
              )}
              <div className="flex items-center gap-2 text-sm">
                <Calendar className="w-4 h-4 text-gray-500" />
                <span className="text-gray-300">Joined {formatDate(publicProfile.created_at)}</span>
              </div>
            </div>

            {/* Game IDs */}
            {(publicProfile.efootball_gamer_tag || publicProfile.codm_username || publicProfile.fcmobile_username) && (
              <div className="pt-4 border-t border-arena-800">
                <h3 className="text-xs text-gray-500 uppercase tracking-wide mb-3">Gaming IDs</h3>
                <div className="space-y-2">
                  {publicProfile.efootball_gamer_tag && (
                    <div className="flex items-center gap-2 text-sm">
                      <Gamepad2 className="w-4 h-4 text-emerald-400" />
                      <span className="text-gray-500">eFootball:</span>
                      <span className="text-gray-200">{publicProfile.efootball_gamer_tag}</span>
                      {publicProfile.efootball_id && (
                        <span className="text-xs text-gray-500">({publicProfile.efootball_id})</span>
                      )}
                    </div>
                  )}
                  {publicProfile.codm_username && (
                    <div className="flex items-center gap-2 text-sm">
                      <Gamepad2 className="w-4 h-4 text-flame-400" />
                      <span className="text-gray-500">CODM:</span>
                      <span className="text-gray-200">{publicProfile.codm_username}</span>
                      {publicProfile.codm_player_id && (
                        <span className="text-xs text-gray-500">({publicProfile.codm_player_id})</span>
                      )}
                    </div>
                  )}
                  {publicProfile.fcmobile_username && (
                    <div className="flex items-center gap-2 text-sm">
                      <Gamepad2 className="w-4 h-4 text-blue-400" />
                      <span className="text-gray-500">FC Mobile:</span>
                      <span className="text-gray-200">{publicProfile.fcmobile_username}</span>
                      {publicProfile.fcmobile_player_id && (
                        <span className="text-xs text-gray-500">({publicProfile.fcmobile_player_id})</span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}

            <div className="pt-4 border-t border-arena-800 flex items-center gap-2 text-sm">
              <Trophy className="w-4 h-4 text-neon-400" />
              <span className="text-gray-300">{regCount} tournament registration{regCount !== 1 ? 's' : ''}</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Own profile edit
  return (
    <div className="animate-fade-in">
      <div className="bg-arena-900/50 border-b border-arena-800">
        <div className="container-page section-padding py-8">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">My Profile</h1>
          <p className="text-gray-400 text-sm mt-1">Manage your gaming profile and account details</p>
        </div>
      </div>

      <div className="container-page section-padding py-8 max-w-2xl">
        <form onSubmit={handleSave} className="space-y-6">
          {error && (
            <div className="flex items-start gap-2 p-3 rounded-lg bg-red-900/30 border border-red-800/50 text-sm text-red-300">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
              {error}
            </div>
          )}
          {success && (
            <div className="flex items-start gap-2 p-3 rounded-lg bg-emerald-900/30 border border-emerald-800/50 text-sm text-emerald-300">
              <CheckCircle2 className="w-4 h-4 flex-shrink-0 mt-0.5" />
              Profile saved successfully.
            </div>
          )}

          {/* Basic info */}
          <div className="card p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold text-white flex items-center gap-2">
              <User className="w-5 h-5 text-neon-400" /> Basic Information
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="label">Display Name</label>
                <input
                  type="text"
                  className="input"
                  value={formData.display_name}
                  onChange={(e) => setFormData({ ...formData, display_name: e.target.value })}
                  placeholder="Your display name"
                />
              </div>
              <div>
                <label className="label">Username</label>
                <input
                  type="text"
                  className="input"
                  value={formData.username}
                  onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                  placeholder="unique username"
                />
              </div>
            </div>

            <div>
              <label className="label">Bio</label>
              <textarea
                className="input min-h-[80px] resize-y"
                value={formData.bio}
                onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
                placeholder="Tell other gamers about yourself..."
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="label">Country</label>
                <input
                  type="text"
                  className="input"
                  value={formData.country}
                  onChange={(e) => setFormData({ ...formData, country: e.target.value })}
                  placeholder="Ghana"
                />
              </div>
              <div>
                <label className="label">Platform</label>
                <input
                  type="text"
                  className="input"
                  value={formData.platform}
                  onChange={(e) => setFormData({ ...formData, platform: e.target.value })}
                  placeholder="e.g. Mobile, PS5, PC"
                />
              </div>
            </div>

            <div>
              <label className="label">Avatar URL</label>
              <input
                type="url"
                className="input"
                value={formData.avatar_url}
                onChange={(e) => setFormData({ ...formData, avatar_url: e.target.value })}
                placeholder="https://..."
              />
            </div>
          </div>

          {/* Gaming IDs */}
          <div className="card p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold text-white flex items-center gap-2">
              <Gamepad2 className="w-5 h-5 text-neon-400" /> Gaming IDs
            </h2>

            <div>
              <label className="label">Preferred Game</label>
              <select
                className="input"
                value={formData.preferred_game_id}
                onChange={(e) => setFormData({ ...formData, preferred_game_id: e.target.value })}
              >
                <option value="">No preference</option>
                {games.map((g) => (
                  <option key={g.id} value={g.id}>{g.name}</option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="label">eFootball Gamer Tag</label>
                <input
                  type="text"
                  className="input"
                  value={formData.efootball_gamer_tag}
                  onChange={(e) => setFormData({ ...formData, efootball_gamer_tag: e.target.value })}
                  placeholder="Your eFootball in-game name"
                />
              </div>
              <div>
                <label className="label">eFootball ID</label>
                <input
                  type="text"
                  className="input"
                  value={formData.efootball_id}
                  onChange={(e) => setFormData({ ...formData, efootball_id: e.target.value })}
                  placeholder="Your eFootball ID number"
                />
              </div>
              <div>
                <label className="label">CODM Username</label>
                <input
                  type="text"
                  className="input"
                  value={formData.codm_username}
                  onChange={(e) => setFormData({ ...formData, codm_username: e.target.value })}
                  placeholder="Your CODM in-game name"
                />
              </div>
              <div>
                <label className="label">CODM Player ID</label>
                <input
                  type="text"
                  className="input"
                  value={formData.codm_player_id}
                  onChange={(e) => setFormData({ ...formData, codm_player_id: e.target.value })}
                  placeholder="Your CODM Player ID"
                />
              </div>
              <div>
                <label className="label">FC Mobile Username</label>
                <input
                  type="text"
                  className="input"
                  value={formData.fcmobile_username}
                  onChange={(e) => setFormData({ ...formData, fcmobile_username: e.target.value })}
                  placeholder="Your FC Mobile in-game name"
                />
              </div>
              <div>
                <label className="label">FC Mobile Player ID</label>
                <input
                  type="text"
                  className="input"
                  value={formData.fcmobile_player_id}
                  onChange={(e) => setFormData({ ...formData, fcmobile_player_id: e.target.value })}
                  placeholder="Your FC Mobile player ID"
                />
              </div>
            </div>
          </div>

          {/* Private contact */}
          <div className="card p-6 space-y-4">
            <h2 className="font-display text-lg font-semibold text-white flex items-center gap-2">
              <Phone className="w-5 h-5 text-neon-400" /> Private Contact
            </h2>
            <p className="text-xs text-gray-500 flex items-start gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
              Your contact number is private and only visible to tournament organizers for match coordination.
            </p>
            <div>
              <label className="label">Contact Number</label>
              <input
                type="tel"
                className="input"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                placeholder="e.g. +233 24 123 4567"
              />
            </div>
          </div>

          {/* Email (read-only) */}
          <div className="card p-6">
            <h2 className="font-display text-lg font-semibold text-white flex items-center gap-2 mb-4">
              <Mail className="w-5 h-5 text-neon-400" /> Account
            </h2>
            <div>
              <label className="label">Email</label>
              <input type="email" className="input opacity-60" value={profile?.email ?? ''} disabled />
            </div>
          </div>

          <div className="flex gap-3">
            <button type="button" onClick={() => navigate('/dashboard')} className="btn-secondary flex-1">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary flex-1">
              <Save className="w-4 h-4" /> {saving ? 'Saving...' : 'Save Profile'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
