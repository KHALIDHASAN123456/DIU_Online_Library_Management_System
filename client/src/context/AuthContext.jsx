import { createContext, useContext, useEffect, useState } from 'react';
import api from '../api/axios';

const AuthCtx = createContext(null);
export const useAuth = () => useContext(AuthCtx);
export const homeFor = (role) => (role === 'admin' ? '/admin' : role === 'librarian' ? '/librarian' : '/student');

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(!!localStorage.getItem('token'));

  useEffect(() => {
    if (!localStorage.getItem('token')) return;
    api.get('/auth/me').then((r) => setUser(r.data.user)).catch(() => localStorage.removeItem('token')).finally(() => setLoading(false));
  }, []);

  const save = ({ token, user }) => { localStorage.setItem('token', token); setUser(user); return user; };
  const login = async (identifier, password) => save((await api.post('/auth/login', { identifier, password })).data);
  // Returns { needsVerification, email } when the server wants an email code first, otherwise the signed-in user
  const register = async (form) => { const d = (await api.post('/auth/register', form)).data; return d.needsVerification ? d : save(d); };
  const verifyEmail = async (email, code) => save((await api.post('/auth/verify-email', { email, code })).data);
  const logout = () => { localStorage.removeItem('token'); setUser(null); };

  return <AuthCtx.Provider value={{ user, setUser, loading, login, register, verifyEmail, logout }}>{children}</AuthCtx.Provider>;
}
