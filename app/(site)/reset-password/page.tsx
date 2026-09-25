"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { useDialog } from "@/lib/DialogContext";

// Turn Supabase's raw weak-password error (which lists a-z, A-Z, 0-9…) into a clean message.
const prettyAuthError = (m?: string): string => {
  const msg = m || "Something went wrong. Please try again.";
  if (/password/i.test(msg) && /(contain|least one|weak|character|strength|requirement)/i.test(msg))
    return "Password too weak. Use at least 6 characters with an uppercase letter, a lowercase letter and a number.";
  return msg;
};

export default function ResetPasswordPage() {
  const router = useRouter();
  const { showSuccess } = useDialog();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);

    // Check URL hash for errors (e.g. if the reset link expired or was already used)
    if (window.location.hash) {
      const hashParams = new URLSearchParams(window.location.hash.substring(1));
      const hashError = hashParams.get("error_description");
      if (hashError) {
        setError(hashError.replace(/\+/g, ' '));
        setTimeout(() => {
          window.history.replaceState(null, "", window.location.pathname);
        }, 100);
      }
    }

    const { data: authListener } = supabase.auth.onAuthStateChange(
      async (event) => {
        if (event === "PASSWORD_RECOVERY") {
          // This confirms the user clicked the reset link successfully.
          setTimeout(() => {
            window.history.replaceState(null, "", window.location.pathname);
          }, 100);
        }
      }
    );

    return () => {
      authListener.subscription.unsubscribe();
    };
  }, []);

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    
    setError("");
    setLoading(true);
    
    try {
      const { error: updateError } = await supabase.auth.updateUser({
        password: password
      });

      if (updateError) {
        setError(prettyAuthError(updateError.message));
        setLoading(false);
        return;
      }
      
      // Successfully updated!
      showSuccess("You can now access your dashboard.", "Password updated");
      router.push("/dashboard");
    } catch {
      setError("Something went wrong. Please try again.");
      setLoading(false);
    }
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
          <div className="mono-label text-smoke/50 mb-6 sm:mb-8">SECURE ACCESS</div>
          <div className="grid grid-cols-12 gap-6 items-end">
            <div className="col-span-12 md:col-span-8">
              <h1 className="text-[clamp(40px,7vw,88px)] font-black leading-[0.88] tracking-tightest">
                Reset your
                <br />
                <span className="text-smoke/40">password</span>
                <span className="text-coral">.</span>
              </h1>
            </div>
            <p className="col-span-12 md:col-span-4 text-sm text-smoke/60 leading-relaxed md:border-l border-[rgba(242,240,239,0.14)] md:pl-5">
              Enter a new secure password for your CPClub account below.
            </p>
          </div>
        </div>
      </section>

      {/* Content */}
      <section className="bg-smoke">
        <div className="mx-auto max-w-[1240px] px-4 sm:px-6 py-12 sm:py-20">
          <div className={`max-w-[520px] mx-auto transition-all duration-500 ${mounted ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"}`}>
            
            {/* Form Card */}
            <div className="border border-onyx/10 rounded-[6px] bg-white overflow-hidden">
              {/* Card Header */}
              <div className="bg-indigo px-6 sm:px-8 py-6 flex items-center gap-4">
                <div className="w-12 h-12 bg-white/10 rounded-[6px] flex items-center justify-center backdrop-blur-sm border border-white/[0.06]">
                  <svg className="w-6 h-6 text-smoke" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
                  </svg>
                </div>
                <div>
                  <h2 className="text-[18px] font-black text-smoke tracking-tight">New Password</h2>
                  <p className="text-smoke/50 text-[12px] font-medium">Please enter your new password</p>
                </div>
              </div>

              {/* Form Body */}
              <div className="px-6 sm:px-8 py-8">
                <form onSubmit={handleResetPassword} className="space-y-5">
                  {/* Error */}
                  {error && (
                    <div className="bg-coral/[0.05] border border-coral/15 rounded-[6px] px-4 py-3 flex items-start gap-3">
                      <svg className="w-5 h-5 text-coral flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      <p className="text-[13px] text-coral font-medium">{error}</p>
                    </div>
                  )}

                  {/* Password */}
                  <div>
                    <label className="block text-[12px] font-bold text-onyx/60 uppercase tracking-wider mb-2">New Password</label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                        <svg className="w-[18px] h-[18px] text-onyx/20" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                        </svg>
                      </div>
                      <input
                        type={showPw ? "text" : "password"}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                        autoFocus
                        placeholder="Enter new password"
                        className="w-full pl-11 pr-11 py-3.5 bg-smoke/50 border border-onyx/10 rounded-[6px] text-[15px] text-onyx placeholder-onyx/20 focus:outline-none focus:border-indigo/40 focus:ring-2 focus:ring-indigo/[0.08] focus:bg-white transition-all duration-200"
                      />
                      <button type="button" onClick={() => setShowPw((v) => !v)} aria-label={showPw ? "Hide password" : "Show password"}
                        className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-onyx/30 hover:text-onyx/70 transition-colors">
                        {showPw ? (
                          <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" strokeWidth={1.6} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M3 3l18 18M10.6 10.6a2 2 0 002.8 2.8M9.9 4.2A9.1 9.1 0 0112 4c5 0 9 4.5 9 8a11 11 0 01-2.2 3.4M6.1 6.1A11 11 0 003 12c0 3.5 4 8 9 8 1.4 0 2.7-.3 3.9-.8" /></svg>
                        ) : (
                          <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" strokeWidth={1.6} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z" /><circle cx="12" cy="12" r="3" /></svg>
                        )}
                      </button>
                    </div>
                  </div>
                  
                  {/* Confirm Password */}
                  <div>
                    <label className="block text-[12px] font-bold text-onyx/60 uppercase tracking-wider mb-2">Confirm Password</label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                        <svg className="w-[18px] h-[18px] text-onyx/20" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                        </svg>
                      </div>
                      <input
                        type={showPw ? "text" : "password"}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        required
                        placeholder="Confirm new password"
                        className="w-full pl-11 pr-11 py-3.5 bg-smoke/50 border border-onyx/10 rounded-[6px] text-[15px] text-onyx placeholder-onyx/20 focus:outline-none focus:border-indigo/40 focus:ring-2 focus:ring-indigo/[0.08] focus:bg-white transition-all duration-200"
                      />
                      <button type="button" onClick={() => setShowPw((v) => !v)} aria-label={showPw ? "Hide password" : "Show password"}
                        className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-onyx/30 hover:text-onyx/70 transition-colors">
                        {showPw ? (
                          <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" strokeWidth={1.6} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M3 3l18 18M10.6 10.6a2 2 0 002.8 2.8M9.9 4.2A9.1 9.1 0 0112 4c5 0 9 4.5 9 8a11 11 0 01-2.2 3.4M6.1 6.1A11 11 0 003 12c0 3.5 4 8 9 8 1.4 0 2.7-.3 3.9-.8" /></svg>
                        ) : (
                          <svg className="w-[18px] h-[18px]" fill="none" stroke="currentColor" strokeWidth={1.6} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z" /><circle cx="12" cy="12" r="3" /></svg>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Submit */}
                  <button
                    type="submit"
                    disabled={loading || password.length < 6}
                    className="w-full py-3.5 mt-2 bg-indigo text-smoke text-[15px] font-bold tracking-tight rounded-[6px] transition-all duration-200 hover:bg-onyx hover:shadow-[0_4px_20px_rgba(11,12,11,0.15)] active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2.5"
                  >
                    {loading ? (
                      <>
                        <svg className="animate-spin w-[18px] h-[18px]" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                        </svg>
                        Updating...
                      </>
                    ) : (
                      <>
                        Update Password
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                        </svg>
                      </>
                    )}
                  </button>
                </form>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
