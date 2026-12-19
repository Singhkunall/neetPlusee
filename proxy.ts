import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

const PUBLIC_AUTH_ROUTES = ['/login', '/register', '/forgot-password'];

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Always allow auth callback and API routes (APIs enforce 401/403 JSON themselves)
  if (pathname.startsWith('/auth/callback') || pathname.startsWith('/api/')) {
    return NextResponse.next({ request });
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    return NextResponse.next({ request });
  }

  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        );
      },
    },
  });

  // Always verify user server-side (never trust getSession() on the server)
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const isPublicAuthRoute = PUBLIC_AUTH_ROUTES.some(
    (r) => pathname === r || pathname.startsWith(`${r}/`)
  );

  // Unauthenticated users hitting any protected route -> /login?next=<pathname>
  if (!user) {
    if (isPublicAuthRoute) {
      return supabaseResponse;
    }
    const loginUrl = new URL('/login', request.url);
    if (pathname !== '/') {
      loginUrl.searchParams.set('next', pathname);
    }
    return NextResponse.redirect(loginUrl);
  }

  // Authenticated users: check onboarding_completed from profiles
  const { data: profile } = await supabase
    .from('profiles')
    .select('onboarding_completed')
    .eq('id', user.id)
    .maybeSingle();

  const onboardingCompleted = Boolean(profile?.onboarding_completed);

  if (!onboardingCompleted) {
    if (pathname !== '/onboarding' && pathname !== '/update-password') {
      return NextResponse.redirect(new URL('/onboarding', request.url));
    }
    return supabaseResponse;
  }

  // Onboarding is complete: keep them out of auth & onboarding pages
  if (isPublicAuthRoute || pathname === '/onboarding') {
    return NextResponse.redirect(new URL('/', request.url));
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|sw.js|figures/.*|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
