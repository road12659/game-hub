import { Link } from 'react-router-dom';
import { Gamepad2, Mail, Trophy, Users, Github, Twitter } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="bg-arena-950 border-t border-arena-800 mt-12">
      <div className="container-page section-padding py-10">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-8">
          {/* Brand */}
          <div className="space-y-3">
            <Link to="/" className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-neon-500 to-electric-600 flex items-center justify-center">
                <Gamepad2 className="w-4 h-4 text-arena-950" />
              </div>
              <span className="font-display text-lg font-bold text-white">
                Gaming<span className="text-neon-400">Arena</span>
              </span>
            </Link>
            <p className="text-sm text-gray-500 leading-relaxed">
              Competitive esports tournaments for Ghanaian gamers. Compete, connect, and climb the ranks.
            </p>
          </div>

          {/* Tournaments */}
          <div>
            <h4 className="text-sm font-semibold text-white mb-3">Compete</h4>
            <ul className="space-y-2 text-sm text-gray-500">
              <li><Link to="/tournaments" className="hover:text-neon-400 transition-colors">Browse Tournaments</Link></li>
              <li><Link to="/tournaments?game=efootball" className="hover:text-neon-400 transition-colors">eFootball</Link></li>
              <li><Link to="/tournaments?game=fcmobile" className="hover:text-neon-400 transition-colors">FC Mobile</Link></li>
              <li><Link to="/tournaments?game=codm" className="hover:text-neon-400 transition-colors">CODM</Link></li>
            </ul>
          </div>

          {/* Platform */}
          <div>
            <h4 className="text-sm font-semibold text-white mb-3">Platform</h4>
            <ul className="space-y-2 text-sm text-gray-500">
              <li><Link to="/signup" className="hover:text-neon-400 transition-colors">Create Account</Link></li>
              <li><Link to="/login" className="hover:text-neon-400 transition-colors">Sign In</Link></li>
              <li><Link to="/dashboard" className="hover:text-neon-400 transition-colors">Player Dashboard</Link></li>
            </ul>
          </div>

          {/* Contact */}
          <div>
            <h4 className="text-sm font-semibold text-white mb-3">Connect</h4>
            <ul className="space-y-2 text-sm text-gray-500">
              <li className="flex items-center gap-2"><Mail className="w-4 h-4" /> support@gamingarena.gg</li>
              <li className="flex items-center gap-2"><Trophy className="w-4 h-4" /> Accra, Ghana</li>
            </ul>
            <div className="flex gap-3 mt-4">
              <a href="#" className="w-8 h-8 rounded-lg bg-arena-800 flex items-center justify-center text-gray-400 hover:text-neon-400 hover:bg-arena-750 transition-colors" aria-label="Twitter">
                <Twitter className="w-4 h-4" />
              </a>
              <a href="#" className="w-8 h-8 rounded-lg bg-arena-800 flex items-center justify-center text-gray-400 hover:text-neon-400 hover:bg-arena-750 transition-colors" aria-label="GitHub">
                <Github className="w-4 h-4" />
              </a>
              <a href="#" className="w-8 h-8 rounded-lg bg-arena-800 flex items-center justify-center text-gray-400 hover:text-neon-400 hover:bg-arena-750 transition-colors" aria-label="Community">
                <Users className="w-4 h-4" />
              </a>
            </div>
          </div>
        </div>

        <div className="border-t border-arena-800 mt-8 pt-6 flex flex-col sm:flex-row items-center justify-between gap-3">
          <p className="text-xs text-gray-600">© {new Date().getFullYear()} Gaming Arena. Built for Ghanaian gamers.</p>
          <p className="text-xs text-gray-600">eFootball, FC Mobile and CODM are trademarks of their respective owners.</p>
        </div>
      </div>
    </footer>
  );
}
