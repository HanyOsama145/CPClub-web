import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

// Public client for read operations (respects RLS)
const supabasePublic = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!.trim(),
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!.trim()
);

// Admin client for write operations (bypasses RLS)
const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!.trim(),
  process.env.SUPABASE_SERVICE_ROLE_KEY!.trim()
);

export async function GET() {
  try {
    const { data: events, error } = await supabasePublic
      .from("events")
      .select("id, title, date, event_date, description, image, link, created_at")
      .order("event_date", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false });

    if (error) throw error;
    return NextResponse.json(events || []);
  } catch (error: unknown) {
    console.error("Error fetching events:", error);
    return NextResponse.json({ message: "Failed to fetch events" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    // 1. Authenticate the user
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }
    const token = authHeader.replace("Bearer ", "");
    
    // Use anon key just to verify the JWT
    const supabaseAnon = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!.trim(),
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!.trim()
    );
    const { data: { user }, error: authError } = await supabaseAnon.auth.getUser(token);
    
    if (authError || !user) {
      return NextResponse.json({ message: "Invalid token" }, { status: 401 });
    }

    // 2. Verify Super Admin status
    const { data: userData, error: userError } = await supabaseAdmin
      .from("users")
      .select("is_super_admin")
      .eq("id", user.id)
      .single();

    if (userError || !userData?.is_super_admin) {
      return NextResponse.json({ message: "Forbidden: Super Admin access required" }, { status: 403 });
    }

    // 3. Process the event creation
    const eventData = await req.json();
    const { title, date, event_date, description, image, link } = eventData;

    if (!title || !date || typeof title !== "string" || typeof date !== "string") {
      return NextResponse.json({ message: "Title and Date are required" }, { status: 400 });
    }

    // event_date drives sorting — must be an ISO date (YYYY-MM-DD) from the picker.
    if (!event_date || typeof event_date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(event_date)) {
      return NextResponse.json({ message: "A valid event date is required" }, { status: 400 });
    }

    if (title.length > 300 || date.length > 100) {
      return NextResponse.json({ message: "Input too long" }, { status: 400 });
    }

    // Validate optional fields are strings and within limits
    const safeDescription = typeof description === "string" ? description.slice(0, 2000) : "";
    const safeImage = typeof image === "string" ? image.slice(0, 1000) : "";
    const safeLink = typeof link === "string" ? link.slice(0, 1000) : "";

    const { data: newEvent, error: insertError } = await supabaseAdmin
      .from("events")
      .insert([
        {
          title: title.slice(0, 300),
          date: date.slice(0, 100),
          event_date,
          description: safeDescription,
          image: safeImage,
          link: safeLink
        }
      ])
      .select()
      .single();

    if (insertError) throw insertError;

    return NextResponse.json({ message: "Event created successfully", event: newEvent });
  } catch (error: any) {
    console.error("Error creating event:", error);
    return NextResponse.json({ message: "Internal server error" }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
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

    // 2. Verify Super Admin status
    const { data: userData, error: userError } = await supabaseAdmin
      .from("users")
      .select("is_super_admin")
      .eq("id", user.id)
      .single();

    if (userError || !userData?.is_super_admin) {
      return NextResponse.json({ message: "Forbidden: Super Admin access required" }, { status: 403 });
    }

    // 3. Delete the event
    const url = new URL(req.url);
    const id = url.searchParams.get("id");

    if (!id) {
      return NextResponse.json({ message: "Event ID required" }, { status: 400 });
    }

    const { error: deleteError } = await supabaseAdmin
      .from("events")
      .delete()
      .eq("id", id);

    if (deleteError) throw deleteError;

    return NextResponse.json({ message: "Event deleted successfully" });
  } catch (error: any) {
    console.error("Error deleting event:", error);
    return NextResponse.json({ message: "Internal server error" }, { status: 500 });
  }
}
