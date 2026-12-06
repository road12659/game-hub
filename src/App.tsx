import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import ProtectedRoute from '@/components/ProtectedRoute';
import HomePage from '@/pages/HomePage';
import TournamentsPage from '@/pages/TournamentsPage';
import TournamentDetailsPage from '@/pages/TournamentDetailsPage';
import LoginPage from '@/pages/auth/LoginPage';
import SignupPage from '@/pages/auth/SignupPage';
import ForgotPasswordPage from '@/pages/auth/ForgotPasswordPage';
import ResetPasswordPage from '@/pages/auth/ResetPasswordPage';
import PlayerDashboard from '@/pages/player/PlayerDashboard';
import ProfilePage from '@/pages/player/ProfilePage';
import MatchHistoryPage from '@/pages/player/MatchHistoryPage';
import OrganizerDashboard from '@/pages/organizer/OrganizerDashboard';
import CreateTournamentPage from '@/pages/organizer/CreateTournamentPage';
import ManageTournamentsPage from '@/pages/organizer/ManageTournamentsPage';
import ManageRegistrationsPage from '@/pages/organizer/ManageRegistrationsPage';
import ManageMatchesPage from '@/pages/organizer/ManageMatchesPage';
import TournamentDetailManage from '@/pages/organizer/TournamentDetailManage';

function AppRoutes() {
  const { loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-arena-950">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-arena-700 border-t-neon-500 rounded-full animate-spin" />
          <p className="text-gray-400 font-display text-lg">Loading Arena...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-arena-950">
      <Navbar />
      <main className="flex-1">
        <Routes>
          {/* Public routes */}
          <Route path="/" element={<HomePage />} />
          <Route path="/tournaments" element={<TournamentsPage />} />
          <Route path="/tournaments/:id" element={<TournamentDetailsPage />} />

          {/* Auth routes */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/signup" element={<SignupPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />

          {/* Player routes */}
          <Route path="/dashboard" element={
            <ProtectedRoute><PlayerDashboard /></ProtectedRoute>
          } />
          <Route path="/profile" element={
            <ProtectedRoute><ProfilePage /></ProtectedRoute>
          } />
          <Route path="/profile/:id" element={
            <ProtectedRoute><ProfilePage /></ProtectedRoute>
          } />
          <Route path="/match-history" element={
            <ProtectedRoute><MatchHistoryPage /></ProtectedRoute>
          } />

          {/* Organizer routes */}
          <Route path="/organizer" element={
            <ProtectedRoute requireOrganizer><OrganizerDashboard /></ProtectedRoute>
          } />
          <Route path="/organizer/tournaments/create" element={
            <ProtectedRoute requireOrganizer><CreateTournamentPage /></ProtectedRoute>
          } />
          <Route path="/organizer/tournaments" element={
            <ProtectedRoute requireOrganizer><ManageTournamentsPage /></ProtectedRoute>
          } />
          <Route path="/organizer/tournaments/:id" element={
            <ProtectedRoute requireOrganizer><TournamentDetailManage /></ProtectedRoute>
          } />
          <Route path="/organizer/tournaments/:id/registrations" element={
            <ProtectedRoute requireOrganizer><ManageRegistrationsPage /></ProtectedRoute>
          } />
          <Route path="/organizer/tournaments/:id/matches" element={
            <ProtectedRoute requireOrganizer><ManageMatchesPage /></ProtectedRoute>
          } />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <Footer />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  );
}
