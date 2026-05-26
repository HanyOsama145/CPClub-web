"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/lib/AuthContext";

export default function StudentOnboarding() {
  const { user } = useAuth();
  const router = useRouter();
  const [name, setName] = useState("");
  const [registrationNumber, setRegistrationNumber] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setLoading(true);
    setError(null);

    const { error: insertError } = await supabase.from("students").insert({
      id: user.id,
      email: user.email,
      name,
      registration_number: registrationNumber,
      role: "student",
      level: "Level 0"
    });

    if (insertError) {
      setError(insertError.message);
      setLoading(false);
      return;
    }

    // Refresh the page to trigger AuthContext to fetch the new student profile
    window.location.reload();
  };

  return (
    <div className="min-h-screen bg-smoke text-onyx flex items-center justify-center p-6 mesh-gradient">
      <div className="max-w-[400px] w-full bg-white rounded-[16px] shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-onyx/10 p-8">
        <div className="text-center mb-8">
          <div className="mono-label text-indigo font-bold tracking-widest text-[14px] mb-2">
            CPCLUB STUDENT
          </div>
          <h1 className="text-[28px] font-black tracking-tight text-onyx">Complete Setup</h1>
          <p className="text-onyx/60 text-[14px] mt-2">
            Since you logged in with an existing Admin account, please initialize your Student Profile.
          </p>
        </div>

        {error && (
          <div className="mb-6 p-4 bg-coral/10 text-coral rounded-[8px] text-[13px] font-medium border border-coral/20">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="block text-[12px] font-bold text-onyx/60 uppercase tracking-wider mb-2">
              Full Name
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-4 py-3 bg-smoke/50 border border-onyx/10 rounded-[6px] text-[14px] focus:outline-none focus:border-indigo/40 focus:ring-2 focus:ring-indigo/[0.08] transition-all"
              placeholder="e.g. John Doe"
            />
          </div>

          <div>
            <label className="block text-[12px] font-bold text-onyx/60 uppercase tracking-wider mb-2">
              Registration Number
            </label>
            <input
              type="text"
              required
              value={registrationNumber}
              onChange={(e) => setRegistrationNumber(e.target.value)}
              className="w-full px-4 py-3 bg-smoke/50 border border-onyx/10 rounded-[6px] text-[14px] focus:outline-none focus:border-indigo/40 focus:ring-2 focus:ring-indigo/[0.08] transition-all"
              placeholder="e.g. 20100000"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-4 bg-indigo text-white rounded-[6px] font-bold text-[14px] hover:bg-onyx transition-all duration-300 disabled:opacity-50 mt-4"
          >
            {loading ? "Creating Profile..." : "Initialize Student Profile"}
          </button>
        </form>
      </div>
    </div>
  );
}
