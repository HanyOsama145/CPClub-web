import { NextResponse } from "next/server";
import { uploadDriveFile, ROOT_FOLDER_ID } from "@/lib/drive";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

export async function POST(request: Request) {
  try {
    // Only coaches/admins can upload files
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
      return NextResponse.json({ error: "Forbidden: Only coaches can upload files" }, { status: 403 });
    }

    const formData = await request.formData();
    const file = formData.get("file") as File;
    const parentFolderId = formData.get("parentFolderId") as string || ROOT_FOLDER_ID;

    if (!file) return NextResponse.json({ error: "No file provided" }, { status: 400 });

    const buffer = Buffer.from(await file.arrayBuffer());
    
    const uploadedFile = await uploadDriveFile(
      buffer,
      file.name,
      file.type,
      parentFolderId
    );

    return NextResponse.json({ file: uploadedFile });
  } catch (error: any) {
    console.error("POST /api/drive/upload error:", error);
    return NextResponse.json({ error: error.message || "Failed to upload file" }, { status: 500 });
  }
}
