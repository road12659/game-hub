export type UserRole = 'player' | 'organizer' | 'admin';

export type TournamentStatus =
  | 'draft'
  | 'upcoming'
  | 'registration_open'
  | 'ongoing'
  | 'completed'
  | 'cancelled';

export type TournamentFormat =
  | 'single_elimination'
  | 'double_elimination'
  | 'round_robin';

export type RegistrationStatus =
  | 'pending'
  | 'approved'
  | 'rejected'
  | 'withdrawn';

export type MatchStatus =
  | 'scheduled'
  | 'awaiting_players'
  | 'in_progress'
  | 'awaiting_result'
  | 'completed';

export type VerificationStatus =
  | 'pending'
  | 'confirmed'
  | 'disputed'
  | 'approved'
  | 'rejected';

export interface Game {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  logo_url: string | null;
  color: string;
  is_active: boolean;
  sort_order: number;
  created_at: string;
}

export interface Profile {
  id: string;
  email: string;
  role: UserRole;
  display_name: string | null;
  username: string | null;
  bio: string | null;
  country: string | null;
  avatar_url: string | null;
  preferred_game_id: string | null;
  efootball_gamer_tag: string | null;
  efootball_id: string | null;
  codm_username: string | null;
  codm_player_id: string | null;
  fcmobile_username: string | null;
  fcmobile_player_id: string | null;
  platform: string | null;
  phone: string | null;
  created_at: string;
  updated_at: string;
}

export interface PublicProfile {
  id: string;
  display_name: string | null;
  username: string | null;
  bio: string | null;
  country: string | null;
  avatar_url: string | null;
  preferred_game_id: string | null;
  efootball_gamer_tag: string | null;
  efootball_id: string | null;
  codm_username: string | null;
  codm_player_id: string | null;
  fcmobile_username: string | null;
  fcmobile_player_id: string | null;
  platform: string | null;
  created_at: string;
}

export interface Tournament {
  id: string;
  organizer_id: string;
  game_id: string;
  title: string;
  description: string | null;
  banner_url: string | null;
  format: TournamentFormat;
  status: TournamentStatus;
  max_participants: number;
  entry_fee: number;
  prize_info: string | null;
  rules: string | null;
  requirements: string | null;
  reg_opens_at: string | null;
  reg_closes_at: string | null;
  starts_at: string | null;
  is_published: boolean;
  created_at: string;
  updated_at: string;
  game?: Game;
  organizer?: Pick<Profile, 'id' | 'display_name' | 'username'>;
}

export interface TournamentRegistration {
  id: string;
  tournament_id: string;
  player_id: string;
  display_name: string;
  gamer_tag: string;
  game_specific_id: string | null;
  contact_number: string;
  status: RegistrationStatus;
  registered_at: string;
  reviewed_at: string | null;
  reviewed_by: string | null;
  player?: PublicProfile;
}

export interface Match {
  id: string;
  tournament_id: string;
  round: number;
  player_a_id: string | null;
  player_b_id: string | null;
  scheduled_at: string | null;
  status: MatchStatus;
  instructions: string | null;
  created_at: string;
  updated_at: string;
  player_a?: PublicProfile | null;
  player_b?: PublicProfile | null;
  result?: MatchResult | null;
}

export interface MatchResult {
  id: string;
  match_id: string;
  player_a_score: number | null;
  player_b_score: number | null;
  winner_id: string | null;
  submitted_by: string | null;
  submitted_at: string;
  verified_at: string | null;
  verified_by: string | null;
  verification_status: VerificationStatus;
}

export interface Notification {
  id: string;
  user_id: string;
  type: string;
  title: string;
  message: string;
  data: Record<string, unknown> | null;
  is_read: boolean;
  created_at: string;
}

export interface TournamentStats {
  tournament_id: string;
  max_participants: number;
  registered_count: number;
  approved_count: number;
}

export interface TournamentWithStats extends Tournament {
  stats?: TournamentStats;
}
