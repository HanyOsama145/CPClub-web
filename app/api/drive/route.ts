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
