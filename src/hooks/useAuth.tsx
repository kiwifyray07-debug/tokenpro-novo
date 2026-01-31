import { useState, useEffect, createContext, useContext } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';

interface AuthContextType {
  user: User | null;
  session: Session | null;
  isAdmin: boolean;
  isLoading: boolean;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signUp: (email: string, password: string, fullName: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const checkAdminRole = async (userId: string) => {
    const { data, error } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', userId)
      .eq('role', 'admin')
      .single();

    if (error) return false;
    return !!data;
  };

  const ensureProfile = async (u: User) => {
    try {
      const fullName =
        (u.user_metadata as any)?.full_name ||
        (u.email ? u.email.split('@')[0] : null) ||
        null;

      const { data: existing, error: existingError } = await supabase
        .from('profiles')
        .select('id, email, full_name')
        .eq('user_id', u.id)
        .maybeSingle();

      // If RLS blocks this for some reason, just bail silently.
      if (existingError) return;

      if (!existing) {
        await supabase.from('profiles').insert({
          user_id: u.id,
          email: u.email ?? null,
          full_name: fullName,
        });
        return;
      }

      // Backfill missing fields
      if ((!existing.email && u.email) || (!existing.full_name && fullName)) {
        await supabase
          .from('profiles')
          .update({
            email: existing.email ?? (u.email ?? null),
            full_name: existing.full_name ?? fullName,
          })
          .eq('user_id', u.id);
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    // Set up auth state listener FIRST
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, nextSession) => {
      // Keep loading until we know the role; otherwise admin pages may redirect incorrectly.
      setIsLoading(true);
      setSession(nextSession);
      setUser(nextSession?.user ?? null);

      if (nextSession?.user) {
        // Ensure profile exists so master admin can always see new users.
        // (Sometimes the DB trigger is not present, so we guarantee it here.)
        void ensureProfile(nextSession.user);

        const adminStatus = await checkAdminRole(nextSession.user.id);
        setIsAdmin(adminStatus);
      } else {
        setIsAdmin(false);
      }

      setIsLoading(false);
    });

    // THEN get initial session
    supabase.auth.getSession().then(async ({ data: { session: initialSession } }) => {
      setIsLoading(true);
      setSession(initialSession);
      setUser(initialSession?.user ?? null);

      if (initialSession?.user) {
        void ensureProfile(initialSession.user);
        const adminStatus = await checkAdminRole(initialSession.user.id);
        setIsAdmin(adminStatus);
      } else {
        setIsAdmin(false);
      }

      setIsLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  const signIn = async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (data.user) void ensureProfile(data.user);
    return { error };
  };

  const signUp = async (email: string, password: string, fullName: string) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: window.location.origin,
        data: { full_name: fullName },
      },
    });

    // Immediately create the profile if we already have a session/user.
    // If the session is delayed, onAuthStateChange will handle it.
    if (data.user) void ensureProfile(data.user);

    return { error };
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setSession(null);
    setIsAdmin(false);
  };

  return (
    <AuthContext.Provider value={{ user, session, isAdmin, isLoading, signIn, signUp, signOut }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
