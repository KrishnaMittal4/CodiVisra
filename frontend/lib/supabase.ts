// Supabase client initialization with graceful fallback
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

export interface UserSession {
  isLoggedIn: boolean;
  email?: string;
  fullName?: string;
  isDemo: boolean;
}

export function getCurrentSession(): UserSession {
  if (typeof window === 'undefined') {
    return { isLoggedIn: false, isDemo: true };
  }
  const saved = localStorage.getItem('algomentor_session');
  if (saved) {
    try {
      return JSON.parse(saved);
    } catch {
      // ignore
    }
  }
  return {
    isLoggedIn: false,
    fullName: 'Demo Learner',
    email: 'demo@algomentor.dev',
    isDemo: true,
  };
}

export function saveSession(session: UserSession) {
  if (typeof window !== 'undefined') {
    localStorage.setItem('algomentor_session', JSON.stringify(session));
  }
}

export function clearSession() {
  if (typeof window !== 'undefined') {
    localStorage.removeItem('algomentor_session');
  }
}

export async function authenticateWithSupabase(
  email: string,
  password: string,
  mode: 'login' | 'signup',
  fullName?: string
): Promise<{ session?: UserSession; error?: string }> {
  if (!isSupabaseConfigured) {
    return {
      session: {
        isLoggedIn: true,
        email,
        fullName: fullName?.trim() || email.split('@')[0] || 'Student',
        isDemo: false,
      },
    };
  }
  const endpoint =
    mode === 'signup'
      ? `${SUPABASE_URL}/auth/v1/signup`
      : `${SUPABASE_URL}/auth/v1/token?grant_type=password`;
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_ANON_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(
        mode === 'signup'
          ? { email, password, data: { full_name: fullName || email.split('@')[0] } }
          : { email, password }
      ),
    });
    const data = await res.json();
    if (!res.ok) {
      return { error: data?.error_description || data?.msg || data?.message || 'Authentication failed' };
    }
    const user = data?.user || {};
    return {
      session: {
        isLoggedIn: true,
        email: user.email || email,
        fullName: user.user_metadata?.full_name || fullName || email.split('@')[0],
        isDemo: false,
      },
    };
  } catch (err) {
    return { error: err instanceof Error ? err.message : 'Network error during authentication' };
  }
}
