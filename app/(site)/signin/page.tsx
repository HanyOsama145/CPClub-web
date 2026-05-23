"use client";

import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { supabase } from "@/lib/supabase";

type Role = null | "coach" | "member";

function SignInForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [selectedRole, setSelectedRole] = useState<Role>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [mounted, setMounted] = useState(false);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [lockoutUntil, setLockoutUntil] = useState<number>(0);

  useEffect(() => {
    setMounted(true);
    if (searchParams.get("reason") === "timeout") {
      setError("You have been logged out due to inactivity.");
    }
  }, [searchParams]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedRole !== "coach") return;

    // Check lockout
    const now = Date.now();
    if (lockoutUntil > now) {
      const secondsLeft = Math.ceil((lockoutUntil - now) / 1000);
      setError(`Too many failed attempts. Please wait ${secondsLeft} seconds.`);
      return;
    }

    setError("");
    setLoading(true);
    try {
      const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
      if (signInError) {
        const newAttempts = failedAttempts + 1;
        setFailedAttempts(newAttempts);

        // Progressive lockout: 5 attempts = 30s, 10 attempts = 60s, 15+ = 120s
        if (newAttempts >= 15) {
          setLockoutUntil(Date.now() + 120000);
          setError("Too many failed attempts. Account locked for 2 minutes.");
        } else if (newAttempts >= 10) {
          setLockoutUntil(Date.now() + 60000);
          setError("Too many failed attempts. Please wait 60 seconds.");
        } else if (newAttempts >= 5) {
          setLockoutUntil(Date.now() + 30000);
          setError("Too many failed attempts. Please wait 30 seconds.");
        } else {
          setError("Invalid email or password.");
        }
        setLoading(false);
        return;
      }
      // Reset on success
      setFailedAttempts(0);
      setLockoutUntil(0);
      router.push("/dashboard");
    } catch {
      setError("Something went wrong. Please try again.");
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!email) { setError("Enter your email first, then click forgot password."); return; }
    setError("");
    try {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (resetError) {
        setError(resetError.message);
        return;
      }
      setError("");
      alert("Password reset email sent! Check your inbox.");
    } catch { setError("Failed to send reset email."); }
  };

  return (
    <>
      {/* Hero Banner */}
      <section className="bg-indigo text-smoke border-b border-[rgba(242,240,239,0.08)] relative overflow-hidden">
        {/* Animated grid dots */}
        <div className="absolute inset-0 grid-bg opacity-60" />
        {/* Gradient orbs */}
        <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-coral/[0.06] rounded-full blur-[120px] -translate-y-1/2 translate-x-1/4" />
        <div className="absolute bottom-0 left-0 w-[400px] h-[400px] bg-azure/[0.08] rounded-full blur-[100px] translate-y-1/2 -translate-x-1/4" />

        <div className="relative mx-auto max-w-[1240px] px-4 sm:px-6 pt-16 sm:pt-24 pb-14 sm:pb-20">
          <div className="mono-label text-smoke/50 mb-6 sm:mb-8">SIGN IN</div>
          <div className="grid grid-cols-12 gap-6 items-end">
            <div className="col-span-12 md:col-span-8">
              <h1 className="text-[clamp(40px,7vw,88px)] font-black leading-[0.88] tracking-tightest">
                {selectedRole === null ? (
                  <>
                    Access your
                    <br />
                    <span className="text-smoke/40">dashboard</span>
                    <span className="text-coral">.</span>
                  </>
                ) : (
                  <>
                    Coach
                    <br />
                    <span className="text-smoke/40">sign in</span>
                    <span className="text-coral">.</span>
                  </>
                )}
              </h1>
            </div>
            <p className="col-span-12 md:col-span-4 text-sm text-smoke/60 leading-relaxed md:border-l border-[rgba(242,240,239,0.14)] md:pl-5">
              {selectedRole === null
                ? "Select your role to sign in. Coaches manage training sessions, tasks, and team performance."
                : "Enter your credentials to access the training dashboard and manage your team."}
            </p>
          </div>
        </div>
      </section>

      {/* Content */}
      <section className="bg-smoke">
        <div className="mx-auto max-w-[1240px] px-4 sm:px-6 py-12 sm:py-20">
          {/* Role Selection */}
          {selectedRole === null && (
            <div
              className={`max-w-[800px] mx-auto transition-all duration-500 ${mounted ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"}`}
            >
              <div className="mono-label text-onyx/40 mb-8">SELECT YOUR ROLE</div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-0 border border-onyx/10 rounded-[6px] overflow-hidden bg-white">
                {/* Coach Card */}
                <button
                  onClick={() => setSelectedRole("coach")}
                  className="group relative p-8 sm:p-10 text-left transition-all duration-300 hover:bg-indigo/[0.02] border-b md:border-b-0 md:border-r border-onyx/10"
                >
                  {/* Hover gradient */}
                  <div className="absolute inset-0 bg-gradient-to-br from-indigo/[0.03] to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />

                  <div className="relative">
                    {/* Icon */}
                    <div className="w-16 h-16 bg-indigo rounded-[6px] flex items-center justify-center mb-6 transition-all duration-300 group-hover:scale-110 group-hover:shadow-[0_8px_30px_rgba(22,27,57,0.2)] group-hover:rotate-3">
                      <svg className="w-8 h-8 text-smoke" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                      </svg>
                    </div>

                    {/* Content */}
                    <h3 className="text-[24px] font-black tracking-tight text-onyx mb-2">
                      Coach
                    </h3>
                    <p className="text-[14px] text-onyx/50 leading-relaxed mb-6 max-w-[280px]">
                      Access the training dashboard, assign tasks, and track your team&apos;s progress.
                    </p>

                    {/* Features */}
                    <div className="space-y-2.5">
                      {["Task management", "Team overview", "Performance tracking"].map((f) => (
                        <div key={f} className="flex items-center gap-2.5">
                          <div className="w-1.5 h-1.5 rounded-full bg-indigo/40 group-hover:bg-coral transition-colors duration-300" />
                          <span className="text-[12px] text-onyx/40 font-medium tracking-wide uppercase">{f}</span>
                        </div>
                      ))}
                    </div>

                    {/* Arrow */}
                    <div className="mt-8 flex items-center gap-2 text-indigo">
                      <span className="text-[13px] font-bold tracking-tight opacity-0 -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-300">
                        Continue
                      </span>
                      <svg className="w-5 h-5 transition-transform duration-300 group-hover:translate-x-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
                      </svg>
                    </div>
                  </div>
                </button>

                {/* Member Card (Disabled) */}
                <div className="relative p-8 sm:p-10 text-left cursor-default">
                  {/* Coming Soon overlay */}
                  <div className="absolute inset-0 bg-smoke/40" />

                  <div className="relative opacity-40">
                    {/* Icon */}
                    <div className="w-16 h-16 bg-onyx/[0.06] rounded-[6px] flex items-center justify-center mb-6">
                      <svg className="w-8 h-8 text-onyx/30" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                      </svg>
                    </div>

                    <h3 className="text-[24px] font-black tracking-tight text-onyx/40 mb-2">
                      Member
                    </h3>
                    <p className="text-[14px] text-onyx/30 leading-relaxed mb-6 max-w-[280px]">
                      View your assignments, track progress, and access club resources.
                    </p>

                    <div className="space-y-2.5">
                      {["View assignments", "Track progress", "Club resources"].map((f) => (
                        <div key={f} className="flex items-center gap-2.5">
                          <div className="w-1.5 h-1.5 rounded-full bg-onyx/10" />
                          <span className="text-[12px] text-onyx/20 font-medium tracking-wide uppercase">{f}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Coming Soon Badge */}
                  <div className="absolute top-6 right-6 z-10">
                    <div className="flex items-center gap-1.5 bg-onyx/[0.04] border border-onyx/[0.08] rounded-full px-3 py-1.5">
                      <div className="w-1.5 h-1.5 rounded-full bg-coral/60 animate-pulse" />
                      <span className="mono-label text-[10px] text-onyx/40">COMING SOON</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Bottom note */}
              <div className="mt-8 flex items-center justify-center gap-3 text-onyx/30">
                <div className="h-px flex-1 max-w-[80px] bg-onyx/10" />
                <span className="text-[12px] font-medium tracking-wide">
                  New coach? Contact your admin for access
                </span>
                <div className="h-px flex-1 max-w-[80px] bg-onyx/10" />
              </div>
            </div>
          )}

          {/* Coach Login Form */}
          {selectedRole === "coach" && (
            <div className={`max-w-[520px] mx-auto transition-all duration-500 ${mounted ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"}`}>
              {/* Back button */}
              <button
                onClick={() => { setSelectedRole(null); setError(""); setEmail(""); setPassword(""); }}
                className="flex items-center gap-2 text-onyx/30 hover:text-onyx text-[13px] font-medium mb-8 transition-colors group"
              >
                <svg className="w-4 h-4 transition-transform duration-200 group-hover:-translate-x-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
                Back to role selection
              </button>

              {/* Form Card */}
              <div className="border border-onyx/10 rounded-[6px] bg-white overflow-hidden">
                {/* Card Header */}
                <div className="bg-indigo px-6 sm:px-8 py-6 flex items-center gap-4">
                  <div className="w-12 h-12 bg-white/10 rounded-[6px] flex items-center justify-center backdrop-blur-sm border border-white/[0.06]">
                    <svg className="w-6 h-6 text-smoke" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                    </svg>
                  </div>
                  <div>
                    <h2 className="text-[18px] font-black text-smoke tracking-tight">Coach Login</h2>
                    <p className="text-smoke/50 text-[12px] font-medium">Enter your credentials to continue</p>
                  </div>
                </div>

                {/* Form Body */}
                <div className="px-6 sm:px-8 py-8">
                  <form onSubmit={handleSubmit} className="space-y-5">
                    {/* Error */}
                    {error && (
                      <div className="bg-coral/[0.05] border border-coral/15 rounded-[6px] px-4 py-3 flex items-start gap-3">
                        <svg className="w-5 h-5 text-coral flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        <p className="text-[13px] text-coral font-medium">{error}</p>
                      </div>
                    )}

                    {/* Email */}
                    <div>
                      <label className="block text-[12px] font-bold text-onyx/60 uppercase tracking-wider mb-2">Email Address</label>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                          <svg className="w-[18px] h-[18px] text-onyx/20" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                          </svg>
                        </div>
                        <input
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          required
                          autoFocus
                          placeholder="you@example.com"
                          className="w-full pl-11 pr-4 py-3.5 bg-smoke/50 border border-onyx/10 rounded-[6px] text-[15px] text-onyx placeholder-onyx/20 focus:outline-none focus:border-indigo/40 focus:ring-2 focus:ring-indigo/[0.08] focus:bg-white transition-all duration-200"
                        />
                      </div>
                    </div>

                    {/* Password */}
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <label className="block text-[12px] font-bold text-onyx/60 uppercase tracking-wider">Password</label>
                        <button
                          type="button"
                          onClick={handleForgotPassword}
                          className="text-[12px] text-indigo/60 hover:text-indigo font-semibold transition-colors"
                        >
                          Forgot?
                        </button>
                      </div>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                          <svg className="w-[18px] h-[18px] text-onyx/20" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                          </svg>
                        </div>
                        <input
                          type={showPassword ? "text" : "password"}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          required
                          placeholder="Enter your password"
                          className="w-full pl-11 pr-12 py-3.5 bg-smoke/50 border border-onyx/10 rounded-[6px] text-[15px] text-onyx placeholder-onyx/20 focus:outline-none focus:border-indigo/40 focus:ring-2 focus:ring-indigo/[0.08] focus:bg-white transition-all duration-200"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          tabIndex={-1}
                          className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-onyx/20 hover:text-onyx/50 transition-colors"
                        >
                          {showPassword ? (
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M3 3l18 18" />
                            </svg>
                          ) : (
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                            </svg>
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Submit */}
                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full py-3.5 mt-2 bg-indigo text-smoke text-[15px] font-bold tracking-tight rounded-[6px] transition-all duration-200 hover:bg-onyx hover:shadow-[0_4px_20px_rgba(11,12,11,0.15)] active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2.5"
                    >
                      {loading ? (
                        <>
                          <svg className="animate-spin w-[18px] h-[18px]" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                          </svg>
                          Signing in...
                        </>
                      ) : (
                        <>
                          Sign In
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
                          </svg>
                        </>
                      )}
                    </button>
                  </form>
                </div>

                {/* Card Footer */}
                <div className="px-6 sm:px-8 py-5 bg-smoke/50 border-t border-onyx/[0.06] flex items-center justify-between">
                  <p className="text-[12px] text-onyx/30 font-medium">
                    New coach? Contact your admin.
                  </p>
                  <div className="flex items-center gap-1.5">
                    <div className="w-1.5 h-1.5 rounded-full bg-green/60" />
                    <span className="text-[11px] text-onyx/30 font-medium">Secure login</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>
    </>
  );
}

export default function SignInPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-smoke flex items-center justify-center">
        <div className="relative w-16 h-16 mx-auto mb-6">
          <div className="absolute inset-0 rounded-full border-4 border-indigo/20"></div>
          <div className="absolute inset-0 rounded-full border-4 border-transparent border-t-indigo animate-spin"></div>
        </div>
      </div>
    }>
      <SignInForm />
    </Suspense>
  );
}
