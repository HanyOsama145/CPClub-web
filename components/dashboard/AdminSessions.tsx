"use client";

import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";

type Session = {
  id: string;
  title: string;
  description?: string;
  session_date: string;
  room_number: string;
  level: string;
  session_type: string;
};

export default function AdminSessions() {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");

  const [formData, setFormData] = useState({
    title: "",
    date: "",
    time: "",
    room: "",
    level: "Level 0",
    session_type: "Lecture"
  });

  useEffect(() => {
    fetchSessions();
  }, []);

  const fetchSessions = async () => {
    const { data, error } = await supabase
      .from("sessions")
      .select("*")
      .order("session_date", { ascending: false });
    if (!error && data) setSessions(data);
    setLoading(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError("");

    try {
      // Combine date and time into an ISO timestamp
      const timestamp = new Date(`${formData.date}T${formData.time}`).toISOString();

      const { error: insertError } = await supabase
        .from("sessions")
        .insert([{
          title: formData.title,
          session_date: timestamp,
          room_number: formData.room,
          level: formData.level,
          session_type: formData.session_type
        }]);

      if (insertError) throw insertError;

      setFormData({ ...formData, title: "", date: "", time: "", room: "" });
      fetchSessions();
    } catch (err: any) {
      setError(err.message || "Failed to add session");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this session?")) return;
    const { error } = await supabase.from("sessions").delete().eq("id", id);
    if (!error) fetchSessions();
  };

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-dark-text tracking-tight">Sessions</h1>
        <p className="text-dark-muted mt-1">Manage the upcoming sessions, lectures, and contests for each level.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-1">
          <form onSubmit={handleSubmit} className="glass-card p-6 rounded-2xl border border-dark-border/40 space-y-4">
            <h2 className="text-lg font-bold text-dark-text mb-4">Add Next Session</h2>
            {error && <div className="p-3 bg-error/10 text-error rounded-xl text-sm">{error}</div>}

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-dark-muted uppercase mb-1">Title</label>
                <input type="text" required value={formData.title} onChange={e => setFormData({...formData, title: e.target.value})} placeholder="e.g. Intro to Graphs" className="w-full bg-dark-bg/50 border border-dark-border/50 rounded-xl px-4 py-2 text-sm text-dark-text focus:outline-none focus:ring-2 focus:ring-primary/50" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-dark-muted uppercase mb-1">Date</label>
                  <input type="date" required value={formData.date} onChange={e => setFormData({...formData, date: e.target.value})} className="w-full bg-dark-bg/50 border border-dark-border/50 rounded-xl px-4 py-2 text-sm text-dark-text focus:outline-none focus:ring-2 focus:ring-primary/50 [color-scheme:dark]" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-dark-muted uppercase mb-1">Time</label>
                  <input type="time" required value={formData.time} onChange={e => setFormData({...formData, time: e.target.value})} className="w-full bg-dark-bg/50 border border-dark-border/50 rounded-xl px-4 py-2 text-sm text-dark-text focus:outline-none focus:ring-2 focus:ring-primary/50 [color-scheme:dark]" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-dark-muted uppercase mb-1">Room/Location</label>
                <input type="text" required value={formData.room} onChange={e => setFormData({...formData, room: e.target.value})} placeholder="e.g. Hall 4" className="w-full bg-dark-bg/50 border border-dark-border/50 rounded-xl px-4 py-2 text-sm text-dark-text focus:outline-none focus:ring-2 focus:ring-primary/50" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-dark-muted uppercase mb-1">Level</label>
                  <select value={formData.level} onChange={e => setFormData({...formData, level: e.target.value})} className="w-full bg-dark-bg/50 border border-dark-border/50 rounded-xl px-4 py-2 text-sm text-dark-text focus:outline-none focus:ring-2 focus:ring-primary/50">
                    <option value="All">All</option>
                    <option value="Level 0">Level 0</option>
                    <option value="Level 1">Level 1</option>
                    <option value="Level 2">Level 2</option>
                    <option value="Level 3">Level 3</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-dark-muted uppercase mb-1">Type</label>
                  <select value={formData.session_type} onChange={e => setFormData({...formData, session_type: e.target.value})} className="w-full bg-dark-bg/50 border border-dark-border/50 rounded-xl px-4 py-2 text-sm text-dark-text focus:outline-none focus:ring-2 focus:ring-primary/50">
                    <option value="Lecture">Lecture</option>
                    <option value="Contest">Contest</option>
                    <option value="Online">Online</option>
                  </select>
                </div>
              </div>
            </div>

            <button type="submit" disabled={isSubmitting} className="w-full py-2.5 bg-primary text-dark-bg rounded-xl font-bold text-sm hover:bg-primary-light transition-all disabled:opacity-50 mt-4">
              {isSubmitting ? "Adding..." : "Add Session"}
            </button>
          </form>
        </div>

        <div className="lg:col-span-2 space-y-4">
           {loading ? <div className="text-dark-muted">Loading sessions...</div> : sessions.length === 0 ? <div className="text-dark-muted">No sessions scheduled yet.</div> : (
             <div className="space-y-3">
               {sessions.map(s => (
                 <div key={s.id} className="glass-card p-4 rounded-xl border border-dark-border/40 flex justify-between items-center group">
                   <div>
                     <div className="flex items-center gap-2 mb-1">
                       <span className="text-xs font-bold bg-dark-elevated text-dark-muted px-2 py-0.5 rounded">{s.level}</span>
                       <span className="text-xs font-bold text-primary bg-primary/10 px-2 py-0.5 rounded">{s.session_type}</span>
                     </div>
                     <h3 className="font-bold text-dark-text">{s.title}</h3>
                     <p className="text-sm text-dark-muted">{new Date(s.session_date).toLocaleString()} • {s.room_number}</p>
                   </div>
                   <button onClick={() => handleDelete(s.id)} className="text-error/70 hover:text-error text-sm opacity-0 group-hover:opacity-100 transition-opacity">Delete</button>
                 </div>
               ))}
             </div>
           )}
        </div>
      </div>
    </div>
  );
}
