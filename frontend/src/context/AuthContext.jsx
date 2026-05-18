import { createContext, useState, useContext, useEffect } from 'react';
import api from '../services/api';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    const userData = localStorage.getItem('user');
    const token = localStorage.getItem('token');
    return (userData && token) ? JSON.parse(userData) : null;
  });

  // No need for useEffect just for initial load anymore


  const fetchUser = async (token) => {
    try {
      const res = await api.get('/accounts/me/', { headers: { Authorization: `Bearer ${token}` } });
      const userData = { ...res.data, role: res.data.role_name || 'User' };
      localStorage.setItem('user', JSON.stringify(userData));
      setUser(userData);
    } catch (err) {
      console.error("Failed to fetch user", err);
    }
  };

  const login = async (username, password) => {
    const res = await api.post('/accounts/auth/login/', { username, password });
    const token = res.data.access;
    localStorage.setItem('token', token);
    await fetchUser(token);
  };

  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
