import { NextResponse } from "next/server";
import { Resend } from "resend";
import { createClient } from "@supabase/supabase-js";

export async function POST(req: Request) {
  try {
    const { taskId, taskTitle, taskType, deadline, assignedCoachIds, assignedBy } = await req.json();

    if (!assignedCoachIds || assignedCoachIds.length === 0) {
      return NextResponse.json({ message: "No coaches assigned" }, { status: 400 });
    }

    const resendApiKey = process.env.RESEND_API_KEY;
    if (!resendApiKey) {
      console.error("RESEND_API_KEY is not set");
      return NextResponse.json({ message: "Email service not configured" }, { status: 500 });
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
    const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Fetch emails of assigned coaches
    const { data: coaches, error: fetchError } = await supabase
      .from("users")
      .select("email, name")
      .in("id", assignedCoachIds);

    if (fetchError || !coaches || coaches.length === 0) {
      console.error("Error fetching coach emails:", fetchError);
      return NextResponse.json({ message: "Could not fetch coach emails" }, { status: 500 });
    }

    const resend = new Resend(resendApiKey);

    const emailsToSend = coaches.map((coach) => {
      const coachName = coach.name || "Coach";
      const adminName = assignedBy || "Admin";
      
      return {
        from: "CPC Training <onboarding@resend.dev>", // Replace with verified domain when ready
        to: coach.email,
        subject: `New Task Assigned: ${taskTitle}`,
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
                <div class="detail-value"><strong>${taskTitle}</strong></div>
              </div>
              
              ${taskType ? `
              <div class="detail-row">
                <div class="detail-label">Type:</div>
                <div class="detail-value">${taskType}</div>
              </div>
              ` : ''}
              
              ${deadline ? `
              <div class="detail-row">
                <div class="detail-label">Deadline:</div>
                <div class="detail-value">${new Date(deadline).toLocaleDateString('en-US', { 
                  weekday: 'long', 
                  year: 'numeric', 
                  month: 'long', 
                  day: 'numeric' 
                })}</div>
              </div>
              ` : ''}
              
              <div class="detail-row">
                <div class="detail-label">Status:</div>
                <div class="detail-value"><span style="color: #F7931E;">⏳ Pending</span></div>
              </div>
            </div>
            
            <center>
              <a href="https://cpclub.me/tasks" class="button">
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
Hi ${coachName},

You have been assigned a new task by ${adminName}.

Task Details:
- Task: ${taskTitle}
${taskType ? `- Type: ${taskType}` : ''}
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
      return NextResponse.json({ message: "Failed to send emails", error }, { status: 500 });
    }

    return NextResponse.json({ message: "Emails sent successfully", data });
  } catch (error) {
    console.error("Internal API error:", error);
    return NextResponse.json({ message: "Internal server error" }, { status: 500 });
  }
}
