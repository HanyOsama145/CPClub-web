"use client";

import React, { createContext, useState, useEffect, useContext } from "react";
import { supabase } from "./supabase";
import type { User as SupabaseUser } from "@supabase/supabase-js";

interface UserProfile {
  name?: string;
  role?: string;
  phone?: string;
  bio?: string;
  photo_url?: string;
  is_also_coach?: boolean;
  created_at?: string;
  [key: string]: unknown;
}

interface AuthContextType {
  user: SupabaseUser | null;
  role: string | null;
  userName: string | null;
  userPhotoURL: string | null;
  userProfile: UserProfile;
  isAlsoCoach: boolean;
  loading: boolean;
  error: string | null;
  login: (email: string, password: string) => Promise<{ success: boolean; role: string }>;
  logout: () => Promise<void>;
  signup: (email: string, password: string, name: string, role?: "coach" | "student", registrationNumber?: string) => Promise<{ success: boolean; role: string }>;
  refreshUserData: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<SupabaseUser | null>(null);
  const [role, setRole] = useState<string | null>(null);
  const [userName, setUserName] = useState<string | null>(null);
  const [userPhotoURL, setUserPhotoURL] = useState<string | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile>({});
  const [isAlsoCoach, setIsAlsoCoach] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchUserData = async (uid: string) => {
    try {
      // Decide the role by actually looking the account up, not by a localStorage
      // hint. A student who signed in on a new browser (hint never set), cleared
      // their cache, or picked the wrong login tab used to be looked up only in
      // `users`, found nothing, and hit the "access error" screen. We now check
      // both tables: staff live in `users`, students in `students`. RLS still
      // only lets each user read their own row, so this is safe for every role.
      const intendedRole = typeof window !== "undefined" ? localStorage.getItem("intendedRole") : null;
      const [staffRes, studentRes] = await Promise.all([
        supabase.from("users").select("*").eq("id", uid).maybeSingle(),
        supabase.from("students").select("*").eq("id", uid).maybeSingle(),
      ]);
      const staff = staffRes.data;
      const student = studentRes.data;

      // If an account somehow exists in both, honour the side they logged in from;
      // otherwise default to the staff (higher-privilege) view.
      const useStudent = !!student && (!staff || intendedRole === "student");

      if (staff && !useStudent) {
        setRole(staff.role || "coach");
        setUserName(staff.name || "User");
        setUserPhotoURL(staff.photo_url || null);
        setUserProfile(staff);
        setIsAlsoCoach(staff.is_also_coach || false);
        return staff.role || "coach";
      }

      if (student) {
        setRole(student.role || "student");
        setUserName(student.name || "Student");
        setUserPhotoURL(student.photo_url || null);
        setUserProfile(student);
        setIsAlsoCoach(false);
        return student.role || "student";
      }

      // Signed in but no profile row in either table (a just-created signup not
      // yet provisioned, or an orphaned login). Send to onboarding to complete a
      // student profile instead of the dead-end "access error" screen.
      setRole("onboarding");
      setUserName("New Student");
      setIsAlsoCoach(false);
      return "onboarding";
    } catch {
      setRole(null);
      setUserName(null);
      return null;
    }
  };

  // Wrapper for fetchUserData with timeout to prevent infinite loading
  const fetchUserDataWithTimeout = async (uid: string) => {
    return new Promise<string | null>((resolve) => {
      const timer = setTimeout(() => {
        resolve(null);
      }, 8000);

      fetchUserData(uid).then((res) => {
        clearTimeout(timer);
        resolve(res);
      }).catch(() => {
        clearTimeout(timer);
        resolve(null);
      });
    });
  };

  const login = async (email: string, password: string) => {
    try {
      setError(null);
      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (signInError) {
        let errorMessage = "Failed to login. Please try again.";
        if (signInError.message.includes("Invalid login")) {
          errorMessage = "Invalid email or password.";
        } else if (signInError.message.includes("Email not confirmed")) {
          errorMessage = "Please confirm your email first.";
        } else {
          errorMessage = "Failed to login. Please try again.";
        }
        setError(errorMessage);
        throw new Error(errorMessage);
      }

      const userRole = await fetchUserData(data.user.id);
      return { success: true, role: userRole };
    } catch (err) {
      if (err instanceof Error && !error) {
        setError(err.message);
      }
      throw err;
    }
  };

  const logout = async () => {
    try {
      await supabase.auth.signOut();
      setUser(null);
      setRole(null);
      setUserName(null);
      setUserPhotoURL(null);
      setUserProfile({});
      setIsAlsoCoach(false);
      setError(null);
      window.location.href = "/";
    } catch (err) {
      setError("Failed to logout");
      throw err;
    }
  };

  const signup = async (email: string, password: string, name: string, role: "coach" | "student" = "student", registrationNumber: string = "PENDING") => {
    try {
      setError(null);
      const { data, error: signUpError } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { name, role, registration_number: registrationNumber },
        },
      });

      if (signUpError) {
        let errorMessage = "Failed to create account. Please try again.";
        if (signUpError.message.includes("Password")) {
          errorMessage = "Password should be at least 8 characters.";
        } else {
          // Generic message to prevent account enumeration
          errorMessage = "Failed to create account. Please check your details and try again.";
        }
        setError(errorMessage);
        throw new Error(errorMessage);
      }

      if (data.user) {
        await fetchUserData(data.user.id);
      }
      return { success: true, role };
    } catch (err) {
      if (err instanceof Error && !error) {
        setError(err.message);
      }
      throw err;
    }
  };

  useEffect(() => {
    let mounted = true;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      // Auto-redirect to reset password page on recovery event
      if (event === "PASSWORD_RECOVERY") {
        if (typeof window !== "undefined" && !window.location.pathname.includes("/reset-password")) {
          window.location.href = "/reset-password";
          return;
        }
      }

      const currentUser = session?.user || null;
      if (mounted) setUser(currentUser);

      if (currentUser) {
        // Do NOT await this, it will deadlock GoTrueClient's initialization loop!
        fetchUserDataWithTimeout(currentUser.id).then(() => {
          if (mounted) setLoading(false);
        });
      } else {
        if (mounted) {
          setRole(null);
          setUserName(null);
          setUserPhotoURL(null);
          setUserProfile({});
          setIsAlsoCoach(false);
          setLoading(false);
        }
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  // Persistent login: Supabase persists the session and auto-refreshes tokens,
  // so users stay signed in across refreshes and revisits. The timer below is a
  // separate safety net that signs a user out after 30 minutes of *inactivity*
  // while a tab is left open (e.g. on a shared computer).
  useEffect(() => {
    if (!user) return; // Only track inactivity when logged in

    let timeoutId: NodeJS.Timeout;

    const performLogout = async () => {
      try {
        await supabase.auth.signOut();
        window.location.href = "/signin?reason=timeout";
      } catch {
        window.location.href = "/signin?reason=timeout";
      }
    };

    const resetTimer = () => {
      clearTimeout(timeoutId);
      // Auto-logout after 30 minutes of inactivity
      timeoutId = setTimeout(performLogout, 30 * 60 * 1000);
    };

    resetTimer();

    let throttleTimer = false;
    const handleActivity = () => {
      if (!throttleTimer) {
        resetTimer();
        throttleTimer = true;
        setTimeout(() => { throttleTimer = false; }, 2000);
      }
    };

    const events = ["mousedown", "mousemove", "keydown", "scroll", "touchstart"];
    events.forEach(event => window.addEventListener(event, handleActivity, { passive: true }));

    return () => {
      clearTimeout(timeoutId);
      events.forEach(event => window.removeEventListener(event, handleActivity));
    };
  }, [user]);

  const refreshUserData = async () => {
    if (user) {
      await fetchUserData(user.id);
    }
  };

  const value: AuthContextType = {
    user,
    role,
    userName,
    userPhotoURL,
    userProfile,
    isAlsoCoach,
    loading,
    error,
    login,
    logout,
    signup,
    refreshUserData,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

export default AuthContext;
