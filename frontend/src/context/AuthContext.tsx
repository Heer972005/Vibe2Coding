"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import { 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  signOut, 
  onAuthStateChanged,
  User as FirebaseUser
} from "firebase/auth";
import { auth, IS_MOCK_MODE } from "@/lib/firebase";
import { fetchWithAuth } from "@/lib/api";

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: "citizen" | "repair_team" | "authority";
  reputationPoints?: number;
  badges?: string[];
}

interface AuthContextType {
  user: UserProfile | null;
  loading: boolean;
  error: string | null;
  login: (email: string, password: string) => Promise<void>;
  signup: (email: string, password: string, displayName: string, role: "citizen" | "repair_team" | "authority") => Promise<void>;
  logout: () => Promise<void>;
  clearError: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const clearError = () => setError(null);

  // Helper to fetch user details from backend database and set state
  const fetchAndSetUserProfile = async (token: string) => {
    try {
      localStorage.setItem("auth_token", token);
      const profile = await fetchWithAuth("/api/me");
      setUser(profile);
    } catch (err: unknown) {
      console.error("Failed to fetch user profile:", err);
      setError("Failed to retrieve user profile from the database.");
      setUser(null);
      localStorage.removeItem("auth_token");
    }
  };

  // Login handler
  const login = async (email: string, password: string) => {
    setLoading(true);
    setError(null);
    try {
      if (IS_MOCK_MODE) {
        // Mock Login Flow
        const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"}/api/auth/login`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password }),
        });
        
        if (!res.ok) {
          const errData = await res.json().catch(() => ({ detail: "Invalid credentials" }));
          throw new Error(errData.detail || "Login failed");
        }
        
        const data = await res.json();
        await fetchAndSetUserProfile(data.token);
      } else {
        // Real Firebase Login Flow
        if (!auth) throw new Error("Firebase Auth is not initialized.");
        const userCredential = await signInWithEmailAndPassword(auth, email, password);
        const token = await userCredential.user.getIdToken();
        await fetchAndSetUserProfile(token);
      }
    } catch (err: unknown) {
      console.error("Login error:", err);
      const message = err instanceof Error ? err.message : "Invalid email or password";
      setError(message);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  // Signup handler
  const signup = async (
    email: string, 
    password: string, 
    displayName: string, 
    role: "citizen" | "repair_team" | "authority"
  ) => {
    setLoading(true);
    setError(null);
    try {
      if (IS_MOCK_MODE) {
        // Mock Signup Flow
        const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"}/api/auth/register`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, displayName, role, password }),
        });
        
        if (!res.ok) {
          const errData = await res.json().catch(() => ({ detail: "Registration failed" }));
          throw new Error(errData.detail || "Registration failed");
        }
        
        const data = await res.json();
        await fetchAndSetUserProfile(data.token);
      } else {
        // Real Firebase Signup Flow
        if (!auth) throw new Error("Firebase Auth is not initialized.");
        const userCredential = await createUserWithEmailAndPassword(auth, email, password);
        const token = await userCredential.user.getIdToken();
        
        // Register user profile on backend
        const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"}/api/auth/register`, {
          method: "POST",
          headers: { 
            "Content-Type": "application/json",
            "Authorization": `Bearer ${token}`
          },
          body: JSON.stringify({
            uid: userCredential.user.uid,
            email,
            displayName,
            role,
          }),
        });
        
        if (!res.ok) {
          const errData = await res.json().catch(() => ({ detail: "Failed to store user profile" }));
          throw new Error(errData.detail || "Failed to store user profile");
        }
        
        await fetchAndSetUserProfile(token);
      }
    } catch (err: unknown) {
      console.error("Signup error:", err);
      const message = err instanceof Error ? err.message : "Failed to create account";
      setError(message);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  // Logout handler
  const logout = async () => {
    setLoading(true);
    try {
      if (!IS_MOCK_MODE && auth) {
        await signOut(auth);
      }
    } catch (err) {
      console.error("Firebase signOut error:", err);
    } finally {
      localStorage.removeItem("auth_token");
      setUser(null);
      setLoading(false);
    }
  };

  // Auth observer on mount
  useEffect(() => {
    if (IS_MOCK_MODE) {
      // Mock Auth observer
      const mockToken = localStorage.getItem("auth_token");
      if (mockToken && mockToken.startsWith("mock-token:")) {
        fetchAndSetUserProfile(mockToken).finally(() => setLoading(false));
      } else {
        setLoading(false);
      }
    } else {
      // Firebase Auth observer
      if (!auth) {
        setLoading(false);
        return;
      }
      
      const unsubscribe = onAuthStateChanged(auth, async (firebaseUser: FirebaseUser | null) => {
        if (firebaseUser) {
          try {
            const token = await firebaseUser.getIdToken();
            await fetchAndSetUserProfile(token);
          } catch (err) {
            console.error("Error setting token on auth state change:", err);
            setUser(null);
          }
        } else {
          setUser(null);
          localStorage.removeItem("auth_token");
        }
        setLoading(false);
      });
      
      return () => unsubscribe();
    }
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, error, login, signup, logout, clearError }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
