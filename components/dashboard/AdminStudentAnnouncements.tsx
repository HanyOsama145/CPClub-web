"use client";

import { useState, useEffect } from "react";
import { useDialog } from "@/lib/DialogContext";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/lib/AuthContext";
import { subscribeToStudentAnnouncements } from "@/lib/db";
import type { StudentAnnouncement } from "@/lib/db";

export default function AdminStudentAnnouncements() {
  const { user } = useAuth();
  const { showError } = useDialog();
  const [announcements, setAnnouncements] = useState<StudentAnnouncement[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Form state
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [level, setLevel] = useState("Level 0");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    // Admin fetches all announcements
    const unsubscribe = subscribeToStudentAnnouncements("All", (data) => {
      // In db.ts, 'All' level fetch gets everything if we handle it, but wait, db.ts uses `.or(level.eq.${level},level.eq.All)`.
      // Actually, for Admin, we should just fetch everything.
      // Let's just fetch everything manually here since admin needs to see all levels.
      fetchAnnouncements();
    });

    return () => unsubscribe();
  }, []);

  const fetchAnnouncements = async () => {
    const { data, error } = await supabase
      .from("student_announcements")
      .select("*")
      .order("created_at", { ascending: false });
    
    if (!error && data) {
      setAnnouncements(data);
    }
    setLoading(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title || !content || !user) return;
    
    setIsSubmitting(true);
    setError("");

    try {
      const { error: insertError } = await supabase
        .from("student_announcements")
        .insert({
          title,
          content,
          level,
          created_by: user.id
        });

      if (insertError) throw insertError;

      setTitle("");
      setContent("");
      setLevel("Level 0");
      fetchAnnouncements();
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Failed to create announcement");
    } finally {
      setIsSubmitting(false);
    }
  };

  const deleteAnnouncement = async (id: string) => {
    if (!confirm("Are you sure you want to delete this announcement?")) return;
    
    try {
      const { error } = await supabase.from("student_announcements").delete().eq("id", id);
      if (error) throw error;
      fetchAnnouncements();
    } catch (err: any) {
      showError(err.message, "Delete failed");
    }
  };

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-dark-text tracking-tight">Student Announcements</h1>
        <p className="text-dark-muted mt-1">Publish announcements that will appear on the Student Dashboard.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-1">
          <form onSubmit={handleSubmit} className="glass-card p-6 rounded-2xl border border-dark-border/40 space-y-4 sticky top-6">
            <h2 className="text-lg font-bold text-dark-text mb-4">New Announcement</h2>
            
            {error && <div className="p-3 bg-error/10 text-error rounded-xl text-sm">{error}</div>}

            <div>
              <label className="block text-xs font-semibold text-dark-muted uppercase tracking-wider mb-2">Target Level</label>
              <select 
                value={level} 
                onChange={(e) => setLevel(e.target.value)}
                className="w-full bg-dark-bg/50 border border-dark-border/50 rounded-xl px-4 py-2.5 text-sm text-dark-text focus:outline-none focus:ring-2 focus:ring-primary/50"
              >
                <option value="All">All Levels</option>
                <option value="Level 0">Level 0 (Beginners)</option>
                <option value="Level 1">Level 1</option>
                <option value="Level 2">Level 2</option>
                <option value="Level 3">Level 3</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-dark-muted uppercase tracking-wider mb-2">Title</label>
              <input 
                type="text" 
                value={title} 
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Next Contest Delayed"
                className="w-full bg-dark-bg/50 border border-dark-border/50 rounded-xl px-4 py-2.5 text-sm text-dark-text focus:outline-none focus:ring-2 focus:ring-primary/50 placeholder:text-dark-muted/50"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-dark-muted uppercase tracking-wider mb-2">Content (Markdown supported)</label>
              <textarea 
                value={content} 
                onChange={(e) => setContent(e.target.value)}
                placeholder="Write your announcement here..."
                rows={5}
                className="w-full bg-dark-bg/50 border border-dark-border/50 rounded-xl px-4 py-2.5 text-sm text-dark-text focus:outline-none focus:ring-2 focus:ring-primary/50 placeholder:text-dark-muted/50 resize-none"
                required
              />
            </div>

            <button 
              type="submit" 
              disabled={isSubmitting}
              className="w-full py-2.5 bg-primary text-white rounded-xl font-bold text-sm hover:bg-primary-dark transition-all disabled:opacity-50 mt-2"
            >
              {isSubmitting ? "Publishing..." : "Publish Announcement"}
            </button>
          </form>
        </div>

        <div className="lg:col-span-2 space-y-4">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="w-8 h-8 border-4 border-primary/20 border-t-primary rounded-full animate-spin" />
            </div>
          ) : announcements.length === 0 ? (
            <div className="glass-card p-12 rounded-2xl border border-dark-border/40 text-center">
              <div className="w-12 h-12 bg-dark-elevated/50 rounded-full flex items-center justify-center mx-auto mb-4">
                <svg className="w-6 h-6 text-dark-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5.882V19.24a1.76 1.76 0 01-3.417.592l-2.147-6.15M18 13a3 3 0 100-6M5.436 13.683A4.001 4.001 0 017 6h1.832c4.1 0 7.625-1.234 9.168-3v14c-1.543-1.766-5.067-3-9.168-3H7a3.988 3.988 0 01-1.564-.317z" /></svg>
              </div>
              <h3 className="text-lg font-bold text-dark-text">No announcements yet</h3>
              <p className="text-dark-muted text-sm mt-1">Publish an announcement to notify students.</p>
            </div>
          ) : (
            announcements.map((ann) => (
              <div key={ann.id} className="glass-card p-5 rounded-2xl border border-dark-border/40 relative group">
                <button 
                  onClick={() => deleteAnnouncement(ann.id)}
                  className="absolute top-4 right-4 p-2 text-dark-muted hover:text-error hover:bg-error/10 rounded-lg opacity-0 group-hover:opacity-100 transition-all"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                </button>
                <div className="flex items-center gap-2 mb-3">
                  <span className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider ${
                    ann.level === 'All' ? 'bg-primary/20 text-primary' : 'bg-dark-elevated/50 text-dark-muted'
                  }`}>
                    {ann.level}
                  </span>
                  <span className="text-[11px] text-dark-muted">
                    {new Date(ann.created_at).toLocaleString()}
                  </span>
                </div>
                <h3 className="text-lg font-bold text-dark-text mb-2 pr-10">{ann.title}</h3>
                <div className="text-sm text-dark-muted whitespace-pre-wrap">{ann.content}</div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
