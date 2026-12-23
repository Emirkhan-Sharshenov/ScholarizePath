import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { authMiddleware } from "@/middleware/auth.middleware";
import { checkRateLimit } from "@/lib/simpleRateLimit";

// Pages/APIs reachable with NO token at all (exact match)
const PUBLIC_PATHS = new Set<string>([
    "/",
    "/login",
    "/top",
    "/support",
    "/privacy",
    // Google Search Console ownership check (public/googlee6eb2f6aeb44a0dc.html) — keep it
    // reachable, or Search Console loses verification.
    "/googlee6eb2f6aeb44a0dc.html",
]);

// Pages/APIs reachable with NO token at all (prefix match — covers nested paths too)
const PUBLIC_PATH_PREFIXES = [
    "/api/auth/login",
    "/api/auth/register",
    "/api/auth/verify",
    "/api/auth/google",
    // Server-to-server (Vercel Cron), not a user session — the route itself
    // gates on `Authorization: Bearer $CRON_SECRET` instead of a user token.
    "/api/cron",
    // Called by Telegram, not a user session — the route checks the
    // X-Telegram-Bot-Api-Secret-Token header instead.
    "/api/telegram/webhook",
];

// Browsable without an account, so search engines can index every scholarship
// and university (and visitors can look before signing up). Saving, the AI
// tools and the tracker still need a session — those live under other paths.
const GUEST_PAGE_PREFIXES = ["/scholarships", "/universities"];
// The read-only data those pages load. GET only: nothing here writes.
const GUEST_API_PREFIXES = ["/api/scholarships", "/api/universities"];

const matchesPrefix = (pathname: string, prefix: string) => pathname === prefix || pathname.startsWith(`${prefix}/`);

// Also open to guests, by any method: the AI advisor and the letter check. The
// routes themselves limit how much a visitor without an account can use.
const GUEST_TOOL_PREFIXES = ["/aibot", "/api/ai/chat", "/letter", "/api/ai/letter"];

const PROFILE_SETUP_PATH = "/profile/setup";

// Paths that get rate-limited, and their own limit/window.
// These are typically unauthenticated, brute-force-able endpoints —
// authenticated routes are usually better protected by normal auth
// throttling/lockout instead of a blanket IP limit.
const RATE_LIMITED_PATHS: { prefix: string; limit: number; windowMs: number }[] = [
    { prefix: "/api/auth/login", limit: 3, windowMs: 40_000 },
    { prefix: "/api/auth/register", limit: 3, windowMs: 40_000 },
    { prefix: "/api/auth/verify", limit: 3, windowMs: 40_000 },
];

export async function proxy(request: NextRequest) {
    const { pathname } = request.nextUrl;

    // 0. Rate limiting — runs before anything else, including auth, since
    //    the whole point is to block excess requests before they cost
    //    anything (a DB lookup, a password hash comparison, etc).
    const rateLimitRule = RATE_LIMITED_PATHS.find((rule) => pathname.startsWith(rule.prefix));

    if (rateLimitRule) {
        const ip =
            request.headers.get("x-forwarded-for")?.split(",")[0].trim() ??
            request.headers.get("x-real-ip") ??
            "127.0.0.1";

        // Fail OPEN, not closed: this is a network call to Upstash Redis on
        // every login/register/verify attempt. An unguarded throw here used
        // to take down the whole request — Next.js Edge Middleware turns an
        // uncaught exception into a generic 500, so a Redis hiccup meant
        // nobody could log in at all. Blocking a few bypassed rate-limit
        // requests during a Redis outage is far cheaper than that.
        try {
            const { allowed } = await checkRateLimit(
                `${rateLimitRule.prefix}:${ip}`, // scoped per-route, so hammering /login doesn't also lock out /register
                rateLimitRule.limit,
                rateLimitRule.windowMs
            );

            if (!allowed) {
                return NextResponse.json(
                    { success: false, message: "Too many requests. Try again later." },
                    {
                        status: 429,
                        headers: {
                            "X-RateLimit-Limit": String(rateLimitRule.limit),
                            "X-RateLimit-Remaining": "0",
                        },
                    }
                );
            }
        } catch (err) {
            console.error("Rate limit check failed, allowing request through:", err);
        }
    }

    const isPublicPath =
        PUBLIC_PATHS.has(pathname) ||
        PUBLIC_PATH_PREFIXES.some((prefix) => pathname.startsWith(prefix));

    // Try to read the token regardless of whether the route is public,
    // because /login and "/" need to know if a valid session already exists.
    const authResult = await authMiddleware(request);
    const isAuthenticated = !(authResult instanceof NextResponse);

    // 1. A fully set-up user can't go back to /login or land on "/" — both
    //    bounce straight to the dashboard. Someone still mid-setup, though,
    //    lands on /login like anyone else instead of being yanked straight to
    //    /profile/setup: clicking Sign In/Sign Up from the home page should
    //    always open the login form, never jump ahead of it. Rule 4 below
    //    still enforces the setup gate on every *other* route, so this only
    //    changes what /login itself does.
    if (isAuthenticated) {
        const { profileSetupComplete } = authResult;

        if (pathname === "/login" && profileSetupComplete) {
            return NextResponse.redirect(new URL("/dashboard", request.url));
        }

        if (profileSetupComplete && pathname === "/") {
            return NextResponse.redirect(new URL("/dashboard", request.url));
        }
    }

    // 2. Public routes pass straight through for anyone not caught by rule 1
    if (isPublicPath) {
        return NextResponse.next();
    }

    // 2b. The catalogue and the guest tools are open to guests. Signed-in users
    //     fall through so the profile-setup gate below still applies to them.
    const isGuestRoute =
        GUEST_PAGE_PREFIXES.some((prefix) => matchesPrefix(pathname, prefix)) ||
        GUEST_TOOL_PREFIXES.some((prefix) => matchesPrefix(pathname, prefix)) ||
        (request.method === "GET" && GUEST_API_PREFIXES.some((prefix) => matchesPrefix(pathname, prefix)));
    if (isGuestRoute && !isAuthenticated) {
        return NextResponse.next();
    }

    // 3. Everything else requires a valid token
    if (!isAuthenticated) {
        // authMiddleware already built a 401/500 JSON response.
        if (pathname.startsWith("/api")) {
            return authResult;
        }
        const loginUrl = new URL("/login", request.url);
        loginUrl.searchParams.set("from", pathname);
        return NextResponse.redirect(loginUrl);
    }

    const { userId, role, profileSetupComplete } = authResult;

    // 4. Profile setup is mandatory and one-time
    if (!profileSetupComplete && pathname !== PROFILE_SETUP_PATH) {
        // Hasn't finished setup yet — force them there no matter what else they try to load.
        if (pathname.startsWith("/api") && !pathname.startsWith("/api/auth/profile")) {
            return NextResponse.json(
                { success: false, message: "Profile setup required" },
                { status: 403 }
            );
        }
        if (!pathname.startsWith("/api")) {
            return NextResponse.redirect(new URL(PROFILE_SETUP_PATH, request.url));
        }
    }

    if (profileSetupComplete && pathname === PROFILE_SETUP_PATH) {
        // Already done it once — can't come back and redo it.
        return NextResponse.redirect(new URL("/", request.url));
    }

    // 5. /admin requires the admin role on top of authentication
    if (pathname.startsWith("/admin") && role !== "admin") {
        if (pathname.startsWith("/api")) {
            return NextResponse.json(
                { success: false, message: "Forbidden: admin access required" },
                { status: 403 }
            );
        }
        return NextResponse.redirect(new URL("/", request.url));
    }

    // 6. Authenticated (and authorized, and past setup) — continue
    const response = NextResponse.next();
    response.headers.set("x-user-id", userId);
    return response;
}

// Run on every route except Next.js internals and static assets.
// Add any other public prefixes (e.g. "/api/public") to the negative lookahead as needed.
// icon.png is a literal static file (app/icon.png), served at that exact path.
// opengraph-image, robots.txt and sitemap.xml are *generated* routes
// (app/opengraph-image.tsx, app/robots.ts, app/sitemap.ts) with no file
// extension backing them in the App Router sense — add twitter-image/apple-icon
// the same way if those get added later. Any of these must stay public or it
// 302s to /login for any visitor without a session (including crawlers, which
// is exactly what silently broke the favicon before this file's
// PUBLIC_PATH_PREFIXES fix, and would otherwise make robots.txt/sitemap.xml
// themselves un-crawlable).
export const config = {
    matcher: [
        "/((?!_next/static|_next/image|favicon.ico|icon.png|opengraph-image|robots.txt|sitemap.xml|images|fonts|icons).*)",
    ],
};