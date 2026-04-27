import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { dbCheckIsAdmin } from '../api/supabase/ops';
import { clearLocalStores, refreshAdminData, refreshPublicData } from '../api/supabase/sync';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { AuthContext } from './auth-context';

const parseAdminEmails = () => {
  const raw = String(import.meta.env.VITE_ADMIN_EMAILS ?? '').trim();
  if (!raw) return null;
  const list = raw
    .split(',')
    .map((v: string) => v.trim().toLowerCase())
    .filter(Boolean);
  return list.length > 0 ? new Set(list) : null;
};

const ADMIN_EMAILS = parseAdminEmails();

export function AuthProvider({ children }: { children: ReactNode }) {
  const configured = isSupabaseConfigured();
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(() => configured);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const resolveAdminAccess = useCallback(async (nextSession: Session | null) => {
    if (!nextSession || !configured || !supabase) {
      setIsAdmin(false);
      setAuthError(null);
      clearLocalStores();
      return false;
    }

    const email = nextSession.user.email?.toLowerCase();
    if (ADMIN_EMAILS && (!email || !ADMIN_EMAILS.has(email))) {
      setIsAdmin(false);
      setAuthError('Bu hesap admin erisim listesinde degil.');
      clearLocalStores();
      return false;
    }

    try {
      const allowed = await dbCheckIsAdmin();
      setIsAdmin(allowed);
      setAuthError(allowed ? null : 'Bu hesap admin yetkisine sahip degil.');
      if (!allowed) {
        clearLocalStores();
      }
      return allowed;
    } catch (error) {
      console.error('dbCheckIsAdmin:', error);
      setIsAdmin(false);
      setAuthError('Admin yetkisi dogrulanamadi.');
      clearLocalStores();
      return false;
    }
  }, [configured]);

  useEffect(() => {
    if (!configured || !supabase) return;

    let cancelled = false;

    supabase.auth.getSession().then(async ({ data: { session: s } }) => {
      if (cancelled) return;
      setSession(s);
      const allowed = await resolveAdminAccess(s);
      if (cancelled) return;
      if (allowed) {
        refreshAdminData().catch((e) => console.error('refreshAdminData:', e));
      }
      refreshPublicData().catch((e) => console.error('refreshPublicData:', e));
      setLoading(false);
    }).catch((e) => {
      console.error('getSession error:', e);
      if (!cancelled) setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, s) => {
      setSession(s);
      const allowed = await resolveAdminAccess(s);
      if (allowed) {
        refreshAdminData().catch((e) => console.error('refreshAdminData:', e));
      } else {
        refreshPublicData().catch((e) => console.error('refreshPublicData:', e));
      }
    });

    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, [configured, resolveAdminAccess]);

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    if (!configured || !supabase) {
      return { error: 'Admin girisi icin Supabase yapilandirmasi zorunludur.' };
    }

    const normalizedEmail = email.trim().toLowerCase();
    if (ADMIN_EMAILS && !ADMIN_EMAILS.has(normalizedEmail)) {
      return { error: 'Bu hesap admin erisim listesinde degil.' };
    }

    const { data, error } = await supabase.auth.signInWithPassword({ email: normalizedEmail, password });
    if (error) return { error: error.message };

    const allowed = await resolveAdminAccess(data.session);
    if (!allowed) {
      await supabase.auth.signOut();
      return {
        error: ADMIN_EMAILS
          ? 'Bu hesap admin erisim listesinde degil.'
          : 'Bu hesap admin yetkisine sahip degil.',
      };
    }

    setAuthError(null);
    return { error: null };
  }, [configured, resolveAdminAccess]);

  const signOutSupabase = useCallback(async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
  }, []);

  const value = useMemo(
    () => ({
      session,
      loading,
      isSupabaseConfigured: configured,
      isAdmin,
      authError,
      signInWithEmail,
      signOutSupabase,
    }),
    [session, loading, configured, isAdmin, authError, signInWithEmail, signOutSupabase]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
