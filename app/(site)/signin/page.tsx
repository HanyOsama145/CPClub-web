"use client";

import { useState, useEffect, Suspense, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { Turnstile } from "@marsidev/react-turnstile";
import { useDialog } from "@/lib/DialogContext";

type Role = null | "coach" | "student";

// Supabase's weak-password error dumps the raw character sets (a-z, A-Z, 0-9…).
// Show a clean, human message instead.
const prettyAuthError = (m?: string): string => {
  const msg = m || "Something went wrong. Please try again.";
  if (/password/i.test(msg) && /(contain|least one|weak|character|strength|requirement)/i.test(msg))
    return "Password too weak. Use at least 6 characters with an uppercase letter, a lowercase letter and a number.";
  return msg;
};

function SignInForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { showSuccess } = useDialog();
  const [selectedRole, setSelectedRole] = useState<Role>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [registrationNumber, setRegistrationNumber] = useState("");
  const [phone, setPhone] = useState("");
  const [isSignUp, setIsSignUp] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [mounted, setMounted] = useState(false);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [lockoutUntil, setLockoutUntil] = useState<number>(0);
  const [captchaToken, setCaptchaToken] = useState("");
  const turnstileRef = useRef<any>(null);

  useEffect(() => {
    setMounted(true);
    if (searchParams.get("reason") === "timeout") {
      setError("You have been logged out due to inactivity.");
    }
  }, [searchParams]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRole) return;

    // Check lockout
    const now = Date.now();
    if (lockoutUntil > now) {
      const secondsLeft = Math.ceil((lockoutUntil - now) / 1000);
      setError(`Too many failed attempts. Please wait ${secondsLeft} seconds.`);
      return;
    }

    if (!captchaToken) {
      setError("Please complete the captcha.");
      return;
    }

    setError("");
    setSuccessMsg("");
    setLoading(true);
    try {
      if (isSignUp && selectedRole === "student") {
        if (!name || !registrationNumber || !phone.trim()) {
          setError("Name, Registration Number and Phone are required.");
          setLoading(false);
          return;
        }

        const { data, error: signUpError } = await supabase.auth.signUp({
          email,
          password,
          options: {
            captchaToken,
            data: { name, role: "student", registration_number: registrationNumber, phone: phone.trim() },
          },
        });

        if (signUpError) {
          setError(prettyAuthError(signUpError.message));
          setLoading(false);
          setCaptchaToken("");
          turnstileRef.current?.reset();
          return;
        }

        if (data.user) {
          if (!data.session) {
            setSuccessMsg("Success! Please check your email to verify your account before signing in.");
            setLoading(false);
            return;
          }
          setFailedAttempts(0);
          setLockoutUntil(0);
          router.push("/dashboard");
        }
      } else {
        localStorage.setItem('intendedRole', selectedRole || 'student');
        const { error: signInError } = await supabase.auth.signInWithPassword({ email, password, options: { captchaToken } });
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
          setCaptchaToken("");
          turnstileRef.current?.reset();
          return;
        }
        // Reset on success
        setFailedAttempts(0);
        setLockoutUntil(0);
        router.push("/dashboard");
      }
    } catch (err: any) {
      setError(prettyAuthError(err.message));
      setLoading(false);
      setCaptchaToken("");
      turnstileRef.current?.reset();
    }
  };

  const handleForgotPassword = async () => {
    if (!email) { setError("Enter your email first, then click forgot password."); return; }
    if (!captchaToken) { setError("Please complete the captcha before requesting a password reset."); return; }
    setError("");
    try {
      const redirectTo = `${window.location.origin}/reset-password`;
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo,
        captchaToken,
      });
      if (resetError) {
        setError(resetError.message);
        return;
      }
      setError("");
      showSuccess("Check your inbox for the reset link.", "Password reset email sent");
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
                ) : selectedRole === "coach" ? (
                  <>
                    Coach
                    <br />
                    <span className="text-smoke/40">sign in</span>
                    <span className="text-coral">.</span>
                  </>
                ) : (
                  <>
                    Student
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
                : selectedRole === "coach"
                  ? "Enter your credentials to access the training dashboard and manage your team."
                  : "Enter your credentials to view your assignments and track your progress."}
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
                    <h3 className="text-[24px] font-black tracking-tight text-onyx mb-2">Coach</h3>
                    <p className="text-[14px] text-onyx/50 leading-relaxed mb-6 max-w-[280px]">
                      Access the training dashboard, assign tasks, and track your team&apos;s progress.
                    </p>
                    <div className="space-y-2.5">
                      {["Task management", "Team overview", "Performance tracking"].map((f) => (
                        <div key={f} className="flex items-center gap-2.5">
                          <div className="w-1.5 h-1.5 rounded-full bg-indigo/40 group-hover:bg-coral transition-colors duration-300" />
                          <span className="text-[12px] text-onyx/40 font-medium tracking-wide uppercase">{f}</span>
                        </div>
                      ))}
                    </div>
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

                {/* Student Card */}
                <button
                  onClick={() => setSelectedRole("student")}
                  className="group relative p-8 sm:p-10 text-left transition-all duration-300 hover:bg-emerald/[0.02] border-b md:border-b-0 border-onyx/10"
                >
                  <div className="absolute inset-0 bg-gradient-to-br from-emerald/[0.03] to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
                  <div className="relative">
                    <div className="w-16 h-16 bg-emerald-500 rounded-[6px] flex items-center justify-center mb-6 transition-all duration-300 group-hover:scale-110 group-hover:shadow-[0_8px_30px_rgba(16,185,129,0.2)] group-hover:rotate-3">
                      <svg className="w-8 h-8 text-smoke" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                      </svg>
                    </div>
                    <h3 className="text-[24px] font-black tracking-tight text-onyx mb-2">Student</h3>
                    <p className="text-[14px] text-onyx/50 leading-relaxed mb-6 max-w-[280px]">
                      View your assignments, track progress, and access club resources.
                    </p>
                    <div className="space-y-2.5">
                      {["View assignments", "Track progress", "Club resources"].map((f) => (
                        <div key={f} className="flex items-center gap-2.5">
                          <div className="w-1.5 h-1.5 rounded-full bg-emerald-500/40 group-hover:bg-coral transition-colors duration-300" />
                          <span className="text-[12px] text-onyx/40 font-medium tracking-wide uppercase">{f}</span>
                        </div>
                      ))}
                    </div>
                    <div className="mt-8 flex items-center gap-2 text-emerald-500">
                      <span className="text-[13px] font-bold tracking-tight opacity-0 -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-300">
                        Continue
                      </span>
                      <svg className="w-5 h-5 transition-transform duration-300 group-hover:translate-x-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
                      </svg>
                    </div>
                  </div>
                </button>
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

          {/* Login Form */}
          {selectedRole !== null && (
            <div className={`max-w-[520px] mx-auto transition-all duration-500 ${mounted ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"}`}>
              {/* Back button & Title */}
              <div className="flex items-center justify-between mb-8">
                <button
                  onClick={() => { setSelectedRole(null); setError(""); setEmail(""); setPassword(""); setIsSignUp(false); }}
                  className="flex items-center gap-2 text-onyx/30 hover:text-onyx text-[13px] font-medium transition-colors group"
                >
                  <svg className="w-4 h-4 transition-transform duration-200 group-hover:-translate-x-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                  </svg>
                  Back to roles
                </button>
                {selectedRole === "student" && (
                  <button
                    onClick={() => setIsSignUp(!isSignUp)}
                    className="text-[13px] font-medium text-indigo hover:text-indigo/80 transition-colors"
                  >
                    {isSignUp ? "Already have an account? Sign in" : "Need an account? Sign up"}
                  </button>
                )}
              </div>

              {/* Form Card */}
              <div className="border border-onyx/10 rounded-[8px] bg-white shadow-lg overflow-hidden">
                {/* Card Header */}
                <div className="bg-indigo px-6 sm:px-8 py-6 flex items-center gap-4">
                  <div className="w-12 h-12 bg-white/10 rounded-[6px] flex items-center justify-center backdrop-blur-sm border border-white/[0.06]">
                    <svg className="w-6 h-6 text-smoke" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                    </svg>
                  </div>
                  <div>
                    <h2 className="text-[18px] font-black text-smoke tracking-tight">
                      {selectedRole === "coach" ? "Coach Login" : isSignUp ? "Student Sign Up" : "Student Login"}
                    </h2>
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

                    {/* Success Message */}
                    {successMsg && (
                      <div className="bg-green/10 border border-green/20 rounded-[6px] px-4 py-3 flex items-start gap-3">
                        <svg className="w-5 h-5 text-green flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        <p className="text-[13px] text-green font-medium leading-relaxed">{successMsg}</p>
                      </div>
                    )}

                    {/* Name (Only for Sign Up) */}
                    {isSignUp && selectedRole === "student" && (
                      <div>
                        <label className="block text-[12px] font-bold text-onyx/60 uppercase tracking-wider mb-2">Full Name</label>
                        <input
                          type="text"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          required
                          placeholder="John Doe"
                          className="w-full px-4 py-3.5 bg-smoke/50 border border-onyx/10 rounded-[6px] text-[15px] text-onyx placeholder-onyx/20 focus:outline-none focus:border-indigo/40 focus:ring-2 focus:ring-indigo/[0.08] focus:bg-white transition-all duration-200"
                        />
                      </div>
                    )}

                    {/* Registration Number (Only for Sign Up) */}
                    {isSignUp && selectedRole === "student" && (
                      <div>
                        <label className="block text-[12px] font-bold text-onyx/60 uppercase tracking-wider mb-2">Registration Number</label>
                        <input
                          type="text"
                          value={registrationNumber}
                          onChange={(e) => setRegistrationNumber(e.target.value)}
                          required
                          placeholder="e.g. 20XXXXXX"
                          className="w-full px-4 py-3.5 bg-smoke/50 border border-onyx/10 rounded-[6px] text-[15px] text-onyx placeholder-onyx/20 focus:outline-none focus:border-indigo/40 focus:ring-2 focus:ring-indigo/[0.08] focus:bg-white transition-all duration-200"
                        />
                      </div>
                    )}

                    {/* Phone (Only for Sign Up) */}
                    {isSignUp && selectedRole === "student" && (
                      <div>
                        <label className="block text-[12px] font-bold text-onyx/60 uppercase tracking-wider mb-2">Phone Number</label>
                        <input
                          type="tel"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          required
                          placeholder="01XXXXXXXXX"
                          className="w-full px-4 py-3.5 bg-smoke/50 border border-onyx/10 rounded-[6px] text-[15px] text-onyx placeholder-onyx/20 focus:outline-none focus:border-indigo/40 focus:ring-2 focus:ring-indigo/[0.08] focus:bg-white transition-all duration-200"
                        />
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

                    {/* Captcha */}
                    {process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY && (
                      <div className="flex justify-center mt-2">
                        <Turnstile
                          ref={turnstileRef}
                          siteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY}
                          onSuccess={(token) => setCaptchaToken(token)}
                          onError={() => setError("Captcha verification failed. Please try again.")}
                          onExpire={() => setCaptchaToken("")}
                          options={{ theme: "light" }}
                        />
                      </div>
                    )}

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
                          {isSignUp ? "Signing up..." : "Signing in..."}
                        </>
                      ) : (
                        <>
                          {isSignUp ? "Sign Up" : "Sign In"}
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
                          </svg>
                        </>
                      )}
                    </button>
                  </form>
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
