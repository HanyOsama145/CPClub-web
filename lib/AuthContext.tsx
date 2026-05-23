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
  signup: (email: string, password: string, name: string) => Promise<{ success: boolean; role: string }>;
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
      const { data, error: fetchError } = await supabase
        .from("users")
        .select("*")
        .eq("id", uid)
        .single();

      if (fetchError || !data) {
        console.warn("No user profile found:", fetchError?.message);
        setRole("coach");
        setUserName("User");
        setIsAlsoCoach(false);
        return "coach";
      }

      setRole(data.role || "coach");
      setUserName(data.name || "User");
      setUserPhotoURL(data.photo_url || null);
      setUserProfile(data);
      setIsAlsoCoach(data.is_also_coach || false);
      return data.role;
    } catch (err) {
      console.error("Error fetching user data:", err);
      setRole("coach");
      setUserName("User");
      return "coach";
    }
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
          errorMessage = signInError.message;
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

  const signup = async (email: string, password: string, name: string) => {
    try {
      setError(null);
      const { data, error: signUpError } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { name, role: "coach" },
        },
      });

      if (signUpError) {
        let errorMessage = "Failed to create account. Please try again.";
        if (signUpError.message.includes("already registered")) {
          errorMessage = "An account with this email already exists.";
        } else if (signUpError.message.includes("Password")) {
          errorMessage = "Password should be at least 6 characters.";
        } else {
          errorMessage = signUpError.message;
        }
        setError(errorMessage);
        throw new Error(errorMessage);
      }

      if (data.user) {
        await fetchUserData(data.user.id);
      }
      return { success: true, role: "coach" };
    } catch (err) {
      if (err instanceof Error && !error) {
        setError(err.message);
      }
      throw err;
    }
  };

  useEffect(() => {
    let initialLoad = true;

    // Listen to auth state changes (this also fires on initial load)
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, session) => {
      const currentUser = session?.user || null;
      setUser(currentUser);

      if (currentUser) {
        await fetchUserData(currentUser.id);
      } else {
        setRole(null);
        setUserName(null);
        setUserPhotoURL(null);
        setUserProfile({});
        setIsAlsoCoach(false);
      }

      if (initialLoad) {
        initialLoad = false;
        setLoading(false);
      }
    });

    // Fallback: if onAuthStateChange doesn't fire within 2s, stop loading
    const timeout = setTimeout(() => {
      if (initialLoad) {
        initialLoad = false;
        setLoading(false);
      }
    }, 2000);

    return () => {
      subscription.unsubscribe();
      clearTimeout(timeout);
    };
  }, []);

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
      {!loading && children}
    </AuthContext.Provider>
  );
};

export default AuthContext;
