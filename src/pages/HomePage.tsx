import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Trophy, Users, Gamepad2, Calendar, ArrowRight, Zap, ShieldCheck, Swords, ChevronRight } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import type { Game, TournamentWithStats } from '@/types';
import TournamentCard from '@/components/TournamentCard';
import LoadingSpinner from '@/components/LoadingSpinner';

export default function HomePage() {
  const [games, setGames] = useState<Game[]>([]);
  const [featuredTournaments, setFeaturedTournaments] = useState<TournamentWithStats[]>([]);
  const [stats, setStats] = useState({ totalPlayers: 0, totalTournaments: 0, activeTournaments: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      const [gamesRes, tournamentsRes, statsRes] = await Promise.all([
        supabase.from('games').select('*').eq('is_active', true).order('sort_order'),
        supabase
          .from('tournaments')
          .select('*, game:games(*)')
          .eq('is_published', true)
          .in('status', ['registration_open', 'upcoming', 'ongoing'])
          .order('starts_at', { ascending: true })
          .limit(6),
        Promise.all([
          supabase.from('public_profiles').select('id', { count: 'exact', head: true }),
          supabase.from('tournaments').select('id', { count: 'exact', head: true }).eq('is_published', true),
          supabase.from('tournaments').select('id', { count: 'exact', head: true }).eq('is_published', true).in('status', ['ongoing', 'registration_open']),
        ]),
      ]);

      setGames(gamesRes.data as Game[] ?? []);
      const tournaments = (tournamentsRes.data as TournamentWithStats[]) ?? [];
      setFeaturedTournaments(tournaments);

      const [playersCount, tournamentsCount, activeCount] = await Promise.all(statsRes);
      setStats({
        totalPlayers: playersCount.count ?? 0,
        totalTournaments: tournamentsCount.count ?? 0,
        activeTournaments: activeCount.count ?? 0,
      });

      setLoading(false);
    };
    fetchData();
  }, []);

  const howItWorks = [
    { icon: <Users className="w-6 h-6" />, title: 'Register', desc: 'Create your Gaming Arena account and set up your gaming profile with your gamer tags.' },
    { icon: <Trophy className="w-6 h-6" />, title: 'Join Tournaments', desc: 'Browse available competitions and register for tournaments matching your game.' },
    { icon: <Swords className="w-6 h-6" />, title: 'Compete', desc: 'Get matched with opponents, play through the game\'s multiplayer, and report your results.' },
    { icon: <ShieldCheck className="w-6 h-6" />, title: 'Track Progress', desc: 'View your match history, track your stats, and build your competitive reputation.' },
  ];

  return (
    <div className="animate-fade-in">
      {/* Hero Section */}
      <section className="relative overflow-hidden">
        {/* Background effects */}
        <div className="absolute inset-0 bg-gradient-to-b from-arena-900 via-arena-950 to-arena-950" />
        <div className="absolute inset-0 opacity-30" style={{
          backgroundImage: 'radial-gradient(circle at 20% 30%, rgba(34, 211, 238, 0.15) 0%, transparent 50%), radial-gradient(circle at 80% 70%, rgba(139, 92, 246, 0.12) 0%, transparent 50%)'
        }} />
        <div className="absolute inset-0" style={{
          backgroundImage: 'linear-gradient(rgba(42, 58, 92, 0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(42, 58, 92, 0.05) 1px, transparent 1px)',
          backgroundSize: '50px 50px'
        }} />

        <div className="relative container-page section-padding py-20 sm:py-28 lg:py-32">
          <div className="max-w-3xl mx-auto text-center">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-arena-800/80 border border-arena-700 mb-6 animate-slide-up">
              <Zap className="w-3.5 h-3.5 text-neon-400" />
              <span className="text-xs font-medium text-gray-300">Ghana's Competitive Gaming Platform</span>
            </div>

            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold text-white leading-tight mb-6 animate-slide-up">
              Step Into the
              <span className="block text-gradient">Gaming Arena</span>
            </h1>

            <p className="text-base sm:text-lg text-gray-400 leading-relaxed max-w-2xl mx-auto mb-8 animate-slide-up">
              Discover tournaments, compete with the best, and build your competitive legacy.
              eFootball, FC Mobile and Call of Duty Mobile competitions for Ghanaian gamers.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 animate-slide-up">
              <Link to="/tournaments" className="btn-primary w-full sm:w-auto">
                <Trophy className="w-4 h-4" /> Explore Tournaments
              </Link>
              <Link to="/signup" className="btn-secondary w-full sm:w-auto">
                Join the Arena <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-3 gap-4 max-w-2xl mx-auto mt-16">
            {[
              { value: stats.totalPlayers, label: 'Registered Players' },
              { value: stats.totalTournaments, label: 'Tournaments Hosted' },
              { value: stats.activeTournaments, label: 'Active Now' },
            ].map((stat, i) => (
              <div key={i} className="text-center">
                <p className="font-display text-2xl sm:text-3xl font-bold text-white">{stat.value}</p>
                <p className="text-xs text-gray-500 mt-1">{stat.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Supported Games */}
      <section className="container-page section-padding py-16">
        <div className="text-center mb-10">
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-white mb-2">Supported Games</h2>
          <p className="text-gray-400 text-sm">Compete in the games you love</p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 max-w-3xl mx-auto">
          {games.map((game) => (
            <Link
              key={game.id}
              to={`/tournaments?game=${game.slug}`}
              className="card group p-6 flex items-center gap-4"
            >
              <div
                className="w-16 h-16 rounded-xl flex items-center justify-center flex-shrink-0"
                style={{ background: `${game.color}22` }}
              >
                <Gamepad2 className="w-8 h-8" style={{ color: game.color }} />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="font-display text-lg font-semibold text-white group-hover:text-neon-400 transition-colors">
                  {game.name}
                </h3>
                <p className="text-sm text-gray-500 line-clamp-2 mt-0.5">{game.description}</p>
              </div>
              <ChevronRight className="w-5 h-5 text-gray-600 group-hover:text-neon-400 transition-colors flex-shrink-0" />
            </Link>
          ))}
        </div>
      </section>

      {/* Featured Tournaments */}
      <section className="container-page section-padding py-16">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">Featured Tournaments</h2>
            <p className="text-gray-400 text-sm mt-1">Upcoming and active competitions</p>
          </div>
          <Link to="/tournaments" className="btn-ghost hidden sm:flex">
            View All <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {loading ? (
          <LoadingSpinner label="Loading tournaments..." />
        ) : featuredTournaments.length === 0 ? (
          <div className="card p-12 text-center">
            <Trophy className="w-12 h-12 text-gray-600 mx-auto mb-3" />
            <h3 className="text-lg font-semibold text-white mb-1">No Active Tournaments</h3>
            <p className="text-sm text-gray-500">Check back soon for new competitions.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {featuredTournaments.map((t) => (
              <TournamentCard key={t.id} tournament={t} />
            ))}
          </div>
        )}

        <div className="text-center mt-8 sm:hidden">
          <Link to="/tournaments" className="btn-secondary">
            View All Tournaments <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </section>

      {/* How It Works */}
      <section className="bg-arena-900/50 border-y border-arena-800">
        <div className="container-page section-padding py-16">
          <div className="text-center mb-10">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white mb-2">How It Works</h2>
            <p className="text-gray-400 text-sm">From sign-up to champion in four steps</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {howItWorks.map((step, i) => (
              <div key={i} className="relative card p-6">
                <div className="absolute top-4 right-4 font-display text-4xl font-bold text-arena-700/50">
                  {i + 1}
                </div>
                <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-neon-500/20 to-electric-600/20 flex items-center justify-center text-neon-400 mb-4">
                  {step.icon}
                </div>
                <h3 className="font-display text-base font-semibold text-white mb-2">{step.title}</h3>
                <p className="text-sm text-gray-500 leading-relaxed">{step.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="container-page section-padding py-16">
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-arena-850 to-arena-900 border border-arena-700 p-8 sm:p-12 text-center">
          <div className="absolute inset-0 opacity-20" style={{
            backgroundImage: 'radial-gradient(circle at 50% 50%, rgba(34, 211, 238, 0.3) 0%, transparent 70%)'
          }} />
          <div className="relative">
            <Calendar className="w-10 h-10 text-neon-400 mx-auto mb-4" />
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white mb-3">
              Ready to Compete?
            </h2>
            <p className="text-gray-400 text-sm max-w-lg mx-auto mb-6">
              Join Gaming Arena today and start your competitive journey. It's free to create an account.
            </p>
            <Link to="/signup" className="btn-primary">
              Create Your Account <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
