"use client";

import React, { createContext, useContext, useState, useCallback, ReactNode } from "react";
import Dialog from "@/components/dashboard/Dialog";
import ToastContainer, { ToastData } from "@/components/dashboard/Toast";

interface DialogState {
  isOpen: boolean;
  title: string;
  message: string;
  type: "success" | "error" | "warning" | "confirm" | "info";
  onConfirm?: (() => void) | null;
  confirmText: string;
  cancelText: string;
  showCancel: boolean;
}

interface DialogContextType {
  showDialog: (options: Partial<DialogState>) => void;
  showSuccess: (message: string, title?: string) => void;
  showError: (message: string, title?: string) => void;
  showWarning: (message: string, title?: string) => void;
  showInfo: (message: string, title?: string) => void;
  showConfirm: (message: string, onConfirm: () => void, title?: string) => void;
  closeDialog: () => void;
  addToast: (message: string, type?: "success" | "error" | "warning" | "info", title?: string, duration?: number) => number;
  removeToast: (id: number) => void;
}

const DialogContext = createContext<DialogContextType | null>(null);

export const useDialog = () => {
  const context = useContext(DialogContext);
  if (!context) {
    throw new Error("useDialog must be used within a DialogProvider");
  }
  return context;
};

let toastIdCounter = 0;

export const DialogProvider = ({ children }: { children: ReactNode }) => {
  const [dialog, setDialog] = useState<DialogState>({
    isOpen: false,
    title: "",
    message: "",
    type: "info",
    onConfirm: null,
    confirmText: "OK",
    cancelText: "Cancel",
    showCancel: false,
  });

  const [toasts, setToasts] = useState<ToastData[]>([]);

  const showDialog = ({
    title = "",
    message = "",
    type = "info",
    onConfirm = null,
    confirmText = "OK",
    cancelText = "Cancel",
    showCancel = false,
  }: Partial<DialogState>) => {
    setDialog({
      isOpen: true,
      title,
      message,
      type,
      onConfirm,
      confirmText,
      cancelText,
      showCancel,
    });
  };

  const closeDialog = () => {
    setDialog((prev) => ({ ...prev, isOpen: false }));
  };

  // Toast methods — lightweight, auto-dismissing notifications
  const addToast = useCallback((message: string, type: "success" | "error" | "warning" | "info" = "info", title = "", duration = 4000) => {
    const id = ++toastIdCounter;
    setToasts((prev) => [...prev, { id, message, type, title, duration }]);
    return id;
  }, []);

  const removeToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Success: use toast (auto-dismiss) instead of modal dialog
  const showSuccess = useCallback((message: string, title = "") => {
    addToast(message, "success", title, 4000);
  }, [addToast]);

  // Error: use modal dialog (important, needs attention)
  const showError = useCallback((message: string, title = "Error") => {
    showDialog({ title, message, type: "error" });
  }, []);

  // Warning: use modal dialog (needs acknowledgment)
  const showWarning = useCallback((message: string, title = "Warning") => {
    showDialog({ title, message, type: "warning" });
  }, []);

  const showInfo = useCallback((message: string, title = "Information") => {
    addToast(message, "info", title, 5000);
  }, [addToast]);

  const showConfirm = useCallback((message: string, onConfirm: () => void, title = "Confirm Action") => {
    showDialog({
      title,
      message,
      type: "confirm",
      onConfirm,
      showCancel: true,
      confirmText: "Confirm",
      cancelText: "Cancel",
    });
  }, []);

  return (
    <DialogContext.Provider
      value={{
        showDialog,
        showSuccess,
        showError,
        showWarning,
        showInfo,
        showConfirm,
        closeDialog,
        addToast,
        removeToast,
      }}
    >
      {children}
      <Dialog
        isOpen={dialog.isOpen}
        onClose={closeDialog}
        title={dialog.title}
        message={dialog.message}
        type={dialog.type}
        onConfirm={dialog.onConfirm || undefined}
        confirmText={dialog.confirmText}
        cancelText={dialog.cancelText}
        showCancel={dialog.showCancel}
      />
      <ToastContainer toasts={toasts} removeToast={removeToast} />
    </DialogContext.Provider>
  );
};
