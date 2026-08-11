import React, { createContext, useContext, useState, useEffect } from 'react';
import { authAPI, getAccessToken } from '../services/api.js';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    const localUser = localStorage.getItem('user');
    return localUser ? JSON.parse(localUser) : null;
  });
  const [loading, setLoading] = useState(true);

  const fetchProfile = async () => {
    try {
      if (getAccessToken()) {
        const profile = await authAPI.getProfile();
        setUser(profile);
        localStorage.setItem('user', JSON.stringify(profile));
      } else {
        setUser(null);
        localStorage.removeItem('user');
      }
    } catch (error) {
      console.error('Failed to load user profile on boot:', error);
      setUser(null);
      authAPI.logout();
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProfile();

    const handleLogout = () => {
      setUser(null);
    };

    window.addEventListener('auth-logout', handleLogout);
    return () => {
      window.removeEventListener('auth-logout', handleLogout);
    };
  }, []);

  const login = async (identifier, password) => {
    setLoading(true);
    try {
      // For testing, mock fcmToken can be arbitrary string if not running service workers
      const mockFcmToken = localStorage.getItem('fcmToken') || 'mock-fcm-token-12345';
      const loggedInUser = await authAPI.login(identifier, password, mockFcmToken);
      setUser(loggedInUser);
      return loggedInUser;
    } finally {
      setLoading(false);
    }
  };

  const register = async (name, email, phone, password, role, teamLeaderId) => {
    setLoading(true);
    try {
      const registeredUser = await authAPI.register(name, email, phone, password, role, teamLeaderId);
      setUser(registeredUser);
      return registeredUser;
    } finally {
      setLoading(false);
    }
  };

  const logout = () => {
    authAPI.logout();
    setUser(null);
  };

  const value = {
    user,
    loading,
    login,
    register,
    logout,
    setUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
export default AuthContext;
