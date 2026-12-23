'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Settings, Server, Volume2, Trash2, CheckCircle2, AlertCircle, User, LogIn } from 'lucide-react';
import { API, api } from '../../lib/api';
import { getCurrentSession, clearSession, UserSession } from '../../lib/supabase';
import {
  getVoiceState,
  setVoiceEnabled,
  setVoiceLanguage,
  setTeachingTone,
  NarrationLanguage,
  TeachingTone,
} from '../../lib/voice';

export default function SettingsPage() {
  const [session, setSession] = useState<UserSession | null>(null);
  const [backendStatus, setBackendStatus] = useState<'checking' | 'online' | 'offline'>('checking');
  const [providers, setProviders] = useState<Record<string, unknown> | null>(null);
  const [voiceOn, setVoiceOn] = useState(true);
  const [voiceLang, setVoiceLang] = useState<NarrationLanguage>('english');
  const [tone, setTone] = useState<TeachingTone>('mentor');
  const [cleared, setCleared] = useState(false);

  useEffect(() => {
    setSession(getCurrentSession());
    const v = getVoiceState();
    setVoiceOn(v.enabled);
    setVoiceLang(v.language);
    setTone(v.teachingTone);

    api<Record<string, unknown>>('/api/code/providers')
      .then((res) => {
        setProviders(res);
        setBackendStatus('online');
      })
      .catch(() => {
        api('/health')
          .then(() => setBackendStatus('online'))
          .catch(() => setBackendStatus('offline'));
      });
  }, []);

  const handleResetLocal = () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('algomentor_solved_ids');
      localStorage.removeItem('algomentor_learning_profile');
      setCleared(true);
    }
  };

  return (
    <div className="page-container">
      <header style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Settings size={22} color="#7c86f8" />
          <span className="eyebrow">PREFERENCES • ACCOUNT • SYSTEM HEALTH</span>
        </div>
        <h1 className="heading-xl" style={{ margin: '6px 0' }}>Settings</h1>
        <p className="body-text">Manage your learner profile, mentor voice preferences, and backend connection.</p>
      </header>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 16 }}>
        {/* Account Card */}
        <div className="panel" style={{ padding: 18 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <User size={16} color="#7c86f8" />
            <span className="eyebrow">LEARNER ACCOUNT</span>
          </div>
          <div style={{ fontSize: 14, fontWeight: 700, color: '#eef2ff' }}>
            {session?.fullName || 'Demo Learner'}
          </div>
          <div style={{ fontSize: 12, color: '#8e98ae', marginTop: 2 }}>
            {session?.email || 'demo@algomentor.dev'} · {session?.isDemo ? 'Demo Mode' : 'Signed In'}
          </div>
          <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
            <Link href="/login" className="btn-primary" style={{ textDecoration: 'none', fontSize: 12 }}>
              <LogIn size={13} /> {session?.isDemo ? 'Sign In / Switch Account' : 'Switch Account'}
            </Link>
            {session && !session.isDemo && (
              <button
                className="btn-secondary"
                style={{ fontSize: 12 }}
                onClick={() => {
                  clearSession();
                  setSession(getCurrentSession());
                }}
              >
                Sign Out
              </button>
            )}
          </div>
        </div>

        {/* Backend & AI Providers Card */}
        <div className="panel" style={{ padding: 18 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <Server size={16} color="#64d98b" />
            <span className="eyebrow">BACKEND &amp; AI PROVIDERS</span>
          </div>
          <div style={{ fontSize: 12, color: '#c3c9d7', marginBottom: 8 }}>
            API Endpoint: <code style={{ color: '#9da7ff' }}>{API}</code>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12 }}>
            {backendStatus === 'online' ? (
              <span style={{ color: '#64d98b', display: 'flex', alignItems: 'center', gap: 5 }}>
                <CheckCircle2 size={14} /> Connected
              </span>
            ) : backendStatus === 'offline' ? (
              <span style={{ color: '#f87171', display: 'flex', alignItems: 'center', gap: 5 }}>
                <AlertCircle size={14} /> Unreachable (start FastAPI backend)
              </span>
            ) : (
              <span style={{ color: '#8e98ae' }}>Checking connection...</span>
            )}
          </div>
          {providers && (
            <pre style={{ marginTop: 10, padding: 8, background: '#080b12', borderRadius: 6, fontSize: 10, color: '#8e98ae', overflowX: 'auto' }}>
              {JSON.stringify(providers, null, 2)}
            </pre>
          )}
        </div>

        {/* Voice & Mentor Preferences */}
        <div className="panel" style={{ padding: 18 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <Volume2 size={16} color="#f0abfc" />
            <span className="eyebrow">AI MENTOR &amp; VOICE</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 12 }}>
            <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#eef2ff' }}>
              <span>Auto Voice Narration</span>
              <input
                type="checkbox"
                checked={voiceOn}
                onChange={(e) => {
                  setVoiceOn(e.target.checked);
                  setVoiceEnabled(e.target.checked);
                }}
              />
            </label>
            <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#eef2ff' }}>
              <span>Narration Language</span>
              <select
                value={voiceLang}
                onChange={(e) => {
                  const v = e.target.value as NarrationLanguage;
                  setVoiceLang(v);
                  setVoiceLanguage(v);
                }}
                style={{ background: '#080b12', border: '1px solid #1e2637', color: '#eef2ff', borderRadius: 6, padding: '4px 8px' }}
              >
                <option value="english">English</option>
                <option value="hinglish">Hinglish</option>
              </select>
            </label>
            <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', color: '#eef2ff' }}>
              <span>Mentor Persona</span>
              <select
                value={tone}
                onChange={(e) => {
                  const t = e.target.value as TeachingTone;
                  setTone(t);
                  setTeachingTone(t);
                }}
                style={{ background: '#080b12', border: '1px solid #1e2637', color: '#eef2ff', borderRadius: 6, padding: '4px 8px' }}
              >
                <option value="mentor">Socratic Mentor</option>
                <option value="interviewer">Tech Interviewer</option>
                <option value="cram">Quick Revision</option>
              </select>
            </label>
          </div>
        </div>

        {/* Local Data Management */}
        <div className="panel" style={{ padding: 18 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <Trash2 size={16} color="#f87171" />
            <span className="eyebrow">LOCAL CACHE</span>
          </div>
          <p className="body-text" style={{ fontSize: 12, marginBottom: 12 }}>
            Clear locally cached solved challenge badges if you want to start fresh.
          </p>
          <button onClick={handleResetLocal} className="btn-secondary" style={{ fontSize: 12, borderColor: '#ef4444', color: '#fca5a5' }}>
            Reset Solved Badges
          </button>
          {cleared && <div style={{ color: '#64d98b', fontSize: 11, marginTop: 8 }}>Local solved cache cleared.</div>}
        </div>
      </div>
    </div>
  );
}
