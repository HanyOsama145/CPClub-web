import {
  addTask,
  updateTaskStatus,
  updateTask,
  deleteTask,
  deleteTasks,
} from "./db";
import type { Task, User } from "./db";

// ==================== CONVERSATION MEMORY ====================
let conversationHistory: Array<{ role: "user" | "bot"; message?: string; topic?: string; timestamp: number }> = [];
let lastTopic: string | null = null;
let pendingAction: {
  type: string;
  data: any;
} | null = null;

export function resetConversation() {
  conversationHistory = [];
  lastTopic = null;
  pendingAction = null;
}

// ==================== SMART KEYWORD SCORING ====================
interface TopicConfig {
  keywords: string[];
  phrases: string[];
  weight: number;
  mustBeShort?: boolean;
}

const topicSignals: Record<string, TopicConfig> = {
  greeting: {
    keywords: ["hi", "hello", "hey", "sup", "yo", "hola", "howdy", "morning", "afternoon", "evening", "whats up", "wassup", "hii", "heyy", "heyo", "greetings", "ayo"],
    phrases: ["how are you", "hows it going", "how you doing", "whats good", "what up", "how r u", "wsg"],
    weight: 1.5,
    mustBeShort: true,
  },
  overdue: {
    keywords: ["overdue", "late", "behind", "expired", "missed", "past", "forgot", "forgotten", "neglect", "ignore", "delayed", "problem", "issue", "trouble", "bad", "worry", "worried", "concern", "urgent", "critical", "emergency", "red", "alert", "warning", "danger"],
    phrases: ["running late", "fell behind", "not done", "didnt finish", "havent done", "past deadline", "past due", "missed deadline", "whats wrong", "anything wrong", "any problems", "any issues", "whats the damage", "how bad", "should i worry", "fire", "on fire"],
    weight: 1.3,
  },
  dueSoon: {
    keywords: ["due", "soon", "upcoming", "coming", "next", "deadline", "tomorrow", "today", "tonight", "urgent", "close", "near", "approaching", "week", "friday", "monday", "tuesday", "wednesday", "thursday", "saturday", "sunday"],
    phrases: ["due soon", "coming up", "due this week", "due today", "due tomorrow", "whats next", "what do we have", "what we got", "anything coming", "anything due", "what needs to be done", "what should i focus", "whats ahead", "priorities", "most urgent", "need to do", "gotta do", "have to do"],
    weight: 1.2,
  },
  summary: {
    keywords: ["summary", "overview", "report", "dashboard", "status", "everything", "all", "general", "overall", "total", "big picture", "situation", "update"],
    phrases: ["how are things", "hows everything", "whats happening", "whats going on", "give me a summary", "give me an overview", "break it down", "run it down", "fill me in", "catch me up", "where do we stand", "whats the situation", "tell me everything", "how we looking", "how we doing", "hows the team", "hows work", "status update", "general update", "quick update", "whats the vibe", "overall status"],
    weight: 1.0,
  },
  coachPerformance: {
    keywords: ["performance", "performing", "coach", "coaches", "team", "ranking", "rank", "best", "worst", "top", "bottom", "star", "mvp", "slacking", "lazy", "productive", "hardworking", "efficient", "slow", "fast", "rate", "stats", "statistics", "score", "leaderboard"],
    phrases: ["how is", "how are the coaches", "whos the best", "whos on top", "who is doing well", "whos slacking", "whos behind", "who needs help", "team performance", "coach stats", "how they doing", "how are they", "compare coaches", "coach ranking", "leaderboard", "who finished", "whos done", "completion rate"],
    weight: 1.2,
  },
  createTask: {
    keywords: ["create", "new", "assign", "add", "make", "setup", "set up", "give"],
    phrases: ["create a task", "new task", "assign task", "add task", "make a task", "assign work", "give them work", "set up a task", "new assignment", "assign something", "create powerpoint", "create sheet", "assign powerpoint", "assign sheet"],
    weight: 1.4,
  },
  updateStatus: {
    keywords: ["mark", "status", "approve", "submit", "complete", "done", "finish", "progress"],
    phrases: ["mark as", "change status", "set status", "mark done", "mark complete", "mark submitted", "mark approved", "approve task", "submit task", "mark as submitted", "mark as approved", "mark as done", "mark as pending", "mark as in-progress", "set to pending", "set to submitted", "update status", "change to"],
    weight: 1.5,
  },
  deleteTask: {
    keywords: ["delete", "remove", "cancel", "trash", "get rid", "drop", "eliminate"],
    phrases: ["delete task", "remove task", "cancel task", "delete the task", "remove the task", "get rid of", "drop the task", "delete all", "remove all"],
    weight: 1.5,
  },
  editTask: {
    keywords: ["edit", "change", "modify", "update", "rename", "extend", "postpone", "reschedule", "move"],
    phrases: ["edit task", "change deadline", "update deadline", "rename task", "change the deadline", "extend deadline", "postpone task", "reschedule task", "move deadline", "change title", "change type", "change level", "update task", "modify task", "change the name", "edit the"],
    weight: 1.5,
  },
  reassignTask: {
    keywords: ["reassign", "unassign", "transfer", "switch", "swap"],
    phrases: ["reassign task", "assign to someone else", "change assignment", "add coach", "remove coach", "transfer task", "reassign to", "add to task", "remove from task", "unassign from"],
    weight: 1.5,
  },
  findTask: {
    keywords: ["find", "search", "look", "show", "where", "which", "list", "filter", "powerpoint", "sheet", "session", "pending", "submitted", "approved", "assigned", "progress", "complete", "done"],
    phrases: ["show me", "find tasks", "look for", "search for", "which tasks", "where are", "list the", "filter by", "pending tasks", "submitted tasks", "completed tasks", "done tasks", "in progress", "powerpoint tasks", "sheet tasks"],
    weight: 1.1,
  },
  countTasks: {
    keywords: ["how many", "count", "number", "total", "amount"],
    phrases: ["how many tasks", "how many assignments", "total tasks", "task count", "number of tasks"],
    weight: 1.3,
  },
  listCoaches: {
    keywords: ["coaches", "members", "team", "people", "who", "roster", "staff"],
    phrases: ["list coaches", "who are the coaches", "show coaches", "team members", "whos on the team", "all coaches", "our team", "the team"],
    weight: 1.1,
  },
  thanks: {
    keywords: ["thanks", "thank", "thx", "ty", "appreciate", "nice", "cool", "great", "awesome", "perfect", "good", "amazing", "love", "helpful", "brilliant"],
    phrases: ["thank you", "thanks a lot", "thats great", "thats perfect", "love it", "youre the best", "ur the best", "good job", "well done", "nice one", "thats helpful", "really helpful"],
    weight: 1.5,
    mustBeShort: true,
  },
  goodbye: {
    keywords: ["bye", "goodbye", "later", "cya", "night", "leaving"],
    phrases: ["see you later", "gotta go", "talk later", "bye bye", "good night", "im out", "catch you later", "ttyl", "see ya", "peace out"],
    weight: 1.5,
    mustBeShort: true,
  },
  help: {
    keywords: ["help", "commands", "features", "capabilities", "options", "guide", "tutorial", "instructions", "how to", "stuck", "confused", "lost", "idk", "dunno"],
    phrases: ["i need help", "can you help", "help me", "what can you do", "how does this work", "im confused", "im stuck", "i dont know", "not sure what to do", "what should i ask"],
    weight: 1.0,
  },
};

function normalize(text: string): string {
  let n = text
    .toLowerCase()
    .replace(/[''`]/g, "")
    .replace(/[.,!?;:()]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  const slangMap: Record<string, string> = {
    u: "you", ur: "your", r: "are", y: "why", pls: "please", plz: "please",
    thx: "thanks", ty: "thank you", rn: "right now", ngl: "not gonna lie",
    tbh: "to be honest", imo: "in my opinion", idk: "i dont know", brb: "be right back",
    omg: "oh my god", smth: "something", sth: "something", abt: "about",
    bc: "because", cuz: "because", w: "with", wo: "without", wanna: "want to",
    gonna: "going to", gotta: "got to", lemme: "let me", gimme: "give me",
    kinda: "kind of", sorta: "sort of", shoulda: "should have", coulda: "could have",
    whats: "what is", hows: "how is", whos: "who is", thats: "that is",
    dont: "do not", cant: "can not", wont: "will not", didnt: "did not",
    isnt: "is not", arent: "are not", havent: "have not", hasnt: "has not",
  };

  const words = n.split(" ");
  const expanded = words.map((w) => slangMap[w] || w);
  n = expanded.join(" ");

  return n;
}

function scoreTopic(normalized: string, topic: string, originalLength: number): number {
  const config = topicSignals[topic];
  if (!config) return 0;

  if (config.mustBeShort && originalLength > 50) {
    return 0;
  }

  let score = 0;

  for (const keyword of config.keywords) {
    if (normalized.includes(keyword)) {
      score += 2;
    }
  }

  for (const phrase of config.phrases) {
    if (normalized.includes(phrase)) {
      score += 5;
    }
  }

  return score * config.weight;
}

function detectTopic(message: string): string {
  const normalized = normalize(message);
  const scores: Record<string, number> = {};

  for (const topic of Object.keys(topicSignals)) {
    scores[topic] = scoreTopic(normalized, topic, message.length);
  }

  const sorted = Object.entries(scores).sort((a, b) => b[1] - a[1]);
  const [bestTopic, bestScore] = sorted[0];

  if (bestScore < 2) {
    return "unknown";
  }

  return bestTopic;
}

function pick(arr: string[]): string {
  return arr[Math.floor(Math.random() * arr.length)];
}

function formatDate(dateStr: string | undefined): string {
  if (!dateStr) return "No deadline";
  try {
    const date = new Date(dateStr);
    const now = new Date();
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);

    if (date.toDateString() === now.toDateString()) return "Today";
    if (date.toDateString() === tomorrow.toDateString()) return "Tomorrow";

    return date.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
  } catch {
    return dateStr;
  }
}

function daysUntil(dateStr: string | undefined): number | null {
  if (!dateStr) return null;
  const deadline = new Date(dateStr);
  deadline.setHours(23, 59, 59, 999);
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  return Math.ceil((deadline.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
}

function statusEmoji(status: string): string {
  const s = (status || "").toLowerCase();
  if (s === "approved" || s === "complete" || s === "done") return "✅";
  if (s === "submitted") return "📤";
  if (s === "in-progress" || s === "in progress") return "🔄";
  return "⏳";
}

function isCompleted(status: string): boolean {
  const s = (status || "").toLowerCase();
  return s === "approved" || s === "complete" || s === "done";
}

function isOverdue(task: Task): boolean {
  if (isCompleted(task.status)) return false;
  const days = daysUntil(task.deadline);
  return days !== null && days < 0;
}

function getCoachName(coachId: string, coaches: User[]): string {
  const coach = coaches.find((c) => c.id === coachId);
  return coach ? (coach.name || coach.email) : "Unknown";
}

export interface AIContext {
  tasks: Task[];
  coaches: User[];
  role: string;
  userName: string;
}

export async function generateResponse(
  message: string,
  context: AIContext
): Promise<{ text: string; suggestions?: string[]; action?: { type: string; target: string } }> {
  const { tasks = [], coaches = [], role = "admin", userName = "friend" } = context;
  const normalized = normalize(message);

  if (pendingAction) {
    const confirmation = normalized;
    const isYes = /^(yes|yeah|yep|yup|sure|ok|okay|go|do it|confirm|proceed|y|lets go|send it|aight|bet|absolutely|definitely)/.test(confirmation);
    const isNo = /^(no|nah|nope|cancel|stop|nevermind|never mind|dont|n|abort|forget it)/.test(confirmation);

    if (isYes) {
      const action = pendingAction;
      pendingAction = null;
      return await executePendingAction(action, context);
    } else if (isNo) {
      pendingAction = null;
      return {
        text: pick(["No problem, cancelled! 👍", "Gotcha, never mind then!", "Alright, scrapped it! What else?"]),
        suggestions: ["Quick summary", "What's due?", "Leaderboard"],
      };
    }
    pendingAction = null;
  }

  const topic = detectTopic(message);
  conversationHistory.push({ role: "user", message: normalized, topic, timestamp: Date.now() });

  let response: { text: string; suggestions?: string[]; action?: { type: string; target: string } };

  switch (topic) {
    case "greeting":
      response = respondGreeting(userName, tasks);
      break;
    case "overdue":
      response = respondOverdue(tasks, coaches);
      break;
    case "dueSoon":
      response = respondDueSoon(normalized, tasks, coaches);
      break;
    case "summary":
      response = respondSummary(tasks, coaches);
      break;
    case "coachPerformance":
      response = respondCoachPerformance(normalized, tasks, coaches);
      break;
    case "createTask":
      response = await respondCreateTask(normalized, role, tasks, coaches, userName);
      break;
    case "updateStatus":
      response = await respondUpdateStatus(normalized, role, tasks, coaches);
      break;
    case "deleteTask":
      response = await respondDeleteTask(normalized, role, tasks, coaches);
      break;
    case "thanks":
      response = respondThanks();
      break;
    case "goodbye":
      response = respondGoodbye(userName);
      break;
    case "help":
      response = respondHelp(role);
      break;
    default:
      response = respondUnknown(normalized, tasks, coaches, userName);
      break;
  }

  lastTopic = topic;
  conversationHistory.push({ role: "bot", topic, timestamp: Date.now() });
  return response;
}

// ==================== HANDLERS ====================
function respondGreeting(userName: string, tasks: Task[]) {
  const hour = new Date().getHours();
  const timeGreet = hour < 12 ? "Morning" : hour < 17 ? "Afternoon" : "Evening";
  const overdue = tasks.filter(isOverdue).length;
  const pending = tasks.filter((t) => !isCompleted(t.status)).length;

  const greetings = [
    `Hey ${userName}! 👋 What's on your mind?`,
    `${timeGreet}, ${userName}! How can I help you today?`,
    `Hey hey! 👋 What do you need?`,
  ];

  let extra = "";
  if (overdue > 0) {
    extra = `\n\nBtw, heads up — there ${overdue === 1 ? "is" : "are"} **${overdue} overdue task${overdue > 1 ? "s" : ""}** right now. Want me to show you?`;
  } else if (pending > 0) {
    extra = `\n\n📋 You've got **${pending}** active task${pending > 1 ? "s" : ""}. Everything's looking fine!`;
  } else {
    extra = "\n\n🎉 All clear — no tasks need attention right now!";
  }

  return {
    text: pick(greetings) + extra,
    suggestions: overdue > 0 ? ["Show overdue", "Quick summary", "What's due soon?"] : ["Quick summary", "What's due soon?", "Team rankings"],
  };
}

function respondOverdue(tasks: Task[], coaches: User[]) {
  const overdueTasks = tasks.filter(isOverdue);

  if (overdueTasks.length === 0) {
    return {
      text: "🎉 Nothing overdue! We're all caught up. Nice.",
      suggestions: ["What's due soon?", "Quick summary"],
    };
  }

  const lines = overdueTasks
    .sort((a, b) => new Date(a.deadline || 0).getTime() - new Date(b.deadline || 0).getTime())
    .slice(0, 5)
    .map((task) => {
      const days = Math.abs(daysUntil(task.deadline) || 0);
      const names = (task.assigned_to || []).map((id) => getCoachName(id, coaches)).join(", ");
      return `• **${task.title}** — ${days}d late\n  👤 ${names || "Unassigned"} · ${statusEmoji(task.status)} ${task.status}`;
    });

  return {
    text: `🚨 We have **${overdueTasks.length}** overdue task${overdueTasks.length > 1 ? "s" : ""}:\n\n${lines.join("\n\n")}`,
    suggestions: ["Quick summary", "What's due soon?"],
  };
}

function respondDueSoon(normalized: string, tasks: Task[], coaches: User[]) {
  let filterDays = 7;
  let label = "this week";

  if (/today/.test(normalized)) { filterDays = 0; label = "today"; }
  else if (/tomorrow/.test(normalized)) { filterDays = 1; label = "by tomorrow"; }

  const dueSoon = tasks
    .filter((task) => {
      if (isCompleted(task.status)) return false;
      const days = daysUntil(task.deadline);
      return days !== null && days >= 0 && days <= filterDays;
    })
    .sort((a, b) => new Date(a.deadline || 0).getTime() - new Date(b.deadline || 0).getTime());

  if (dueSoon.length === 0) {
    return {
      text: `Nothing due ${label}! You're in the clear. 😎`,
      suggestions: ["Any overdue?", "Quick summary"],
    };
  }

  const lines = dueSoon.slice(0, 5).map((task) => {
    const days = daysUntil(task.deadline);
    const urgency = days === 0 ? "🔴 Today!" : days === 1 ? "🟠 Tomorrow" : `🟡 ${formatDate(task.deadline)}`;
    const names = (task.assigned_to || []).map((id) => getCoachName(id, coaches)).join(", ");
    return `• **${task.title}** — ${urgency}\n  👤 ${names || "Unassigned"} · ${statusEmoji(task.status)} ${task.status}`;
  });

  return {
    text: `Here's what's coming up ${label}:\n\n${lines.join("\n\n")}`,
    suggestions: ["Quick summary", "Any overdue?"],
  };
}

function respondSummary(tasks: Task[], coaches: User[]) {
  if (tasks.length === 0) {
    return {
      text: "No tasks yet! Time to create some tasks and get the team going! 🚀",
      suggestions: ["Help"],
    };
  }

  const total = tasks.length;
  const completed = tasks.filter((t) => isCompleted(t.status)).length;
  const pending = tasks.filter((t) => !isCompleted(t.status) && !isOverdue(t)).length;
  const overdue = tasks.filter(isOverdue).length;
  const rate = total > 0 ? Math.round((completed / total) * 100) : 0;

  return {
    text: `📊 **CPC Dashboard Summary**\n\nProgress: **${rate}%**\n\n📋 Total tasks: **${total}**\n✅ Completed: **${completed}**\n⏳ Active: **${pending}**\n🚨 Overdue: **${overdue}**\n👥 Registered Coaches: **${coaches.length}**`,
    suggestions: overdue > 0 ? ["Show overdue", "Team rankings"] : ["Team rankings", "What's due soon?"],
  };
}

function respondCoachPerformance(normalized: string, tasks: Task[], coaches: User[]) {
  const specificCoach = coaches.find((c) => {
    const name = (c.name || "").toLowerCase();
    return name && name.length > 1 && normalized.includes(name);
  });

  if (specificCoach) {
    const ct = tasks.filter((t) => t.assigned_to?.includes(specificCoach.id));
    const done = ct.filter((t) => isCompleted(t.status)).length;
    const od = ct.filter(isOverdue).length;
    const rate = ct.length > 0 ? Math.round((done / ct.length) * 100) : 0;

    return {
      text: `Performance for **${specificCoach.name || specificCoach.email}**:\n\n• Assigned tasks: **${ct.length}**\n• ✅ Completed: **${done}**\n• ⏳ Pending: **${ct.length - done}**\n• 🚨 Overdue: **${od}**\n• 📈 Completion: **${rate}%**`,
      suggestions: ["Team rankings", "Quick summary"],
    };
  }

  const perf = coaches
    .map((coach) => {
      const ct = tasks.filter((t) => t.assigned_to?.includes(coach.id));
      const done = ct.filter((t) => isCompleted(t.status)).length;
      return { name: coach.name || coach.email, total: ct.length, done, rate: ct.length > 0 ? Math.round((done / ct.length) * 100) : 0 };
    })
    .filter((p) => p.total > 0)
    .sort((a, b) => b.rate - a.rate);

  if (perf.length === 0) {
    return { text: "No tasks assigned yet! Can't generate performance leaderboard.", suggestions: ["Quick summary"] };
  }

  const lines = perf.map((p, i) => `${i + 1}. **${p.name}** — ${p.rate}% (${p.done}/${p.total} done)`);
  return {
    text: `🥇 **Coach Completion Leaderboard**:\n\n${lines.join("\n")}`,
    suggestions: ["Quick summary", "Show overdue"],
  };
}

async function respondCreateTask(normalized: string, role: string, tasks: Task[], coaches: User[], userName: string) {
  if (role !== "admin") {
    return { text: "Sorry, only admins can create tasks. Ask your admin to assign them!", suggestions: ["My tasks"] };
  }

  const parsed = parseCreateTaskIntent(normalized, coaches);

  if (!parsed.title && !parsed.type) {
    return {
      text: `Sure! To create a task, I need details:\n\n1️⃣ **Title**\n2️⃣ **Type** (PowerPoint, Sheet, Topic Session, Upsolving Session, Extra)\n3️⃣ **Deadline** (YYYY-MM-DD)\n4️⃣ **Level** (0, 1, 2)\n5️⃣ **Coach Name**\n\nTry: **"Create PowerPoint 5 for Ahmed, deadline tomorrow, level 1"**`,
      suggestions: ["List coaches", "Quick summary"],
    };
  }

  const missing: string[] = [];
  if (!parsed.title) missing.push("title");
  if (!parsed.type) missing.push("type");
  if (!parsed.deadline) missing.push("deadline");
  if (parsed.coachNames.length === 0) missing.push("coach assignment");
  if (!parsed.level) missing.push("level (0, 1, or 2)");

  if (missing.length > 0) {
    return {
      text: `I've parsed some info, but I'm still missing: **${missing.join(", ")}**.\n\nPlease provide them!`,
      suggestions: ["List coaches", "Cancel"],
    };
  }

  const resolvedCoaches: Array<{ uid: string; name: string }> = [];
  for (const cName of parsed.coachNames) {
    const coach = coaches.find((c) => (c.name || "").toLowerCase().includes(cName.toLowerCase()));
    if (coach) resolvedCoaches.push({ uid: coach.id, name: coach.name || coach.email });
  }

  if (resolvedCoaches.length === 0) {
    return { text: `Could not find coaches matching: ${parsed.coachNames.join(", ")}`, suggestions: ["List coaches"] };
  }

  pendingAction = {
    type: "create_task",
    data: {
      title: parsed.title,
      type: parsed.type,
      deadline: parsed.deadline,
      coachUids: resolvedCoaches.map((r) => r.uid),
      coachNames: resolvedCoaches.map((r) => r.name),
      level: parsed.level,
      notes: "",
    },
  };

  return {
    text: `Confirm creating this task?\n\n📋 **${parsed.title}** (${parsed.type})\n📅 Deadline: ${parsed.deadline}\n👥 Assigned to: ${resolvedCoaches.map((r) => r.name).join(", ")}\n📊 Level: ${parsed.level}`,
    suggestions: ["Yes, create it!", "No, cancel"],
  };
}

function parseCreateTaskIntent(normalized: string, coaches: User[]) {
  const result: { title: string | null; type: string | null; deadline: string | null; coachNames: string[]; level: string | null } = {
    title: null,
    type: null,
    deadline: null,
    coachNames: [],
    level: null,
  };

  if (/powerpoint|ppt/.test(normalized)) result.type = "PowerPoint";
  else if (/sheet/.test(normalized)) result.type = "Sheet";
  else if (/topic/.test(normalized)) result.type = "Topic Session";
  else if (/upsolving|upsolve/.test(normalized)) result.type = "Upsolving Session";
  else if (/extra/.test(normalized)) result.type = "Extra";

  const numMatch = normalized.match(/\b(\d+)\b/);
  if (numMatch && result.type) {
    result.title = `${result.type} ${numMatch[1]}`;
  }

  const dateMatch = normalized.match(/(\d{4}-\d{2}-\d{2})/);
  if (dateMatch) {
    result.deadline = dateMatch[1];
  } else if (/tomorrow/.test(normalized)) {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    result.deadline = d.toISOString().split("T")[0];
  }

  const levelMatch = normalized.match(/level\s*(\d)/i);
  if (levelMatch && ["0", "1", "2"].includes(levelMatch[1])) {
    result.level = levelMatch[1];
  }

  coaches.forEach((c) => {
    const name = (c.name || "").toLowerCase();
    if (name && normalized.includes(name)) {
      result.coachNames.push(c.name || c.email);
    }
  });

  return result;
}

async function respondUpdateStatus(normalized: string, role: string, tasks: Task[], coaches: User[]) {
  const statusMap: Record<string, string> = {
    pending: "pending",
    "in progress": "in-progress",
    submitted: "submitted",
    approved: "Approved",
    done: "Approved",
    complete: "Approved",
  };

  let targetStatus = null;
  for (const [k, v] of Object.entries(statusMap)) {
    if (normalized.includes(k)) {
      targetStatus = v;
      break;
    }
  }

  let matchedTask = null;
  for (const task of tasks) {
    if (normalized.includes((task.title || "").toLowerCase())) {
      matchedTask = task;
      break;
    }
  }

  if (!matchedTask) {
    return { text: "Which task would you like to update? Mention the task title.", suggestions: ["Quick summary"] };
  }

  if (!targetStatus) {
    return { text: `What status should I set for **"${matchedTask.title}"**?`, suggestions: [`Mark ${matchedTask.title} as completed`] };
  }

  pendingAction = {
    type: "update_status",
    data: {
      taskId: matchedTask.id,
      taskTitle: matchedTask.title,
      newStatus: targetStatus,
    },
  };

  return {
    text: `Change status of **"${matchedTask.title}"** to **${targetStatus}**?`,
    suggestions: ["Yes", "No"],
  };
}

async function respondDeleteTask(normalized: string, role: string, tasks: Task[], coaches: User[]) {
  if (role !== "admin") {
    return { text: "Only admins can delete tasks.", suggestions: ["My tasks"] };
  }

  let matchedTask = null;
  for (const task of tasks) {
    if (normalized.includes((task.title || "").toLowerCase())) {
      matchedTask = task;
      break;
    }
  }

  if (!matchedTask) {
    return { text: "Which task do you want to delete?", suggestions: ["Quick summary"] };
  }

  pendingAction = {
    type: "delete_task",
    data: {
      taskId: matchedTask.id,
      taskTitle: matchedTask.title,
    },
  };

  return {
    text: `⚠️ Permanently delete task **"${matchedTask.title}"**?`,
    suggestions: ["Yes", "No"],
  };
}

function respondThanks() {
  return {
    text: "You're welcome! Let me know if you need anything else. 😊",
    suggestions: ["Quick summary", "What's due soon?"],
  };
}

function respondGoodbye(userName: string) {
  return {
    text: `Goodbye, ${userName}! Have a productive day! 🚀`,
  };
}

function respondHelp(role: string) {
  const adminCmds = "\n• **Create task**: 'Create PowerPoint 4 for CoachName'\n• **Delete task**: 'Delete PowerPoint 4'";
  return {
    text: `I can help you with these tasks:\n• **Rundowns**: Ask for 'summary', 'overdue', or 'due soon'\n• **Performance**: Ask 'how is team performance?' or 'leaderboard'\n• **Status updates**: 'Mark PowerPoint 5 as done'${role === "admin" ? adminCmds : ""}`,
    suggestions: ["Quick summary", "What's due soon?"],
  };
}

function respondUnknown(normalized: string, tasks: Task[], coaches: User[], userName: string) {
  return {
    text: "I'm not sure I understood that. You can ask for a 'summary', check what's 'due soon', or ask about 'overdue' tasks!",
    suggestions: ["Quick summary", "What's due soon?", "Help"],
  };
}

async function executePendingAction(action: { type: string; data: any }, context: AIContext) {
  const { userName } = context;

  try {
    switch (action.type) {
      case "create_task": {
        const taskData = {
          title: action.data.title,
          type: action.data.type,
          deadline: action.data.deadline,
          assignedTo: action.data.coachUids,
          assignedBy: userName || "Admin",
          level: action.data.level,
        };
        const taskId = await addTask(taskData);
        return {
          text: `✅ Done! Task **"${action.data.title}"** created and assigned to **${action.data.coachNames.join(", ")}**.`,
          suggestions: ["Quick summary", "What's due soon?"],
        };
      }

      case "update_status": {
        await updateTaskStatus(action.data.taskId, action.data.newStatus);
        return {
          text: `✅ Task **"${action.data.taskTitle}"** status changed to **${action.data.newStatus}**.`,
          suggestions: ["Quick summary", "What's due soon?"],
        };
      }

      case "delete_task": {
        await deleteTask(action.data.taskId);
        return {
          text: `🗑️ Task **"${action.data.taskTitle}"** has been deleted.`,
          suggestions: ["Quick summary", "What's due soon?"],
        };
      }

      case "bulk_delete": {
        await deleteTasks(action.data.taskIds);
        return {
          text: `🗑️ Deleted **${action.data.taskIds.length}** tasks.`,
          suggestions: ["Quick summary"],
        };
      }

      default:
        return { text: "Error executing action.", suggestions: ["Help"] };
    }
  } catch (error: any) {
    console.error("Action execution error:", error);
    return { text: `❌ Action failed: ${error.message}`, suggestions: ["Quick summary"] };
  }
}
