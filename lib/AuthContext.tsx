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
    console.log("[AuthContext] fetchUserData started for uid:", uid);
    try {
      const intendedRole = typeof window !== 'undefined' ? localStorage.getItem('intendedRole') : null;
      console.log("[AuthContext] intendedRole:", intendedRole);

      // Fetch profile photo from unified profiles table
      const { data: profileData } = await supabase
        .from("profiles")
        .select("photo_url")
        .eq("id", uid)
        .single();
      const profilePhoto = profileData?.photo_url || null;

      if (intendedRole === 'student') {
        const { data: studentData, error: studentError } = await supabase
          .from("students")
          .select("*")
          .eq("id", uid)
          .single();

        console.log("[AuthContext] student fetch result:", { studentData, studentError });
        if (studentError || !studentData) {
          // Signed in as student but has no profile -> send to onboarding
          setRole("onboarding");
          setUserName("New Student");
          setIsAlsoCoach(false);
          return "onboarding";
        }

        setRole(studentData.role || "student");
        setUserName(studentData.name || "Student");
        setUserPhotoURL(profilePhoto || studentData.photo_url || null);
        setUserProfile(studentData);
        setIsAlsoCoach(false);
        return studentData.role;
      } else {
        // Coach/Admin path
        console.log("[AuthContext] fetching coach/admin path");
        const { data, error: fetchError } = await supabase
          .from("users")
          .select("*")
          .eq("id", uid)
          .single();

        console.log("[AuthContext] coach/admin fetch result:", { data, fetchError });
        if (fetchError || !data) {
          console.log("[AuthContext] setting role to null due to error or no data");
          setRole(null);
          setUserName(null);
          setIsAlsoCoach(false);
          return null;
        }

        setRole(data.role || "coach");
        setUserName(data.name || "User");
        setUserPhotoURL(profilePhoto || data.photo_url || null);
        setUserProfile(data);
        setIsAlsoCoach(data.is_also_coach || false);
        return data.role;
      }
    } catch (err) {
      console.error("[AuthContext] Error fetching user data (catch block):", err);
      setRole(null);
      setUserName(null);
      return null;
    }
  };

  // Wrapper for fetchUserData with timeout to prevent infinite loading
  const fetchUserDataWithTimeout = async (uid: string) => {
    return new Promise<string | null>((resolve) => {
      const timer = setTimeout(() => {
        console.error("[AuthContext] fetchUserData timed out after 8 seconds");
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
      console.error("Logout error:", err);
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
    console.log("[AuthContext] Main useEffect mounted");
    let mounted = true;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      console.log("[AuthContext] onAuthStateChange event:", event, "session:", session?.user?.id);
      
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
      console.log("[AuthContext] Main useEffect unmounting");
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!user) return; // Only track inactivity when logged in

    let timeoutId: NodeJS.Timeout;

    const performLogout = async () => {
      console.log("Logging out due to inactivity...");
      try {
        await supabase.auth.signOut();
        window.location.href = "/signin?reason=timeout";
      } catch (err) {
        window.location.href = "/signin?reason=timeout";
      }
    };

    const resetTimer = () => {
      clearTimeout(timeoutId);
      // Auto-logout after 30 minutes of inactivity
      timeoutId = setTimeout(performLogout, 30 * 60 * 1000);
    };

    // Initialize timer
    resetTimer();

    let throttleTimer = false;
    const handleActivity = () => {
      if (!throttleTimer) {
        resetTimer();
        throttleTimer = true;
        // Throttle to avoid excessive resets on mousemove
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
