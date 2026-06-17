import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function middleware(request: NextRequest) {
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

  // Handle PKCE code exchange (password reset, magic links, etc.)
  const code = request.nextUrl.searchParams.get("code");
  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      // Determine where to redirect after code exchange
      const next = request.nextUrl.searchParams.get("next") || request.nextUrl.pathname;
      const redirectUrl = request.nextUrl.clone();
      redirectUrl.pathname = next;
      redirectUrl.searchParams.delete("code");
      redirectUrl.searchParams.delete("next");
      
      const redirectResponse = NextResponse.redirect(redirectUrl);
      // Copy cookies from supabase response to redirect response
      supabaseResponse.cookies.getAll().forEach(cookie => {
        redirectResponse.cookies.set(cookie.name, cookie.value);
      });
      return redirectResponse;
    }
  }

  // Check if the user is authenticated
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // If there's no user and they are trying to access a protected route
  if (!user && request.nextUrl.pathname.startsWith("/dashboard")) {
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

  // If there is a user and they are trying to access signin/join
  if (user && request.nextUrl.pathname === "/signin") {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    return NextResponse.redirect(url);
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/signin",
    "/reset-password",
    "/auth/callback",
    "/api/ai/:path*",
    "/api/sync-student/:path*",
    "/api/events/:path*"
  ],
};
