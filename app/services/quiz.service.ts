import { unstable_cache } from "next/cache";
import type { QuizScholarship } from "../lib/scholarshipQuiz";
import { connectDB } from "../lib/mongodb";
import Scholarships from "../models/Scholarship";

interface ScholarshipDoc {
    _id: unknown;
    scholarshipName?: string;
    provider?: { name?: string };
    country?: string;
    studyLevel?: string[];
    fieldOfStudy?: string;
    award?: { type?: string };
    deadlines?: { name?: string; date?: unknown }[];
    requirements?: { nationality?: { eligibleCountries?: string }; age?: { max?: number; description?: string } };
}

async function getQuizScholarships(): Promise<QuizScholarship[]> {
    await connectDB();
    const docs = await Scholarships.find({}, {
        scholarshipName: 1,
        "provider.name": 1,
        country: 1,
        studyLevel: 1,
        fieldOfStudy: 1,
        "award.type": 1,
        deadlines: 1,
        "requirements.nationality.eligibleCountries": 1,
        "requirements.age": 1,
    }).lean<ScholarshipDoc[]>();

    return docs.map((s) => ({
        id: String(s._id),
        name: s.scholarshipName ?? "",
        provider: s.provider?.name ?? "",
        country: s.country ?? "",
        levels: s.studyLevel ?? [],
        fieldText: s.fieldOfStudy || null,
        nationality: s.requirements?.nationality?.eligibleCountries || null,
        ageMax: s.requirements?.age?.max ?? null,
        ageText: s.requirements?.age?.description || null,
        funding: s.award?.type === "Fully Funded" ? "full" : s.award?.type === "Partial" ? "partial" : null,
        deadlines: (s.deadlines ?? []).map((d) => ({
            name: d.name,
            date: d.date instanceof Date ? d.date.toISOString().slice(0, 10) : typeof d.date === "string" ? d.date : undefined,
        })),
    }));
}

/** The whole catalogue in the short form the quiz matches against, refreshed hourly. */
export const getCachedQuizScholarships = unstable_cache(getQuizScholarships, ["quiz-scholarships"], { revalidate: 3600 });
