"use client";

import { useState, useEffect } from "react";
import { useDialog } from "@/lib/DialogContext";
import { supabase } from "@/lib/supabase";
import { subscribeToTrainingSheets } from "@/lib/db";
import type { TrainingSheet } from "@/lib/db";

export default function AdminTrainingSheets() {
  const { showSuccess, showError } = useDialog();
  const [sheets, setSheets] = useState<TrainingSheet[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Form state
  const [addMode, setAddMode] = useState<"single" | "bulk" | "htmlSync">("single");
  const [name, setName] = useState("");
  const [bulkContestIds, setBulkContestIds] = useState("");
  const [htmlContent, setHtmlContent] = useState("");
  const [selectedSheetId, setSelectedSheetId] = useState("");
  const [topic, setTopic] = useState("");
  const [link, setLink] = useState("");
  const [level, setLevel] = useState("Level 0");
  const [platform, setPlatform] = useState("codeforces");
  const [contestId, setContestId] = useState("");
  const [deadline, setDeadline] = useState("");
  // Problem count typed by the admin. Needed for VJudge group contests, which
  // hide their problem list from our server; Codeforces fills it automatically.
  const [manualTotal, setManualTotal] = useState("");
  const [editTotalId, setEditTotalId] = useState<string | null>(null);
  const [editTotalVal, setEditTotalVal] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const unsubscribe = subscribeToTrainingSheets("All", (data) => {
      fetchSheets();
    });
    return () => unsubscribe();
  }, []);

  const fetchSheets = async () => {
    const { data, error } = await supabase
      .from("training_sheets")
      .select("*")
      .order("created_at", { ascending: false });
    
    if (!error && data) {
      setSheets(data);
    }
    setLoading(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError("");

    try {
      // Tag new sheets with the current season. Students only see sheets of a
      // season they're a member of, so a sheet without one is hidden from all.
      const { data: cfg } = await supabase.from("site_config").select("season").eq("id", 1).maybeSingle();
      const season: string | null = cfg?.season || null;

      if (addMode === "htmlSync") {
        if (!selectedSheetId) throw new Error("Please select a sheet to sync.");
        if (!htmlContent) throw new Error("Please paste the HTML content.");

        // Parse HTML
        const parser = new DOMParser();
        const doc = parser.parseFromString(htmlContent, "text/html");

        let parsedTitle = "";
        const titleElem = doc.querySelector('.rtable th a') || doc.querySelector('.rtable th') || doc.querySelector('title');
        if (titleElem) {
          parsedTitle = titleElem.textContent?.trim().replace(' - Standings - Codeforces', '').replace('Standings', '').trim() || "";
        }

        let parsedTotalProblems = 0;
        const problemHeaders = doc.querySelectorAll('.rtable tr:first-child th');
        problemHeaders.forEach(th => {
          const txt = th.textContent?.trim() || "";
          if (txt.length === 1 && txt.match(/[A-Z]/)) {
            parsedTotalProblems++;
          }
        });

        if (parsedTotalProblems === 0) {
           throw new Error("Could not parse standings table. Make sure you copied the correct HTML from the Standings page.");
        }

        const studentProgress: Record<string, number> = {};
        const rows = doc.querySelectorAll('.rtable tr[participantid]');
        rows.forEach(row => {
          const handleElem = row.querySelector('.contestant-cell a');
          if (!handleElem) return;
          const handle = handleElem.textContent?.trim().toLowerCase();
          
          let solvedCount = 0;
          const cells = row.querySelectorAll('td');
          cells.forEach(td => {
            const text = td.textContent?.trim() || "";
            // Codeforces uses '+' for solved, or green cells
            if (text.startsWith('+') || td.classList.contains('cell-passed-system-test')) {
              solvedCount++;
            }
          });
          if (handle) {
             studentProgress[handle] = solvedCount;
          }
        });

        // Update Sheet Metadata
        const updatePayload: any = { total_problems: parsedTotalProblems };
        if (parsedTitle && parsedTitle !== "Codeforces") {
           updatePayload.name = parsedTitle;
        }

        const { error: updateError } = await supabase
          .from("training_sheets")
          .update(updatePayload)
          .eq("id", selectedSheetId);

        if (updateError) throw updateError;

        // Sync Student Progress
        const { data: students } = await supabase.from('students').select('id, codeforces_handle');
        const progressUpdates = [];
        
        if (students) {
          for (const student of students) {
            const cfHandle = student.codeforces_handle?.trim().toLowerCase();
            if (cfHandle && studentProgress[cfHandle] !== undefined) {
              progressUpdates.push({
                student_id: student.id,
                sheet_id: selectedSheetId,
                solved_count: studentProgress[cfHandle],
                updated_at: new Date().toISOString()
              });
            }
          }
        }

        if (progressUpdates.length > 0) {
          const { error: progError } = await supabase
            .from('student_sheet_progress')
            .upsert(progressUpdates, { onConflict: 'student_id, sheet_id' });
          if (progError) throw progError;
        }

        showSuccess(`Extracted "${parsedTitle}" · ${parsedTotalProblems} problems · updated ${progressUpdates.length} students.`, "Sync successful");

      } else if (addMode === "single") {
        if (!link) throw new Error("Missing Sheet URL");
        
        let finalName = name;
        let finalTopic = topic;
        let finalTotalProblems = 0;

        if (platform !== "none" && contestId) {
          try {
            const { data: { session } } = await supabase.auth.getSession();
            const singleGroup = platform === "codeforces" && /\/group\//.test(link || "");
            const res = await fetch(`/api/contest-info?platform=${platform}&id=${contestId}${singleGroup ? "&group=1" : ""}`, {
              headers: { Authorization: `Bearer ${session?.access_token || ""}` },
            });
            const data = await res.json();
            if (res.ok) {
              if (!finalName) finalName = data.title;
              if (!finalTopic) finalTopic = data.title;
              finalTotalProblems = data.totalProblems || 0;
            } else {
              console.warn("Could not fetch contest info:", data.error);
            }
          } catch (err) {
            console.error(err);
          }
        }

        // A number typed by the admin wins over the automatic guess.
        const typedTotal = parseInt(manualTotal, 10);
        if (typedTotal > 0) finalTotalProblems = typedTotal;
        if (platform === "vjudge" && finalTotalProblems <= 0) {
          throw new Error("Enter the number of problems. VJudge hides the problem list of group contests, so it can't be counted automatically.");
        }

        if (!finalName || !finalTopic) {
          throw new Error("Sheet Name and Topic are required if platform doesn't auto-fetch them.");
        }

        const { error: insertError } = await supabase
          .from("training_sheets")
          .insert({
            name: finalName,
            topic: finalTopic,
            link,
            total_problems: finalTotalProblems,
            level,
            codeforces_contest_id: platform === "codeforces" && contestId ? contestId : null,
            vjudge_contest_id: platform === "vjudge" && contestId ? contestId : null,
            // Private-group contests need asManager during sync — detect by URL.
            cf_group: platform === "codeforces" && /\/group\//.test(link || ""),
            deadline: deadline ? new Date(deadline).toISOString() : null,
            season,
          });

        if (insertError) throw insertError;
      } else {
        if (!bulkContestIds || !link || platform === "none") {
          throw new Error("Missing required fields. Platform and Group URL must be selected for Bulk Add.");
        }
        
        const ids = bulkContestIds.split(/[\s,]+/).filter(Boolean);
        if (ids.length === 0) throw new Error("No valid contest IDs provided.");

        const bulkData = [];
        
        for (const id of ids) {
          let sheetName = `Sheet ${id}`;
          let sheetTopic = "General";
          let totalProbs = 0;
          let sheetLink = link;

          if (platform === "codeforces") {
            const cfMatch = link.match(/group\/([a-zA-Z0-9]+)/);
            if (cfMatch) {
              sheetLink = `https://codeforces.com/group/${cfMatch[1]}/contest/${id}`;
            }
          } else if (platform === "vjudge") {
            sheetLink = `https://vjudge.net/contest/${id}`;
          }

          try {
            const isGroup = platform === "codeforces" && /\/group\//.test(link || "");
            const { data: { session } } = await supabase.auth.getSession();
            const res = await fetch(`/api/contest-info?platform=${platform}&id=${id}${isGroup ? "&group=1" : ""}`, {
              headers: { Authorization: `Bearer ${session?.access_token || ""}` },
            });
            const data = await res.json();
            
            if (!res.ok) {
              throw new Error(data.error || "Failed to fetch contest");
            }
            
            if (data.title) {
              sheetName = data.title;
              sheetTopic = data.title;
              totalProbs = data.totalProblems || 0;
            }
          } catch (err: any) {
            console.error(`Failed to fetch info for ID ${id}`, err);
            throw new Error(`Failed to fetch Contest ID ${id}: ${err.message}. Please check your API Keys or Group permissions.`);
          }

          bulkData.push({
            name: sheetName,
            topic: sheetTopic,
            link: sheetLink,
            total_problems: totalProbs,
            level,
            codeforces_contest_id: platform === "codeforces" ? id : null,
            vjudge_contest_id: platform === "vjudge" ? id : null,
            cf_group: platform === "codeforces" && /\/group\//.test(link || ""),
            deadline: deadline ? new Date(deadline).toISOString() : null,
            season,
          });
        }

        const { error: insertError } = await supabase
          .from("training_sheets")
          .insert(bulkData);

        if (insertError) throw insertError;
      }

      // Reset
      setName("");
      setBulkContestIds("");
      setHtmlContent("");
      setSelectedSheetId("");
      setTopic("");
      setLink("");
      setLevel("Level 0");
      setContestId("");
      setDeadline("");
      setManualTotal("");
      fetchSheets();
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Failed to create training sheet(s)");
    } finally {
      setIsSubmitting(false);
    }
  };

  const saveTotal = async (id: string) => {
    const n = parseInt(editTotalVal, 10);
    if (!(n > 0)) { showError("Enter a number of problems greater than 0."); return; }
    const { error: upErr } = await supabase.from("training_sheets").update({ total_problems: n }).eq("id", id);
    if (upErr) { showError("Could not save: " + upErr.message); return; }
    setSheets((prev) => prev.map((s) => (s.id === id ? { ...s, total_problems: n } : s)));
    setEditTotalId(null);
  };

  const deleteSheet = async (id: string) => {
    if (!confirm("Are you sure you want to delete this sheet?")) return;
    try {
      const { error } = await supabase.from("training_sheets").delete().eq("id", id);
      if (error) throw error;
      fetchSheets();
    } catch (err: any) {
      showError(err.message, "Delete failed");
    }
  };

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-dark-text tracking-tight">Training Sheets</h1>
        <p className="text-dark-muted mt-1">Manage the problem-solving sheets assigned to students per level.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-1">
          <form onSubmit={handleSubmit} className="glass-card p-6 rounded-2xl border border-dark-border/40 space-y-4 sticky top-6">
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-lg font-bold text-dark-text">Add Sheets</h2>
            </div>
            
            <div className="flex items-center gap-2 bg-dark-bg/50 p-1.5 rounded-xl border border-dark-border/40 mb-4">
              <button type="button" onClick={() => setAddMode("single")} className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-all ${addMode === "single" ? "bg-dark-elevated text-white shadow-md shadow-black/20 border border-white/5" : "text-dark-muted hover:text-white hover:bg-white/[0.02]"}`}>Single</button>
              <button type="button" onClick={() => setAddMode("bulk")} className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-all ${addMode === "bulk" ? "bg-dark-elevated text-white shadow-md shadow-black/20 border border-white/5" : "text-dark-muted hover:text-white hover:bg-white/[0.02]"}`}>Bulk Add</button>
              <button type="button" onClick={() => setAddMode("htmlSync")} className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-all ${addMode === "htmlSync" ? "bg-primary/20 text-primary shadow-md shadow-black/20 border border-primary/20" : "text-dark-muted hover:text-white hover:bg-white/[0.02]"}`}>HTML Sync</button>
            </div>
            
            {error && <div className="p-3 bg-error/10 text-error rounded-xl text-sm">{error}</div>}

            {addMode === "htmlSync" ? (
              <div className="space-y-4">
                <div className="p-3 bg-primary/10 text-primary rounded-xl text-xs font-medium border border-primary/20">
                  <span className="font-bold block mb-1">Codeforces Standings Bypass:</span>
                  1. Open your private Codeforces group standings.<br/>
                  2. Press <b>Ctrl+U</b> to view the page source.<br/>
                  3. Press <b>Ctrl+A</b> then <b>Ctrl+C</b> to copy the entire HTML.<br/>
                  4. Select the sheet below and paste the HTML.
                </div>

                <div>
                  <label className="block text-xs font-semibold text-dark-muted uppercase tracking-wider mb-2">Select Sheet to Sync</label>
                  <select 
                    value={selectedSheetId} 
                    onChange={(e) => setSelectedSheetId(e.target.value)}
                    className="w-full bg-dark-bg/50 border border-dark-border/50 rounded-xl px-4 py-2.5 text-sm text-dark-text focus:outline-none focus:ring-2 focus:ring-primary/50"
                  >
                    <option value="">-- Select Sheet --</option>
                    {sheets.filter(s => s.codeforces_contest_id).map(s => (
                      <option key={s.id} value={s.id}>{s.name || `CF Contest ${s.codeforces_contest_id}`}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-dark-muted uppercase tracking-wider mb-2">Paste HTML Source</label>
                  <textarea 
                    value={htmlContent} 
                    onChange={(e) => setHtmlContent(e.target.value)}
                    placeholder="<!DOCTYPE html><html>..."
                    className="w-full bg-dark-bg/50 border border-dark-border/50 rounded-xl px-4 py-2.5 text-sm text-dark-text focus:outline-none focus:ring-2 focus:ring-primary/50 placeholder:text-dark-muted/50 min-h-[120px] font-mono text-[10px]"
                    required
                  />
                </div>
              </div>
            ) : (
              <>
                <div>
                  <label className="block text-xs font-semibold text-dark-muted uppercase tracking-wider mb-2">Target Level</label>
                  <select 
                    value={level} 
                    onChange={(e) => setLevel(e.target.value)}
                    className="w-full bg-dark-bg/50 border border-dark-border/50 rounded-xl px-4 py-2.5 text-sm text-dark-text focus:outline-none focus:ring-2 focus:ring-primary/50"
                  >
                    <option value="All">All Levels</option>
                    <option value="Level 0">Level 0</option>
                    <option value="Level 1">Level 1</option>
                    <option value="Level 2">Level 2</option>
                    <option value="Level 3">Level 3</option>
                  </select>
                </div>

                {addMode === "single" && (
                  <div>
                    <label className="block text-xs font-semibold text-dark-muted uppercase tracking-wider mb-2">Sheet Name (Optional)</label>
                    <input 
                      type="text" 
                      value={name} 
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Leave blank to auto-fetch from platform"
                      className="w-full bg-dark-bg/50 border border-dark-border/50 rounded-xl px-4 py-2.5 text-sm text-dark-text focus:outline-none focus:ring-2 focus:ring-primary/50 placeholder:text-dark-muted/50"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-dark-muted uppercase tracking-wider mb-2">Topic {addMode === "single" ? "(Optional)" : ""}</label>
                  <input 
                    type="text" 
                    value={topic} 
                    onChange={(e) => setTopic(e.target.value)}
                    placeholder={addMode === "single" ? "Leave blank to auto-fetch" : "e.g. Brute Force (will be overwritten if auto-fetch succeeds)"}
                    className="w-full bg-dark-bg/50 border border-dark-border/50 rounded-xl px-4 py-2.5 text-sm text-dark-text focus:outline-none focus:ring-2 focus:ring-primary/50 placeholder:text-dark-muted/50"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-dark-muted uppercase tracking-wider mb-2">{addMode === "single" ? "Sheet URL" : "Group URL"}</label>
                  <input 
                    type="url" 
                    value={link} 
                    onChange={(e) => setLink(e.target.value)}
                    placeholder="https://codeforces.com/group/..."
                    className="w-full bg-dark-bg/50 border border-dark-border/50 rounded-xl px-4 py-2.5 text-sm text-dark-text focus:outline-none focus:ring-2 focus:ring-primary/50 placeholder:text-dark-muted/50"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-dark-muted uppercase tracking-wider mb-2">Platform</label>
                  <select 
                    value={platform} 
                    onChange={(e) => setPlatform(e.target.value)}
                    className="w-full bg-dark-bg/50 border border-dark-border/50 rounded-xl px-4 py-2.5 text-sm text-dark-text focus:outline-none focus:ring-2 focus:ring-primary/50"
                  >
                    <option value="codeforces">Codeforces</option>
                    <option value="vjudge">VJudge</option>
                    <option value="none">None (Manual)</option>
                  </select>
                </div>

                {platform !== "none" && addMode === "single" && (
                  <div>
                    <label className="block text-xs font-semibold text-dark-muted uppercase tracking-wider mb-2" title="The Contest ID for auto-tracking">{platform === "codeforces" ? "CF Contest ID" : "VJudge Contest ID"}</label>
                    <input 
                      type="text" 
                      value={contestId} 
                      onChange={(e) => setContestId(e.target.value)}
                      placeholder={platform === "codeforces" ? "e.g. 523423" : "e.g. 681249"}
                      className="w-full bg-dark-bg/50 border border-dark-border/50 rounded-xl px-4 py-2.5 text-sm text-dark-text focus:outline-none focus:ring-2 focus:ring-primary/50 placeholder:text-dark-muted/50"
                    />
                  </div>
                )}

                {platform !== "none" && addMode === "bulk" && (
                  <div>
                    <label className="block text-xs font-semibold text-dark-muted uppercase tracking-wider mb-2" title="The Contest IDs for auto-tracking">Contest IDs</label>
                    <textarea 
                      value={bulkContestIds} 
                      onChange={(e) => setBulkContestIds(e.target.value)}
                      placeholder="e.g. 659934, 659935, 659936"
                      className="w-full bg-dark-bg/50 border border-dark-border/50 rounded-xl px-4 py-2.5 text-sm text-dark-text focus:outline-none focus:ring-2 focus:ring-primary/50 placeholder:text-dark-muted/50 min-h-[80px]"
                      required={addMode === "bulk"}
                    />
                    <p className="text-[10px] text-dark-muted mt-1">Separate multiple IDs with commas or spaces.</p>
                  </div>
                )}

                {addMode === "single" && (
                  <div>
                    <label className="block text-xs font-semibold text-dark-muted uppercase tracking-wider mb-2">
                      Number of problems {platform === "vjudge" ? "(required)" : "(optional)"}
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={manualTotal}
                      onChange={(e) => setManualTotal(e.target.value)}
                      placeholder={platform === "vjudge" ? "e.g. 12" : "Filled automatically for Codeforces"}
                      className="w-full bg-dark-bg/50 border border-dark-border/50 rounded-xl px-4 py-2.5 text-sm text-dark-text focus:outline-none focus:ring-2 focus:ring-primary/50 placeholder:text-dark-muted/50"
                      required={platform === "vjudge"}
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-dark-muted uppercase tracking-wider mb-2">Deadline (Optional)</label>
                  <input 
                    type="datetime-local" 
                    value={deadline} 
                    onChange={(e) => setDeadline(e.target.value)}
                    className="w-full bg-dark-bg/50 border border-dark-border/50 rounded-xl px-4 py-2.5 text-sm text-dark-text focus:outline-none focus:ring-2 focus:ring-primary/50 [color-scheme:dark]"
                  />
                </div>
              </>
            )}

            <button 
              type="submit" 
              disabled={isSubmitting}
              className="w-full py-2.5 bg-secondary-cyan text-dark-bg rounded-xl font-bold text-sm hover:bg-white transition-all disabled:opacity-50 mt-2"
            >
              {isSubmitting ? "Adding..." : addMode === "single" ? "Add Training Sheet" : "Bulk Add Sheets"}
            </button>
          </form>
        </div>

        <div className="lg:col-span-2 space-y-4">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="w-8 h-8 border-4 border-secondary-cyan/20 border-t-secondary-cyan rounded-full animate-spin" />
            </div>
          ) : sheets.length === 0 ? (
            <div className="glass-card p-12 rounded-2xl border border-dark-border/40 text-center">
              <div className="w-12 h-12 bg-dark-elevated/50 rounded-full flex items-center justify-center mx-auto mb-4">
                <svg className="w-6 h-6 text-dark-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
              </div>
              <h3 className="text-lg font-bold text-dark-text">No sheets added</h3>
              <p className="text-dark-muted text-sm mt-1">Add a training sheet to start tracking student progress.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {sheets.map((sheet) => (
                <div key={sheet.id} className="glass-card p-5 rounded-2xl border border-dark-border/40 relative group flex flex-col">
                  <button 
                    onClick={() => deleteSheet(sheet.id)}
                    className="absolute top-3 right-3 p-1.5 text-dark-muted hover:text-error hover:bg-error/10 rounded-lg opacity-0 group-hover:opacity-100 transition-all"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                  </button>
                  <div className="flex items-center gap-2 mb-3">
                    <span className={`px-2 py-0.5 rounded-md text-[9px] font-bold uppercase tracking-wider ${
                      sheet.level === 'All' ? 'bg-secondary-cyan/20 text-secondary-cyan' : 'bg-dark-elevated/50 text-dark-muted'
                    }`}>
                      {sheet.level}
                    </span>
                    {sheet.codeforces_contest_id && (
                      <span className="px-2 py-0.5 rounded-md text-[9px] font-bold uppercase tracking-wider bg-primary/20 text-primary flex items-center gap-1">
                        <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
                        CF Tracking
                      </span>
                    )}
                    {sheet.vjudge_contest_id && (
                      <span className="px-2 py-0.5 rounded-md text-[9px] font-bold uppercase tracking-wider bg-green-500/20 text-green-400 flex items-center gap-1">
                        <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
                        VJ Tracking
                      </span>
                    )}
                  </div>
                  <h3 className="text-base font-bold text-dark-text leading-snug mb-1 pr-6">{sheet.name}</h3>
                  <p className="text-xs text-secondary-cyan/80 font-medium mb-3">{sheet.topic}</p>
                  
                  <div className="mt-auto space-y-2 text-xs text-dark-muted">
                    <div className="flex items-center gap-2">
                      <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" /></svg>
                      {editTotalId === sheet.id ? (
                        <span className="flex items-center gap-1.5">
                          <input
                            type="number"
                            min={1}
                            autoFocus
                            value={editTotalVal}
                            onChange={(e) => setEditTotalVal(e.target.value)}
                            onKeyDown={(e) => { if (e.key === "Enter") saveTotal(sheet.id); if (e.key === "Escape") setEditTotalId(null); }}
                            className="w-16 bg-dark-bg/60 border border-dark-border/60 rounded-md px-2 py-1 text-xs text-dark-text focus:outline-none focus:ring-1 focus:ring-primary/60"
                          />
                          <button onClick={() => saveTotal(sheet.id)} className="font-bold text-primary hover:underline">Save</button>
                          <button onClick={() => setEditTotalId(null)} className="hover:underline">Cancel</button>
                        </span>
                      ) : (
                        <>
                          <span className={sheet.total_problems > 0 ? "" : "text-warning font-semibold"}>
                            {sheet.total_problems > 0 ? `${sheet.total_problems} Problems` : "Problem count missing"}
                          </span>
                          <button
                            onClick={() => { setEditTotalId(sheet.id); setEditTotalVal(sheet.total_problems > 0 ? String(sheet.total_problems) : ""); }}
                            title="Edit the number of problems"
                            aria-label="Edit the number of problems"
                            className="p-1 rounded-md hover:bg-dark-elevated/60 hover:text-dark-text"
                          >
                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536M9 13l6.536-6.536a2.5 2.5 0 113.536 3.536L12.536 16.536 9 17l.464-3.536z" /></svg>
                          </button>
                        </>
                      )}
                    </div>
                    {sheet.deadline && (
                      <div className="flex items-center gap-2">
                        <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                        Due {new Date(sheet.deadline).toLocaleDateString()}
                      </div>
                    )}
                    <a href={sheet.link} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-primary hover:text-primary-light transition-colors mt-1 font-semibold">
                      Open Sheet
                      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" /></svg>
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
