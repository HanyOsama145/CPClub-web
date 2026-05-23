import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export async function POST(req: NextRequest) {
  try {
    // Check if registration is open
    const { data: config } = await supabase.from("site_config").select("*").eq("id", 1).single();
    
    if (!config?.registration_open) {
      return NextResponse.json({ error: "Registration is currently closed" }, { status: 403 });
    }

    const body = await req.json();
    const { name, email, phone, college, year, registration, level } = body;

    // Type + presence validation
    if (!name || !email || !phone || !college || !year || !registration || !level ||
        typeof name !== "string" || typeof email !== "string" || typeof phone !== "string" ||
        typeof college !== "string" || typeof year !== "string" || typeof registration !== "string" ||
        typeof level !== "string") {
      return NextResponse.json({ error: "All fields are required" }, { status: 400 });
    }

    // Length validation
    if (name.length > 200 || email.length > 200 || phone.length > 30 ||
        college.length > 200 || year.length > 50 || registration.length > 50 || level.length > 20) {
      return NextResponse.json({ error: "Input too long" }, { status: 400 });
    }

    // Email format validation
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: "Invalid email format" }, { status: 400 });
    }

    const SHEET_URL = process.env.GOOGLE_SHEET_WEBHOOK;

    if (!SHEET_URL) {
      console.error("GOOGLE_SHEET_WEBHOOK env var not set");
      return NextResponse.json({ error: "Server configuration error" }, { status: 500 });
    }

    const SHEET_SECRET = process.env.GOOGLE_SHEET_SECRET;

    const data = {
      name: name.slice(0, 200),
      email: email.slice(0, 200),
      phone: phone.slice(0, 30),
      college: college.slice(0, 200),
      year: year.slice(0, 50),
      registration: registration.slice(0, 50),
      level: level.slice(0, 20),
    };

    // Send to Google Apps Script webhook with season info
    const sheetResponse = await fetch(SHEET_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        secret: SHEET_SECRET,
        season: config.season,
        timestamp: new Date().toISOString(),
        ...data,
      }),
    });

    // VULNERABILITY FIX: Ensure error response doesn't leak sensitive sheet structure info
    if (!sheetResponse.ok) {
      console.error("Google Sheets Webhook Failed", await sheetResponse.text());
      return NextResponse.json(
        { error: "Failed to process registration. Please try again later." },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Join form error:", error);
    return NextResponse.json({ error: "Failed to submit" }, { status: 500 });
  }
}
