import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { Linking } from "react-native";
import * as ExpoLinking from "expo-linking";
import type { AuthError, Session, User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import { withTimeout } from "@/lib/withTimeout";

/** Bounds the initial session lookup so a cold, offline launch can never hang the splash
 * screen forever — see withTimeout.ts. getSession() can try to refresh an expired token
 * over the network; offline, that either rejects (unhandled, previously) or just never
 * resolves. Either way, after this many ms we fall through to "no session yet" and let
 * onAuthStateChange correct it later if connectivity returns and a session does arrive. */
const SESSION_LOOKUP_TIMEOUT_MS = 6_000;

interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
  isAnonymous: boolean;
  signUp: (
    email: string,
    password: string
  ) => Promise<{ user: User | null; session: Session | null; error: AuthError | null }>;
  signIn: (email: string, password: string) => Promise<{ error: AuthError | null }>;
  signInAnonymously: () => Promise<{ error: AuthError | null }>;
  signInWithGoogle: () => Promise<{ error: AuthError | Error | null }>;
  resetPasswordForEmail: (email: string) => Promise<{ error: AuthError | null }>;
  /** Sets a new password for the signed-in (or recovery-link) session. */
  updatePassword: (password: string) => Promise<{ error: AuthError | null }>;
  /** True after opening a password-recovery link, until the new password is saved. */
  passwordRecovery: boolean;
  /** Why the last auth deep link failed (expired link, denied consent), if it did. */
  callbackError: string | null;
  clearCallbackError: () => void;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

/** PKCE links carry `code`; implicit-flow links (older emails) carry the token pair. */
async function sessionFromCallbackParams(params: URLSearchParams) {
  const code = params.get("code");
  if (code) return supabase.auth.exchangeCodeForSession(code);
  const accessToken = params.get("access_token");
  const refreshToken = params.get("refresh_token");
  if (accessToken && refreshToken) {
    return supabase.auth.setSession({ access_token: accessToken, refresh_token: refreshToken });
  }
  return null;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [passwordRecovery, setPasswordRecovery] = useState(false);
  const [callbackError, setCallbackError] = useState<string | null>(null);

  useEffect(() => {
    withTimeout(supabase.auth.getSession(), SESSION_LOOKUP_TIMEOUT_MS, { data: { session: null }, error: null }).then(
      ({ data: { session } }) => {
        setSession(session);
        setUser(session?.user ?? null);
        setLoading(false);
      }
    );

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY") setPasswordRecovery(true);
      setSession(session);
      setUser(session?.user ?? null);
      setLoading(false);
    });

    const handleDeepLink = async ({ url }: { url: string | null }) => {
      if (!url || !url.includes("auth/callback")) return;
      try {
        const parsed = new URL(url);
        const params = new URLSearchParams(parsed.hash ? parsed.hash.slice(1) : parsed.search);
        const providerError = params.get("error_description") ?? params.get("error");
        if (providerError) {
          setCallbackError(providerError.replace(/\+/g, " "));
          return;
        }
        if (params.get("type") === "recovery") setPasswordRecovery(true);

        const result = await sessionFromCallbackParams(params);
        if (!result) return;
        if (result.error) {
          setCallbackError(result.error.message);
          return;
        }
        if (result.data.session) {
          setSession(result.data.session);
          setUser(result.data.user);
        }
      } catch (error: unknown) {
        setCallbackError(error instanceof Error ? error.message : "This sign-in link could not be read.");
      }
    };

    Linking.getInitialURL().then((url) => handleDeepLink({ url }));
    const linkSub = Linking.addEventListener("url", handleDeepLink);

    return () => {
      subscription.unsubscribe();
      linkSub.remove();
    };
  }, []);

  const signUp = async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signUp({ email: email.trim(), password });
    if (!error && data?.session) {
      setSession(data.session);
      setUser(data.user);
    }
    return { user: data.user, session: data.session, error };
  };

  const signIn = async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (!error && data?.session) {
      setSession(data.session);
      setUser(data.user);
    }
    return { error };
  };

  const signInAnonymously = async () => {
    const { data, error } = await supabase.auth.signInAnonymously();
    if (!error && data?.session) {
      setSession(data.session);
      setUser(data.user);
    }
    return { error };
  };

  const signInWithGoogle = async () => {
    const redirectTo = ExpoLinking.createURL("auth/callback");
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo, skipBrowserRedirect: true },
    });
    if (error) return { error };
    if (!data?.url) return { error: new Error("Supabase returned no Google sign-in URL.") };
    await Linking.openURL(data.url);
    return { error: null };
  };

  const resetPasswordForEmail = async (email: string) => {
    const redirectUri = ExpoLinking.createURL("auth/callback");
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: redirectUri,
    });
    return { error };
  };

  const updatePassword = async (password: string) => {
    const { error } = await supabase.auth.updateUser({ password });
    if (!error) setPasswordRecovery(false);
    return { error };
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setSession(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        loading,
        isAnonymous: user?.is_anonymous === true,
        signUp,
        signIn,
        signInAnonymously,
        signInWithGoogle,
        resetPasswordForEmail,
        updatePassword,
        passwordRecovery,
        callbackError,
        clearCallbackError: () => setCallbackError(null),
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
