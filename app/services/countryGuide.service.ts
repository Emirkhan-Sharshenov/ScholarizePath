import "server-only";
import { unstable_cache } from "next/cache";
import { connectDB } from "../lib/mongodb";
import { getDeadlineInfo } from "../lib/scholarshipDisplay";
import Scholarships from "../models/Scholarship";
import Universities from "../models/Universities";

// Figures for the country guides, computed from the universities and
// scholarships in the database. Cached for an hour, like the rankings page.

export interface CountryStats {
    universities: number;
    scholarships: number;
    fullyFunded: number;
    /** Median yearly living cost range across the country's universities, USD. */
    livingCost: { min: number; max: number } | null;
    /** Median yearly tuition, USD; null when too few universities list it. */
    tuition: { bachelor: number | null; master: number | null };
}

export interface GuideUniversity {
    id: string;
    name: string;
    city: string | null;
    rank: number | null;
}

export interface GuideScholarship {
    id: string;
    name: string;
    fullyFunded: boolean;
    studyLevel: string[];
    deadlines: Array<{ name?: string; date?: unknown }>;
}

export interface CountryDetails {
    stats: CountryStats;
    topUniversities: GuideUniversity[];
    scholarships: GuideScholarship[];
}

/* eslint-disable @typescript-eslint/no-explicit-any -- the collections are schema-less (strict: false) */

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : null);

function median(values: number[]): number | null {
    if (values.length < 3) return null; // too few to say anything about a whole country
    const s = [...values].sort((a, b) => a - b);
    const mid = Math.floor(s.length / 2);
    return Math.round(s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2);
}

function rankOf(u: any): number | null {
    const r = u.ranking;
    if (typeof r === "number") return r > 0 ? r : null;
    const v = Number(r?.global ?? r?.qs ?? r?.world);
    return Number.isFinite(v) && v > 0 ? v : null;
}

function statsFrom(unis: any[], scholarships: any[]): CountryStats {
    const usd = unis.filter((u) => !u.tuition?.currency || u.tuition.currency === "USD");
    const lmin = median(unis.map((u) => num(u.livingCostUSD?.min)).filter((v): v is number => v !== null));
    const lmax = median(unis.map((u) => num(u.livingCostUSD?.max)).filter((v): v is number => v !== null));
    return {
        universities: unis.length,
        scholarships: scholarships.length,
        fullyFunded: scholarships.filter((s) => /fully/i.test(s.award?.type ?? "")).length,
        livingCost: lmin !== null && lmax !== null ? { min: lmin, max: lmax } : null,
        tuition: {
            bachelor: median(usd.map((u) => num(u.tuition?.bachelor)).filter((v): v is number => v !== null)),
            master: median(usd.map((u) => num(u.tuition?.master)).filter((v): v is number => v !== null)),
        },
    };
}

const UNI_FIELDS = { name: 1, location: 1, ranking: 1, tuition: 1, livingCostUSD: 1 };
const SCHOLARSHIP_FIELDS = { scholarshipName: 1, award: 1, deadlines: 1, studyLevel: 1, country: 1 };

async function loadStats(countries: string[]): Promise<Record<string, CountryStats>> {
    await connectDB();
    const [unis, scholarships] = await Promise.all([
        Universities.find({ "location.country": { $in: countries } }, UNI_FIELDS).lean<any[]>(),
        Scholarships.find({ country: { $in: countries } }, SCHOLARSHIP_FIELDS).lean<any[]>(),
    ]);
    return Object.fromEntries(
        countries.map((c) => [c, statsFrom(unis.filter((u) => u.location?.country === c), scholarships.filter((s) => s.country === c))]),
    );
}

async function loadDetails(country: string): Promise<CountryDetails> {
    await connectDB();
    const [unis, scholarships] = await Promise.all([
        Universities.find({ "location.country": country }, UNI_FIELDS).lean<any[]>(),
        Scholarships.find({ country }, SCHOLARSHIP_FIELDS).lean<any[]>(),
    ]);

    const topUniversities = unis
        .map((u) => ({ id: String(u._id), name: typeof u.name === "string" ? u.name : String(u.name?.en ?? u.name?.name ?? ""), city: u.location?.city ?? null, rank: rankOf(u) }))
        .filter((u) => u.name)
        .sort((a, b) => (a.rank ?? Infinity) - (b.rank ?? Infinity))
        .slice(0, 6);

    // Open ones first, nearest deadline first; then estimates; closed last.
    const order = (s: any) => {
        const d = getDeadlineInfo(s.deadlines);
        if (d.date && !d.passed) return `0${d.date}`;
        if (d.approxText) return "1";
        return d.date ? `2${d.date}` : "3";
    };
    const sorted = [...scholarships].sort((a, b) => order(a).localeCompare(order(b)));

    return {
        stats: statsFrom(unis, scholarships),
        topUniversities,
        scholarships: sorted.slice(0, 8).map((s) => ({
            id: String(s._id),
            name: String(s.scholarshipName ?? ""),
            fullyFunded: /fully/i.test(s.award?.type ?? ""),
            studyLevel: (Array.isArray(s.studyLevel) ? s.studyLevel : s.studyLevel ? [s.studyLevel] : []).map(String),
            deadlines: Array.isArray(s.deadlines) ? s.deadlines.map((d: any) => ({ name: d?.name, date: d?.date })) : [],
        })),
    };
}

export const getCountryStats = unstable_cache(loadStats, ["country-guide-stats"], { revalidate: 3600 });
export const getCountryDetails = unstable_cache(loadDetails, ["country-guide-details"], { revalidate: 3600 });
