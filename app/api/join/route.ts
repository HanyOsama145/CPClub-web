import { NextRequest, NextResponse } from "next/server";
import config from "@/data/config.json";

export async function POST(req: NextRequest) {
  try {
    // Check if registration is open
    if (!config.registrationOpen) {
      return NextResponse.json({ error: "Registration is currently closed" }, { status: 403 });
    }

    const body = await req.json();
    const { name, email, phone, college, year, registration, level } = body;

    // Validate required fields
    if (!name || !email || !phone || !college || !year || !registration || !level) {
      return NextResponse.json({ error: "All fields are required" }, { status: 400 });
    }

    const SHEET_URL = process.env.GOOGLE_SHEET_WEBHOOK;

    if (!SHEET_URL) {
      console.error("GOOGLE_SHEET_WEBHOOK env var not set");
      return NextResponse.json({ error: "Server configuration error" }, { status: 500 });
    }

    const SHEET_SECRET = process.env.GOOGLE_SHEET_SECRET;

    // Send to Google Apps Script webhook with season info
    const res = await fetch(SHEET_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        secret: SHEET_SECRET,
        season: config.season,
        timestamp: new Date().toISOString(),
        name,
        email,
        phone,
        college,
        year,
        registration,
        level,
      }),
    });

    if (!res.ok) {
      throw new Error(`Google Sheet responded with ${res.status}`);
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Join form error:", error);
    return NextResponse.json({ error: "Failed to submit" }, { status: 500 });
  }
}
