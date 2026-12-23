import { countryCode } from "@/i18n/countries";

// Which scholarships fit a quiz visitor (/quiz). Runs in the browser, so the
// answers never leave the device.
//
// The records describe who can apply in free text ("Under 30 for master's",
// "Open to all non-Chinese citizens"). A rule says "no" only when the text is
// clear about it; anything it can't be sure of is "check", which the page shows
// apart with the original wording, so nobody is promised or refused by a guess.

export const QUIZ_LEVELS = ["Bachelor's", "Master's", "PhD"] as const;
export type QuizLevel = (typeof QUIZ_LEVELS)[number];

export const QUIZ_FIELDS = [
    "engineering", "computing", "science", "medicine", "business", "social", "law", "arts", "education", "agriculture", "architecture",
] as const;
export type QuizField = (typeof QUIZ_FIELDS)[number];

export const QUIZ_MIN_AGE = 14;
export const QUIZ_MAX_AGE = 80;

export interface QuizAnswers {
    level: QuizLevel;
    /** English country name, as in CITIZENSHIPS. */
    citizenship: string;
    /** null: hasn't decided, so the field isn't used to filter. */
    field: QuizField | null;
    age: number;
    fullOnly: boolean;
}

/** The parts of a scholarship record the quiz needs; all of it is sent to the browser. */
export interface QuizScholarship {
    id: string;
    name: string;
    provider: string;
    country: string;
    levels: string[];
    fieldText: string | null;
    nationality: string | null;
    ageMax: number | null;
    ageText: string | null;
    /** null when the record doesn't say how much it covers. */
    funding: "full" | "partial" | null;
    deadlines: { name?: string; date?: string }[];
}

type Check = "ok" | "check" | "no";
export type QuizCriterion = "citizenship" | "field" | "age" | "funding";
export interface QuizMatch {
    scholarship: QuizScholarship;
    /** What the visitor has to confirm; empty for a full fit. */
    toCheck: QuizCriterion[];
}

const EU = ["AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IE", "IT", "LV", "LT", "LU", "MT", "NL", "PL", "PT", "RO", "SK", "SI", "ES", "SE"];
const EEA = [...EU, "IS", "LI", "NO"];
const COMMONWEALTH = [
    "AG", "AU", "BS", "BD", "BB", "BZ", "BW", "BN", "CM", "CA", "CY", "DM", "SZ", "FJ", "GA", "GM", "GH", "GD", "GY", "IN", "JM", "KE", "KI", "LS",
    "MW", "MY", "MV", "MT", "MU", "MZ", "NA", "NR", "NZ", "NG", "PK", "PG", "RW", "KN", "LC", "VC", "WS", "SC", "SL", "SG", "SB", "ZA", "LK", "TZ",
    "TG", "TO", "TT", "TV", "UG", "GB", "VU", "ZM",
];

/** Wording that shuts out the citizens of certain countries. */
const EXCLUDED: [RegExp, string[]][] = [
    [/non-turkish/i, ["TR"]],
    [/non-chinese/i, ["CN"]],
    [/non-korean|excluding korea/i, ["KR"]],
    [/non-canadian/i, ["CA"]],
    [/non-japanese/i, ["JP"]],
    [/non-french/i, ["FR"]],
    [/except austrian/i, ["AT"]],
    [/non-u\.?s\.? citizens/i, ["US"]],
    [/uk nationals not eligible|outside the uk$/i, ["GB"]],
    [/non-uk\/eu|excludes uk\/eu/i, ["GB", ...EU]],
    [/excludes uk\/eu\/us/i, ["US"]],
    [/non-eea nationals/i, EEA],
    [/russian and belarusian nationals not eligible/i, ["RU", "BY"]],
];

/** A list with nothing but country names in it, as codes; null for any other text. */
function countryListCodes(text: string): string[] | null {
    const codes = text
        .replace(/\([^)]*\)/g, "")
        .split(/,|\band\b/)
        .map((part) => part.trim())
        .filter(Boolean)
        .map((part) => countryCode(part));
    return codes.length > 0 && codes.every((c): c is string => Boolean(c)) ? (codes as string[]) : null;
}

function mentions(text: string, country: string): boolean {
    const code = countryCode(country);
    if (code === "US") return /\b(US|USA|United States)\b/.test(text);
    if (code === "GB") return /\b(UK|United Kingdom)\b/.test(text);
    return new RegExp(`\\b${country.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(text);
}

export function checkCitizenship(text: string | null, citizenship: string, studyCountry: string): Check {
    if (!text) return "check";
    const code = countryCode(citizenship);
    if (code && EXCLUDED.some(([pattern, codes]) => pattern.test(text) && codes.includes(code))) return "no";

    const only = text.match(/^(.+?) citizens only$/i);
    if (only) return countryCode(only[1]) === code ? "ok" : "no";
    const list = countryListCodes(text);
    if (list) return code && list.includes(code) ? "ok" : "no";
    // Which member countries qualify varies, but it's never one outside the Commonwealth.
    if (/commonwealth countries$/i.test(text)) return code && COMMONWEALTH.includes(code) ? "check" : "no";

    // Open, but on a condition the quiz doesn't ask about.
    if (/enrolled|muslim|regimes|domiciled/i.test(text)) return "check";
    // "Generally not eligible" and lists that change are not a clear answer either way.
    if (/generally not eligible/i.test(text)) return mentions(text, citizenship) || (code && EU.includes(code)) ? "check" : "ok";
    if (/excludes|excluding|\bvar(y|ies)\b|changes/i.test(text)) return "check";

    // Someone from the country itself isn't an international student there.
    const isLocal = Boolean(code) && code === countryCode(studyCountry);
    if (isLocal && /international/i.test(text) && !/domestic|resident|canadian and|all nationalities/i.test(text)) return "check";

    if (/^open (to|globally)|^international|^non-eea|all nationalities|all countries/i.test(text)) return "ok";
    // "India, Pakistan, … and select African countries": being named is enough.
    return mentions(text, citizenship) ? "ok" : "check";
}

const LEVEL_WORD: Record<QuizLevel, string> = { "Bachelor's": "bachelor", "Master's": "master", PhD: "phd" };

export function checkAge(text: string | null, max: number | null, level: QuizLevel, age: number): Check {
    const t = text ?? "";
    // "Master's degree completed within the last 6 years" is a condition, but not on age.
    if (/completed|completion/i.test(t)) return "check";

    const perLevel = [...t.matchAll(/(under|up to)\s+(\d+)\s+(?:for|at)\s+(bachelor|master|phd)/gi)];
    if (perLevel.length > 0) {
        const own = perLevel.find((m) => m[3].toLowerCase() === LEVEL_WORD[level]);
        if (!own) return "check";
        const limit = Number(own[2]);
        return age < limit || (age === limit && own[1].toLowerCase() === "up to") ? "ok" : "no";
    }

    const minimum = t.match(/minimum (\d+)/i);
    if (minimum) return age >= Number(minimum[1]) ? "ok" : "check";

    const under = [...t.matchAll(/under (\d+)/gi)].map((m) => Number(m[1]));
    const range = t.match(/(\d+)-(\d+)/);
    const limits = [...under.map((n) => n - 1), ...(range ? [Number(range[2])] : [])];
    if (/typically|generally|\bvar(y|ies)\b/i.test(t)) {
        // A usual age, not a rule: fine well inside it, worth asking about outside.
        return limits.length > 0 && age <= Math.min(...limits) && (!range || age >= Number(range[1])) ? "ok" : "check";
    }
    if (limits.length > 0) {
        if (range && age < Number(range[1])) return "check";
        if (age <= Math.min(...limits)) return "ok";
        const exception = t.match(/up to (\d+) for/i);
        return exception && age <= Number(exception[1]) ? "check" : "no";
    }
    if (max === null) return "ok";
    // A bare number doesn't say whether that birthday itself still counts.
    return age < max ? "ok" : age === max ? "check" : "no";
}

/** `sure`: the field is named. `near`: a broader or neighbouring word, worth checking. */
const SCIENCE = String.raw`(^|, )sciences?(,|$)`;
const FIELD_WORDS: Record<QuizField, { sure: RegExp; near?: RegExp }> = {
    engineering: { sure: /engineering|aerospace|robotics|\bstem\b|(^|, )technology/i, near: new RegExp(`${SCIENCE}|natural sciences`, "i") },
    computing: { sure: /computer science|computing|information technology|artificial intelligence|\bstem\b/i, near: new RegExp(`${SCIENCE}|engineering|technology`, "i") },
    science: { sure: new RegExp(`${SCIENCE}|natural sciences|basic sciences|bioscience|physics|chemistry|biology|mathematics|\\bstem\\b`, "i"), near: /engineering/i },
    medicine: { sure: /medicine|\bhealth\b|biomedical/i, near: new RegExp(`${SCIENCE}|bioscience|neuroscience|nutrition`, "i") },
    business: { sure: /business|economics|management|entrepreneurship/i, near: /public policy/i },
    social: { sure: /social sciences|politic|international (relations|affairs|studies|history)|sociology|anthropology|public policy|governance|journalism/i, near: /humanities|economics/i },
    law: { sure: /(^|, )law\b/i, near: /sharia|public policy|social sciences/i },
    arts: { sure: /\barts\b|humanities|history|languages?\b|literature|philosophy|heritage|translation|design|\bculture\b/i, near: /social sciences|architecture/i },
    education: { sure: /education|tcsol/i, near: /social sciences|humanities/i },
    agriculture: { sure: /agriculture|environmental|food science|marine|earth science/i, near: new RegExp(`${SCIENCE}|bioscience|sustainab`, "i") },
    architecture: { sure: /architecture/i, near: /design|civil engineering/i },
};

export function checkField(text: string | null, field: QuizField | null): Check {
    if (!field) return "ok";
    if (!text) return "check";
    if (/^all\b|across all disciplines/i.test(text)) return "ok";
    const { sure, near } = FIELD_WORDS[field];
    // "Education City" is a campus in Qatar, not the subject.
    const words = text.replace(/education city/gi, "");
    // One programme about a region: its subjects are angles on it, not separate degrees.
    if (/^(china studies|global affairs)/i.test(words)) return sure.test(words) ? "check" : "no";
    if (sure.test(words)) return "ok";
    if (near?.test(words)) return "check";
    if (/and more|other|related|etc\b|designated|subject-area/i.test(words)) return "check";
    // Text that names no subject at all ("Priority fields set by the programme") says nothing about this one.
    const namesASubject = QUIZ_FIELDS.some((f) => FIELD_WORDS[f].sure.test(words));
    return namesASubject ? "no" : "check";
}

export function matchScholarships(all: QuizScholarship[], a: QuizAnswers): QuizMatch[] {
    const matches: QuizMatch[] = [];
    for (const s of all) {
        if (!s.levels.includes(a.level)) continue;
        const checks: Record<QuizCriterion, Check> = {
            citizenship: checkCitizenship(s.nationality, a.citizenship, s.country),
            field: checkField(s.fieldText, a.field),
            age: checkAge(s.ageText, s.ageMax, a.level, a.age),
            funding: !a.fullOnly || s.funding === "full" ? "ok" : s.funding === "partial" ? "no" : "check",
        };
        const criteria = Object.keys(checks) as QuizCriterion[];
        if (criteria.some((c) => checks[c] === "no")) continue;
        matches.push({ scholarship: s, toCheck: criteria.filter((c) => checks[c] === "check") });
    }
    return matches;
}
