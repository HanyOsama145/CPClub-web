import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function middleware(request: NextRequest) {
  // Start by creating a response object that we can modify
  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          // This ensures cookies are updated in both the incoming request 
          // and the outgoing response
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          supabaseResponse = NextResponse.next({
            request,
          });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // Check if the user is authenticated
  // We use getUser() instead of getSession() as it's more secure for server-side checks
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // If there's no user and they are trying to access a protected route
  if (!user && request.nextUrl.pathname.startsWith("/dashboard")) {
    // Redirect to the sign-in page
    const url = request.nextUrl.clone();
    url.pathname = "/signin";
    return NextResponse.redirect(url);
  }

  // Protect specific API routes
  if (!user && (
    request.nextUrl.pathname.startsWith("/api/ai") ||
    request.nextUrl.pathname.startsWith("/api/sync-student") ||
    request.nextUrl.pathname.startsWith("/api/events")
  )) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // If there is a user and they are trying to access signin/join (optional nice-to-have)
  if (user && request.nextUrl.pathname === "/signin") {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    return NextResponse.redirect(url);
  }

  return supabaseResponse;
}

export const config = {
  // Apply middleware only to specific routes to save compute
  matcher: [
    "/dashboard/:path*",
    "/signin",
    "/api/ai/:path*",
    "/api/sync-student/:path*",
    "/api/events/:path*"
  ],
};
