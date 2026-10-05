import { supabase } from "./supabase";
import { RealtimeChannel } from "@supabase/supabase-js";

// ==================== TYPES ====================

export interface User {
  id: string;
  email: string;
  name: string;
  role: "admin" | "coach" | "member";
  phone?: string;
  bio?: string;
  photo_url?: string;
  is_also_coach?: boolean;
  created_at?: string;
  updated_at?: string;
  // Aliases for backward compatibility with old UI
  photoURL?: string;
  uid?: string;
}

export interface Task {
  id: string;
  title: string;
  type: string;
  deadline?: string;
  assigned_to: string[];
  level?: string;
  status: string;
  comment?: string;
  notes?: string;
  session_type?: string[];
  extra_type?: string;
  sheet_number?: string;
  upsolving_recorded?: boolean;
  excuses: Array<{
    coachId: string;
    reason: string;
    status: string;
    requestedAt: string;
  }>;
  created_by?: string;
  completed_at?: string;
  created_at?: string;
  updated_at?: string;
  // Aliases
  assignedTo?: string[];
  sessionType?: string[];
  upsolvingRecorded?: boolean;
  sheetNumber?: string;
  createdAt?: string;
  completedAt?: string;
}

export interface Notification {
  id: string;
  user_id: string;
  type: string;
  title: string;
  message: string;
  data: Record<string, unknown>;
  read: boolean;
  read_at?: string;
  created_at?: string;
}

export interface SiteConfig {
  id: number;
  registration_open: boolean;
  season: string;
  /** Levels ("0", "1", "2") whose registration is closed on the Join form. */
  closed_levels?: string[];
}

export interface Registration {
  id: string;
  name: string;
  email: string;
  phone: string;
  college: string;
  year: string;
  level: string;
  season: string;
  status: string;
  created_at: string;
}

export interface StudentAnnouncement {
  id: string;
  title: string;
  content: string;
  level: string;
  created_by: string;
  created_at: string;
}

export interface TrainingSheet {
  id: string;
  name: string;
  topic: string;
  link: string;
  total_problems: number;
  level: string;
  codeforces_contest_id?: string;
  vjudge_contest_id?: string;
  deadline?: string;
  created_at: string;
}

export interface StudentSheetProgress {
  id: string;
  student_id: string;
  sheet_id: string;
  solved_count: number;
  updated_at: string;
}

export interface StudentActivity {
  id: string;
  student_id: string;
  date: string;
  solved_count: number;
}

export interface Session {
  id: string;
  title: string;
  description?: string;
  session_date: string;
  room_number?: string;
  level: string;
  session_type: string;
  created_at: string;
}

// ==================== REGISTRATIONS ====================

export const getRegistrations = async (): Promise<Registration[]> => {
  const { data, error } = await supabase
    .from("registrations")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Error fetching registrations:", error);
    return [];
  }
  return data as Registration[];
};

// Helper to map snake_case DB rows to include camelCase aliases
function mapTask(row: Record<string, unknown>): Task {
  return {
    ...row,
    assignedTo: row.assigned_to,
    sessionType: row.session_type,
    upsolvingRecorded: row.upsolving_recorded,
    sheetNumber: row.sheet_number,
    createdAt: row.created_at,
    completedAt: row.completed_at,
  } as Task;
}

function mapUser(row: Record<string, unknown>): User {
  return {
    ...row,
    photoURL: row.photo_url,
    uid: row.id,
  } as User;
}

// ==================== SITE CONFIGURATION ====================

export const getSiteConfig = async (): Promise<SiteConfig | null> => {
  const { data, error } = await supabase
    .from("site_config")
    .select("*")
    .eq("id", 1)
    .single();

  if (error) {
    console.error("Error fetching site config:", error);
    return null;
  }
  return data as SiteConfig;
};

export const updateSiteConfig = async (
  updates: Partial<SiteConfig>
): Promise<SiteConfig | null> => {
  const { data, error } = await supabase
    .from("site_config")
    .update(updates)
    .eq("id", 1)
    .select()
    .single();

  if (error) {
    console.error("Error updating site config:", error);
    throw error;
  }
  return data as SiteConfig;
};

// ==================== TASKS ====================

export const getAllTasks = async (): Promise<Task[]> => {
  const { data, error } = await supabase
    .from("tasks")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Error fetching tasks:", error);
    return [];
  }
  return (data || []).map(mapTask);
};

export const getCoachTasks = async (userId: string): Promise<Task[]> => {
  const { data, error } = await supabase
    .from("tasks")
    .select("*")
    .contains("assigned_to", [userId])
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Error fetching coach tasks:", error);
    return [];
  }
  return (data || []).map(mapTask);
};

export const addTask = async (taskData: {
  title: string;
  type: string;
  deadline?: string;
  assignedTo?: string[];
  level?: string;
  sessionType?: string[];
  extraType?: string;
  notes?: string;
  sheetNumber?: string;
  assignedBy?: string;
  sessionTime?: string;
  roomNumber?: string;
}): Promise<string> => {
  // If it's a session-type task, auto-create a student session first
  let sessionId: string | null = null;
  const isSessionTask = taskData.type === "Topic Session" || taskData.type === "Upsolving Session";

  if (isSessionTask && taskData.deadline) {
    // Map task level format ("0","1","2") to session level format ("Level 0","Level 1","Level 2")
    const sessionLevel = taskData.level ? `Level ${taskData.level}` : "All";
    // Determine session type from the task's sessionType array
    const sessionTypes = taskData.sessionType || [];
    const sType = sessionTypes.includes("Online") ? "Online" : "Lecture";
    
    // Combine date and time
    let sessionDate = new Date(taskData.deadline);
    if (taskData.sessionTime) {
      const [hours, minutes] = taskData.sessionTime.split(':').map(Number);
      if (!isNaN(hours) && !isNaN(minutes)) {
        sessionDate.setHours(hours, minutes, 0, 0);
      }
    }

    const { data: sessionData, error: sessionError } = await supabase
      .from("sessions")
      .insert({
        title: taskData.title,
        session_date: sessionDate.toISOString(),
        room_number: taskData.roomNumber || (sessionTypes.includes("Online") ? "Online" : ""),
        level: sessionLevel,
        session_type: sType,
      })
      .select("id")
      .single();

    if (sessionError) {
      console.error("Error auto-creating session for task:", sessionError);
      // Don't block task creation if session creation fails
    } else {
      sessionId = sessionData.id;
    }
  }

  const { data, error } = await supabase
    .from("tasks")
    .insert({
      title: taskData.title,
      type: taskData.type,
      deadline: taskData.deadline || null,
      assigned_to: taskData.assignedTo || [],
      level: taskData.level || "",
      status: "pending",
      session_type: taskData.sessionType || [],
      extra_type: taskData.extraType || "",
      notes: taskData.notes || "",
      sheet_number: taskData.sheetNumber || "",
      excuses: [],
      ...(sessionId ? { session_id: sessionId } : {}),
    })
    .select("id")
    .single();

  if (error) {
    console.error("Error adding task:", error);
    // If task creation fails but we created a session, clean it up
    if (sessionId) {
      await supabase.from("sessions").delete().eq("id", sessionId);
    }
    throw error;
  }

  const taskId = data.id;

  // Send notifications to assigned coaches
  if (taskData.assignedTo && taskData.assignedTo.length > 0) {
    await notifyTaskAssignment(
      taskId,
      taskData.title,
      taskData.assignedTo,
      taskData.assignedBy || "Admin",
      taskData.type,
      taskData.deadline
    );
  }

  return taskId;
};

export const updateTaskStatus = async (
  taskId: string,
  status: string
): Promise<void> => {
  const updates: Record<string, unknown> = {
    status,
    updated_at: new Date().toISOString(),
  };

  if (status === "Approved") {
    updates.completed_at = new Date().toISOString();
  }

  const { error } = await supabase
    .from("tasks")
    .update(updates)
    .eq("id", taskId);

  if (error) {
    console.error("Error updating task status:", error);
    throw error;
  }
};

export const updateTask = async (
  taskId: string,
  updates: Record<string, unknown>
): Promise<void> => {
  // Map camelCase to snake_case
  const dbUpdates: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if ("status" in updates) dbUpdates.status = updates.status;
  if ("comment" in updates) dbUpdates.comment = updates.comment;
  if ("completedAt" in updates) dbUpdates.completed_at = updates.completedAt;
  if ("completed_at" in updates) dbUpdates.completed_at = updates.completed_at;
  if ("upsolvingRecorded" in updates) dbUpdates.upsolving_recorded = updates.upsolvingRecorded;
  if ("upsolving_recorded" in updates) dbUpdates.upsolving_recorded = updates.upsolving_recorded;
  if ("excuses" in updates) dbUpdates.excuses = updates.excuses;
  if ("title" in updates) dbUpdates.title = updates.title;
  if ("type" in updates) dbUpdates.type = updates.type;
  if ("deadline" in updates) dbUpdates.deadline = updates.deadline;
  if ("assigned_to" in updates) dbUpdates.assigned_to = updates.assigned_to;
  if ("assignedTo" in updates) dbUpdates.assigned_to = updates.assignedTo;
  if ("level" in updates) dbUpdates.level = updates.level;
  if ("notes" in updates) dbUpdates.notes = updates.notes;
  if ("session_type" in updates) dbUpdates.session_type = updates.session_type;
  if ("sessionType" in updates) dbUpdates.session_type = updates.sessionType;

  const { error } = await supabase
    .from("tasks")
    .update(dbUpdates)
    .eq("id", taskId);

  if (error) {
    console.error("Error updating task:", error);
    throw error;
  }
};

export const deleteTask = async (taskId: string): Promise<void> => {
  // Check if the task has a linked session and delete it too
  const { data: task } = await supabase
    .from("tasks")
    .select("session_id")
    .eq("id", taskId)
    .single();

  if (task?.session_id) {
    await supabase.from("sessions").delete().eq("id", task.session_id);
  }

  const { error } = await supabase.from("tasks").delete().eq("id", taskId);
  if (error) {
    console.error("Error deleting task:", error);
    throw error;
  }
};

export const deleteTasks = async (taskIds: string[]): Promise<void> => {
  // Check for linked sessions and delete them too
  const { data: tasks } = await supabase
    .from("tasks")
    .select("session_id")
    .in("id", taskIds);

  if (tasks) {
    const sessionIds = tasks
      .map((t) => t.session_id)
      .filter((id): id is string => !!id);
    if (sessionIds.length > 0) {
      await supabase.from("sessions").delete().in("id", sessionIds);
    }
  }

  const { error } = await supabase.from("tasks").delete().in("id", taskIds);
  if (error) {
    console.error("Error deleting tasks:", error);
    throw error;
  }
};

// ==================== USERS/COACHES ====================

export const getCoaches = async (): Promise<User[]> => {
  const { data, error } = await supabase.from("users").select("*");

  if (error) {
    console.error("Error fetching coaches:", error);
    return [];
  }
  return (data || []).map(mapUser);
};

export const getAllCoaches = getCoaches;

export const getUserById = async (userId: string): Promise<User> => {
  const { data, error } = await supabase
    .from("users")
    .select("*")
    .eq("id", userId)
    .single();

  if (error) {
    console.error("Error fetching user:", error);
    throw error;
  }
  return mapUser(data);
};

export const updateUserProfile = async (
  userId: string,
  data: Record<string, unknown>
): Promise<void> => {
  const dbData: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if ("name" in data) dbData.name = data.name;
  if ("phone" in data) dbData.phone = data.phone;
  if ("bio" in data) dbData.bio = data.bio;
  if ("photo_url" in data) dbData.photo_url = data.photo_url;
  if ("photoURL" in data) dbData.photo_url = data.photoURL;

  const { error } = await supabase
    .from("users")
    .update(dbData)
    .eq("id", userId);

  if (error) {
    console.error("Error updating user profile:", error);
    throw error;
  }
};

// ==================== DASHBOARD STATS ====================

export const getDashboardStats = (tasks: Task[]) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const stats = {
    totalTasks: tasks.length,
    overdue: 0,
    dueSoon: 0,
    inProgress: 0,
    completed: 0,
    assigned: 0,
    submitted: 0,
    approved: 0,
    completionRate: 0,
  };

  tasks.forEach((task) => {
    const deadline = new Date(task.deadline || "");
    deadline.setHours(23, 59, 59, 999);
    const diffMs = deadline.getTime() - today.getTime();
    const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

    const normalizedStatus = task.status || "pending";
    const isCompleted =
      normalizedStatus === "Approved" ||
      normalizedStatus === "Complete" ||
      normalizedStatus === "approved" ||
      normalizedStatus === "complete";

    if (diffMs < 0 && !isCompleted) stats.overdue++;
    if (diffDays >= 0 && diffDays <= 7 && !isCompleted) stats.dueSoon++;

    switch (normalizedStatus) {
      case "Assigned":
      case "assigned":
        stats.assigned++;
        break;
      case "In Progress":
      case "in progress":
      case "pending":
        stats.inProgress++;
        break;
      case "Submitted":
      case "submitted":
        stats.submitted++;
        break;
      case "Approved":
      case "approved":
      case "Complete":
      case "complete":
        stats.completed++;
        stats.approved++;
        break;
    }
  });

  stats.completionRate =
    stats.totalTasks > 0
      ? Math.round((stats.completed / stats.totalTasks) * 100)
      : 0;

  return stats;
};

export const getCoachPerformance = (coaches: User[], tasks: Task[]) => {
  return coaches.map((coach) => {
    const coachTasks = tasks.filter(
      (task) =>
        task.assigned_to?.includes(coach.id) ||
        task.assignedTo?.includes(coach.id)
    );

    const isCompleted = (status: string) => {
      const s = (status || "").toLowerCase();
      return s === "approved" || s === "complete";
    };

    const completed = coachTasks.filter((t) => isCompleted(t.status)).length;
    const pending = coachTasks.filter((t) => !isCompleted(t.status)).length;

    const completedTasks = coachTasks.filter((t) => isCompleted(t.status));
    const completedWithDeadline = completedTasks.filter((t) => t.deadline);
    const onTimeCount = completedWithDeadline.filter((t) => {
      const deadline = new Date(t.deadline!);
      deadline.setHours(23, 59, 59, 999);
      if (t.completed_at || t.completedAt) {
        const completedDate = new Date((t.completed_at || t.completedAt)!);
        return completedDate <= deadline;
      }
      return true;
    }).length;

    const onTime =
      completedWithDeadline.length > 0
        ? Math.round((onTimeCount / completedWithDeadline.length) * 100)
        : -1;

    return {
      id: coach.id,
      name: coach.name || coach.email,
      photoURL: coach.photo_url || coach.photoURL || "",
      completed,
      pending,
      onTime,
    };
  });
};

// ==================== REAL-TIME LISTENERS ====================

export const subscribeToAllTasks = (
  callback: (tasks: Task[]) => void
): (() => void) => {
  // Initial fetch
  getAllTasks().then(callback);

  // Real-time subscription
  const channel: RealtimeChannel = supabase
    .channel(`all-tasks-${Math.random()}`)
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "tasks" },
      () => {
        getAllTasks().then(callback);
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
};

export const subscribeToCoachTasks = (
  userId: string,
  callback: (tasks: Task[]) => void
): (() => void) => {
  // Initial fetch
  getCoachTasks(userId).then(callback);

  // Real-time subscription
  const channel: RealtimeChannel = supabase
    .channel(`coach-tasks-${userId}-${Math.random()}`)
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "tasks" },
      () => {
        getCoachTasks(userId).then(callback);
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
};

export const subscribeToAllCoaches = (
  callback: (coaches: User[]) => void
): (() => void) => {
  // Initial fetch
  getCoaches().then(callback);

  // Real-time subscription
  const channel: RealtimeChannel = supabase
    .channel(`all-coaches-${Math.random()}`)
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "users" },
      () => {
        getCoaches().then(callback);
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
};

// ==================== NOTIFICATIONS ====================

export const createNotification = async (notificationData: {
  userId: string;
  type?: string;
  title: string;
  message: string;
  data?: Record<string, unknown>;
}): Promise<string> => {
  const { data, error } = await supabase
    .from("notifications")
    .insert({
      user_id: notificationData.userId,
      type: notificationData.type || "general",
      title: notificationData.title,
      message: notificationData.message,
      data: notificationData.data || {},
    })
    .select("id")
    .single();

  if (error) {
    console.error("Error creating notification:", error);
    throw error;
  }
  return data.id;
};

export const createBulkNotifications = async (
  userIds: string[],
  notificationData: {
    type?: string;
    title: string;
    message: string;
    data?: Record<string, unknown>;
  }
): Promise<void> => {
  const notifications = userIds.map((userId) => ({
    user_id: userId,
    type: notificationData.type || "general",
    title: notificationData.title,
    message: notificationData.message,
    data: notificationData.data || {},
  }));

  const { error } = await supabase.from("notifications").insert(notifications);

  if (error) {
    console.error("Error creating bulk notifications:", error);
    throw error;
  }
};

export const subscribeToNotifications = (
  userId: string,
  callback: (notifications: Notification[]) => void
): (() => void) => {
  // Initial fetch
  const fetchNotifications = async () => {
    const { data, error } = await supabase
      .from("notifications")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Error fetching notifications:", error);
      callback([]);
      return;
    }
    callback(data || []);
  };

  fetchNotifications();

  // Real-time subscription
  const channel: RealtimeChannel = supabase
    .channel(`notifications-${userId}-${Math.random()}`)
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "notifications",
        filter: `user_id=eq.${userId}`,
      },
      () => {
        fetchNotifications();
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
};

export const markNotificationAsRead = async (
  notificationId: string
): Promise<void> => {
  const { error } = await supabase
    .from("notifications")
    .update({ read: true, read_at: new Date().toISOString() })
    .eq("id", notificationId);

  if (error) {
    console.error("Error marking notification as read:", error);
    throw error;
  }
};

export const markAllNotificationsAsRead = async (
  userId: string
): Promise<void> => {
  const { error } = await supabase
    .from("notifications")
    .update({ read: true, read_at: new Date().toISOString() })
    .eq("user_id", userId)
    .eq("read", false);

  if (error) {
    console.error("Error marking all notifications as read:", error);
    throw error;
  }
};

export const getUnreadCount = (notifications: Notification[]): number => {
  return notifications.filter((n) => !n.read).length;
};

export const deleteNotification = async (
  notificationId: string
): Promise<void> => {
  const { error } = await supabase
    .from("notifications")
    .delete()
    .eq("id", notificationId);

  if (error) {
    console.error("Error deleting notification:", error);
    throw error;
  }
};

export const notifyTaskAssignment = async (
  taskId: string,
  taskTitle: string,
  assignedCoachIds: string[],
  assignedBy: string = "Admin",
  taskType?: string,
  deadline?: string | null
): Promise<void> => {
  try {
    // 1. Create in-app notifications
    await createBulkNotifications(assignedCoachIds, {
      type: "task_assigned",
      title: "New Task Assigned",
      message: `You have been assigned a new task: "${taskTitle}" by ${assignedBy}`,
      data: { taskId, taskTitle, assignedBy },
    });

    // 2. Trigger email notifications
    if (typeof window !== "undefined") {
      const { data: { session } } = await supabase.auth.getSession();
      
      fetch("/api/email/assign", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(session?.access_token ? { "Authorization": `Bearer ${session.access_token}` } : {})
        },
        body: JSON.stringify({
          taskId,
          taskTitle,
          taskType,
          deadline,
          assignedCoachIds,
          assignedBy,
        }),
      }).catch((err) => console.error("Failed to trigger email notification:", err));
    }
  } catch (error) {
    console.error("Error notifying task assignment:", error);
  }
};

const BUCKET = "profile-pictures";

// ==================== EVENT IMAGES ====================
// Store event cover images on our own Supabase Storage instead of embedding
// third-party (Facebook CDN) signed URLs that expire and leak signing params.
const EVENT_BUCKET = "event-images";

export const uploadEventImage = async (file: File): Promise<string> => {
  if (!file.type.startsWith("image/")) {
    throw new Error("Please choose an image file.");
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error("Image must be 5MB or smaller.");
  }

  const fileExt = (file.name.split(".").pop() || "jpg").toLowerCase();
  const fileName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${fileExt}`;

  const { error } = await supabase.storage
    .from(EVENT_BUCKET)
    .upload(fileName, file, { cacheControl: "3600", upsert: false });

  if (error) throw error;

  const { data } = supabase.storage.from(EVENT_BUCKET).getPublicUrl(fileName);
  return data.publicUrl;
};

export const uploadProfilePicture = async (
  userId: string,
  file: File
): Promise<string> => {
  const fileExt = file.name.split(".").pop();
  const filePath = `${userId}/avatar.${fileExt}`;

  // Upload (upsert to overwrite existing)
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(filePath, file, { upsert: true });

  if (error) throw error;

  // Get public URL
  const { data } = supabase.storage
    .from(BUCKET)
    .getPublicUrl(filePath);

  // Add cache buster to force refresh
  return `${data.publicUrl}?t=${Date.now()}`;
};

export const deleteProfilePicture = async (userId: string): Promise<void> => {
  // List files in user's folder
  const { data: files } = await supabase.storage
    .from(BUCKET)
    .list(userId);

  if (files && files.length > 0) {
    const filePaths = files.map((f) => `${userId}/${f.name}`);
    await supabase.storage.from(BUCKET).remove(filePaths);
  }
};

// ==================== UNIFIED PROFILE PHOTO ====================
// Single source of truth: the `profiles` table
// Works for students, coaches, and admins — same user ID = same photo everywhere

export const getProfilePhoto = async (userId: string): Promise<string> => {
  try {
    const { data, error } = await supabase
      .from("profiles")
      .select("photo_url")
      .eq("id", userId)
      .single();

    if (error || !data) return "";
    return data.photo_url || "";
  } catch {
    return "";
  }
};

export const updateProfilePhoto = async (
  userId: string,
  role: string,
  file: File
): Promise<string> => {
  // 1. Upload to storage (same bucket for everyone)
  const photoUrl = await uploadProfilePicture(userId, file);

  // 2. Update the role-specific table first (this always works)
  const table = role === "student" ? "students" : "users";
  const { error: tableError } = await supabase
    .from(table)
    .update({ photo_url: photoUrl })
    .eq("id", userId);

  if (tableError) {
    console.error(`Error updating photo in ${table}:`, tableError);
    throw tableError;
  }

  // 3. Also try to upsert into unified profiles table (best-effort)
  try {
    await supabase
      .from("profiles")
      .upsert(
        { id: userId, photo_url: photoUrl, updated_at: new Date().toISOString() },
        { onConflict: "id" }
      );
  } catch (err) {
    console.warn("Could not sync to profiles table:", err);
  }

  return photoUrl;
};

export const removeProfilePhoto = async (
  userId: string,
  role: string
): Promise<void> => {
  // 1. Delete from storage
  await deleteProfilePicture(userId);

  // 2. Clear in the role-specific table first (this always works)
  const table = role === "student" ? "students" : "users";
  const { error: tableError } = await supabase
    .from(table)
    .update({ photo_url: "" })
    .eq("id", userId);

  if (tableError) {
    console.error(`Error clearing photo in ${table}:`, tableError);
    throw tableError;
  }

  // 3. Also try to clear in unified profiles table (best-effort)
  try {
    await supabase
      .from("profiles")
      .upsert(
        { id: userId, photo_url: "", updated_at: new Date().toISOString() },
        { onConflict: "id" }
      );
  } catch (err) {
    console.warn("Could not sync to profiles table:", err);
  }
};

// ==================== STUDENT DASHBOARD ====================

export const getStudentAnnouncements = async (level: string): Promise<StudentAnnouncement[]> => {
  const { data, error } = await supabase
    .from("student_announcements")
    .select("*")
    .in("level", [level, "All"])
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Error fetching student announcements:", error);
    return [];
  }
  return data as StudentAnnouncement[];
};

export const getTrainingSheets = async (level: string): Promise<TrainingSheet[]> => {
  const { data, error } = await supabase
    .from("training_sheets")
    .select("*")
    .in("level", [level, "All"])
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Error fetching training sheets:", error);
    return [];
  }
  return data as TrainingSheet[];
};

export const getStudentSheetProgress = async (studentId: string): Promise<StudentSheetProgress[]> => {
  const { data, error } = await supabase
    .from("student_sheet_progress")
    .select("*")
    .eq("student_id", studentId);

  if (error) {
    console.error("Error fetching student sheet progress:", error);
    return [];
  }
  return data as StudentSheetProgress[];
};

export const getSessions = async (level: string): Promise<Session[]> => {
  const { data, error } = await supabase
    .from("sessions")
    .select("*")
    .in("level", [level, "All"])
    .order("session_date", { ascending: false });

  if (error) {
    console.error("Error fetching sessions:", error);
    return [];
  }
  return data as Session[];
};

export const getStudentActivity = async (studentId: string): Promise<StudentActivity[]> => {
  const { data, error } = await supabase
    .from("student_activity")
    .select("*")
    .eq("student_id", studentId);

  if (error) {
    console.error("Error fetching student activity:", error);
    return [];
  }
  return data as StudentActivity[];
};

export const subscribeToStudentAnnouncements = (
  level: string,
  callback: (data: StudentAnnouncement[]) => void
): (() => void) => {
  getStudentAnnouncements(level).then(callback);

  const channel = supabase
    .channel(`student-announcements-${Math.random()}`)
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "student_announcements" },
      () => {
        getStudentAnnouncements(level).then(callback);
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
};

export const subscribeToTrainingSheets = (
  level: string,
  callback: (data: TrainingSheet[]) => void
): (() => void) => {
  getTrainingSheets(level).then(callback);

  const channel = supabase
    .channel(`training-sheets-${Math.random()}`)
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "training_sheets" },
      () => {
        getTrainingSheets(level).then(callback);
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
};
