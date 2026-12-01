import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Globe2 } from 'lucide-react';
import { COUNTRY_GUIDES } from '@/lib/countryGuides';
import { getCountryStats } from '@/services/countryGuide.service';
import { flagFor } from '@/components/profile/countryList';
import { getI18n } from '@/i18n/server';
import { localizeCountry } from '@/i18n/countries';
import { formatNumber } from '@/i18n/format';

export async function generateMetadata(): Promise<Metadata> {
    const { t } = await getI18n();
    const m = t.guides;
    return {
        title: m.indexMetaTitle,
        description: m.indexMetaDescription,
        // The dashboard layout is noindex; the guides are public and meant to be found.
        robots: { index: true, follow: true },
        alternates: { canonical: '/countries' },
        openGraph: { title: m.indexMetaTitle, description: m.indexMetaDescription, url: '/countries', siteName: 'ScholarizePath', type: 'website' },
    };
}

export default async function CountriesPage() {
    const { t, locale } = await getI18n();
    const m = t.guides;
    const stats = await getCountryStats(COUNTRY_GUIDES.map((g) => g.country));
    // Countries with the most to offer on the site first.
    const guides = [...COUNTRY_GUIDES].sort(
        (a, b) => stats[b.country].scholarships * 10 + stats[b.country].universities - (stats[a.country].scholarships * 10 + stats[a.country].universities),
    );

    return (
        <div className="min-h-screen bg-[#f7f9fc] px-4 pb-16 pt-5 font-body sm:px-6 md:px-10 md:pt-8">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-brand">
                <Globe2 aria-hidden="true" className="h-3.5 w-3.5" /> {m.indexEyebrow}
            </span>
            <h1 className="mt-3 font-display text-2xl font-bold tracking-tight text-ink md:text-4xl">{m.indexTitle}</h1>
            <p className="mt-1.5 max-w-3xl text-sm text-slate-500 md:text-base">{m.indexLead}</p>

            <ul className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {guides.map((g) => {
                    const s = stats[g.country];
                    const name = localizeCountry(g.country, locale);
                    return (
                        <li key={g.slug}>
                            <Link
                                href={`/countries/${g.slug}`}
                                aria-label={m.openGuide(name)}
                                className="group flex h-full flex-col rounded-3xl border border-slate-200/80 bg-white p-5 shadow-[0_4px_12px_rgba(10,26,63,0.04)] transition-all hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-[0_10px_24px_rgba(10,26,63,0.08)]"
                            >
                                <div className="flex items-center gap-3">
                                    <span aria-hidden="true" className="text-3xl leading-none">{flagFor(g.country)}</span>
                                    <h2 className="font-display text-lg font-semibold text-ink">{name}</h2>
                                </div>
                                <p className="mt-3 line-clamp-2 text-sm text-slate-500">{g.workDuringStudies[locale]}</p>
                                <div className="mt-4 flex flex-wrap gap-1.5 text-xs font-semibold">
                                    <span className="rounded-full bg-blue-50 px-2.5 py-1 text-brand">{m.universities(s.universities)}</span>
                                    {s.scholarships > 0 && <span className="rounded-full bg-violet-50 px-2.5 py-1 text-violet-700">{m.scholarships(s.scholarships)}</span>}
                                    {s.livingCost && (
                                        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-600">
                                            {m.livingFrom(`$${formatNumber(locale, Math.round(s.livingCost.min / 12 / 10) * 10)}`)}
                                        </span>
                                    )}
                                </div>
                                <ArrowRight aria-hidden="true" className="mt-4 h-4 w-4 self-end text-brand transition-transform group-hover:translate-x-0.5" />
                            </Link>
                        </li>
                    );
                })}
            </ul>
        </div>
    );
}
