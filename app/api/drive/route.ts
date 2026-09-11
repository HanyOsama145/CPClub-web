import { NextResponse } from "next/server";
import { listDriveFiles, createDriveFolder, ROOT_FOLDER_ID } from "@/lib/drive";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const folderId = searchParams.get("folderId") || ROOT_FOLDER_ID;

    // Check auth using Supabase SSR
    const cookieStore = cookies();
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() {
            return cookieStore.getAll();
          },
          setAll(cookiesToSet) {
            try {
              cookiesToSet.forEach(({ name, value, options }) =>
                cookieStore.set(name, value, options)
              );
            } catch {
              // Ignore in route handlers
            }
          },
        },
      }
    );

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Materials are for members. Staff always pass; students need at least one
    // season membership ("you keep what you joined for"). RLS scopes both reads to the caller.
    const { data: staffRow } = await supabase.from('users').select('role').eq('id', user.id).maybeSingle();
    const isStaff = staffRow?.role === 'admin' || staffRow?.role === 'coach';
    if (!isStaff) {
      const { data: memberships } = await supabase.from('student_memberships').select('season').limit(1);
      if (!memberships || memberships.length === 0) {
        return NextResponse.json({ error: "Materials unlock when you join the club" }, { status: 403 });
      }
    }

    const files = await listDriveFiles(folderId);
    return NextResponse.json({ files });
  } catch (error: any) {
    console.error("GET /api/drive error:", error);
    return NextResponse.json({ error: error.message || "Failed to fetch files" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    // Only coaches/admins can create folders
    const cookieStore = cookies();
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() { return cookieStore.getAll(); },
          setAll() {},
        },
      }
    );

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { data: userData } = await supabase.from('users').select('role').eq('id', user.id).single();
    if (!userData || (userData.role !== 'coach' && userData.role !== 'admin')) {
      return NextResponse.json({ error: "Forbidden: Only coaches can create folders" }, { status: 403 });
    }

    const body = await request.json();
    const { name, parentFolderId } = body;

    if (!name) return NextResponse.json({ error: "Folder name is required" }, { status: 400 });

    const newFolder = await createDriveFolder(name, parentFolderId || ROOT_FOLDER_ID);
    return NextResponse.json({ folder: newFolder });
  } catch (error: any) {
    console.error("POST /api/drive error:", error);
    return NextResponse.json({ error: error.message || "Failed to create folder" }, { status: 500 });
  }
}
