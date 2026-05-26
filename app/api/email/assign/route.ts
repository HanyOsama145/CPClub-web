import { NextResponse } from "next/server";
import { Resend } from "resend";
import { createClient } from "@supabase/supabase-js";

// HTML escape utility to prevent injection
function escapeHtml(str: string): string {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function formatDeadline(d: any): string {
  if (!d) return '';
  const date = new Date(d);
  if (isNaN(date.getTime())) {
    return escapeHtml(String(d));
  }
  return date.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
}

export async function POST(req: Request) {
  try {
    // 1. Authenticate the user
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }
    const token = authHeader.replace("Bearer ", "");

    const supabaseAnon = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!.trim(),
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!.trim()
    );
    const { data: { user }, error: authError } = await supabaseAnon.auth.getUser(token);

    if (authError || !user) {
      return NextResponse.json({ message: "Invalid token" }, { status: 401 });
    }

    // 2. Verify admin role
    const supabaseAdmin = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!.trim(),
      process.env.SUPABASE_SERVICE_ROLE_KEY!.trim()
    );

    const { data: userData, error: userError } = await supabaseAdmin
      .from("users")
      .select("role")
      .eq("id", user.id)
      .single();

    if (userError || userData?.role !== "admin") {
      return NextResponse.json({ message: "Forbidden: Admin access required" }, { status: 403 });
    }

    // 3. Parse and validate request body
    const { taskId, taskTitle, taskType, deadline, assignedCoachIds, assignedBy } = await req.json();

    if (!assignedCoachIds || !Array.isArray(assignedCoachIds) || assignedCoachIds.length === 0) {
      return NextResponse.json({ message: "No coaches assigned" }, { status: 400 });
    }

    // Validate that assignedCoachIds are strings
    const validIds = assignedCoachIds.filter((id: unknown) => typeof id === "string" && id.length > 0 && id.length <= 100);
    if (validIds.length === 0) {
      return NextResponse.json({ message: "Invalid coach IDs" }, { status: 400 });
    }

    // Validate input lengths
    const safeTaskTitle = typeof taskTitle === "string" ? taskTitle.slice(0, 200) : "Untitled";
    const safeTaskType = typeof taskType === "string" ? taskType.slice(0, 100) : "";
    const safeAssignedBy = typeof assignedBy === "string" ? assignedBy.slice(0, 100) : "Admin";

    const resendApiKey = process.env.RESEND_API_KEY;
    if (!resendApiKey) {
      console.error("RESEND_API_KEY is not set");
      return NextResponse.json({ message: "Email service not configured" }, { status: 500 });
    }

    // Fetch emails of assigned coaches
    const { data: coaches, error: fetchError } = await supabaseAdmin
      .from("users")
      .select("email, name")
      .in("id", validIds);

    if (fetchError || !coaches || coaches.length === 0) {
      console.error("Error fetching coach emails:", fetchError);
      return NextResponse.json({ message: "Could not fetch coach emails" }, { status: 500 });
    }

    const resend = new Resend(resendApiKey);

    const emailsToSend = coaches.map((coach) => {
      const coachName = escapeHtml(coach.name || "Coach");
      const adminName = escapeHtml(safeAssignedBy);
      
      return {
        from: "CPC Training <notifications@cpclub.dev>",
        to: coach.email,
        subject: `New Task Assigned: ${safeTaskTitle}`,
        html: `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="utf-8">
          <style>
            body {
              font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
              line-height: 1.6;
              color: #333;
              max-width: 600px;
              margin: 0 auto;
              padding: 20px;
            }
            .header {
              background: linear-gradient(135deg, #0071BC 0%, #2E3192 100%);
              color: white;
              padding: 30px;
              border-radius: 10px 10px 0 0;
              text-align: center;
            }
            .content {
              background: #f9f9f9;
              padding: 30px;
              border: 1px solid #e0e0e0;
              border-top: none;
            }
            .task-details {
              background: white;
              padding: 20px;
              border-radius: 8px;
              margin: 20px 0;
              border-left: 4px solid #0071BC;
            }
            .task-details h3 {
              margin-top: 0;
              color: #0071BC;
            }
            .detail-row {
              display: flex;
              padding: 8px 0;
              border-bottom: 1px solid #f0f0f0;
            }
            .detail-row:last-child {
              border-bottom: none;
            }
            .detail-label {
              font-weight: 600;
              width: 120px;
              color: #666;
            }
            .detail-value {
              color: #333;
            }
            .button {
              display: inline-block;
              background: linear-gradient(135deg, #0071BC 0%, #2E3192 100%);
              color: white;
              padding: 14px 32px;
              text-decoration: none;
              border-radius: 8px;
              font-weight: 600;
              margin: 20px 0;
            }
            .footer {
              text-align: center;
              color: #666;
              font-size: 12px;
              margin-top: 30px;
              padding-top: 20px;
              border-top: 1px solid #e0e0e0;
            }
          </style>
        </head>
        <body>
          <div class="header">
            <h1 style="margin: 0; font-size: 28px;">📋 New Task Assigned</h1>
          </div>
          
          <div class="content">
            <p>Hi ${coachName},</p>
            
            <p>You have been assigned a new task by ${adminName}.</p>
            
            <div class="task-details">
              <h3>Task Details</h3>
              
              <div class="detail-row">
                <div class="detail-label">Task:</div>
                <div class="detail-value"><strong>${escapeHtml(safeTaskTitle)}</strong></div>
              </div>
              
              ${safeTaskType ? `
              <div class="detail-row">
                <div class="detail-label">Type:</div>
                <div class="detail-value">${escapeHtml(safeTaskType)}</div>
              </div>
              ` : ''}
              
              ${deadline ? `
              <div class="detail-row">
                <div class="detail-label">Deadline:</div>
                <div class="detail-value">${formatDeadline(deadline)}</div>
              </div>
              ` : ''}
              
              <div class="detail-row">
                <div class="detail-label">Status:</div>
                <div class="detail-value"><span style="color: #F7931E;">⏳ Pending</span></div>
              </div>
            </div>
            
            <center>
              <a href="https://cpclub.dev/signin" class="button">
                View Task
              </a>
            </center>
            
            <p style="margin-top: 30px; color: #666; font-size: 14px;">
              Please log in to the CPC dashboard to view full task details and mark your progress.
            </p>
          </div>
          
          <div class="footer">
            <p>This is an automated notification from CPC Task Management System.</p>
            <p>© ${new Date().getFullYear()} Competitive Programming Club</p>
          </div>
        </body>
        </html>
        `,
        text: `
Hi ${coach.name || "Coach"},

You have been assigned a new task by ${safeAssignedBy}.

Task Details:
- Task: ${safeTaskTitle}
${safeTaskType ? `- Type: ${safeTaskType}` : ''}
${deadline ? `- Deadline: ${deadline}` : ''}
- Status: Pending

Please log in to the CPC dashboard to view full task details and mark your progress.

---
This is an automated notification from CPC Task Management System.
        `.trim()
      };
    });

    const { data, error } = await resend.batch.send(emailsToSend);

    if (error) {
      console.error("Resend batch error:", error);
      return NextResponse.json({ message: "Failed to send emails", error: error.message }, { status: 500 });
    }

    return NextResponse.json({ message: "Emails sent successfully", data });
  } catch (error) {
    console.error("Internal API error:", error);
    return NextResponse.json({ message: "Internal server error" }, { status: 500 });
  }
}
