// The application plan: every tracked application that still has to be sent,
// turned into dated steps on one timeline. Built from the tracker's own data
// (deadline, status, document checklist), so it changes as the student works.

import { OPEN_STATUSES, type TrackedApplication } from '@/components/tracker/trackerConstants';

export type StepKind = 'documents' | 'submit' | 'deadline';

/** How many days before the deadline each step is due. */
export const STEP_OFFSET_DAYS: Record<StepKind, number> = {
    // Two weeks leaves time to request a missing transcript or recommendation.
    documents: 14,
    // A few days' margin: portals slow down and crash on deadline day.
    submit: 3,
    deadline: 0,
};

export interface PlanStep {
    id: string;
    kind: StepKind;
    application: TrackedApplication;
    /** "YYYY-MM-DD", UTC calendar date. */
    date: string;
    done: boolean;
    /** For the documents step: checklist progress, when there is a checklist. */
    documents?: { done: number; total: number };
}

export interface Plan {
    steps: PlanStep[];
    /** Open applications without a deadline: they can't be planned yet. */
    undated: TrackedApplication[];
    /** Applications already sent (or decided); left out of the plan. */
    sentCount: number;
}

const DAY = 86_400_000;
const utcDay = (iso: string) => new Date(iso).toISOString().slice(0, 10);
const minusDays = (day: string, n: number) => new Date(new Date(day).getTime() - n * DAY).toISOString().slice(0, 10);

export function buildPlan(applications: TrackedApplication[], now = new Date()): Plan {
    const today = todayUtc(now);
    const steps: PlanStep[] = [];
    const undated: TrackedApplication[] = [];
    let sentCount = 0;

    for (const app of applications) {
        if (!OPEN_STATUSES.includes(app.status)) {
            sentCount++;
            continue;
        }
        if (!app.deadline || Number.isNaN(new Date(app.deadline).getTime())) {
            undated.push(app);
            continue;
        }
        const deadline = utcDay(app.deadline);
        // Once the deadline itself has passed, the earlier steps are moot: one row says so.
        if (deadline < today) {
            steps.push({ id: `${app._id}:deadline`, kind: 'deadline', application: app, date: deadline, done: false });
            continue;
        }
        const docs = app.documents ?? [];
        const docsDone = docs.filter((d) => d.done).length;

        steps.push({
            id: `${app._id}:documents`,
            kind: 'documents',
            application: app,
            date: minusDays(deadline, STEP_OFFSET_DAYS.documents),
            done: docs.length > 0 && docsDone === docs.length,
            documents: docs.length ? { done: docsDone, total: docs.length } : undefined,
        });
        steps.push({ id: `${app._id}:submit`, kind: 'submit', application: app, date: minusDays(deadline, STEP_OFFSET_DAYS.submit), done: false });
        steps.push({ id: `${app._id}:deadline`, kind: 'deadline', application: app, date: deadline, done: false });
    }

    const order: Record<StepKind, number> = { documents: 0, submit: 1, deadline: 2 };
    steps.sort((a, b) => a.date.localeCompare(b.date) || order[a.kind] - order[b.kind]);
    return { steps, undated, sentCount };
}

/** Today's UTC calendar date, the same calendar the deadlines are stored on. */
export const todayUtc = (now = new Date()) => new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())).toISOString().slice(0, 10);

// ── Calendar export ──────────────────────────────────────────────────────────

const icsEscape = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
const icsDate = (day: string) => day.replace(/-/g, '');

/** Lines longer than 75 octets are folded, as the iCalendar format requires. */
function fold(line: string): string {
    const bytes = new TextEncoder().encode(line);
    if (bytes.length <= 75) return line;
    const parts: string[] = [];
    let current = '';
    let size = 0;
    for (const ch of line) {
        const n = new TextEncoder().encode(ch).length;
        if (size + n > (parts.length ? 74 : 75)) {
            parts.push(current);
            current = '';
            size = 0;
        }
        current += ch;
        size += n;
    }
    parts.push(current);
    return parts.join('\r\n ');
}

/**
 * An .ics file with one all-day event per step still ahead (today or later,
 * not done), so the plan shows up in Google Calendar, Apple Calendar or Outlook.
 */
export function planToIcs(steps: PlanStep[], title: (step: PlanStep) => string, calendarName: string, now = new Date()): string {
    const today = todayUtc(now);
    const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    const lines = [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//ScholarizePath//Application plan//EN',
        'CALSCALE:GREGORIAN',
        `X-WR-CALNAME:${icsEscape(calendarName)}`,
    ];
    for (const step of steps.filter((s) => !s.done && s.date >= today)) {
        const next = new Date(new Date(step.date).getTime() + DAY).toISOString().slice(0, 10);
        lines.push(
            'BEGIN:VEVENT',
            `UID:${step.id}@scholarizepath.xyz`,
            `DTSTAMP:${stamp}`,
            `DTSTART;VALUE=DATE:${icsDate(step.date)}`,
            `DTEND;VALUE=DATE:${icsDate(next)}`,
            `SUMMARY:${icsEscape(title(step))}`,
            'END:VEVENT',
        );
    }
    lines.push('END:VCALENDAR');
    return lines.map(fold).join('\r\n') + '\r\n';
}
