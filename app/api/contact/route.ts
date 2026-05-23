import { NextRequest, NextResponse } from "next/server";
import { Resend } from "resend";

// HTML escape utility to prevent injection
function escapeHtml(str: string): string {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

// Simple email format validation
function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { name, email, topic, subject, message } = body;

    // Type + presence validation
    if (!name || !email || !subject || !message ||
        typeof name !== "string" || typeof email !== "string" ||
        typeof subject !== "string" || typeof message !== "string") {
      return NextResponse.json({ error: "All fields are required" }, { status: 400 });
    }

    // Length validation
    if (name.length > 200 || email.length > 200 || subject.length > 500 || message.length > 5000) {
      return NextResponse.json({ error: "Input too long" }, { status: 400 });
    }

    // Email format validation (prevents header injection too)
    if (!isValidEmail(email)) {
      return NextResponse.json({ error: "Invalid email format" }, { status: 400 });
    }

    const resend = new Resend(process.env.RESEND_API_KEY);

    const safeTopic = typeof topic === "string" ? topic.slice(0, 50) : "GENERAL";

    const { error } = await resend.emails.send({
      from: `CPClub Contact <contact@cpclub.dev>`,
      to: ["cpclub@aast.edu"],
      replyTo: email,
      subject: `[${safeTopic}] ${subject.slice(0, 200)}`,
      html: `
        <div style="font-family: sans-serif; max-width: 600px;">
          <h2 style="margin-bottom: 4px;">New Contact Form Submission</h2>
          <hr style="border: 1px solid #eee;" />
          <p><strong>From:</strong> ${escapeHtml(name)} (${escapeHtml(email)})</p>
          <p><strong>Topic:</strong> ${escapeHtml(safeTopic)}</p>
          <p><strong>Subject:</strong> ${escapeHtml(subject)}</p>
          <hr style="border: 1px solid #eee;" />
          <p style="white-space: pre-wrap;">${escapeHtml(message)}</p>
          <hr style="border: 1px solid #eee;" />
          <p style="color: #999; font-size: 12px;">Sent from cpclub.dev contact form</p>
        </div>
      `,
    });

    if (error) {
      console.error("Resend error:", error);
      return NextResponse.json({ error: "Failed to send email" }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Contact form error:", error);
    return NextResponse.json({ error: "Failed to send" }, { status: 500 });
  }
}
