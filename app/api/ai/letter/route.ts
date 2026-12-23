import { NextRequest, NextResponse } from "next/server";
import { getLocale } from "@/i18n/server";
import { groq, AI_MODEL } from "@/lib/groq";
import { GUEST_LETTER_CHECKS, takeGuestAllowance } from "@/lib/guestLimit";
import {
    buildLetterMessage,
    buildLetterPrompt,
    LETTER_MAX_CHARS,
    LETTER_MIN_CHARS,
    parseLetterReview,
    type LetterScholarship,
} from "@/lib/ai/letterReview";
import { connectDB } from "@/lib/mongodb";
import { checkRateLimit } from "@/lib/simpleRateLimit";
import { authMiddleware } from "@/middleware/auth.middleware";
import Scholarship from "@/models/Scholarship";

export const runtime = "nodejs";
export const maxDuration = 60;

const DAILY_LIMIT = 5;
const DAY_MS = 24 * 60 * 60 * 1000;
const UNAVAILABLE = "Couldn't check the letter right now. Please try again.";

const fail = (message: string, status: number, headers?: Record<string, string>) =>
    NextResponse.json({ success: false, message }, { status, headers });

async function findScholarship(id: string): Promise<LetterScholarship | null> {
    await connectDB();
    const doc = await Scholarship.findById(id, {
        scholarshipName: 1,
        "provider.name": 1,
        country: 1,
        description: 1,
        fieldOfStudy: 1,
        requirements: 1,
    }).lean<Record<string, unknown> & { provider?: { name?: string } }>();
    if (!doc) return null;
    return {
        name: String(doc.scholarshipName ?? ""),
        provider: doc.provider?.name,
        country: doc.country as string | undefined,
        description: doc.description as string | undefined,
        fieldOfStudy: doc.fieldOfStudy as string | undefined,
        requirements: doc.requirements,
    };
}

export async function POST(req: NextRequest) {
    try {
        const auth = await authMiddleware(req);
        // No session is fine: guests get a couple of checks before they need an account.
        if (auth instanceof NextResponse && auth.status !== 401) return auth;
        const userId = auth instanceof NextResponse ? null : auth.userId;

        // Everything that can be wrong with the request comes before the limits, so it doesn't use up a check.
        const body = (await req.json().catch(() => null)) as { letter?: unknown; scholarshipId?: unknown } | null;
        const letter = typeof body?.letter === "string" ? body.letter.trim() : "";
        if (letter.length < LETTER_MIN_CHARS) return fail("The letter is too short to review.", 400);
        if (letter.length > LETTER_MAX_CHARS) return fail("The letter is too long to review.", 400);

        let scholarship: LetterScholarship | null = null;
        if (typeof body?.scholarshipId === "string" && body.scholarshipId) {
            scholarship = await findScholarship(body.scholarshipId);
            if (!scholarship) return fail("Scholarship not found", 404);
        }

        let headers: Record<string, string>;
        if (userId) {
            const { allowed, remaining } = await checkRateLimit(`letter:daily:${userId}`, DAILY_LIMIT, DAY_MS);
            if (!allowed) {
                return fail("You've reached your daily limit of letter checks. Please come back tomorrow.", 429, {
                    "X-RateLimit-Daily-Remaining": "0",
                });
            }
            headers = { "X-RateLimit-Daily-Remaining": String(remaining) };
        } else {
            const { allowed, remaining } = await takeGuestAllowance(req, "letter", GUEST_LETTER_CHECKS);
            // 401, not 429: signing in is what lets them go on.
            if (!allowed) return fail("You've used your free letter checks. Sign in to check more.", 401, { "X-Guest-Remaining": "0" });
            headers = { "X-Guest-Remaining": String(remaining) };
        }

        const messages = [
            { role: "system" as const, content: buildLetterPrompt(await getLocale()) },
            { role: "user" as const, content: buildLetterMessage(letter, scholarship) },
        ];
        // A second try covers both a busy model and an answer that isn't the JSON we asked for.
        for (let attempt = 0; attempt < 2; attempt++) {
            try {
                const completion = await groq.chat.completions.create({
                    model: AI_MODEL,
                    temperature: 0.3,
                    response_format: { type: "json_object" },
                    messages,
                });
                const review = parseLetterReview(completion.choices[0]?.message?.content, letter);
                if (review) return NextResponse.json({ success: true, review }, { headers });
                console.error("[ai/letter] Model returned an unexpected shape");
            } catch (err) {
                console.error("[ai/letter] Groq completion failed:", err instanceof Error ? err.message : err);
            }
        }
        return fail(UNAVAILABLE, 503, headers);
    } catch (err) {
        console.error("[ai/letter] Unhandled error:", err instanceof Error ? err.message : err);
        return fail(UNAVAILABLE, 500);
    }
}
