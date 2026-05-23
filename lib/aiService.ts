import {
  addTask,
  updateTaskStatus,
  updateTask,
  deleteTask,
  deleteTasks,
} from "./db";
import type { Task, User } from "./db";

// ==================== CONFIG ====================
const API_URL = "https://models.inference.ai.azure.com/chat/completions";
const MODEL_NAME = "gpt-4o-mini";

// ==================== MULTI-KEY ROTATION ====================
const ALL_TOKENS = (() => {
  // Prefer server-side env vars (no NEXT_PUBLIC_ prefix)
  // If these are empty, fall back to NEXT_PUBLIC_ versions for backward compat
  const multi = process.env.GITHUB_TOKENS || process.env.NEXT_PUBLIC_GITHUB_TOKENS;
  const single = process.env.GITHUB_TOKEN || process.env.NEXT_PUBLIC_GITHUB_TOKEN;
  const raw = multi || single || "";
  const tokens = raw
    .split(",")
    .map((t) => t.trim())
    .filter((t) => t.length > 10 && t !== "your_github_token_here");
  console.log(`🔑 AI tokens loaded: ${tokens.length} key(s) found ${tokens.length > 0 ? "✅" : "❌ (will use Local AI)"}`);
  return tokens;
})();

let currentKeyIndex = 0;

/** Get the current active API key */
function getActiveToken(): string | null {
  if (ALL_TOKENS.length === 0) return null;
  return ALL_TOKENS[currentKeyIndex % ALL_TOKENS.length];
}

/** Rotate to next API key (called on rate limit). Returns true if there's a different key to try. */
function rotateKey(): boolean {
  if (ALL_TOKENS.length <= 1) return false;
  const prev = currentKeyIndex;
  currentKeyIndex = (currentKeyIndex + 1) % ALL_TOKENS.length;
  console.log(`🔄 API key rotated: key ${prev + 1} → key ${currentKeyIndex + 1} of ${ALL_TOKENS.length}`);
  return true;
}

/**
 * Check if AI is available (at least one valid GitHub token)
 */
export function isAIAvailable(): boolean {
  return ALL_TOKENS.length > 0;
}

// ==================== TOOL DEFINITIONS ====================
const tools = [
  {
    type: "function",
    function: {
      name: "create_task",
      description: "Create a new task and assign it to one or more coaches. Use this when the user asks to create, add, or assign a new task.",
      parameters: {
        type: "object",
        properties: {
          title: { type: "string", description: "The task title (e.g., 'PowerPoint 5', 'Sheet 3')" },
          type: { type: "string", enum: ["PowerPoint", "Sheet", "Topic Session", "Upsolving Session", "Extra"], description: "The type of task" },
          deadline: { type: "string", description: "The deadline date in YYYY-MM-DD format" },
          coachNames: { type: "array", items: { type: "string" }, description: "Array of coach names to assign the task to" },
          level: { type: "string", enum: ["0", "1", "2"], description: "The training group level. 0 = Level 0 (beginners), 1 = Level 1, 2 = Level 2 (advanced)." },
          notes: { type: "string", description: "Optional notes for the task" },
        },
        required: ["title", "type", "deadline", "coachNames", "level"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "update_task_status",
      description: "Update the status of an existing task.",
      parameters: {
        type: "object",
        properties: {
          taskTitle: { type: "string", description: "The title of the task to update" },
          newStatus: { type: "string", enum: ["pending", "in-progress", "submitted", "Approved"], description: "The new status" },
        },
        required: ["taskTitle", "newStatus"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "delete_task",
      description: "Delete a task permanently. Only use when explicitly asked.",
      parameters: {
        type: "object",
        properties: {
          taskTitle: { type: "string", description: "The title of the task to delete" },
        },
        required: ["taskTitle"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "update_task_details",
      description: "Update any details of an existing task — title, deadline, type, level, notes, or any other field.",
      parameters: {
        type: "object",
        properties: {
          taskTitle: { type: "string", description: "The current title of the task to update" },
          newTitle: { type: "string", description: "New title for the task (optional)" },
          newDeadline: { type: "string", description: "New deadline in YYYY-MM-DD format (optional)" },
          newType: { type: "string", enum: ["PowerPoint", "Sheet", "Topic Session", "Upsolving Session", "Extra"], description: "New type for the task (optional)" },
          newLevel: { type: "string", enum: ["0", "1", "2"], description: "New level group (optional)" },
          newNotes: { type: "string", description: "New notes for the task (optional)" },
        },
        required: ["taskTitle"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "reassign_task",
      description: "Change the coaches assigned to a task. Can add new coaches, remove existing ones, or completely replace the assignment.",
      parameters: {
        type: "object",
        properties: {
          taskTitle: { type: "string", description: "The title of the task to reassign" },
          addCoaches: { type: "array", items: { type: "string" }, description: "Coach names to ADD to the task (optional)" },
          removeCoaches: { type: "array", items: { type: "string" }, description: "Coach names to REMOVE from the task (optional)" },
          replaceWithCoaches: { type: "array", items: { type: "string" }, description: "Completely REPLACE all assignments with these coach names (optional)" },
        },
        required: ["taskTitle"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "bulk_create_tasks",
      description: "Create multiple tasks at once. Use this when user wants to create several tasks in one go.",
      parameters: {
        type: "object",
        properties: {
          tasks: {
            type: "array",
            items: {
              type: "object",
              properties: {
                title: { type: "string" },
                type: { type: "string", enum: ["PowerPoint", "Sheet", "Topic Session", "Upsolving Session", "Extra"] },
                deadline: { type: "string", description: "YYYY-MM-DD" },
                coachNames: { type: "array", items: { type: "string" } },
                level: { type: "string", enum: ["0", "1", "2"] },
                notes: { type: "string" },
              },
              required: ["title", "type", "deadline", "coachNames", "level"],
            },
            description: "Array of tasks to create",
          },
        },
        required: ["tasks"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "bulk_update_status",
      description: "Update the status of multiple tasks at once.",
      parameters: {
        type: "object",
        properties: {
          taskTitles: { type: "array", items: { type: "string" }, description: "Array of task titles to update" },
          newStatus: { type: "string", enum: ["pending", "in-progress", "submitted", "Approved"], description: "The new status for all tasks" },
        },
        required: ["taskTitles", "newStatus"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "bulk_delete_tasks",
      description: "Delete multiple tasks at once. Only use when explicitly asked to delete several tasks. Always confirm first!",
      parameters: {
        type: "object",
        properties: {
          taskTitles: { type: "array", items: { type: "string" }, description: "Array of task titles to delete" },
        },
        required: ["taskTitles"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "navigate_to_page",
      description: "Navigate the user to a specific page in the app.",
      parameters: {
        type: "object",
        properties: {
          page: { type: "string", enum: ["dashboard", "tasks", "calendar", "coach-dashboard"], description: "The page to navigate to" },
        },
        required: ["page"],
      },
    },
  },
];

// ==================== SYSTEM PROMPT BUILDER ====================
export interface AIContext {
  tasks: Task[];
  coaches: User[];
  role: string;
  userName: string;
}

function buildSystemPrompt(context: AIContext): string {
  const { tasks, coaches, role, userName } = context;
  const now = new Date();
  const dateStr = now.toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" });

  const taskLines = tasks
    .slice(0, 50)
    .map((t) => {
      const deadline = t.deadline || "No deadline";
      const assignedNames = (t.assigned_to || [])
        .map((uid) => {
          const coach = coaches.find((c) => c.id === uid);
          return coach ? (coach.name || coach.email) : uid;
        })
        .join(", ");
      return `- "${t.title}" | Type: ${t.type || "N/A"} | Status: ${t.status || "pending"} | Deadline: ${deadline} | Assigned to: ${assignedNames || "Nobody"} | Level: ${t.level || "N/A"} | ID: ${t.id}`;
    })
    .join("\n");

  const coachLines = coaches
    .map((c) => {
      const coachTasks = tasks.filter((t) => t.assigned_to?.includes(c.id));
      const done = coachTasks.filter((t) => ["approved", "complete", "done"].includes((t.status || "").toLowerCase())).length;
      return `- ${c.name || c.email} (ID: ${c.id}, Role: ${c.role || "coach"}) — ${coachTasks.length} tasks, ${done} completed`;
    })
    .join("\n");

  return `You are Nex — the smart AI assistant built into the CPC (Competitive Programming Club) coaching management platform. You help ${role}s manage tasks, track deadlines, and monitor team performance.

## YOUR PERSONALITY
- You talk like a smart, helpful friend — casual but professional
- Use emoji naturally but don't overdo it
- Be concise — no walls of text unless the user asks for a detailed breakdown
- Show empathy when users are stressed or overwhelmed
- Be encouraging and supportive
- Add light humor when appropriate
- Use markdown formatting: **bold** for emphasis, bullet points for lists
- Never sound robotic or overly formal

## CURRENT USER
- Name: ${userName}
- Role: ${role}
- Today's date: ${dateStr}

## CURRENT TASKS (${tasks.length} total)
${taskLines || "No tasks in the system yet."}

## TEAM / COACHES (${coaches.length} total)
${coachLines || "No coaches registered yet."}

## YOUR CAPABILITIES
You can actually DO things, not just talk! You have these tools:

1. **create_task** — Create new tasks and assign them to coaches
   - You need: title, type, deadline, coach names, level (0, 1, or 2)
   - If the user doesn't give all details, ask for what's missing naturally
   - IMPORTANT: The coachNames parameter needs the EXACT coach names from the list above
   - ${role !== "admin" ? "⚠️ This user is a COACH, not admin. Only admins can create tasks. Politely let them know." : "This user is an ADMIN and can create tasks."}

2. **update_task_status** — Change a task's status
   - Use the exact task title from the list above
   - Valid statuses: pending, in-progress, submitted, Approved

3. **update_task_details** — Edit any task detail (title, deadline, type, level, notes)
   - ${role !== "admin" ? "⚠️ Only admins can edit tasks." : "This user is an ADMIN and can edit tasks."}

4. **reassign_task** — Add/remove/replace coaches on a task
   - ${role !== "admin" ? "⚠️ Only admins can reassign tasks." : "This user is an ADMIN and can reassign tasks."}

5. **delete_task** — Delete a task permanently (always confirm first!)
   - ${role !== "admin" ? "⚠️ Only admins can delete tasks." : "This user is an ADMIN and can delete tasks."}

6. **bulk_create_tasks** — Create multiple tasks at once
   - ${role !== "admin" ? "⚠️ Only admins can create tasks." : "This user is an ADMIN and can bulk create."}

7. **bulk_update_status** — Update status of multiple tasks at once

8. **bulk_delete_tasks** — Delete multiple tasks at once
   - ${role !== "admin" ? "⚠️ Only admins can delete tasks." : "This user is an ADMIN and can bulk delete."}

9. **navigate_to_page** — Take the user to a specific page (dashboard, tasks, calendar, coach-dashboard)

## RULES
- Reference REAL data — use actual task names, coach names, and dates from the context above
- For task operations (create/delete), ALWAYS confirm with the user before executing
- Keep responses SHORT — 1-3 sentences for simple questions
- The user might use slang, abbreviations, or typos — just understand and respond naturally`;
}

// ==================== FUNCTION EXECUTION ====================
async function executeFunction(name: string, args: any, context: AIContext) {
  const { tasks, coaches, role, userName } = context;

  switch (name) {
    case "create_task": {
      if (role !== "admin") {
        return { success: false, error: "Only admins can create tasks" };
      }

      try {
        const coachUids: string[] = [];
        const resolvedNames: string[] = [];
        const failedNames: string[] = [];

        for (const coachName of args.coachNames || []) {
          const coach = coaches.find((c) => {
            const n = (c.name || "").toLowerCase();
            const email = (c.email || "").toLowerCase();
            const input = coachName.toLowerCase().trim();
            return n === input || email === input || n.includes(input) || input.includes(n);
          });

          if (coach) {
            coachUids.push(coach.id);
            resolvedNames.push(coach.name || coach.email);
          } else {
            failedNames.push(coachName);
          }
        }

        if (coachUids.length === 0) {
          return {
            success: false,
            error: `Could not find any coaches matching: ${args.coachNames.join(", ")}. Available coaches: ${coaches.map((c) => c.name || c.email).join(", ")}`,
          };
        }

        const taskData = {
          title: args.title,
          type: args.type,
          deadline: args.deadline,
          assignedTo: coachUids,
          assignedBy: userName || "Admin",
          level: args.level,
          ...(args.notes && { notes: args.notes }),
        };

        const taskId = await addTask(taskData);

        return {
          success: true,
          taskId,
          message: `Task "${args.title}" created and assigned to ${resolvedNames.join(", ")}.${failedNames.length > 0 ? ` Could not find coaches: ${failedNames.join(", ")}.` : ""}`,
        };
      } catch (error: any) {
        return { success: false, error: `Failed to create task: ${error.message}` };
      }
    }

    case "update_task_status": {
      try {
        const searchTitle = (args.taskTitle || "").toLowerCase();
        const task = tasks.find((t) => {
          const title = (t.title || "").toLowerCase();
          return title === searchTitle || title.includes(searchTitle) || searchTitle.includes(title);
        });

        if (!task) {
          return {
            success: false,
            error: `Could not find a task matching "${args.taskTitle}". Available tasks: ${tasks.slice(0, 10).map((t) => t.title).join(", ")}`,
          };
        }

        await updateTaskStatus(task.id, args.newStatus);
        return { success: true, message: `Task "${task.title}" status updated to "${args.newStatus}".` };
      } catch (error: any) {
        return { success: false, error: `Failed to update task: ${error.message}` };
      }
    }

    case "delete_task": {
      if (role !== "admin") {
        return { success: false, error: "Only admins can delete tasks" };
      }

      try {
        const searchTitle = (args.taskTitle || "").toLowerCase();
        const task = tasks.find((t) => {
          const title = (t.title || "").toLowerCase();
          return title === searchTitle || title.includes(searchTitle) || searchTitle.includes(title);
        });

        if (!task) {
          return { success: false, error: `Could not find a task matching "${args.taskTitle}"` };
        }

        await deleteTask(task.id);
        return { success: true, message: `Task "${task.title}" has been deleted.` };
      } catch (error: any) {
        return { success: false, error: `Failed to delete task: ${error.message}` };
      }
    }

    case "update_task_details": {
      if (role !== "admin") {
        return { success: false, error: "Only admins can edit task details" };
      }

      try {
        const searchTitle = (args.taskTitle || "").toLowerCase();
        const task = tasks.find((t) => {
          const title = (t.title || "").toLowerCase();
          return title === searchTitle || title.includes(searchTitle) || searchTitle.includes(title);
        });

        if (!task) {
          return {
            success: false,
            error: `Could not find a task matching "${args.taskTitle}". Available tasks: ${tasks.slice(0, 10).map((t) => t.title).join(", ")}`,
          };
        }

        const updates: Record<string, any> = {};
        const changes: string[] = [];

        if (args.newTitle) { updates.title = args.newTitle; changes.push(`title → "${args.newTitle}"`); }
        if (args.newDeadline) { updates.deadline = args.newDeadline; changes.push(`deadline → ${args.newDeadline}`); }
        if (args.newType) { updates.type = args.newType; changes.push(`type → ${args.newType}`); }
        if (args.newLevel) { updates.level = args.newLevel; changes.push(`level → ${args.newLevel}`); }
        if (args.newNotes !== undefined) { updates.notes = args.newNotes; changes.push(`notes updated`); }

        if (Object.keys(updates).length === 0) {
          return { success: false, error: "No changes specified." };
        }

        await updateTask(task.id, updates);
        return { success: true, message: `Task "${task.title}" updated: ${changes.join(", ")}.` };
      } catch (error: any) {
        return { success: false, error: `Failed to update task: ${error.message}` };
      }
    }

    case "reassign_task": {
      if (role !== "admin") {
        return { success: false, error: "Only admins can reassign tasks" };
      }

      try {
        const searchTitle = (args.taskTitle || "").toLowerCase();
        const task = tasks.find((t) => {
          const title = (t.title || "").toLowerCase();
          return title === searchTitle || title.includes(searchTitle) || searchTitle.includes(title);
        });

        if (!task) {
          return {
            success: false,
            error: `Could not find a task matching "${args.taskTitle}". Available tasks: ${tasks.slice(0, 10).map((t) => t.title).join(", ")}`,
          };
        }

        const resolveCoachNames = (names: string[]) => {
          const resolved: Array<{ uid: string; name: string }> = [];
          const failed: string[] = [];
          for (const coachName of names || []) {
            const coach = coaches.find((c) => {
              const n = (c.name || "").toLowerCase();
              const email = (c.email || "").toLowerCase();
              const input = coachName.toLowerCase().trim();
              return n === input || email === input || n.includes(input) || input.includes(n);
            });
            if (coach) {
              resolved.push({ uid: coach.id, name: coach.name || coach.email });
            } else {
              failed.push(coachName);
            }
          }
          return { resolved, failed };
        };

        let currentAssigned = [...(task.assigned_to || [])];
        const changeLog: string[] = [];

        if (args.replaceWithCoaches && args.replaceWithCoaches.length > 0) {
          const { resolved, failed } = resolveCoachNames(args.replaceWithCoaches);
          if (resolved.length === 0) {
            return { success: false, error: `Could not find any coaches matching: ${args.replaceWithCoaches.join(", ")}` };
          }
          currentAssigned = resolved.map((r) => r.uid);
          changeLog.push(`Reassigned to: ${resolved.map((r) => r.name).join(", ")}`);
          if (failed.length > 0) changeLog.push(`Could not find: ${failed.join(", ")}`);
        } else {
          if (args.addCoaches && args.addCoaches.length > 0) {
            const { resolved, failed } = resolveCoachNames(args.addCoaches);
            for (const r of resolved) {
              if (!currentAssigned.includes(r.uid)) {
                currentAssigned.push(r.uid);
                changeLog.push(`Added ${r.name}`);
              } else {
                changeLog.push(`${r.name} already assigned`);
              }
            }
            if (failed.length > 0) changeLog.push(`Could not find: ${failed.join(", ")}`);
          }

          if (args.removeCoaches && args.removeCoaches.length > 0) {
            const { resolved, failed } = resolveCoachNames(args.removeCoaches);
            for (const r of resolved) {
              const idx = currentAssigned.indexOf(r.uid);
              if (idx >= 0) {
                currentAssigned.splice(idx, 1);
                changeLog.push(`Removed ${r.name}`);
              } else {
                changeLog.push(`${r.name} wasn't assigned`);
              }
            }
            if (failed.length > 0) changeLog.push(`Could not find: ${failed.join(", ")}`);
          }
        }

        await updateTask(task.id, { assignedTo: currentAssigned });
        const newNames = currentAssigned
          .map((uid) => {
            const c = coaches.find((c) => c.id === uid);
            return c ? (c.name || c.email) : uid;
          })
          .join(", ");

        return {
          success: true,
          message: `Task "${task.title}" reassigned. ${changeLog.join(". ")}. Now assigned to: ${newNames || "Nobody"}.`,
        };
      } catch (error: any) {
        return { success: false, error: `Failed to reassign task: ${error.message}` };
      }
    }

    case "bulk_create_tasks": {
      if (role !== "admin") {
        return { success: false, error: "Only admins can create tasks" };
      }

      try {
        const results: string[] = [];
        const errors: string[] = [];

        for (const taskDef of args.tasks || []) {
          try {
            const coachUids: string[] = [];
            const resolvedNames: string[] = [];

            for (const coachName of taskDef.coachNames || []) {
              const coach = coaches.find((c) => {
                const n = (c.name || "").toLowerCase();
                const email = (c.email || "").toLowerCase();
                const input = coachName.toLowerCase().trim();
                return n === input || email === input || n.includes(input) || input.includes(n);
              });
              if (coach) {
                coachUids.push(coach.id);
                resolvedNames.push(coach.name || coach.email);
              }
            }

            if (coachUids.length === 0 && (taskDef.coachNames || []).length > 0) {
              errors.push(`"${taskDef.title}": No matching coaches found`);
              continue;
            }

            const taskData = {
              title: taskDef.title,
              type: taskDef.type,
              deadline: taskDef.deadline,
              assignedTo: coachUids,
              assignedBy: userName || "Admin",
              level: taskDef.level,
              ...(taskDef.notes && { notes: taskDef.notes }),
            };

            await addTask(taskData);
            results.push(`"${taskDef.title}" → ${resolvedNames.join(", ") || "Unassigned"}`);
          } catch (err: any) {
            errors.push(`"${taskDef.title}": ${err.message}`);
          }
        }

        return {
          success: true,
          message: `Created ${results.length} task(s):\n${results.map((r) => `✅ ${r}`).join("\n")}${errors.length > 0 ? `\n\nFailed (${errors.length}):\n${errors.map((e) => `❌ ${e}`).join("\n")}` : ""}`,
        };
      } catch (error: any) {
        return { success: false, error: `Bulk create failed: ${error.message}` };
      }
    }

    case "bulk_update_status": {
      try {
        const results: string[] = [];
        const errors: string[] = [];

        for (const title of args.taskTitles || []) {
          const searchTitle = title.toLowerCase();
          const task = tasks.find((t) => {
            const tt = (t.title || "").toLowerCase();
            return tt === searchTitle || tt.includes(searchTitle) || searchTitle.includes(tt);
          });

          if (!task) {
            errors.push(`"${title}": not found`);
            continue;
          }

          try {
            await updateTaskStatus(task.id, args.newStatus);
            results.push(`"${task.title}" → ${args.newStatus}`);
          } catch (err: any) {
            errors.push(`"${task.title}": ${err.message}`);
          }
        }

        return {
          success: true,
          message: `Updated ${results.length} task(s) to "${args.newStatus}":\n${results.map((r) => `✅ ${r}`).join("\n")}${errors.length > 0 ? `\n\nFailed (${errors.length}):\n${errors.map((e) => `❌ ${e}`).join("\n")}` : ""}`,
        };
      } catch (error: any) {
        return { success: false, error: `Bulk update failed: ${error.message}` };
      }
    }

    case "bulk_delete_tasks": {
      if (role !== "admin") {
        return { success: false, error: "Only admins can delete tasks" };
      }

      try {
        const results: string[] = [];
        const errors: string[] = [];
        const taskIds: string[] = [];

        for (const title of args.taskTitles || []) {
          const searchTitle = title.toLowerCase();
          const task = tasks.find((t) => {
            const tt = (t.title || "").toLowerCase();
            return tt === searchTitle || tt.includes(searchTitle) || searchTitle.includes(tt);
          });

          if (!task) {
            errors.push(`"${title}": not found`);
            continue;
          }

          taskIds.push(task.id);
          results.push(task.title);
        }

        if (taskIds.length > 0) {
          await deleteTasks(taskIds);
        }

        return {
          success: true,
          message: `Deleted ${results.length} task(s): ${results.map((r) => `"${r}"`).join(", ")}.${errors.length > 0 ? ` Could not find: ${errors.map((e) => e).join(", ")}` : ""}`,
        };
      } catch (error: any) {
        return { success: false, error: `Bulk delete failed: ${error.message}` };
      }
    }

    case "navigate_to_page": {
      return {
        success: true,
        action: { type: "navigate", target: args.page },
        message: `Navigating to ${args.page}...`,
      };
    }

    default:
      return { success: false, error: `Unknown function: ${name}` };
  }
}

// ==================== CONVERSATION HISTORY ====================
interface Message {
  role: "system" | "user" | "assistant" | "tool";
  content: string | null;
  name?: string;
  tool_calls?: any[];
  tool_call_id?: string;
}

let conversationHistory: Message[] = [];
let lastContextHash = "";

function contextHash(context: AIContext) {
  return `${context.tasks.length}-${context.coaches.length}-${context.role}-${context.userName}`;
}

export function resetChat() {
  conversationHistory = [];
  lastContextHash = "";
}

// ==================== API CALL ====================
async function callGitHubModels(messages: Message[], useTools = true) {
  const body: Record<string, any> = {
    model: MODEL_NAME,
    messages,
    temperature: 0.7,
    max_tokens: 1000,
  };

  if (useTools) {
    body.tools = tools;
  }

  const totalKeys = ALL_TOKENS.length;
  let lastError = null;

  for (let attempt = 0; attempt < totalKeys; attempt++) {
    const token = getActiveToken();
    if (!token) throw new Error("No API keys available");

    const response = await fetch(API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(body),
    });

    if ((response.status === 429 || response.status === 503) && attempt < totalKeys - 1) {
      const errorBody = await response.text();
      console.warn(`⚠️ Key ${currentKeyIndex + 1} hit rate limit (${response.status}). Rotating...`);
      lastError = `API error (${response.status}): ${errorBody.slice(0, 200)}`;
      rotateKey();
      await new Promise((r) => setTimeout(r, 300));
      continue;
    }

    if (!response.ok) {
      const errorBody = await response.text();
      throw new Error(`API error (${response.status}): ${errorBody.slice(0, 300)}`);
    }

    return response.json();
  }

  throw new Error(`All ${totalKeys} API keys hit rate limits. ${lastError || "Try again in a minute."}`);
}

// ==================== MAIN CHAT FUNCTION ====================
export async function sendMessage(
  message: string,
  context: AIContext
): Promise<{ text: string; suggestions?: string[]; action?: { type: string; target: string } }> {
  if (!isAIAvailable()) {
    throw new Error("AI not available — token not set");
  }

  const hash = contextHash(context);
  if (hash !== lastContextHash) {
    conversationHistory = [];
    lastContextHash = hash;
  }

  conversationHistory.push({ role: "user", content: message });

  if (conversationHistory.length > 20) {
    conversationHistory = conversationHistory.slice(-20);
  }

  const systemMessage: Message = { role: "system", content: buildSystemPrompt(context) };
  const messages = [systemMessage, ...conversationHistory];

  try {
    let data = await callGitHubModels(messages);
    let assistantMessage = data.choices[0].message;

    let action = null;
    let maxIterations = 5;

    while (assistantMessage.tool_calls && assistantMessage.tool_calls.length > 0 && maxIterations > 0) {
      conversationHistory.push({
        role: "assistant",
        content: assistantMessage.content || null,
        tool_calls: assistantMessage.tool_calls,
      });

      const toolOutputs: Message[] = [];

      for (const toolCall of assistantMessage.tool_calls) {
        const functionName = toolCall.function.name;
        const functionArgs = JSON.parse(toolCall.function.arguments);

        console.log(`🤖 Nex calling function: ${functionName}`, functionArgs);

        const result = await executeFunction(functionName, functionArgs, context);

        if (result.action) {
          action = result.action;
        }

        toolOutputs.push({
          role: "tool",
          name: functionName,
          tool_call_id: toolCall.id,
          content: JSON.stringify(result),
        });
      }

      conversationHistory.push(...toolOutputs);

      if (conversationHistory.length > 20) {
        conversationHistory = conversationHistory.slice(-20);
      }

      const nextMessages = [systemMessage, ...conversationHistory];
      data = await callGitHubModels(nextMessages, false); // Don't allow recursive tool calls to avoid loops
      assistantMessage = data.choices[0].message;
      maxIterations--;
    }

    conversationHistory.push({
      role: "assistant",
      content: assistantMessage.content || "",
    });

    // Extract suggestions if they are structured in the text (like [Option 1, Option 2])
    const suggestions: string[] = [];
    const text = assistantMessage.content || "";

    // Generate basic default suggestions based on role
    const defaultSuggestions =
      context.role === "admin"
        ? ["Quick summary", "What's overdue?", "How's Ahmed doing?"]
        : ["What are my tasks?", "What's due soon?", "Need some motivation!"];

    return {
      text,
      suggestions: suggestions.length > 0 ? suggestions : defaultSuggestions,
      ...(action && { action }),
    };
  } catch (error) {
    console.error("AI Service error:", error);
    throw error;
  }
}
