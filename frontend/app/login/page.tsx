'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { BrainCircuit, LogIn, UserPlus, Sparkles, AlertCircle, ArrowRight } from 'lucide-react';
import {
  authenticateWithSupabase,
  getCurrentSession,
  isSupabaseConfigured,
  saveSession,
} from '../../lib/supabase';

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const s = getCurrentSession();
    if (s.isLoggedIn && !s.isDemo) {
      setEmail(s.email || '');
      setFullName(s.fullName || '');
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password.trim()) {
      setError('Please enter both email and password.');
      return;
    }
    if (mode === 'signup' && password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    setLoading(true);
    const result = await authenticateWithSupabase(email.trim(), password, mode, fullName);
    setLoading(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    if (result.session) {
      saveSession(result.session);
      router.push('/');
    }
  };

  const continueAsDemo = () => {
    saveSession({
      isLoggedIn: true,
      fullName: 'Demo Learner',
      email: 'demo@algomentor.dev',
      isDemo: true,
    });
    router.push('/');
  };

  return (
    <div className="page-container" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '82vh' }}>
      <div className="panel" style={{ width: '100%', maxWidth: 440, padding: 28 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 18 }}>
          <span className="logo-icon"><BrainCircuit size={22} /></span>
          <div>
            <h1 className="heading-lg" style={{ margin: 0 }}>AlgoMentor AI</h1>
            <span className="eyebrow">PERSONAL ADAPTIVE DSA MENTOR</span>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 6, marginBottom: 18, background: '#080b12', padding: 4, borderRadius: 8, border: '1px solid #1e2637' }}>
          <button
            type="button"
            onClick={() => { setMode('login'); setError(null); }}
            className={mode === 'login' ? 'btn-primary' : 'btn-secondary'}
            style={{ flex: 1, justifyContent: 'center', border: 'none' }}
          >
            <LogIn size={14} /> Sign In
          </button>
          <button
            type="button"
            onClick={() => { setMode('signup'); setError(null); }}
            className={mode === 'signup' ? 'btn-primary' : 'btn-secondary'}
            style={{ flex: 1, justifyContent: 'center', border: 'none' }}
          >
            <UserPlus size={14} /> Create Account
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {mode === 'signup' && (
            <div>
              <label className="eyebrow" style={{ display: 'block', marginBottom: 6 }}>FULL NAME</label>
              <input
                type="text"
                value={fullName}
                onChange={e => setFullName(e.target.value)}
                placeholder="Krishna Mittal"
                style={{ width: '100%', background: '#080b12', border: '1px solid #1e2637', borderRadius: 8, color: '#eef2ff', padding: '10px 12px', fontSize: 13 }}
              />
            </div>
          )}

          <div>
            <label className="eyebrow" style={{ display: 'block', marginBottom: 6 }}>EMAIL</label>
            <input
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="student@university.edu"
              style={{ width: '100%', background: '#080b12', border: '1px solid #1e2637', borderRadius: 8, color: '#eef2ff', padding: '10px 12px', fontSize: 13 }}
            />
          </div>

          <div>
            <label className="eyebrow" style={{ display: 'block', marginBottom: 6 }}>PASSWORD</label>
            <input
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="••••••••"
              style={{ width: '100%', background: '#080b12', border: '1px solid #1e2637', borderRadius: 8, color: '#eef2ff', padding: '10px 12px', fontSize: 13 }}
            />
          </div>

          {error && (
            <div style={{ padding: '10px 12px', borderRadius: 8, background: 'rgba(239,68,68,0.12)', border: '1px solid #ef4444', color: '#fca5a5', fontSize: 12, display: 'flex', gap: 8, alignItems: 'center' }}>
              <AlertCircle size={15} /> {error}
            </div>
          )}

          <button type="submit" disabled={loading} className="btn-primary" style={{ width: '100%', justifyContent: 'center', marginTop: 4, padding: '10px 14px' }}>
            {loading ? 'Authenticating...' : mode === 'login' ? 'Sign In to AlgoMentor' : 'Create Learning Profile'}
            <ArrowRight size={14} />
          </button>
        </form>

        <div style={{ marginTop: 18, paddingTop: 16, borderTop: '1px solid #1e2637', display: 'flex', flexDirection: 'column', gap: 10 }}>
          <button type="button" onClick={continueAsDemo} className="btn-secondary" style={{ width: '100%', justifyContent: 'center' }}>
            <Sparkles size={14} /> Continue as Demo Learner
          </button>
          <p style={{ margin: 0, fontSize: 11, color: '#64748b', textAlign: 'center' }}>
            {isSupabaseConfigured
              ? 'Connected to Supabase Auth for persistent cloud profiles.'
              : 'Local profile mode active (set NEXT_PUBLIC_SUPABASE_URL & ANON_KEY for cloud auth).'}
          </p>
        </div>
      </div>
    </div>
  );
}
