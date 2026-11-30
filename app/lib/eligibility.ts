// How a student's profile compares with a scholarship's or a university's
// published requirements. One source of truth for the detail pages (which
// show every row) and the list cards (which show a short summary).
//
// Only what can be checked automatically is judged: a criterion is "met" or
// "below" when both the requirement and the student's value are known and
// comparable, "unknown" when the profile is missing the value, and "check"
// when the requirement is free text or on a different scale.

export type CheckStatus = 'met' | 'below' | 'unknown' | 'check' | 'none';

/** Why a criterion got its status; the pages turn this into a sentence. */
export type CheckReason =
    | 'none'
    | 'addToProfile'
    | 'meets'
    | 'matchesLevel'
    | 'notForLevel'
    | 'openAllFields'
    | 'matchesField'
    | 'checkFields'
    | 'openToAll'
    | 'checkCountries'
    | 'checkManually'
    | 'overAge'
    | 'differentScale'
    | 'belowGpa'
    | 'belowTest'
    | 'noTestMinimum'
    | 'satAboveRange'
    | 'satInRange'
    | 'belowMinimum';

export interface Check {
    status: CheckStatus;
    reason: CheckReason;
}

export interface EligibilityProfile {
    age?: number | null;
    gpa?: number | null;
    sat?: number | null;
    englishTest?: { type?: 'IELTS' | 'TOEFL' | null; score?: number | null } | null;
    preferredField?: string | null;
    programLevel?: string | null;
}

const NONE: Check = { status: 'none', reason: 'none' };
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const c = (status: CheckStatus, reason: CheckReason): Check => ({ status, reason });

/** "Master's", "Masters", "Postgraduate (Master)" → "Master" so levels can be compared with the profile. */
export function normalizeLevel(level: string): string | null {
    if (/post-?doc/i.test(level)) return 'Postdoc';
    if (/ph\.?d|doctor/i.test(level)) return 'PhD';
    if (/master|msc|mba/i.test(level)) return 'Master';
    if (/bachelor|undergrad/i.test(level)) return 'Bachelor';
    return null;
}

/** The scholarship list's study-level filter value for a profile level. */
export const STUDY_LEVEL_FILTER: Record<string, string> = { Bachelor: "Bachelor's", Master: "Master's", PhD: 'PhD' };

// ── Scholarships ─────────────────────────────────────────────────────────────

export interface ScholarshipRequirementsDoc {
    studyLevel?: string | string[];
    fieldOfStudy?: string;
    requirements?: {
        language?: { test?: string | null; minimumScore?: string | number | null; description?: string };
        gpa?: { minimum?: number; description?: string };
        age?: { max?: number; description?: string };
        nationality?: { eligibleCountries?: string | null };
        experience?: { required?: boolean | null };
    };
}

export type ScholarshipCriterion = 'level' | 'field' | 'nationality' | 'age' | 'gpa' | 'language' | 'experience';

/** Requirement text the language row shows; also decides whether there is a language requirement at all. */
export function languageText(s: ScholarshipRequirementsDoc, minimumLabel: (score: string) => string): string | undefined {
    const lang = s.requirements?.language;
    const test = lang?.test?.trim();
    return [test, lang?.minimumScore && minimumLabel(String(lang.minimumScore))].filter(Boolean).join(', ') || lang?.description;
}

/** Status of each criterion. `profile` is null for a visitor who isn't signed in: everything is 'none'. */
export function checkScholarship(s: ScholarshipRequirementsDoc, profile: EligibilityProfile | null): Record<ScholarshipCriterion, Check> {
    const req = s.requirements ?? {};
    const out: Record<ScholarshipCriterion, Check> = { level: NONE, field: NONE, nationality: NONE, age: NONE, gpa: NONE, language: NONE, experience: NONE };
    if (!profile) return out;

    // Study level vs the level the student is applying for.
    const levels = (Array.isArray(s.studyLevel) ? s.studyLevel : s.studyLevel ? [s.studyLevel] : []).filter(Boolean);
    if (levels.length) {
        if (!profile.programLevel) out.level = c('unknown', 'addToProfile');
        else if (levels.some((l) => normalizeLevel(l) === profile.programLevel)) out.level = c('met', 'matchesLevel');
        else out.level = c('below', 'notForLevel');
    }

    // Field of study — free text, so only an explicit match or "all fields" counts.
    const field = s.fieldOfStudy?.trim();
    if (field) {
        if (/\b(all|any)\b.*\b(fields?|disciplines?|subjects?)\b/i.test(field)) out.field = c('met', 'openAllFields');
        else if (!profile.preferredField) out.field = c('unknown', 'addToProfile');
        else if (field.toLowerCase().includes(profile.preferredField.toLowerCase())) out.field = c('met', 'matchesField');
        else out.field = c('check', 'checkFields');
    }

    // Nationality lists are free text ("Citizens of 183 eligible countries") — can't be checked automatically.
    const nationality = req.nationality?.eligibleCountries?.trim();
    if (nationality) {
        out.nationality = /open to all|all (countries|nationalities)|any nationality/i.test(nationality) ? c('met', 'openToAll') : c('check', 'checkCountries');
    }

    // Age
    const maxAge = num(req.age?.max);
    if (req.age?.description || maxAge !== null) {
        const userAge = num(profile.age);
        if (maxAge === null) out.age = c('check', 'checkManually');
        else if (userAge === null) out.age = c('unknown', 'addToProfile');
        else {
            const strict = /under|younger|below|less than/i.test(req.age?.description ?? '');
            out.age = (strict ? userAge < maxAge : userAge <= maxAge) ? c('met', 'meets') : c('below', 'overAge');
        }
    }

    // GPA — the profile is on a 4.0 scale; percentages aren't converted (the mapping varies by country).
    const minGpa = num(req.gpa?.minimum);
    if (req.gpa?.description || minGpa !== null) {
        const userGpa = num(profile.gpa);
        if (minGpa === null) out.gpa = c('check', 'checkManually');
        else if (minGpa > 4) out.gpa = c('check', 'differentScale');
        else if (userGpa === null) out.gpa = c('unknown', 'addToProfile');
        else out.gpa = userGpa >= minGpa ? c('met', 'meets') : c('below', 'belowGpa');
    }

    // Language
    const langText = languageText(s, (score) => score);
    if (langText && !/none required|not required/i.test(langText)) {
        const test = req.language?.test?.trim();
        const minScore = req.language?.minimumScore ? parseFloat(String(req.language.minimumScore)) : NaN;
        const userTest = profile.englishTest?.type;
        const userScore = num(profile.englishTest?.score);
        const sameTest = userTest && test && new RegExp(userTest, 'i').test(test);
        if (!Number.isNaN(minScore) && sameTest && userScore !== null) out.language = userScore >= minScore ? c('met', 'meets') : c('below', 'belowTest');
        else out.language = c('check', 'checkManually');
    }

    if (req.experience?.required) out.experience = c('check', 'checkManually');
    return out;
}

// ── Universities ─────────────────────────────────────────────────────────────

export interface UniversityRequirementsDoc {
    admissionRequirements?: {
        gpa?: { min?: number | null; scale?: number | null };
        ielts?: { min?: number | null };
        toefl?: { min?: number | null };
        sat?: { min?: number | null; max?: number | null };
    };
}

export type UniversityCriterion = 'gpa' | 'english' | 'sat';

export function checkUniversity(u: UniversityRequirementsDoc, profile: EligibilityProfile | null): Record<UniversityCriterion, Check> {
    const req = u.admissionRequirements ?? {};
    const out: Record<UniversityCriterion, Check> = { gpa: NONE, english: NONE, sat: NONE };
    if (!profile) return out;

    // GPA — only comparable when the university uses the same 4.0 scale as the profile.
    const gpaMin = num(req.gpa?.min);
    if (gpaMin !== null) {
        const userGpa = num(profile.gpa);
        if ((num(req.gpa?.scale) ?? 4) !== 4) out.gpa = c('check', 'differentScale');
        else if (userGpa === null) out.gpa = c('unknown', 'addToProfile');
        else out.gpa = userGpa >= gpaMin ? c('met', 'meets') : c('below', 'belowMinimum');
    }

    // English — IELTS scores are compared with the IELTS minimum only, TOEFL with TOEFL.
    const ielts = num(req.ielts?.min);
    const toefl = num(req.toefl?.min);
    if (ielts !== null || toefl !== null) {
        const test = profile.englishTest?.type ?? null;
        const score = num(profile.englishTest?.score);
        const needed = test === 'IELTS' ? ielts : test === 'TOEFL' ? toefl : null;
        if (!test || score === null) out.english = c('unknown', 'addToProfile');
        else if (needed === null) out.english = c('check', 'noTestMinimum');
        else out.english = score >= needed ? c('met', 'meets') : c('below', 'belowMinimum');
    }

    // SAT — usually published as the middle 50% of admitted students, not a hard minimum.
    // It's an undergraduate admission test, so it isn't judged for master's or PhD applicants.
    const satMin = num(req.sat?.min);
    const satMax = num(req.sat?.max);
    const undergrad = !profile.programLevel || profile.programLevel === 'Bachelor';
    if (satMin !== null && undergrad) {
        const userSat = num(profile.sat);
        if (userSat === null) out.sat = c('unknown', 'addToProfile');
        else if (satMax !== null) out.sat = userSat >= satMax ? c('met', 'satAboveRange') : userSat >= satMin ? c('met', 'satInRange') : c('below', 'belowMinimum');
        else out.sat = userSat >= satMin ? c('met', 'meets') : c('below', 'belowMinimum');
    }
    return out;
}

// ── Summary for cards ────────────────────────────────────────────────────────

export interface MatchSummary<K extends string> {
    /** Criteria that could be compared automatically (met or below). */
    checked: number;
    met: number;
    /** Criteria the student falls short on, in display order. */
    missing: K[];
    /** Criteria that need a profile value the student hasn't filled in. */
    needsProfile: K[];
}

// "Open to all fields" or "any nationality" is met by everyone; counting it would
// let an empty profile "fit" a scholarship. The card counts only real comparisons.
const OPEN_TO_EVERYONE: CheckReason[] = ['openAllFields', 'openToAll'];

export function summarize<K extends string>(checks: Record<K, Check>): MatchSummary<K> {
    const keys = (Object.keys(checks) as K[]).filter((k) => !OPEN_TO_EVERYONE.includes(checks[k].reason));
    return {
        checked: keys.filter((k) => checks[k].status === 'met' || checks[k].status === 'below').length,
        met: keys.filter((k) => checks[k].status === 'met').length,
        missing: keys.filter((k) => checks[k].status === 'below'),
        needsProfile: keys.filter((k) => checks[k].status === 'unknown'),
    };
}
