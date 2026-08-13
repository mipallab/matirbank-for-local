import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import './i18n/config.js';
import { ThemeProvider } from './context/ThemeContext.jsx';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import { SocketProvider } from './context/SocketContext.jsx';
import Layout from './components/Layout.jsx';

// Pages
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import DonorDashboard from './pages/DonorDashboard.jsx';
import LeaderDashboard from './pages/LeaderDashboard.jsx';
import HeadDashboard from './pages/HeadDashboard.jsx';
import BankDetails from './pages/BankDetails.jsx';
import CollectionEntry from './pages/CollectionEntry.jsx';
import NewBank from './pages/NewBank.jsx';
import UserManagement from './pages/UserManagement.jsx';
import AdminSettlement from './pages/AdminSettlement.jsx';
import TeamLeaderSettlement from './pages/TeamLeaderSettlement.jsx';
import AdminAIChat from './components/AdminAIChat.jsx';

// Loading spinner component
const LoadingScreen = () => (
  <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center">
    <div className="w-12 h-12 border-4 border-clay-500 border-t-transparent rounded-full animate-spin"></div>
    <p className="mt-4 text-sm text-slate-500 font-medium">তথ্য লোড হচ্ছে...</p>
  </div>
);

// Auth check router helper
const ProtectedRoute = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  if (!user) return <Navigate to="/login" replace />;
  return <Layout>{children}</Layout>;
};

// Role authorization router helper
const RoleRoute = ({ children, allowedRoles }) => {
  const { user, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  if (!user) return <Navigate to="/login" replace />;
  
  if (!allowedRoles.includes(user.role)) {
    // Redirect unauthorized roles back to their default dashboard
    const defaultRedirects = {
      donor: '/dashboard/donor',
      team_leader: '/dashboard/leader',
      team_leader_head: '/dashboard/head',
    };
    return <Navigate to={defaultRedirects[user.role] || '/login'} replace />;
  }
  
  return children;
};

// Root redirect based on role
const RootRedirect = () => {
  const { user, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  if (!user) return <Navigate to="/login" replace />;

  const routes = {
    donor: '/dashboard/donor',
    team_leader: '/dashboard/leader',
    team_leader_head: '/dashboard/head',
  };
  return <Navigate to={routes[user.role] || '/login'} replace />;
};

export default function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <AuthProvider>
          <SocketProvider>
            <Routes>
              {/* Public routes */}
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />

              {/* Protected routes */}
              <Route path="/" element={<RootRedirect />} />
              
              <Route
                path="/dashboard/donor"
                element={
                  <ProtectedRoute>
                    <RoleRoute allowedRoles={['donor', 'team_leader', 'team_leader_head']}>
                      <DonorDashboard />
                    </RoleRoute>
                  </ProtectedRoute>
                }
              />
              
              <Route
                path="/dashboard/leader"
                element={
                  <ProtectedRoute>
                    <RoleRoute allowedRoles={['team_leader', 'team_leader_head']}>
                      <LeaderDashboard />
                    </RoleRoute>
                  </ProtectedRoute>
                }
              />
              
              <Route
                path="/dashboard/head"
                element={
                  <ProtectedRoute>
                    <RoleRoute allowedRoles={['team_leader_head']}>
                      <HeadDashboard />
                    </RoleRoute>
                  </ProtectedRoute>
                }
              />

              <Route
                path="/banks/new"
                element={
                  <ProtectedRoute>
                    <RoleRoute allowedRoles={['donor', 'team_leader', 'team_leader_head']}>
                      <NewBank />
                    </RoleRoute>
                  </ProtectedRoute>
                }
              />

              <Route
                path="/banks/:id"
                element={
                  <ProtectedRoute>
                    <BankDetails />
                  </ProtectedRoute>
                }
              />

              <Route
                path="/banks/:id/collect"
                element={
                  <ProtectedRoute>
                    <RoleRoute allowedRoles={['donor', 'team_leader', 'team_leader_head']}>
                      <CollectionEntry />
                    </RoleRoute>
                  </ProtectedRoute>
                }
              />

              <Route
                path="/users"
                element={
                  <ProtectedRoute>
                    <RoleRoute allowedRoles={['team_leader_head']}>
                      <UserManagement />
                    </RoleRoute>
                  </ProtectedRoute>
                }
              />

              <Route
                path="/settlement/admin"
                element={
                  <ProtectedRoute>
                    <RoleRoute allowedRoles={['team_leader_head']}>
                      <AdminSettlement />
                    </RoleRoute>
                  </ProtectedRoute>
                }
              />

              <Route
                path="/settlement/team-leader"
                element={
                  <ProtectedRoute>
                    <RoleRoute allowedRoles={['team_leader', 'team_leader_head']}>
                      <TeamLeaderSettlement />
                    </RoleRoute>
                  </ProtectedRoute>
                }
              />

              {/* Catch-all redirect */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>

            {/* Global Admin AI Chat for team_leader_head */}
            <AdminAIChat />
          </SocketProvider>
        </AuthProvider>
      </BrowserRouter>
    </ThemeProvider>
  );
}
