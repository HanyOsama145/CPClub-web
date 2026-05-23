import type { Task, User } from "./db";

// Google Spreadsheet ID — loaded from environment variable
const SPREADSHEET_ID = process.env.NEXT_PUBLIC_GOOGLE_SPREADSHEET_ID || "1hesj8wf30lB1MVHpYuSvgxussG1UIuH-PFZ9W8sVnOk";

// Google Apps Script Web App URL — loaded from environment variable
const APPS_SCRIPT_URL: string = process.env.NEXT_PUBLIC_GOOGLE_APPS_SCRIPT_URL || "";

/**
 * Format tasks data for Google Sheets with detailed task information followed by summary
 * Format: Task details by coach, then summary table at the end
 */
export const formatTasksForSheet = (tasks: Task[], coaches: User[]): string[][] => {
  const rows: string[][] = [];
  const MAX_COLS = 14; // Maximum number of columns

  // Helper function to pad rows to consistent length
  const padRow = (row: string[], length = MAX_COLS): string[] => {
    while (row.length < length) {
      row.push("");
    }
    return row;
  };

  // Header for detailed task list
  rows.push(padRow(["DETAILED TASK LIST"]));
  rows.push(
    padRow([
      "Coach",
      "Task Title",
      "Task Type",
      "Level",
      "Date",
      "Status",
      "Recorded (Upsolving)",
      "Session Type",
      "Extra Type",
      "Notes",
      "Comments",
      "Coach Switch History",
      "Excuse Status",
      "Excuse Reason",
    ])
  );
  rows.push(padRow([])); // Empty row for spacing

  // Create a map of coach IDs to names
  const coachMap: Record<string, string> = {};
  coaches.forEach((coach) => {
    coachMap[coach.id] = coach.name || coach.email;
  });

  // Sort tasks by creation date or update date (oldest first, newest at bottom)
  const sortedTasks = [...tasks].sort((a, b) => {
    const timeA = new Date(a.updated_at || a.created_at || 0).getTime();
    const timeB = new Date(b.updated_at || b.created_at || 0).getTime();
    return timeA - timeB; // Oldest first
  });

  // Add each task with separate rows for each coach
  sortedTasks.forEach((task) => {
    const assignedCoaches = task.assigned_to || [];
    const taskExcuses = task.excuses || [];

    const date = task.deadline || "No deadline";
    const title = task.title || "Untitled";
    const type = task.type || "Unknown";
    const level = task.level || "N/A";
    const status = task.status === "Complete" || task.status === "Approved" ? "Done" : (task.status || "In Progress");

    // Check if Session pre-recorded session
    const isPreRecorded = task.session_type && task.session_type.includes("Session pre-recorded");
    const recorded = isPreRecorded ? (task.upsolving_recorded ? "Yes" : "No") : "N/A";
    const sessionType = (task.session_type && task.session_type.length > 0) ? task.session_type.join(", ") : "N/A";
    const extraType = task.extra_type || "N/A";
    const notes = task.notes || "";
    const comment = task.comment || "";

    // No switch history in Supabase schema by default, we output N/A
    const switchHistory = "N/A";

    // Add a row for each coach with their excuse status
    if (assignedCoaches.length > 0) {
      assignedCoaches.forEach((coachId) => {
        const coachName = coachMap[coachId] || "Unknown";
        const coachExcuse = taskExcuses.find((e) => e.coachId === coachId);
        const excuseStatus = coachExcuse ? coachExcuse.status : "";
        const excuseReason = coachExcuse ? coachExcuse.reason : "";

        rows.push([
          coachName,
          title,
          type,
          level,
          date,
          status,
          recorded,
          sessionType,
          extraType,
          notes,
          comment,
          switchHistory,
          excuseStatus,
          excuseReason,
        ]);
      });
    } else {
      // No coaches assigned
      rows.push([
        "Unassigned",
        title,
        type,
        level,
        date,
        status,
        recorded,
        sessionType,
        extraType,
        notes,
        comment,
        switchHistory,
        "",
        "",
      ]);
    }
  });

  rows.push(padRow([])); // Empty row after tasks

  // Add spacing before summary
  rows.push(padRow([]));
  rows.push(padRow([]));

  // Summary table header
  rows.push(padRow(["SUMMARY TABLE"]));
  rows.push(
    padRow([
      "Coach Name",
      "PowerPoint Assigned",
      "PowerPoint Done",
      "Topic Session Assigned",
      "Topic Session Done",
      "Upsolving Assigned",
      "Upsolving Done",
      "Upsolving Recorded",
      "Sheet Assigned",
      "Sheet Done",
    ])
  );

  // Group tasks by coach for summary
  const coachTasks: Record<string, { name: string; tasks: Task[] }> = {};
  coaches.forEach((coach) => {
    coachTasks[coach.id] = {
      name: coach.name || coach.email,
      tasks: [],
    };
  });

  tasks.forEach((task) => {
    const assignedCoaches = task.assigned_to || [];
    assignedCoaches.forEach((coachId) => {
      if (coachTasks[coachId]) {
        coachTasks[coachId].tasks.push(task);
      }
    });
  });

  // Calculate summary for each coach
  Object.values(coachTasks).forEach((coachData) => {
    const stats = {
      powerPointAssigned: 0,
      powerPointDone: 0,
      topicSessionAssigned: 0,
      topicSessionDone: 0,
      upsolvingAssigned: 0,
      upsolvingDone: 0,
      upsolvingRecorded: 0,
      sheetAssigned: 0,
      sheetDone: 0,
    };

    coachData.tasks.forEach((task) => {
      const isDone = task.status === "Complete" || task.status === "Approved";

      switch (task.type) {
        case "PowerPoint":
          stats.powerPointAssigned++;
          if (isDone) stats.powerPointDone++;
          break;
        case "Topic Session":
          stats.topicSessionAssigned++;
          if (isDone) stats.topicSessionDone++;
          break;
        case "Upsolving Session":
          stats.upsolvingAssigned++;
          if (isDone) stats.upsolvingDone++;
          if (task.upsolving_recorded) stats.upsolvingRecorded++;
          break;
        case "Sheet":
          stats.sheetAssigned++;
          if (isDone) stats.sheetDone++;
          break;
      }
    });

    rows.push(
      padRow([
        coachData.name,
        String(stats.powerPointAssigned),
        String(stats.powerPointDone),
        String(stats.topicSessionAssigned),
        String(stats.topicSessionDone),
        String(stats.upsolvingAssigned),
        String(stats.upsolvingDone),
        String(stats.upsolvingRecorded),
        String(stats.sheetAssigned),
        String(stats.sheetDone),
      ])
    );
  });

  return rows;
};

/**
 * Export data to Google Sheets using Apps Script proxy
 * This method syncs data directly to your Google Sheet
 */
export const exportToGoogleSheets = async (
  tasks: Task[],
  coaches: User[]
): Promise<{ success: boolean; message: string }> => {
  try {
    const data = formatTasksForSheet(tasks, coaches);

    // Fallback if Apps Script URL is empty placeholder
    if (APPS_SCRIPT_URL === "YOUR_APPS_SCRIPT_WEB_APP_URL") {
      return downloadAsCSV(data);
    }

    console.log("=== Export to Google Sheets Debug ===");
    console.log("Tasks count:", tasks.length);
    console.log("Coaches count:", coaches.length);
    console.log("Data rows count:", data.length);

    // Send data to Google Apps Script Web App
    const response = await fetch(APPS_SCRIPT_URL, {
      method: "POST",
      mode: "no-cors", // Apps Script handles CORS
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        spreadsheetId: SPREADSHEET_ID,
        sheetName: "Sheet1",
        data: data,
        mode: "incremental", // Preserve manual edits in the sheet
      }),
    });

    console.log("Response received:", response.status);

    return {
      success: true,
      message: `Data synced! ${data.length} rows sent to Google Sheets. Check: https://docs.google.com/spreadsheets/d/${SPREADSHEET_ID}`,
    };
  } catch (error: any) {
    console.error("Error syncing to Google Sheets:", error);
    // Fallback to CSV download
    return downloadAsCSV(formatTasksForSheet(tasks, coaches));
  }
};

/**
 * Fallback method: Download as CSV
 */
const downloadAsCSV = (data: string[][]): { success: boolean; message: string } => {
  try {
    const csvContent = data
      .map((row) =>
        row
          .map((cell) => {
            const cellStr = String(cell || "");
            if (cellStr.includes(",") || cellStr.includes('"') || cellStr.includes("\n")) {
              return `"${cellStr.replace(/"/g, '""')}"`;
            }
            return cellStr;
          })
          .join(",")
      )
      .join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);

    link.setAttribute("href", url);
    link.setAttribute("download", `CPC_Tasks_${new Date().toISOString().split("T")[0]}.csv`);
    link.style.visibility = "hidden";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    return {
      success: true,
      message: `CSV file downloaded. Import this into your Google Sheet: https://docs.google.com/spreadsheets/d/${SPREADSHEET_ID}`,
    };
  } catch (error: any) {
    console.error("Error creating CSV:", error);
    return { success: false, message: "Failed to export data: " + error.message };
  }
};

const exportedObject = {
  formatTasksForSheet,
  exportToGoogleSheets,
  SPREADSHEET_ID,
};

export default exportedObject;
