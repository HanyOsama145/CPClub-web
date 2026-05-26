"use client";

import { useState, useEffect } from "react";
import { getAllTasks, getCoaches, addTask, deleteTask, deleteTasks, updateTask } from "@/lib/db";
import type { Task, User } from "@/lib/db";
import { useDialog } from "@/lib/DialogContext";
import { useAuth } from "@/lib/AuthContext";
import { exportToGoogleSheets } from "@/lib/googleSheets";


export default function AdminTasks() {
  const { showSuccess, showError, showWarning, showConfirm } = useDialog();
  const { userName } = useAuth();

  const [selectedCoach, setSelectedCoach] = useState("all");
  const [filterPeriod, setFilterPeriod] = useState("all");
  const [filterType, setFilterType] = useState("all");
  const [showAssignForm, setShowAssignForm] = useState(false);
  const [selectedTasks, setSelectedTasks] = useState<string[]>([]);
  const [deleting, setDeleting] = useState(false);
  const [swapDropdowns, setSwapDropdowns] = useState<Record<string, boolean>>({});
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [editFormData, setEditFormData] = useState({
    title: "",
    type: "PowerPoint",
    deadline: "",
    assignedCoaches: [] as string[],
    level: "",
    status: "Assigned",
  });
  const [updating, setUpdating] = useState(false);

  // Real data
  const [tasks, setTasks] = useState<Task[]>([]);
  const [coaches, setCoaches] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  const handleExport = async () => {
    try {
      setExporting(true);
      const result = await exportToGoogleSheets(tasks, coaches);
      if (result.success) {
        showSuccess(result.message);
      } else {
        showError(result.message);
      }
    } catch (err) {
      console.error(err);
      showError("Export failed");
    } finally {
      setExporting(false);
    }
  };


  // Form state
  const [formData, setFormData] = useState({
    title: "",
    type: "PowerPoint",
    deadline: "",
    assignedCoaches: [] as string[],
    level: "",
    sessionType: [] as string[],
    taskNumber: "",
    extraType: "",
    notes: "",
    sessionTime: "",
    roomNumber: "",
  });

  // Auto-generate title when type, taskNumber, or extraType changes
  useEffect(() => {
    if (formData.type && formData.taskNumber) {
      const typeLabel = formData.type === "Extra" && formData.extraType ? formData.extraType : formData.type;
      const generatedTitle = `${typeLabel} ${formData.taskNumber}`;
      setFormData((prev) => ({ ...prev, title: generatedTitle }));
    } else {
      setFormData((prev) => ({ ...prev, title: "" }));
    }
  }, [formData.type, formData.taskNumber, formData.extraType]);

  const [submitting, setSubmitting] = useState(false);

  // Fetch tasks and coaches on mount
  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      setError(null);
      const [tasksData, coachesData] = await Promise.all([getAllTasks(), getCoaches()]);
      setTasks(tasksData || []);
      setCoaches(coachesData || []);
    } catch (err) {
      console.error("Error fetching data:", err);
      setTasks([]);
      setCoaches([]);
    } finally {
      setLoading(false);
    }
  };

  const handleFormChange = (field: string, value: unknown) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.title || !formData.deadline || formData.assignedCoaches.length === 0 || !formData.level) {
      showWarning("Please fill in all fields and select at least one coach", "Missing Information");
      return;
    }

    try {
      setSubmitting(true);

      const taskData: Record<string, unknown> = {
        title: formData.title,
        type: formData.type,
        deadline: formData.deadline,
        assignedTo: formData.assignedCoaches,
        assignedBy: userName || "Admin",
        level: formData.level,
      };

      if (formData.type === "Sheet" && formData.taskNumber) {
        taskData.sheetNumber = formData.taskNumber;
      }
      if ((formData.type === "Topic Session" || formData.type === "Upsolving Session")) {
        if (formData.sessionType.length > 0) taskData.sessionType = formData.sessionType;
        if (formData.sessionTime) taskData.sessionTime = formData.sessionTime;
        if (formData.roomNumber) taskData.roomNumber = formData.roomNumber;
      }
      if (formData.type === "Extra" && formData.extraType) {
        taskData.extraType = formData.extraType;
      }
      if (formData.notes) {
        taskData.notes = formData.notes;
      }

      await addTask(taskData as Parameters<typeof addTask>[0]);

      // Reset form and refresh data
      setFormData({
        title: "",
        type: "PowerPoint",
        deadline: "",
        assignedCoaches: [],
        level: "",
        sessionType: [],
        taskNumber: "",
        extraType: "",
        notes: "",
        sessionTime: "",
        roomNumber: "",
      });
      setShowAssignForm(false);

      await fetchData();
    } catch (err) {
      console.error("Error creating task:", err);
      showError("Failed to create task. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSelectTask = (taskId: string) => {
    setSelectedTasks((prev) =>
      prev.includes(taskId) ? prev.filter((id) => id !== taskId) : [...prev, taskId]
    );
  };

  const handleSelectAll = () => {
    if (selectedTasks.length === filteredTasks.length) {
      setSelectedTasks([]);
    } else {
      setSelectedTasks(filteredTasks.map((t) => t.id));
    }
  };

  const handleDeleteSelected = async () => {
    if (selectedTasks.length === 0) return;

    const confirmMsg =
      selectedTasks.length === 1
        ? "Are you sure you want to delete this task?"
        : `Are you sure you want to delete ${selectedTasks.length} tasks?`;

    showConfirm(
      confirmMsg,
      async () => {
        try {
          setDeleting(true);
          await deleteTasks(selectedTasks);
          setSelectedTasks([]);
          await fetchData();
          showSuccess(`Successfully deleted ${selectedTasks.length} task(s)`);
        } catch (err) {
          console.error("Error deleting tasks:", err);
          showError("Failed to delete tasks. Please try again.");
        } finally {
          setDeleting(false);
        }
      },
      "Delete Tasks"
    );
  };

  const handleEditTask = (task: Task) => {
    setEditingTask(task);
    setEditFormData({
      title: task.title,
      type: task.type,
      deadline: task.deadline || "",
      assignedCoaches: task.assigned_to || task.assignedTo || [],
      level: task.level || "",
      status: task.status || "Assigned",
    });
  };

  const handleUpdateTask = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!editFormData.title || !editFormData.deadline || editFormData.assignedCoaches.length === 0 || !editFormData.level) {
      showWarning("Please fill in all fields and select at least one coach", "Missing Information");
      return;
    }

    try {
      setUpdating(true);

      const updates: Record<string, unknown> = {
        title: editFormData.title,
        type: editFormData.type,
        deadline: editFormData.deadline,
        assignedTo: editFormData.assignedCoaches,
        level: editFormData.level,
        status: editFormData.status,
      };

      await updateTask(editingTask!.id, updates);

      setEditingTask(null);
      setEditFormData({
        title: "",
        type: "PowerPoint",
        deadline: "",
        assignedCoaches: [],
        level: "",
        status: "Assigned",
      });

      await fetchData();
      showSuccess("Task updated successfully!");
    } catch (err) {
      console.error("Error updating task:", err);
      showError("Failed to update task. Please try again.");
    } finally {
      setUpdating(false);
    }
  };

  const handleDeleteSingle = async (taskId: string) => {
    showConfirm(
      "Are you sure you want to delete this task?",
      async () => {
        try {
          setDeleting(true);
          await deleteTask(taskId);
          setSelectedTasks((prev) => prev.filter((id) => id !== taskId));
          await fetchData();
          showSuccess("Task deleted successfully");
        } catch (err) {
          console.error("Error deleting task:", err);
          showError("Failed to delete task. Please try again.");
        } finally {
          setDeleting(false);
        }
      },
      "Delete Task"
    );
  };

  const handleApproveExcuse = async (taskId: string, coachId: string) => {
    try {
      const task = tasks.find((t) => t.id === taskId);
      if (!task) return;

      const updatedExcuses = (task.excuses || []).map((excuse) =>
        excuse.coachId === coachId
          ? { ...excuse, status: "Approved", approvedAt: new Date().toISOString() }
          : excuse
      );

      await updateTask(taskId, { excuses: updatedExcuses });
      await fetchData();
      showSuccess("Excuse approved. You can now manage coach assignments.");
    } catch (err) {
      console.error("Error approving excuse:", err);
      showError("Failed to approve excuse. Please try again.");
    }
  };

  const handleDeclineExcuse = async (taskId: string, coachId: string) => {
    const reason = prompt("Enter reason for declining (optional):");
    try {
      const task = tasks.find((t) => t.id === taskId);
      if (!task) return;

      const updatedExcuses = (task.excuses || []).map((excuse) =>
        excuse.coachId === coachId
          ? { ...excuse, status: "Declined", declineReason: reason || "", declinedAt: new Date().toISOString() }
          : excuse
      );

      await updateTask(taskId, { excuses: updatedExcuses });
      await fetchData();
      showSuccess("Excuse declined.");
    } catch (err) {
      console.error("Error declining excuse:", err);
      showError("Failed to decline excuse. Please try again.");
    }
  };

  const handleRemoveCoach = async (taskId: string, coachId: string) => {
    const task = tasks.find((t) => t.id === taskId);
    if (!task) return;

    const updatedCoaches = (task.assigned_to || task.assignedTo || []).filter((id) => id !== coachId);

    if (updatedCoaches.length === 0) {
      showWarning("Cannot remove the last coach. Please assign a replacement first or delete the task.", "Cannot Remove Coach");
      return;
    }

    try {
      await updateTask(taskId, { assignedTo: updatedCoaches });
      await fetchData();
      showSuccess("Coach removed from task.");
    } catch (err) {
      console.error("Error removing coach:", err);
      showError("Failed to remove coach. Please try again.");
    }
  };

  const handleSwapCoach = async (taskId: string, oldCoachId: string, newCoachId: string) => {
    const task = tasks.find((t) => t.id === taskId);
    if (!task || !newCoachId) return;

    const currentCoaches = task.assigned_to || task.assignedTo || [];
    const updatedCoaches = currentCoaches.map((id) => (id === oldCoachId ? newCoachId : id));

    try {
      const updates: Record<string, unknown> = { assignedTo: updatedCoaches };

      // Update excuse for the swapped coach if exists
      if (task.excuses) {
        const updatedExcuses = task.excuses.map((excuse) =>
          excuse.coachId === oldCoachId
            ? { ...excuse, coachId: newCoachId, status: "Swapped", swappedFrom: oldCoachId, swappedAt: new Date().toISOString() }
            : excuse
        );
        updates.excuses = updatedExcuses;
      }

      await updateTask(taskId, updates);

      // Close dropdown
      setSwapDropdowns((prev) => ({ ...prev, [`${taskId}-${oldCoachId}`]: false }));

      await fetchData();
      showSuccess("Coach swapped successfully.");
    } catch (err) {
      console.error("Error swapping coach:", err);
      showError("Failed to swap coach. Please try again.");
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  };

  const isOverdue = (deadline: string) => {
    const today = new Date();
    const taskDate = new Date(deadline);
    taskDate.setHours(23, 59, 59, 999);
    return taskDate < today;
  };

  const isDueSoon = (deadline: string) => {
    const today = new Date();
    const taskDate = new Date(deadline);
    taskDate.setHours(23, 59, 59, 999);
    const diffMs = taskDate.getTime() - today.getTime();
    const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
    return diffDays >= 0 && diffDays <= 3;
  };

  // Filter tasks based on selected filters
  const filteredTasks = tasks.filter((task) => {
    // Filter by coach
    if (selectedCoach !== "all") {
      const taskCoaches = task.assigned_to || task.assignedTo || [];
      if (!taskCoaches.includes(selectedCoach)) {
        return false;
      }
    }

    // Filter by type
    if (filterType !== "all" && task.type !== filterType) {
      return false;
    }

    // Filter by period
    if (filterPeriod !== "all") {
      const taskDate = new Date(task.deadline || "");
      const today = new Date();

      if (filterPeriod === "week") {
        const weekFromNow = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000);
        if (taskDate < today || taskDate > weekFromNow) {
          return false;
        }
      } else if (filterPeriod === "month") {
        const monthFromNow = new Date(today.getFullYear(), today.getMonth() + 1, today.getDate());
        if (taskDate < today || taskDate > monthFromNow) {
          return false;
        }
      }
    }

    return true;
  });

  const statusCounts = {
    total: tasks.length,
    inProgress: tasks.filter((t) => t.status === "In Progress").length,
    complete: tasks.filter((t) => t.status === "Complete").length,
  };

  if (loading) {
    return (
      <div className="flex-1 mesh-gradient p-4 sm:p-6 lg:p-8 overflow-auto">
        <div className="max-w-7xl mx-auto space-y-6">
          <div className="flex justify-between items-center">
            <div className="space-y-2">
              <div className="skeleton skeleton-heading" style={{ width: "120px" }}></div>
              <div className="skeleton skeleton-text" style={{ width: "250px" }}></div>
            </div>
            <div className="flex gap-3">
              <div className="skeleton h-10 rounded-lg" style={{ width: "100px" }}></div>
              <div className="skeleton h-10 rounded-lg" style={{ width: "100px" }}></div>
            </div>
          </div>
          <div className="glass-card rounded-2xl p-4">
            <div className="space-y-3">
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="flex items-center gap-4 p-4 rounded-xl">
                  <div className="skeleton w-5 h-5 rounded"></div>
                  <div className="skeleton w-10 h-10 rounded-xl"></div>
                  <div className="flex-1 space-y-2">
                    <div className="skeleton skeleton-text" style={{ width: `${60 + i * 5}%` }}></div>
                    <div className="skeleton skeleton-text" style={{ width: "120px" }}></div>
                  </div>
                  <div className="skeleton h-6 rounded-full" style={{ width: "80px" }}></div>
                  <div className="skeleton h-6 rounded-full" style={{ width: "60px" }}></div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex-1 bg-dark-bg p-8 flex items-center justify-center">
        <div className="text-center">
          <span className="text-5xl mb-4 block">&#x26A0;&#xFE0F;</span>
          <p className="text-error font-semibold">{error}</p>
          <button
            onClick={fetchData}
            className="mt-4 px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary-dark transition-colors"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 mesh-gradient p-4 sm:p-6 lg:p-8 overflow-auto">
      <div className="max-w-7xl mx-auto">
        {/* Header with status count badges */}
        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4 mb-6 animate-fade-in">
          <div>
            <h1 className="text-xl sm:text-2xl lg:text-3xl font-heading font-bold text-dark-text mb-3 tracking-tight">
              Task Management
            </h1>
            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-dark-card border border-dark-border/50 text-xs sm:text-sm">
                <span className="w-2 h-2 rounded-full bg-dark-text"></span>
                <span className="font-bold text-dark-text">{statusCounts.total}</span>
                <span className="text-dark-muted">Total</span>
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-primary/8 border border-primary/20 text-xs sm:text-sm">
                <span className="w-2 h-2 rounded-full bg-primary animate-pulse"></span>
                <span className="font-bold text-primary">{statusCounts.inProgress}</span>
                <span className="text-primary/70">Active</span>
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-success/8 border border-success/20 text-xs sm:text-sm">
                <span className="w-2 h-2 rounded-full bg-success"></span>
                <span className="font-bold text-success">{statusCounts.complete}</span>
                <span className="text-success/70">Done</span>
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            <button
              onClick={handleExport}
              disabled={exporting || tasks.length === 0}
              className="px-3 sm:px-5 py-2.5 bg-success text-white rounded-xl text-xs sm:text-sm font-semibold hover:bg-success/90 transition-all duration-200 flex items-center gap-2 disabled:opacity-50 shadow-lg shadow-success/20"
            >
              {exporting ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white/40 border-t-white rounded-full animate-spin"></div>
                  Syncing...
                </>
              ) : (
                <>
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2-8H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2z" />
                  </svg>
                  Export to Sheets
                </>
              )}
            </button>
            <button
              onClick={() => setShowAssignForm(!showAssignForm)}
              className={`px-3 sm:px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all duration-200 flex items-center gap-2 ${
                showAssignForm
                  ? "bg-dark-elevated text-dark-muted border border-dark-border/50 hover:text-dark-text"
                  : "bg-gradient-to-r from-primary to-primary-dark text-white shadow-lg shadow-primary/20 hover:shadow-primary/30 btn-glow"
              }`}
            >
              {showAssignForm ? (
                <>
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>{" "}
                  Cancel
                </>
              ) : (
                <>
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>{" "}
                  New Task
                </>
              )}
            </button>
          </div>
        </div>

        {/* Inline Assign Form with left border accent */}
        {showAssignForm && (
          <form
            onSubmit={handleCreateTask}
            className="glass-card rounded-2xl p-5 sm:p-6 mb-4 sm:mb-6 border-l-[3px] border-l-primary animate-fade-in"
          >
            <div className="flex items-start gap-3 mb-4">
              <span className="text-2xl">&#x1F4DD;</span>
              <div className="flex-1">
                <h3 className="text-lg font-semibold text-dark-text">Assign New Task</h3>
                <p className="text-sm text-dark-muted">Fill in the details below to assign a task to a coach</p>
              </div>
            </div>
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-dark-text mb-2">Type</label>
                  <select
                    value={formData.type}
                    onChange={(e) => handleFormChange("type", e.target.value)}
                    className="w-full px-3 py-2 border border-dark-border bg-dark-elevated text-dark-text rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                    disabled={submitting}
                  >
                    <option>PowerPoint</option>
                    <option>Sheet</option>
                    <option>Topic Session</option>
                    <option>Upsolving Session</option>
                    <option>Contest</option>
                    <option>Extra</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-dark-text mb-2">Number</label>
                  <input
                    type="text"
                    value={formData.taskNumber}
                    onChange={(e) => handleFormChange("taskNumber", e.target.value)}
                    className="w-full px-3 py-2 border border-dark-border bg-dark-elevated text-dark-text rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                    placeholder="e.g., 4, 5, 10"
                    disabled={submitting}
                  />
                </div>
              </div>

              {/* Extra Type - Only for Extra type */}
              {formData.type === "Extra" && (
                <div>
                  <label className="block text-sm font-medium text-dark-text mb-2">Extra Type</label>
                  <select
                    value={formData.extraType}
                    onChange={(e) => handleFormChange("extraType", e.target.value)}
                    className="w-full px-3 py-2 border border-dark-border bg-dark-elevated text-dark-text rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                    disabled={submitting}
                  >
                    <option value="">Select extra type...</option>
                    <option>Recap Session</option>
                    <option>Extra Session</option>
                    <option>Practice Session</option>
                  </select>
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-dark-text mb-2">Title</label>
                <input
                  type="text"
                  value={formData.title}
                  className="w-full px-3 py-2 border border-dark-border bg-dark-elevated text-dark-muted rounded-lg cursor-not-allowed"
                  placeholder="Type + Number"
                  disabled
                  readOnly
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-dark-text mb-2">Level</label>
                  <select
                    value={formData.level}
                    onChange={(e) => handleFormChange("level", e.target.value)}
                    className="w-full px-3 py-2 border border-dark-border bg-dark-elevated text-dark-text rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                    required
                    disabled={submitting}
                  >
                    <option value="">Select level...</option>
                    <option>0</option>
                    <option>1</option>
                    <option>2</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-dark-text mb-2">Deadline</label>
                  <input
                    type="date"
                    value={formData.deadline}
                    onChange={(e) => handleFormChange("deadline", e.target.value)}
                    className="w-full px-3 py-2 border border-dark-border bg-dark-elevated text-dark-text rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                    required
                    disabled={submitting}
                  />
                </div>
              </div>

              {/* Session Type - Only for Topic Session and Upsolving Session */}
              {(formData.type === "Topic Session" || formData.type === "Upsolving Session") && (
                <div className="bg-dark-elevated border border-dark-border rounded-lg p-4 space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-dark-text mb-3">Session Type</label>
                    <div className="space-y-2">
                      <label className="flex items-center gap-2 text-sm text-dark-text cursor-pointer hover:bg-dark-card p-2 rounded">
                        <input
                          type="checkbox"
                          checked={formData.sessionType.includes("Onsite")}
                          onChange={(e) => {
                            const newTypes = e.target.checked
                              ? [...formData.sessionType, "Onsite"]
                              : formData.sessionType.filter((t) => t !== "Onsite");
                            handleFormChange("sessionType", newTypes);
                          }}
                          className="w-4 h-4 rounded border-dark-border bg-dark-elevated text-primary focus:ring-primary cursor-pointer"
                          disabled={submitting}
                        />
                        <span className="font-medium">Onsite</span>
                      </label>
                      <label className="flex items-center gap-2 text-sm text-dark-text cursor-pointer hover:bg-dark-card p-2 rounded">
                        <input
                          type="checkbox"
                          checked={formData.sessionType.includes("Online")}
                          onChange={(e) => {
                            const newTypes = e.target.checked
                              ? [...formData.sessionType, "Online"]
                              : formData.sessionType.filter((t) => t !== "Online");
                            handleFormChange("sessionType", newTypes);
                          }}
                          className="w-4 h-4 rounded border-dark-border bg-dark-elevated text-primary focus:ring-primary cursor-pointer"
                          disabled={submitting}
                        />
                        <span className="font-medium">Online</span>
                      </label>
                      <label className="flex items-center gap-2 text-sm text-dark-text cursor-pointer hover:bg-dark-card p-2 rounded">
                        <input
                          type="checkbox"
                          checked={formData.sessionType.includes("Session pre-recorded")}
                          onChange={(e) => {
                            const newTypes = e.target.checked
                              ? [...formData.sessionType, "Session pre-recorded"]
                              : formData.sessionType.filter((t) => t !== "Session pre-recorded");
                            handleFormChange("sessionType", newTypes);
                          }}
                          className="w-4 h-4 rounded border-dark-border bg-dark-elevated text-primary focus:ring-primary cursor-pointer"
                          disabled={submitting}
                        />
                        <span className="font-medium">Session pre-recorded</span>
                      </label>
                    </div>
                  </div>
                  
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-dark-border/40">
                    <div>
                      <label className="block text-sm font-medium text-dark-text mb-2">Time</label>
                      <input
                        type="time"
                        value={formData.sessionTime}
                        onChange={(e) => handleFormChange("sessionTime", e.target.value)}
                        className="w-full px-3 py-2 border border-dark-border bg-dark-bg text-dark-text rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                        disabled={submitting}
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-dark-text mb-2">Room / Link</label>
                      <input
                        type="text"
                        value={formData.roomNumber}
                        onChange={(e) => handleFormChange("roomNumber", e.target.value)}
                        placeholder="e.g. Room 302, Meet Link"
                        className="w-full px-3 py-2 border border-dark-border bg-dark-bg text-dark-text rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                        disabled={submitting}
                      />
                    </div>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-dark-text mb-2">Notes</label>
                <textarea
                  value={formData.notes}
                  onChange={(e) => handleFormChange("notes", e.target.value)}
                  className="w-full px-3 py-2 border border-dark-border bg-dark-elevated text-dark-text rounded-lg focus:outline-none focus:ring-2 focus:ring-primary resize-vertical"
                  placeholder="Optional: Add any additional information, instructions, or notes for the coach"
                  rows={3}
                  disabled={submitting}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-dark-text mb-2">Assign to Coaches</label>
                <div className="space-y-2 max-h-48 overflow-y-auto bg-dark-elevated border border-dark-border rounded-lg p-3">
                  {coaches.length === 0 ? (
                    <p className="text-dark-muted text-sm">No coaches available</p>
                  ) : (
                    coaches.map((coach) => (
                      <label
                        key={coach.id}
                        className="flex items-center gap-2 text-sm text-dark-text cursor-pointer hover:bg-dark-card p-2 rounded"
                      >
                        <input
                          type="checkbox"
                          checked={formData.assignedCoaches.includes(coach.id)}
                          onChange={(e) => {
                            const newCoaches = e.target.checked
                              ? [...formData.assignedCoaches, coach.id]
                              : formData.assignedCoaches.filter((id) => id !== coach.id);
                            handleFormChange("assignedCoaches", newCoaches);
                          }}
                          disabled={submitting}
                          className="w-4 h-4 rounded border-dark-border bg-dark-bg text-primary focus:ring-primary cursor-pointer"
                        />
                        <span>{coach.name || coach.email}</span>
                      </label>
                    ))
                  )}
                </div>
                <p className="text-xs text-dark-muted mt-2">{formData.assignedCoaches.length} coach(es) selected</p>
              </div>
              <div className="flex gap-3 justify-end">
                <button
                  type="button"
                  onClick={() => setShowAssignForm(false)}
                  className="px-4 py-2 border border-dark-border text-dark-text rounded-lg hover:bg-dark-elevated text-sm font-medium"
                  disabled={submitting}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary-dark text-sm font-medium disabled:bg-gray-400 transition-colors"
                  disabled={submitting}
                >
                  {submitting ? "Creating..." : "Create Task"}
                </button>
              </div>
            </div>
          </form>
        )}

        {/* Filters and table card */}
        <div className="glass-card rounded-2xl mb-4">
          <div className="p-3 sm:p-4 space-y-3 border-b border-dark-border/40">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex flex-col sm:flex-row gap-2 sm:gap-3 overflow-x-auto">
                <select
                  value={selectedCoach}
                  onChange={(e) => setSelectedCoach(e.target.value)}
                  className="px-3 py-2 border border-dark-border/50 bg-dark-elevated/80 text-dark-text rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary/30 transition-all cursor-pointer hover:border-dark-border"
                >
                  <option value="all">All Coaches</option>
                  {coaches.map((coach) => (
                    <option key={coach.id} value={coach.id}>
                      {coach.name || coach.email}
                    </option>
                  ))}
                </select>

                <select
                  value={filterPeriod}
                  onChange={(e) => setFilterPeriod(e.target.value)}
                  className="px-3 py-2 border border-dark-border/50 bg-dark-elevated/80 text-dark-text rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary/30 transition-all cursor-pointer hover:border-dark-border"
                >
                  <option value="all">All Time</option>
                  <option value="week">This Week</option>
                  <option value="month">This Month</option>
                </select>

                <select
                  value={filterType}
                  onChange={(e) => setFilterType(e.target.value)}
                  className="px-3 py-2 border border-dark-border/50 bg-dark-elevated/80 text-dark-text rounded-xl text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary/30 transition-all cursor-pointer hover:border-dark-border"
                >
                  <option value="all">All Types</option>
                  <option value="PowerPoint">PowerPoint</option>
                  <option value="Sheet">Sheet</option>
                  <option value="Topic Session">Topic Session</option>
                  <option value="Upsolving Session">Upsolving Session</option>
                  <option value="Contest">Contest</option>
                </select>
              </div>
              <div className="flex items-center gap-2 sm:gap-3">
                {selectedTasks.length > 0 && (
                  <button
                    onClick={handleDeleteSelected}
                    disabled={deleting}
                    className="px-2 sm:px-3 lg:px-4 py-1.5 sm:py-2 bg-error text-white rounded-lg hover:bg-error/90 text-[10px] sm:text-xs lg:text-sm font-medium disabled:opacity-50 flex items-center gap-1 sm:gap-2"
                  >
                    <svg className="w-3 h-3 sm:w-4 sm:h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                      />
                    </svg>
                    <span className="hidden sm:inline">{deleting ? "Deleting..." : `Delete (${selectedTasks.length})`}</span>
                    <span className="sm:hidden">Del ({selectedTasks.length})</span>
                  </button>
                )}
                <span className="text-[10px] sm:text-xs lg:text-sm text-dark-muted whitespace-nowrap">
                  {filteredTasks.length} tasks
                </span>
              </div>
            </div>

            {/* Dismissable filter chips */}
            {(selectedCoach !== "all" || filterPeriod !== "all" || filterType !== "all") && (
              <div className="flex gap-2">
                {selectedCoach !== "all" && (
                  <button
                    onClick={() => setSelectedCoach("all")}
                    className="text-xs bg-primary/10 text-primary px-2 py-1 rounded-full hover:bg-primary/20 transition-colors"
                  >
                    Coach: {coaches.find((c) => c.id === selectedCoach)?.name || selectedCoach} &#x2715;
                  </button>
                )}
                {filterPeriod !== "all" && (
                  <button
                    onClick={() => setFilterPeriod("all")}
                    className="text-xs bg-primary/10 text-primary px-2 py-1 rounded-full hover:bg-primary/20 transition-colors"
                  >
                    Period: {filterPeriod} &#x2715;
                  </button>
                )}
                {filterType !== "all" && (
                  <button
                    onClick={() => setFilterType("all")}
                    className="text-xs bg-primary/10 text-primary px-2 py-1 rounded-full hover:bg-primary/20 transition-colors"
                  >
                    Type: {filterType} &#x2715;
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Table with all columns */}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px]">
              <thead>
                <tr className="border-b border-dark-border/40 bg-dark-elevated/50">
                  <th className="text-left px-3 sm:px-4 lg:px-5 py-3 sm:py-3.5 text-[10px] sm:text-xs font-semibold text-dark-muted uppercase tracking-wider w-8 sm:w-12">
                    <input
                      type="checkbox"
                      checked={filteredTasks.length > 0 && selectedTasks.length === filteredTasks.length}
                      onChange={handleSelectAll}
                      className="w-3.5 h-3.5 sm:w-4 sm:h-4 rounded border-dark-border bg-dark-elevated text-primary focus:ring-primary cursor-pointer"
                    />
                  </th>
                  <th className="text-left px-3 sm:px-4 lg:px-5 py-3 sm:py-3.5 text-[10px] sm:text-xs font-semibold text-dark-muted uppercase tracking-wider">
                    Title
                  </th>
                  <th className="text-left px-3 sm:px-4 lg:px-5 py-3 sm:py-3.5 text-[10px] sm:text-xs font-semibold text-dark-muted uppercase tracking-wider">
                    Type
                  </th>
                  <th className="text-left px-3 sm:px-4 lg:px-5 py-3 sm:py-3.5 text-[10px] sm:text-xs font-semibold text-dark-muted uppercase tracking-wider">
                    Level
                  </th>
                  <th className="text-left px-3 sm:px-4 lg:px-5 py-3 sm:py-3.5 text-[10px] sm:text-xs font-semibold text-dark-muted uppercase tracking-wider">
                    Deadline
                  </th>
                  <th className="text-left px-3 sm:px-4 lg:px-5 py-3 sm:py-3.5 text-[10px] sm:text-xs font-semibold text-dark-muted uppercase tracking-wider">
                    Coaches
                  </th>
                  <th className="text-left px-3 sm:px-4 lg:px-5 py-3 sm:py-3.5 text-[10px] sm:text-xs font-semibold text-dark-muted uppercase tracking-wider">
                    Status
                  </th>
                  <th className="text-left px-3 sm:px-4 lg:px-5 py-3 sm:py-3.5 text-[10px] sm:text-xs font-semibold text-dark-muted uppercase tracking-wider">
                    Notes
                  </th>
                  <th className="text-left px-3 sm:px-4 lg:px-5 py-3 sm:py-3.5 text-[10px] sm:text-xs font-semibold text-dark-muted uppercase tracking-wider">
                    Excuse
                  </th>
                  <th className="text-left px-3 sm:px-4 lg:px-5 py-3 sm:py-3.5 text-[10px] sm:text-xs font-semibold text-dark-muted uppercase tracking-wider w-16 sm:w-24">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-dark-border/30">
                {filteredTasks.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="px-3 sm:px-6 py-8 sm:py-12 text-center">
                      <div className="text-dark-muted text-base sm:text-lg">&#x1F4CB;</div>
                      <p className="text-dark-muted text-xs sm:text-sm mt-2">
                        {tasks.length === 0
                          ? "No tasks yet. Create one to get started!"
                          : "No tasks match the selected filters."}
                      </p>
                    </td>
                  </tr>
                ) : (
                  filteredTasks.map((task) => {
                    if (!task || !task.deadline) return null;

                    const taskOverdue = isOverdue(task.deadline);
                    const taskDueSoon = isDueSoon(task.deadline);

                    return (
                      <tr
                        key={task.id}
                        className={`
                          hover:bg-dark-elevated/50 transition-all duration-200 group
                          ${taskOverdue && task.status !== "Complete" ? "bg-error/[0.06] border-l-[3px] border-l-error" : ""}
                          ${taskDueSoon && !taskOverdue && task.status !== "Complete" ? "bg-warning/[0.04] border-l-[3px] border-l-warning" : ""}
                          ${!taskOverdue && !taskDueSoon ? "border-l-[3px] border-l-transparent" : ""}
                        `}
                      >
                        <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 lg:py-4">
                          <input
                            type="checkbox"
                            checked={selectedTasks.includes(task.id)}
                            onChange={() => handleSelectTask(task.id)}
                            className="w-3 h-3 sm:w-4 sm:h-4 rounded border-dark-border bg-dark-elevated text-primary focus:ring-primary cursor-pointer"
                          />
                        </td>
                        <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 lg:py-4">
                          <div className="flex items-center gap-1 sm:gap-2">
                            <span className="text-[11px] sm:text-xs lg:text-sm font-medium text-dark-text line-clamp-2">
                              {task.title}
                            </span>
                            {taskOverdue && task.status !== "Complete" && (
                              <span className="text-[9px] sm:text-xs font-bold text-error bg-error/20 px-1 sm:px-2 py-0.5 rounded whitespace-nowrap">
                                OVERDUE
                              </span>
                            )}
                            {taskDueSoon && !taskOverdue && task.status !== "Complete" && (
                              <span className="text-xs font-medium text-orange-600">&#x26A0;&#xFE0F;</span>
                            )}
                          </div>
                        </td>
                        {/* Type badge with color coding */}
                        <td className="px-3 sm:px-4 lg:px-5 py-3 sm:py-3.5">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-1 rounded-lg text-[10px] sm:text-xs font-medium border ${
                              task.type === "PowerPoint"
                                ? "bg-warning/10 text-warning border-warning/20"
                                : task.type === "Sheet"
                                  ? "bg-success/10 text-success border-success/20"
                                  : task.type === "Topic Session"
                                    ? "bg-primary/10 text-primary border-primary/20"
                                    : task.type === "Upsolving Session"
                                      ? "bg-secondary-cyan/10 text-secondary-cyan border-secondary-cyan/20"
                                      : task.type === "Contest"
                                        ? "bg-accent-orange/10 text-accent-orange border-accent-orange/20"
                                        : "bg-dark-elevated text-dark-muted border-dark-border/30"
                            }`}
                          >
                            {task.type}
                          </span>
                        </td>
                        {/* Level column */}
                        <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 lg:py-4">
                          <span className="inline-flex items-center px-1.5 sm:px-2.5 py-0.5 rounded-full text-[9px] sm:text-xs font-medium bg-primary/10 text-primary border border-primary/20">
                            {task.level || "N/A"}
                          </span>
                        </td>
                        {/* Deadline */}
                        <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 lg:py-4">
                          <span
                            className={`text-[10px] sm:text-xs lg:text-sm ${
                              taskOverdue && task.status !== "Complete" ? "text-error font-medium" : "text-dark-muted"
                            }`}
                          >
                            {formatDate(task.deadline)}
                          </span>
                        </td>
                        {/* Coaches */}
                        <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 lg:py-4">
                          <div className="flex flex-wrap gap-0.5 sm:gap-1">
                            {(task.assigned_to || task.assignedTo || []).map((coachId, index) => {
                              const coach = coaches.find((c) => c.id === coachId);
                              const displayName = coach ? coach.name || coach.email : coachId;
                              return (
                                <span
                                  key={index}
                                  className="inline-block bg-dark-elevated text-dark-text px-1 sm:px-2 py-0.5 sm:py-1 rounded text-[9px] sm:text-xs"
                                >
                                  {displayName}
                                </span>
                              );
                            })}
                          </div>
                        </td>
                        {/* Status */}
                        <td className="px-3 sm:px-4 lg:px-5 py-3 sm:py-3.5">
                          <span
                            className={`inline-flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded-lg text-[9px] sm:text-xs font-semibold border ${
                              task.status === "Complete"
                                ? "bg-success/10 text-success border-success/20"
                                : "bg-warning/10 text-warning border-warning/20"
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                task.status === "Complete" ? "bg-success" : "bg-warning animate-pulse"
                              }`}
                            ></span>
                            {task.status === "pending" ? "In Progress" : task.status}
                          </span>
                        </td>
                        {/* Notes column */}
                        <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 lg:py-4">
                          {task.notes ? (
                            <span className="text-[10px] sm:text-xs text-dark-text line-clamp-2" title={task.notes}>
                              {task.notes}
                            </span>
                          ) : (
                            <span className="text-[10px] sm:text-xs text-dark-muted">-</span>
                          )}
                        </td>
                        {/* Excuse column with approve/decline/swap */}
                        <td className="px-2 sm:px-4 lg:px-6 py-2 sm:py-3 lg:py-4 relative">
                          {(() => {
                            const taskExcuses = task.excuses || [];
                            const pendingExcuses = taskExcuses.filter((e) => e.status === "Pending");
                            const approvedExcuses = taskExcuses.filter((e) => e.status === "Approved");
                            const swappedExcuses = taskExcuses.filter(
                              (e) => e.status === "Swapped"
                            ) as Array<{ coachId: string; reason: string; status: string; requestedAt: string; swappedFrom?: string }>;

                            if (taskExcuses.length === 0) {
                              return <span className="text-[10px] sm:text-xs text-dark-muted">-</span>;
                            }

                            return (
                              <div className="space-y-1 sm:space-y-2">
                                {pendingExcuses.map((excuse) => {
                                  const coach = coaches.find((c) => c.id === excuse.coachId);
                                  const coachName = coach ? coach.name || coach.email : "Unknown";

                                  return (
                                    <div key={excuse.coachId} className="space-y-1">
                                      <div className="flex items-center gap-1">
                                        <span className="inline-block px-2 py-1 rounded text-xs font-medium bg-warning/10 text-warning border border-warning/20">
                                          &#x23F3; {coachName}
                                        </span>
                                      </div>
                                      <div className="flex gap-1">
                                        <button
                                          onClick={() => handleApproveExcuse(task.id, excuse.coachId)}
                                          className="px-2 py-1 bg-success text-white rounded text-xs hover:opacity-90"
                                          title="Approve excuse"
                                        >
                                          &#x2713; Approve
                                        </button>
                                        <button
                                          onClick={() => handleDeclineExcuse(task.id, excuse.coachId)}
                                          className="px-2 py-1 bg-error text-white rounded text-xs hover:opacity-90"
                                          title="Decline excuse"
                                        >
                                          &#x2717; Decline
                                        </button>
                                      </div>
                                      {excuse.reason && (
                                        <p className="text-xs text-dark-muted italic">&quot;{excuse.reason}&quot;</p>
                                      )}
                                    </div>
                                  );
                                })}

                                {approvedExcuses.map((excuse) => {
                                  const coach = coaches.find((c) => c.id === excuse.coachId);
                                  const coachName = coach ? coach.name || coach.email : "Unknown";
                                  const taskCoaches = task.assigned_to || task.assignedTo || [];
                                  const availableCoaches = coaches.filter((c) => !taskCoaches.includes(c.id));
                                  const dropdownKey = `${task.id}-${excuse.coachId}`;

                                  return (
                                    <div key={excuse.coachId} className="space-y-1">
                                      <span className="inline-block px-2 py-1 rounded text-xs font-medium bg-success/10 text-success border border-success/20">
                                        &#x2713; {coachName}
                                      </span>
                                      <div className="text-xs space-y-1">
                                        <div className="relative z-10">
                                          <button
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              setSwapDropdowns((prev) => ({
                                                ...prev,
                                                [dropdownKey]: !prev[dropdownKey],
                                              }));
                                            }}
                                            className="px-2 py-1 bg-primary/10 text-primary rounded hover:bg-primary/20 text-xs w-full text-left flex items-center justify-between"
                                          >
                                            <span>Swap {coachName}</span>
                                            <svg
                                              className="w-3 h-3"
                                              fill="none"
                                              stroke="currentColor"
                                              viewBox="0 0 24 24"
                                            >
                                              <path
                                                strokeLinecap="round"
                                                strokeLinejoin="round"
                                                strokeWidth={2}
                                                d="M19 9l-7 7-7-7"
                                              />
                                            </svg>
                                          </button>
                                          {swapDropdowns[dropdownKey] && availableCoaches.length > 0 && (
                                            <div className="absolute z-50 mt-1 w-full bg-dark-elevated border border-dark-border rounded-lg shadow-lg max-h-40 overflow-y-auto">
                                              {availableCoaches.map((availableCoach) => (
                                                <button
                                                  key={availableCoach.id}
                                                  onClick={(e) => {
                                                    e.stopPropagation();
                                                    handleSwapCoach(task.id, excuse.coachId, availableCoach.id);
                                                  }}
                                                  className="w-full text-left px-3 py-2 text-xs text-dark-text hover:bg-dark-card"
                                                >
                                                  {availableCoach.name || availableCoach.email}
                                                </button>
                                              ))}
                                            </div>
                                          )}
                                        </div>
                                        <button
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            handleRemoveCoach(task.id, excuse.coachId);
                                          }}
                                          className="px-2 py-1 bg-error/10 text-error rounded hover:bg-error/20 text-xs w-full"
                                        >
                                          Remove
                                        </button>
                                      </div>
                                    </div>
                                  );
                                })}

                                {swappedExcuses.map((excuse) => {
                                  const newCoach = coaches.find((c) => c.id === excuse.coachId);
                                  const newCoachName = newCoach ? newCoach.name || newCoach.email : "Unknown";
                                  const oldCoach = coaches.find((c) => c.id === excuse.swappedFrom);
                                  const oldCoachName = oldCoach ? oldCoach.name || oldCoach.email : "Unknown";

                                  return (
                                    <div key={excuse.coachId} className="space-y-1">
                                      <span className="inline-block px-2 py-1 rounded text-xs font-medium bg-info/10 text-info border border-info/20">
                                        &#x1F504; {newCoachName}
                                      </span>
                                      <div className="text-xs text-dark-muted">Switched from: {oldCoachName}</div>
                                    </div>
                                  );
                                })}
                              </div>
                            );
                          })()}
                        </td>
                        {/* Edit + Delete action buttons */}
                        <td className="px-3 sm:px-4 lg:px-5 py-3 sm:py-3.5">
                          <div className="flex items-center gap-1">
                            <button
                              onClick={() => handleEditTask(task)}
                              className="p-1.5 sm:p-2 rounded-lg text-primary hover:bg-primary/10 transition-all duration-200"
                              title="Edit task"
                            >
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  strokeWidth={2}
                                  d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                                />
                              </svg>
                            </button>
                            <button
                              onClick={() => handleDeleteSingle(task.id)}
                              disabled={deleting}
                              className="p-1.5 sm:p-2 rounded-lg text-error/60 hover:text-error hover:bg-error/10 disabled:opacity-50 transition-all duration-200"
                              title="Delete task"
                            >
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  strokeWidth={2}
                                  d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                                />
                              </svg>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Edit Task Modal */}
      {editingTask && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4 modal-backdrop-enter"
          onClick={() => setEditingTask(null)}
        >
          <div
            className="bg-dark-card border border-dark-border/40 rounded-2xl p-5 sm:p-6 max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl shadow-black/40 modal-enter"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between mb-4">
              <div>
                <h3 className="text-lg sm:text-xl font-semibold text-dark-text">Edit Task</h3>
                <p className="text-sm text-dark-muted mt-1">Update task details below</p>
              </div>
              <button onClick={() => setEditingTask(null)} className="text-dark-muted hover:text-dark-text p-1">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <form onSubmit={handleUpdateTask} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-dark-text mb-2">Title</label>
                <input
                  type="text"
                  value={editFormData.title}
                  onChange={(e) => setEditFormData((prev) => ({ ...prev, title: e.target.value }))}
                  className="w-full px-3 py-2 border border-dark-border bg-dark-elevated text-dark-text rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                  placeholder="Task title"
                  required
                  disabled={updating}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-dark-text mb-2">Type</label>
                  <select
                    value={editFormData.type}
                    onChange={(e) => setEditFormData((prev) => ({ ...prev, type: e.target.value }))}
                    className="w-full px-3 py-2 border border-dark-border bg-dark-elevated text-dark-text rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                    disabled={updating}
                  >
                    <option>PowerPoint</option>
                    <option>Sheet</option>
                    <option>Topic Session</option>
                    <option>Upsolving Session</option>
                    <option>Contest</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-dark-text mb-2">Level</label>
                  <select
                    value={editFormData.level}
                    onChange={(e) => setEditFormData((prev) => ({ ...prev, level: e.target.value }))}
                    className="w-full px-3 py-2 border border-dark-border bg-dark-elevated text-dark-text rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                    required
                    disabled={updating}
                  >
                    <option value="">Select level...</option>
                    <option>0</option>
                    <option>1</option>
                    <option>2</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-dark-text mb-2">Deadline</label>
                  <input
                    type="date"
                    value={editFormData.deadline}
                    onChange={(e) => setEditFormData((prev) => ({ ...prev, deadline: e.target.value }))}
                    className="w-full px-3 py-2 border border-dark-border bg-dark-elevated text-dark-text rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                    required
                    disabled={updating}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-dark-text mb-2">Status</label>
                  <select
                    value={editFormData.status}
                    onChange={(e) => setEditFormData((prev) => ({ ...prev, status: e.target.value }))}
                    className="w-full px-3 py-2 border border-dark-border bg-dark-elevated text-dark-text rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                    disabled={updating}
                  >
                    <option>In Progress</option>
                    <option>Complete</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-dark-text mb-2">Assign to Coaches</label>
                <div className="space-y-2 max-h-48 overflow-y-auto bg-dark-elevated border border-dark-border rounded-lg p-3">
                  {coaches.length === 0 ? (
                    <p className="text-dark-muted text-sm">No coaches available</p>
                  ) : (
                    coaches.map((coach) => (
                      <label
                        key={coach.id}
                        className="flex items-center gap-2 text-sm text-dark-text cursor-pointer hover:bg-dark-card p-2 rounded"
                      >
                        <input
                          type="checkbox"
                          checked={editFormData.assignedCoaches.includes(coach.id)}
                          onChange={(e) => {
                            const newCoaches = e.target.checked
                              ? [...editFormData.assignedCoaches, coach.id]
                              : editFormData.assignedCoaches.filter((id) => id !== coach.id);
                            setEditFormData((prev) => ({ ...prev, assignedCoaches: newCoaches }));
                          }}
                          disabled={updating}
                          className="w-4 h-4 rounded border-dark-border bg-dark-bg text-primary focus:ring-primary cursor-pointer"
                        />
                        <span>{coach.name || coach.email}</span>
                      </label>
                    ))
                  )}
                </div>
                <p className="text-xs text-dark-muted mt-2">{editFormData.assignedCoaches.length} coach(es) selected</p>
              </div>

              <div className="flex gap-3 justify-end pt-4">
                <button
                  type="button"
                  onClick={() => setEditingTask(null)}
                  className="px-4 py-2 border border-dark-border text-dark-text rounded-lg hover:bg-dark-elevated text-sm font-medium"
                  disabled={updating}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary-dark text-sm font-medium disabled:bg-gray-400 transition-colors"
                  disabled={updating}
                >
                  {updating ? "Updating..." : "Update Task"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
