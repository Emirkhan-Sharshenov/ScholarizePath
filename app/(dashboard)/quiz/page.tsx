import type { Metadata } from 'next';
import ScholarshipQuiz from '@/components/quiz/ScholarshipQuiz';
import { getI18n } from '@/i18n/server';
import { getCachedQuizScholarships } from '@/services/quiz.service';

export async function generateMetadata(): Promise<Metadata> {
    const { t } = await getI18n();
    const m = t.quiz;
    return {
        title: m.metaTitle,
        description: m.metaDescription,
        // The dashboard layout is noindex; the quiz is public and meant to be found.
        robots: { index: true, follow: true },
        alternates: { canonical: '/quiz' },
        openGraph: { title: m.metaTitle, description: m.metaDescription, url: '/quiz', siteName: 'ScholarizePath', type: 'website' },
    };
}

export default async function QuizPage() {
    const scholarships = await getCachedQuizScholarships().catch((err) => {
        console.error('[quiz] Failed to load scholarships:', err);
        return null;
    });
    return <ScholarshipQuiz scholarships={scholarships} />;
}
