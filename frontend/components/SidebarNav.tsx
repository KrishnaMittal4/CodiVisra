'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BrainCircuit, Home, BookOpen, Target, BarChart3,
  Rocket, Bug, AlertTriangle, RotateCcw, Sparkles, Settings, LogIn, User
} from 'lucide-react';
import { getCurrentSession, UserSession } from '../lib/supabase';

const navSections = [
  {
    heading: '',
    items: [
      { href: '/', label: 'Dashboard', icon: Home },
    ]
  },
  {
    heading: 'LEARN',
    items: [
      { href: '/learn', label: 'Roadmap', icon: BookOpen },
      { href: '/patterns', label: 'Concepts', icon: Target },
    ]
  },
  {
    heading: 'PRACTICE',
    items: [
      { href: '/practice', label: 'Code Lab', icon: Target },
      { href: '/playground', label: 'Visualizer', icon: Rocket },
      { href: '/playground/debugger', label: 'Visual Debugger', icon: Bug },
    ]
  },
  {
    heading: 'IMPROVE',
    items: [
      { href: '/mistakes', label: 'My Mistakes', icon: AlertTriangle },
      { href: '/revision', label: 'Revision', icon: RotateCcw },
      { href: '/progress', label: 'Progress', icon: BarChart3 },
    ]
  },
  {
    heading: 'AI',
    items: [
      { href: '/playground?mentor=1', label: 'AI Mentor', icon: Sparkles },
    ]
  }
];

export function SidebarNav() {
  const pathname = usePathname();
  const [session, setSession] = useState<UserSession | null>(null);

  useEffect(() => {
    setSession(getCurrentSession());
  }, [pathname]);

  return (
    <aside className="sidebar">
      <Link className="sidebar-brand" href="/">
        <span className="logo-icon"><BrainCircuit size={20} /></span>
        <span>AlgoMentor <b>AI</b></span>
      </Link>

      <nav style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {navSections.map((sec, sIdx) => (
          <div key={sIdx}>
            {sec.heading && (
              <div style={{
                fontSize: 10,
                fontWeight: 800,
                color: '#64748b',
                letterSpacing: '0.08em',
                padding: '4px 12px 6px',
                textTransform: 'uppercase'
              }}>
                {sec.heading}
              </div>
            )}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {sec.items.map(item => {
                const Icon = item.icon;
                const isActive = item.href === '/'
                  ? pathname === '/'
                  : pathname === item.href || (item.href !== '/' && !item.href.includes('?') && pathname?.startsWith(item.href));
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={isActive ? 'active' : ''}
                  >
                    <Icon size={16} /> {item.label}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div style={{ marginTop: 'auto', paddingTop: 16, borderTop: '1px solid #1e2637', display: 'flex', flexDirection: 'column', gap: 4 }}>
        <Link
          href="/settings"
          className={pathname === '/settings' ? 'active' : ''}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            padding: '8px 12px',
            borderRadius: 6,
            color: pathname === '/settings' ? '#eef2ff' : '#8e98ae',
            fontSize: 13,
            textDecoration: 'none'
          }}
        >
          <Settings size={15} /> Settings
        </Link>
        <Link
          href="/login"
          className={pathname === '/login' ? 'active' : ''}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '8px 12px',
            borderRadius: 6,
            color: pathname === '/login' ? '#eef2ff' : '#9da7ff',
            background: 'rgba(124, 134, 248, 0.08)',
            fontSize: 12,
            textDecoration: 'none'
          }}
        >
          <span style={{ display: 'flex', alignItems: 'center', gap: 6, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            <User size={14} /> {session?.fullName || 'Sign In'}
          </span>
          <LogIn size={13} />
        </Link>
      </div>

      <div className="sidebar-footer" style={{ marginTop: 12 }}>
        <div style={{ color: '#c3c9d7', fontSize: '12px', display: 'flex', alignItems: 'center', gap: 6 }}>
          <span className="status-dot" /> Adaptive Mentor Active
        </div>
        <small style={{ fontSize: 10, color: '#64748b', display: 'block', marginTop: 4 }}>
          Mistake memory &amp; execution traces active across Python, C++, and Java.
        </small>
      </div>
    </aside>
  );
}
