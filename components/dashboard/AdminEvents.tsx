"use client";

import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/lib/AuthContext";

type Event = {
  id: string;
  title: string;
  date: string;
  description: string;
  image: string;
  link: string;
  created_at: string;
};

export default function AdminEvents() {
  const { userProfile } = useAuth();
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [formData, setFormData] = useState({ title: "", date: "", description: "", image: "", link: "" });
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchEvents();
  }, []);

  const fetchEvents = async () => {
    try {
      const { data, error: err } = await supabase.from("events").select("*").order("created_at", { ascending: false });
      if (err) throw err;
      setEvents(data || []);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsCreating(true);
    setError(null);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error("Not authenticated");

      const res = await fetch("/api/events", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${session.access_token}`
        },
        body: JSON.stringify(formData)
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to create event");

      setFormData({ title: "", date: "", description: "", image: "", link: "" });
      fetchEvents();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsCreating(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this event?")) return;
    
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error("Not authenticated");

      const res = await fetch(`/api/events?id=${id}`, {
        method: "DELETE",
        headers: {
          "Authorization": `Bearer ${session.access_token}`
        }
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to delete event");

      fetchEvents();
    } catch (err: any) {
      alert("Failed to delete: " + err.message);
    }
  };

  if (!userProfile?.is_super_admin) {
    return (
      <div className="p-8 flex items-center justify-center">
        <div className="text-center p-8 glass-card border border-error/20 rounded-2xl max-w-md w-full">
          <div className="w-16 h-16 rounded-full bg-error/10 text-error flex items-center justify-center mx-auto mb-4 text-2xl">
            🔒
          </div>
          <h2 className="text-xl font-bold text-white mb-2">Access Denied</h2>
          <p className="text-dark-muted">Only Super Admins can manage public events.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 md:p-8 max-w-6xl mx-auto space-y-8">
      <div>
        <h1 className="text-3xl font-black text-dark-text tracking-tight mb-2">Manage Events</h1>
        <p className="text-dark-muted">Create and manage events shown on the public site.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-1">
          <form onSubmit={handleCreate} className="glass-card border border-dark-border/40 p-6 rounded-2xl space-y-4">
            <h2 className="text-lg font-bold text-white mb-4">Post New Event</h2>
            {error && <div className="p-3 bg-error/10 text-error text-sm rounded-lg">{error}</div>}
            
            <div className="space-y-3">
              <input
                type="text"
                placeholder="Event Title"
                required
                value={formData.title}
                onChange={e => setFormData({ ...formData, title: e.target.value })}
                className="w-full bg-dark-bg/50 border border-dark-border/50 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-primary/50 transition-colors"
              />
              <input
                type="text"
                placeholder="Date (e.g. 16 MAY 2026)"
                required
                value={formData.date}
                onChange={e => setFormData({ ...formData, date: e.target.value })}
                className="w-full bg-dark-bg/50 border border-dark-border/50 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-primary/50 transition-colors"
              />
              <textarea
                placeholder="Description"
                rows={4}
                value={formData.description}
                onChange={e => setFormData({ ...formData, description: e.target.value })}
                className="w-full bg-dark-bg/50 border border-dark-border/50 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-primary/50 transition-colors resize-none"
              />
              <input
                type="url"
                placeholder="Image URL (Right-click Facebook image -> Copy image address)"
                value={formData.image}
                onChange={e => setFormData({ ...formData, image: e.target.value })}
                className="w-full bg-dark-bg/50 border border-dark-border/50 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-primary/50 transition-colors"
              />
              <input
                type="url"
                placeholder="Facebook Post Link"
                value={formData.link}
                onChange={e => setFormData({ ...formData, link: e.target.value })}
                className="w-full bg-dark-bg/50 border border-dark-border/50 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-primary/50 transition-colors"
              />
            </div>

            <button
              type="submit"
              disabled={isCreating}
              className="w-full mt-4 bg-primary text-white py-2.5 rounded-xl font-bold hover:bg-primary-dark disabled:opacity-50 transition-colors"
            >
              {isCreating ? "Posting..." : "Post to Website"}
            </button>
          </form>
        </div>

        <div className="lg:col-span-2 space-y-4">
          <h2 className="text-lg font-bold text-white mb-4">Current Events</h2>
          {loading ? (
            <div className="text-dark-muted">Loading events...</div>
          ) : events.length === 0 ? (
            <div className="p-8 text-center border border-dashed border-dark-border/50 rounded-2xl text-dark-muted">
              No events posted yet.
            </div>
          ) : (
            events.map((event) => (
              <div key={event.id} className="glass-card border border-dark-border/40 p-4 rounded-xl flex gap-4">
                {event.image && (
                  <img src={event.image} alt="" className="w-24 h-24 object-cover rounded-lg bg-dark-elevated" />
                )}
                <div className="flex-1">
                  <div className="flex items-start justify-between">
                    <div>
                      <h3 className="text-white font-bold">{event.title}</h3>
                      <span className="text-xs text-primary bg-primary/10 px-2 py-0.5 rounded-md mt-1 inline-block">
                        {event.date}
                      </span>
                    </div>
                    <button
                      onClick={() => handleDelete(event.id)}
                      className="text-error/70 hover:text-error text-sm font-medium"
                    >
                      Delete
                    </button>
                  </div>
                  <p className="text-sm text-dark-muted mt-2 line-clamp-2">{event.description}</p>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
