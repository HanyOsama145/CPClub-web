"use client";

import React, { useState, useEffect, useRef } from "react";
import { useDialog } from "@/lib/DialogContext";
import { format } from "date-fns";

interface DriveFile {
  id: string;
  name: string;
  mimeType: string;
  webViewLink?: string;
  webContentLink?: string;
  iconLink?: string;
  createdTime?: string;
  size?: string;
}

interface DriveUIProps {
  isCoach: boolean;
  userLevel?: string;
  dark?: boolean;
}

export default function DriveUI({ isCoach, userLevel, dark = false }: DriveUIProps) {
  const { showError } = useDialog();

  // Theme tokens — coach renders dark to match its dashboard; students stay light.
  const c = dark
    ? {
        container: "bg-dark-card border-dark-border/40",
        header: "bg-dark-elevated/40 border-dark-border/40",
        crumbSep: "text-dark-muted/50",
        crumbActive: "text-dark-text",
        crumbLink: "text-[#29ABE2] hover:text-[#0071BC]",
        uploadBtn: "bg-white/5 hover:bg-white/10 text-dark-text",
        formBg: "bg-dark-card border-dark-border",
        formInput: "text-dark-text",
        cancelBtn: "bg-white/10 text-dark-muted hover:bg-white/20",
        empty: "text-dark-muted",
        fileCard: "bg-dark-elevated/40 hover:bg-dark-elevated border-dark-border/40 hover:border-dark-border",
        fileIcon: "bg-white/5 text-dark-muted",
        fileName: "text-dark-text",
        fileSub: "text-dark-muted",
      }
    : {
        container: "bg-white border-onyx/10",
        header: "bg-onyx/[0.02] border-onyx/10",
        crumbSep: "text-onyx/40",
        crumbActive: "text-onyx",
        crumbLink: "text-[#0071BC] hover:text-[#2E3192]",
        uploadBtn: "bg-onyx/5 hover:bg-onyx/10 text-onyx",
        formBg: "bg-white border-onyx/15",
        formInput: "text-onyx",
        cancelBtn: "bg-onyx/10 text-onyx/60 hover:bg-onyx/20",
        empty: "text-onyx/50",
        fileCard: "bg-white hover:bg-onyx/[0.02] border-onyx/10 hover:border-onyx/20",
        fileIcon: "bg-white/5 text-onyx/60",
        fileName: "text-onyx",
        fileSub: "text-onyx/50",
      };
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
  const [folderHistory, setFolderHistory] = useState<{ id: string | null; name: string }[]>([
    { id: null, name: "Materials" },
  ]);
  const [files, setFiles] = useState<DriveFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Upload/Create states
  const [isCreatingFolder, setIsCreatingFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetchFiles(currentFolderId);
  }, [currentFolderId]);

  const fetchFiles = async (folderId: string | null) => {
    setLoading(true);
    setError(null);
    try {
      const url = folderId ? `/api/drive?folderId=${folderId}` : "/api/drive";
      const res = await fetch(url);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to fetch files");
      let fetchedFiles = data.files || [];
      
      // If student and at root folder, only show their level's folder
      if (!isCoach && !folderId && userLevel) {
        const expectedFolderName = userLevel.replace(" ", "_").toLowerCase();
        fetchedFiles = fetchedFiles.filter((f: DriveFile) => f.name.toLowerCase() === expectedFolderName);
      }

      setFiles(fetchedFiles);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleFolderClick = (folder: DriveFile) => {
    setCurrentFolderId(folder.id);
    setFolderHistory([...folderHistory, { id: folder.id, name: folder.name }]);
  };

  const navigateToHistory = (index: number) => {
    const target = folderHistory[index];
    setCurrentFolderId(target.id);
    setFolderHistory(folderHistory.slice(0, index + 1));
  };

  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim()) return;
    
    try {
      const res = await fetch("/api/drive", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newFolderName,
          parentFolderId: currentFolderId,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      
      setNewFolderName("");
      setIsCreatingFolder(false);
      fetchFiles(currentFolderId);
    } catch (err: any) {
      showError(err.message, "Couldn't create folder");
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return;
    const file = e.target.files[0];
    
    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      if (currentFolderId) {
        formData.append("parentFolderId", currentFolderId);
      }

      const res = await fetch("/api/drive/upload", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      fetchFiles(currentFolderId);
    } catch (err: any) {
      showError(err.message, "Upload failed");
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const formatSize = (bytes?: string) => {
    if (!bytes) return "";
    const b = parseInt(bytes, 10);
    if (b < 1024) return b + " B";
    if (b < 1024 * 1024) return (b / 1024).toFixed(1) + " KB";
    return (b / (1024 * 1024)).toFixed(1) + " MB";
  };

  return (
    <div className={`${c.container} border rounded-2xl overflow-hidden flex flex-col h-[600px] shadow-lg`}>

      {/* Header & Breadcrumbs */}
      <div className={`${c.header} p-4 border-b flex items-center justify-between`}>
        <div className="flex items-center gap-2 overflow-x-auto whitespace-nowrap custom-scrollbar pb-1">
          {folderHistory.map((folder, index) => (
            <React.Fragment key={index}>
              {index > 0 && <span className={`${c.crumbSep} mx-1`}>/</span>}
              <button
                onClick={() => navigateToHistory(index)}
                className={`text-[14px] font-medium transition-colors ${
                  index === folderHistory.length - 1
                    ? `${c.crumbActive} cursor-default`
                    : `${c.crumbLink} cursor-pointer`
                }`}
              >
                {folder.name}
              </button>
            </React.Fragment>
          ))}
        </div>

        {/* Coach Controls */}
        {isCoach && (
          <div className="flex items-center gap-3">
            <input 
              type="file" 
              ref={fileInputRef} 
              className="hidden" 
              onChange={handleFileUpload} 
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading}
              className={`px-4 py-2 ${c.uploadBtn} text-[13px] font-bold rounded-lg transition-colors flex items-center gap-2 disabled:opacity-50`}
            >
              {isUploading ? (
                <div className="w-4 h-4 border-2 border-white/20 border-t-white rounded-full animate-spin"></div>
              ) : (
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" /></svg>
              )}
              Upload File
            </button>
            
            <div className="relative">
              {isCreatingFolder ? (
                <form onSubmit={handleCreateFolder} className={`flex items-center gap-2 ${c.formBg} p-1 rounded-lg border absolute right-0 top-0 -translate-y-1 z-10 w-64 shadow-xl`}>
                  <input
                    autoFocus
                    type="text"
                    value={newFolderName}
                    onChange={(e) => setNewFolderName(e.target.value)}
                    placeholder="Folder name"
                    className={`bg-transparent border-none ${c.formInput} text-[13px] px-3 py-1.5 focus:outline-none w-full`}
                  />
                  <button type="submit" className="p-1.5 bg-[#39B54A] text-white rounded hover:bg-green-600 transition-colors">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                  </button>
                  <button type="button" onClick={() => setIsCreatingFolder(false)} className={`p-1.5 ${c.cancelBtn} rounded transition-colors mr-1`}>
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                  </button>
                </form>
              ) : (
                <button
                  onClick={() => setIsCreatingFolder(true)}
                  className="px-4 py-2 bg-[#0071BC] hover:bg-[#2E3192] text-white text-[13px] font-bold rounded-lg shadow-lg shadow-indigo/20 transition-colors flex items-center gap-2"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 13h6m-3-3v6m-9 1V7a2 2 0 012-2h6l2 2h6a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z" /></svg>
                  New Folder
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* File List */}
      <div className="flex-1 overflow-y-auto p-2 sm:p-4 custom-scrollbar">
        {error && (
          <div className="p-4 bg-coral/10 border border-coral/20 rounded-xl text-coral text-[13px] mb-4">
            {error}
          </div>
        )}

        {loading ? (
          <div className="flex flex-col items-center justify-center h-full gap-4 opacity-70">
            <div className="w-10 h-10 border-[3px] border-[#0071BC]/30 border-t-[#29ABE2] rounded-full animate-spin shadow-[0_0_15px_rgba(41,171,226,0.3)]"></div>
          </div>
        ) : files.length === 0 ? (
          <div className={`flex flex-col items-center justify-center h-full ${c.empty}`}>
            <svg className="w-16 h-16 mb-4 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M5 19a2 2 0 01-2-2V7a2 2 0 012-2h4l2 2h4a2 2 0 012 2v1M5 19h14a2 2 0 002-2v-5a2 2 0 00-2-2H9a2 2 0 00-2 2v5a2 2 0 01-2 2z" /></svg>
            <p className="text-[14px] font-medium">This folder is empty</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
            {files.map((file) => {
              const isFolder = file.mimeType === "application/vnd.google-apps.folder";
              
              return (
                <div
                  key={file.id}
                  onClick={() => {
                    if (isFolder) {
                      handleFolderClick(file);
                    } else if (file.webViewLink) {
                      window.open(file.webViewLink, "_blank");
                    }
                  }}
                  className={`p-4 rounded-2xl border flex items-center gap-4 transition-all duration-300 cursor-pointer group hover:-translate-y-1 hover:shadow-xl ${
                    isFolder
                      ? "bg-gradient-to-br from-[#0071BC]/5 to-transparent border-[#0071BC]/10 hover:border-[#0071BC]/30 hover:shadow-[#0071BC]/10"
                      : `${c.fileCard} hover:shadow-md`
                  }`}
                >
                  <div className={`w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 transition-transform duration-300 group-hover:scale-110 ${
                    isFolder ? "bg-gradient-to-br from-[#0071BC]/20 to-[#29ABE2]/10 text-[#29ABE2] shadow-[0_0_15px_rgba(41,171,226,0.15)]" : `${c.fileIcon} shadow-inner`
                  }`}>
                    {isFolder ? (
                      <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20"><path d="M2 6a2 2 0 012-2h5l2 2h5a2 2 0 012 2v6a2 2 0 01-2 2H4a2 2 0 01-2-2V6z" /></svg>
                    ) : (
                      file.iconLink ? (
                        <img src={file.iconLink} alt="icon" className="w-5 h-5" />
                      ) : (
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" /></svg>
                      )
                    )}
                  </div>
                  
                  <div className="flex-1 min-w-0">
                    <p className={`text-[13px] font-bold ${c.fileName} truncate group-hover:text-[#0071BC] transition-colors`}>
                      {file.name}
                    </p>
                    <p className={`text-[11px] ${c.fileSub} truncate mt-0.5`}>
                      {isFolder ? "Folder" : formatSize(file.size)}
                      {file.createdTime && ` • ${format(new Date(file.createdTime), "MMM d, yyyy")}`}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
