import "server-only";
import { createHash } from "node:crypto";
import type { NextRequest } from "next/server";
import { checkRateLimit } from "@/lib/simpleRateLimit";

// What visitors without an account may use of the AI tools: a small taste per
// visitor, with caps behind it so guests can't use up the AI quota that
// signed-in students share.

/** Questions a guest can ask the AI advisor before signing in. */
export const GUEST_CHAT_QUESTIONS = 3;
/** Motivation letters a guest can have checked: one, and one more after fixing it. */
export const GUEST_LETTER_CHECKS = 2;

const DAY_MS = 24 * 60 * 60 * 1000;
const VISITOR_WINDOW_MS = 30 * DAY_MS;
// Mobile operators put many people behind one address, so an address gets more than one visitor's worth.
const PER_ADDRESS_DAILY = 20;
const ALL_GUESTS_DAILY = 150;

/**
 * Counts one use of `feature` by a guest. A visitor is recognised by a hash of
 * their address and browser: no cookie, and neither value is stored as is.
 */
export async function takeGuestAllowance(req: NextRequest, feature: string, perVisitor: number): Promise<{ allowed: boolean; remaining: number }> {
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || req.headers.get("x-real-ip") || "127.0.0.1";
    const hash = (value: string) => createHash("sha256").update(value).digest("hex").slice(0, 32);

    const visitor = await checkRateLimit(`guest:${feature}:${hash(`${ip}|${req.headers.get("user-agent") ?? ""}`)}`, perVisitor, VISITOR_WINDOW_MS);
    if (!visitor.allowed) return { allowed: false, remaining: 0 };

    const address = await checkRateLimit(`guest:address:${hash(ip)}`, PER_ADDRESS_DAILY, DAY_MS);
    if (!address.allowed) return { allowed: false, remaining: 0 };

    const everyone = await checkRateLimit("guest:all", ALL_GUESTS_DAILY, DAY_MS);
    return everyone.allowed ? visitor : { allowed: false, remaining: 0 };
}