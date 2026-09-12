"use client";

/* eslint-disable @next/next/no-img-element */
import React, { useState, useRef, useCallback } from "react";
import Cropper from "react-easy-crop";
import type { Point, Area } from "react-easy-crop";
import { useAuth } from "@/lib/AuthContext";
import { updateUserProfile, updateProfilePhoto, removeProfilePhoto } from "@/lib/db";

// Helper to create a cropped image blob
const createCroppedImage = (imageSrc: string, crop: Area): Promise<Blob> => {
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement("canvas");
      const size = 400; // output size
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");

      if (ctx) {
        ctx.drawImage(
          image,
          crop.x,
          crop.y,
          crop.width,
          crop.height,
          0,
          0,
          size,
          size
        );
      }

      canvas.toBlob(
        (blob) => {
          if (blob) resolve(blob);
        },
        "image/jpeg",
        0.92
      );
    };
    image.src = imageSrc;
  });
};

export default function ProfilePage({ dark = false }: { dark?: boolean }) {
  const { user, userName, userPhotoURL, userProfile, role, refreshUserData } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Theme tokens — admin/coach render dark to match their dashboards; students stay light.
  const ui = dark
    ? {
        text: "text-dark-text",
        muted: "text-dark-muted",
        divider: "border-dark-border/50",
        line: "border-dark-border",
        chipBg: "bg-dark-elevated",
        chipHover: "hover:bg-dark-elevated/70",
        chipText: "text-dark-muted",
        chipTextHover: "hover:text-dark-text",
        camBorder: "border-dark-card",
        modalBg: "#0f1328",
        rangeTrack: "bg-white/10",
      }
    : {
        text: "text-onyx",
        muted: "text-onyx/60",
        divider: "border-onyx/10",
        line: "border-onyx/15",
        chipBg: "bg-onyx/[0.04]",
        chipHover: "hover:bg-onyx/[0.06]",
        chipText: "text-onyx/60",
        chipTextHover: "hover:text-onyx",
        camBorder: "border-white",
        modalBg: "#ffffff",
        rangeTrack: "bg-onyx/10",
      };

  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [showRemoveConfirm, setShowRemoveConfirm] = useState(false);

  // Cropper state
  const [cropImage, setCropImage] = useState<string | null>(null);
  const [crop, setCrop] = useState<Point>({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<Area | null>(null);

  const [form, setForm] = useState({
    name: userName || "",
  });

  const initials = (userName || "U")
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  const handleSave = async () => {
    if (!form.name.trim()) {
      setMessage({ type: "error", text: "Name is required" });
      return;
    }
    if (!user) return;
    setSaving(true);
    try {
      await updateUserProfile(user.id, { name: form.name.trim() });
      await refreshUserData();
      setEditing(false);
      setMessage({ type: "success", text: "Profile updated successfully" });
      setTimeout(() => setMessage(null), 3000);
    } catch (err) {
      console.error("Error updating profile:", err);
      setMessage({ type: "error", text: "Failed to update profile" });
    } finally {
      setSaving(false);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setMessage({ type: "error", text: "Please select an image file" });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setMessage({ type: "error", text: "Image must be less than 5MB" });
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      setCropImage(reader.result as string);
      setCrop({ x: 0, y: 0 });
      setZoom(1);
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const onCropComplete = useCallback((_croppedArea: Area, croppedAreaPixels: Area) => {
    setCroppedAreaPixels(croppedAreaPixels);
  }, []);

  const handleCropConfirm = async () => {
    if (!cropImage || !croppedAreaPixels || !user) return;
    setUploadingPhoto(true);
    try {
      const blob = await createCroppedImage(cropImage, croppedAreaPixels);
      const file = new File([blob], "avatar.jpg", { type: "image/jpeg" });
      await updateProfilePhoto(user.id, role || "coach", file);
      await refreshUserData();
      setMessage({ type: "success", text: "Profile picture updated" });
      setTimeout(() => setMessage(null), 3000);
    } catch (err) {
      console.error("Error uploading photo:", err);
      setMessage({ type: "error", text: "Failed to upload photo. Make sure Supabase storage is configured." });
    } finally {
      setUploadingPhoto(false);
      setCropImage(null);
    }
  };

  const handleRemovePhoto = async () => {
    if (!user) return;
    setShowRemoveConfirm(false);
    setUploadingPhoto(true);
    try {
      await removeProfilePhoto(user.id, role || "coach");
      await refreshUserData();
      setMessage({ type: "success", text: "Profile picture removed" });
      setTimeout(() => setMessage(null), 3000);
    } catch (err) {
      console.error("Error removing photo:", err);
      setMessage({ type: "error", text: "Failed to remove photo" });
    } finally {
      setUploadingPhoto(false);
    }
  };

  const joinedDate = userProfile.created_at
    ? new Date(userProfile.created_at as string).toLocaleDateString("en-US", {
        month: "long",
        day: "numeric",
        year: "numeric",
      })
    : null;

  return (
    <div className="flex-1 p-4 sm:p-6 lg:p-8 overflow-y-auto">
      <div className="max-w-xl mx-auto">
        {/* Message */}
        {message && (
          <div
            className={`mb-6 px-4 py-3 rounded-xl text-sm font-medium ${
              message.type === "success"
                ? "bg-success/15 text-success border border-success/30"
                : "bg-error/15 text-error border border-error/30"
            }`}
          >
            {message.text}
          </div>
        )}

        {/* Avatar + Name Section */}
        <div className="flex flex-col items-center mb-10">
          <div className="relative group mb-5">
            {userPhotoURL ? (
              <img
                src={userPhotoURL}
                alt="Profile"
                className="w-28 h-28 rounded-full object-cover ring-4 ring-primary/30 shadow-xl shadow-primary/10"
              />
            ) : (
              <div className="w-28 h-28 rounded-full bg-gradient-primary flex items-center justify-center text-white text-3xl font-bold ring-4 ring-primary/30 shadow-xl shadow-primary/10">
                {initials}
              </div>
            )}
            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={uploadingPhoto}
              className={`absolute bottom-0 right-0 w-9 h-9 bg-primary rounded-full flex items-center justify-center shadow-lg border-2 ${ui.camBorder} hover:bg-primary-light transition-colors`}
            >
              {uploadingPhoto ? (
                <div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin"></div>
              ) : (
                <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z"
                  />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
              )}
            </button>
            <input ref={fileInputRef} type="file" accept="image/*" onChange={handleFileSelect} className="hidden" />
          </div>

          {editing ? (
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
              className={`text-center text-2xl font-bold bg-transparent border-b-2 border-primary ${ui.text} focus:outline-none pb-1 mb-2 w-64`}
              autoFocus
            />
          ) : (
            <h2 className={`text-2xl font-bold ${ui.text} mb-1`}>{userName || "User"}</h2>
          )}

          <p className={`${ui.muted} text-sm`}>{user?.email}</p>

          <div className="flex items-center gap-3 mt-3">
            <span className="px-3 py-1 rounded-full text-xs font-semibold bg-primary/15 text-primary border border-primary/25 capitalize">
              {role}
            </span>
            {joinedDate && <span className={`text-xs ${ui.muted}`}>Joined {joinedDate}</span>}
          </div>

          {userPhotoURL && !uploadingPhoto && (
            <button
              onClick={() => setShowRemoveConfirm(true)}
              className={`mt-3 text-xs ${ui.muted} hover:text-error transition-colors flex items-center gap-1`}
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                />
              </svg>
              Remove photo
            </button>
          )}
        </div>

        {/* Info Rows */}
        <div className="space-y-4">
          <div className={`flex items-center justify-between py-4 border-b ${ui.divider}`}>
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center">
                <svg className="w-6 h-6 text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                  />
                </svg>
              </div>
              <div>
                <p className={`text-xs ${ui.muted} font-medium`}>Full Name</p>
                <p className={`text-sm ${ui.text} font-semibold`}>{userName || "Not set"}</p>
              </div>
            </div>
          </div>

          <div className={`flex items-center justify-between py-4 border-b ${ui.divider}`}>
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-secondary-cyan/10 flex items-center justify-center">
                <svg className="w-6 h-6 text-secondary-cyan" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                  />
                </svg>
              </div>
              <div>
                <p className={`text-xs ${ui.muted} font-medium`}>Email</p>
                <p className={`text-sm ${ui.text} font-semibold`}>{user?.email || "Not set"}</p>
              </div>
            </div>
          </div>

          <div className={`flex items-center justify-between py-4 border-b ${ui.divider}`}>
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-success/10 flex items-center justify-center">
                <svg className="w-6 h-6 text-success" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"
                  />
                </svg>
              </div>
              <div>
                <p className={`text-xs ${ui.muted} font-medium`}>Role</p>
                <p className={`text-sm ${ui.text} font-semibold capitalize`}>{role || ""}</p>
              </div>
            </div>
          </div>

          {joinedDate && (
            <div className={`flex items-center justify-between py-4 border-b ${ui.divider}`}>
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-warning/10 flex items-center justify-center">
                  <svg className="w-6 h-6 text-warning" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                    />
                  </svg>
                </div>
                <div>
                  <p className={`text-xs ${ui.muted} font-medium`}>Joined</p>
                  <p className={`text-sm ${ui.text} font-semibold`}>{joinedDate}</p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="mt-8 flex justify-center gap-3">
          {editing ? (
            <>
              <button
                onClick={handleSave}
                disabled={saving}
                className="px-8 py-2.5 bg-primary text-white rounded-xl font-semibold text-sm hover:bg-primary-light transition-colors disabled:opacity-50"
              >
                {saving ? "Saving..." : "Save Changes"}
              </button>
              <button
                onClick={() => {
                  setEditing(false);
                  setForm({ name: userName || "" });
                }}
                className={`px-8 py-2.5 ${ui.chipBg} ${ui.chipText} rounded-xl font-semibold text-sm ${ui.chipTextHover} transition-colors border ${ui.line}`}
              >
                Cancel
              </button>
            </>
          ) : (
            <button
              onClick={() => setEditing(true)}
              className={`px-8 py-2.5 ${ui.chipBg} ${ui.text} rounded-xl font-semibold text-sm ${ui.chipHover} transition-colors border ${ui.line} flex items-center gap-2`}
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                />
              </svg>
              Edit Name
            </button>
          )}
        </div>
      </div>

      {/* Crop Modal */}
      {cropImage && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div
            className={`w-full max-w-md rounded-2xl border ${ui.line} overflow-hidden`}
            style={{ backgroundColor: ui.modalBg }}
          >
            <div className={`p-5 border-b ${ui.divider}`}>
              <h3 className={`text-base font-semibold ${ui.text}`}>Adjust Profile Picture</h3>
              <p className={`text-xs ${ui.muted} mt-1`}>Drag to reposition, scroll to zoom</p>
            </div>

            {/* Crop area */}
            <div className="relative w-full" style={{ height: "320px" }}>
              <Cropper
                image={cropImage}
                crop={crop}
                zoom={zoom}
                aspect={1}
                cropShape="round"
                showGrid={false}
                onCropChange={setCrop}
                onZoomChange={setZoom}
                onCropComplete={onCropComplete}
              />
            </div>

            {/* Zoom slider */}
            <div className="px-6 py-4 flex items-center gap-4">
              <svg className={`w-4 h-4 ${ui.muted} flex-shrink-0`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM13 10H7" />
              </svg>
              <input
                type="range"
                min={1}
                max={3}
                step={0.05}
                value={zoom}
                onChange={(e) => setZoom(Number(e.target.value))}
                className={`flex-1 h-1.5 ${ui.rangeTrack} rounded-full appearance-none cursor-pointer accent-primary`}
              />
              <svg className={`w-4 h-4 ${ui.muted} flex-shrink-0`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM10 7v3m0 0v3m0-3h3m-3 0H7" />
              </svg>
            </div>

            <div className={`p-4 border-t ${ui.divider} flex gap-3`}>
              <button
                onClick={() => setCropImage(null)}
                className={`flex-1 px-4 py-2.5 ${ui.chipBg} ${ui.chipText} rounded-xl font-semibold text-sm ${ui.chipTextHover} transition-colors border ${ui.line}`}
              >
                Cancel
              </button>
              <button
                onClick={handleCropConfirm}
                disabled={uploadingPhoto}
                className="flex-1 px-4 py-2.5 bg-primary text-white rounded-xl font-semibold text-sm hover:bg-primary-light transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {uploadingPhoto ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin"></div>
                    Uploading...
                  </>
                ) : (
                  "Save Photo"
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Remove Confirmation Modal */}
      {showRemoveConfirm && (
        <div
          className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4"
          onClick={() => setShowRemoveConfirm(false)}
        >
          <div
            className={`w-full max-w-xs rounded-2xl border ${ui.line} overflow-hidden`}
            style={{ backgroundColor: ui.modalBg }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 text-center">
              <div className="w-14 h-14 rounded-full bg-error/15 flex items-center justify-center mx-auto mb-4">
                <svg className="w-7 h-7 text-error" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                  />
                </svg>
              </div>
              <h3 className={`text-base font-semibold ${ui.text} mb-2`}>Remove Profile Picture?</h3>
              <p className={`text-sm ${ui.muted}`}>Your avatar will go back to showing your initials.</p>
            </div>
            <div className="p-4 pt-0 flex gap-3">
              <button
                onClick={() => setShowRemoveConfirm(false)}
                className={`flex-1 px-4 py-2.5 ${ui.chipBg} ${ui.chipText} rounded-xl font-semibold text-sm ${ui.chipTextHover} transition-colors border ${ui.line}`}
              >
                Keep It
              </button>
              <button
                onClick={handleRemovePhoto}
                className="flex-1 px-4 py-2.5 bg-error text-white rounded-xl font-semibold text-sm hover:bg-error/90 transition-colors"
              >
                Remove
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
