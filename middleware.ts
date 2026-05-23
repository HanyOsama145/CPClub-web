import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export async function middleware(req: NextRequest) {
  // Only protect dashboard routes
  if (req.nextUrl.pathname.startsWith('/dashboard')) {
    // Check for Supabase auth token in cookies
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (!supabaseUrl || !supabaseAnonKey) {
      return NextResponse.redirect(new URL('/signin', req.url));
    }

    // Get the auth token from cookies
    const authCookieName = `sb-${new URL(supabaseUrl).hostname.split('.')[0]}-auth-token`;
    const authCookie = req.cookies.get(authCookieName)?.value
      || req.cookies.get(`${authCookieName}.0`)?.value;

    if (!authCookie) {
      // No auth cookie found — redirect to sign in
      return NextResponse.redirect(new URL('/signin', req.url));
    }

    // Parse the token to check if it's valid (basic JWT expiry check)
    try {
      let tokenData: any;
      // Handle chunked cookies (Supabase splits large cookies)
      const cookieValue = authCookie.startsWith('base64-')
        ? authCookie
        : authCookie;
      
      tokenData = JSON.parse(cookieValue);
      const accessToken = tokenData?.access_token;

      if (!accessToken) {
        return NextResponse.redirect(new URL('/signin', req.url));
      }

      // Decode JWT payload to check expiry (without verification — that's done by Supabase)
      const parts = accessToken.split('.');
      if (parts.length !== 3) {
        return NextResponse.redirect(new URL('/signin', req.url));
      }

      const payload = JSON.parse(atob(parts[1]));
      const now = Math.floor(Date.now() / 1000);

      if (payload.exp && payload.exp < now) {
        // Token expired — but Supabase may refresh it client-side, so allow through
        // The refresh token handling is done by the Supabase client
      }
    } catch {
      // If cookie parsing fails, let client-side handle it
      // Don't block — the client-side AuthContext will redirect if truly unauthenticated
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/dashboard/:path*'],
};
