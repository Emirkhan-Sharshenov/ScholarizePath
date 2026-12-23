import type { Metadata } from 'next';
import LetterReviewer from '@/components/letter/LetterReviewer';
import { getI18n } from '@/i18n/server';
import { connectDB } from '@/lib/mongodb';
import Scholarship from '@/models/Scholarship';

export async function generateMetadata(): Promise<Metadata> {
    const { t } = await getI18n();
    const m = t.writing;
    return {
        title: m.metaTitle,
        description: m.metaDescription,
        // The dashboard layout is noindex; this tool is public and meant to be found.
        robots: { index: true, follow: true },
        alternates: { canonical: '/letter' },
        openGraph: { title: m.metaTitle, description: m.metaDescription, url: '/letter', siteName: 'ScholarizePath', type: 'website' },
    };
}

/** The scholarship from a "check your letter" link (/letter?scholarship=<id>), if it exists. */
async function linkedScholarship(id: string | string[] | undefined) {
    if (typeof id !== 'string' || !id) return null;
    try {
        await connectDB();
        const doc = await Scholarship.findById(id, { scholarshipName: 1, 'provider.name': 1 })
            .lean<{ _id: string; scholarshipName?: string; provider?: { name?: string } }>();
        return doc ? { id: String(doc._id), name: doc.scholarshipName ?? '', subtitle: doc.provider?.name } : null;
    } catch (err) {
        // The page works without it; the student can pick the scholarship by hand.
        console.error('[letter] Failed to load the linked scholarship:', err);
        return null;
    }
}

export default async function LetterPage({ searchParams }: { searchParams: Promise<{ scholarship?: string | string[] }> }) {
    return <LetterReviewer initialScholarship={await linkedScholarship((await searchParams).scholarship)} />;
}
