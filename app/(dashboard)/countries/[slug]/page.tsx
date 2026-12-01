import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
    ArrowLeft, ArrowRight, Bot, Briefcase, Calculator, ExternalLink, GraduationCap, Plane, ShieldCheck, Trophy, Wallet,
    type LucideIcon,
} from 'lucide-react';
import { guideBySlug } from '@/lib/countryGuides';
import { getCountryDetails } from '@/services/countryGuide.service';
import { flagFor } from '@/components/profile/countryList';
import { DeadlinePill } from '@/components/scholarships/pills';
import { getI18n } from '@/i18n/server';
import { localizeCountry } from '@/i18n/countries';
import { formatDate, formatNumber } from '@/i18n/format';

interface PageProps {
    params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
    const { slug } = await params;
    const guide = guideBySlug(slug);
    const { t, locale } = await getI18n();
    if (!guide) return { title: t.seo.notFound, robots: { index: false } };

    const { stats } = await getCountryDetails(guide.country);
    const name = localizeCountry(guide.country, locale);
    const title = t.guides.metaTitle(name);
    const description = t.guides.metaDescription(name, stats.universities, stats.scholarships);
    const url = `/countries/${guide.slug}`;
    return {
        title,
        description,
        robots: { index: true, follow: true },
        alternates: { canonical: url },
        openGraph: { title, description, url, siteName: 'ScholarizePath', type: 'article' },
    };
}

function Tile({ icon: Icon, label, children, note }: { icon: LucideIcon; label: string; children: React.ReactNode; note?: string }) {
    return (
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_2px_8px_rgba(10,26,63,0.03)]">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <Icon aria-hidden="true" className="h-3.5 w-3.5" /> {label}
            </p>
            <div className="mt-1.5 font-display text-lg font-bold text-ink">{children}</div>
            {note && <p className="mt-1 text-xs text-slate-400">{note}</p>}
        </div>
    );
}

function Rule({ icon: Icon, label, text }: { icon: LucideIcon; label: string; text: string }) {
    return (
        <div className="flex gap-3">
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-brand">
                <Icon aria-hidden="true" className="h-4 w-4" />
            </span>
            <div className="min-w-0">
                <p className="text-sm font-semibold text-ink">{label}</p>
                <p className="mt-0.5 text-sm leading-relaxed text-slate-600">{text}</p>
            </div>
        </div>
    );
}

export default async function CountryGuidePage({ params }: PageProps) {
    const { slug } = await params;
    const guide = guideBySlug(slug);
    if (!guide) notFound();

    const [{ t, locale }, { stats, topUniversities, scholarships }] = await Promise.all([getI18n(), getCountryDetails(guide.country)]);
    const m = t.guides;
    const name = localizeCountry(guide.country, locale);
    const usd = (v: number) => `$${formatNumber(locale, v)}`;
    // Monthly, rounded to $10: these are medians, not quotes.
    const monthly = (yearly: number) => usd(Math.round(yearly / 12 / 10) * 10);
    const checked = formatDate(locale, `${guide.checked}-01T00:00:00Z`, { month: 'long', year: 'numeric', timeZone: 'UTC' });

    const card = 'rounded-3xl border border-slate-200/80 bg-white p-5 shadow-[0_4px_12px_rgba(10,26,63,0.04)] sm:p-6';

    return (
        <div className="min-h-screen bg-[#f7f9fc] px-4 pb-16 pt-5 font-body sm:px-6 md:px-10 md:pt-8">
            <div className="mx-auto max-w-5xl">
                <Link href="/countries" className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand hover:underline">
                    <ArrowLeft aria-hidden="true" className="h-4 w-4" /> {m.back}
                </Link>

                <header className="mt-4">
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{m.eyebrow}</p>
                    <h1 className="mt-1 flex flex-wrap items-center gap-3 font-display text-2xl font-bold tracking-tight text-ink md:text-4xl">
                        <span aria-hidden="true">{flagFor(guide.country)}</span> {m.title(name)}
                    </h1>
                    <p className="mt-2 inline-flex items-center gap-1.5 text-sm text-slate-500">
                        <ShieldCheck aria-hidden="true" className="h-4 w-4 text-emerald-600" /> {m.checked(checked)}
                    </p>
                </header>

                <div className="mt-6 grid gap-3 sm:grid-cols-3">
                    <Tile icon={Wallet} label={m.livingCost} note={m.livingNote}>
                        {stats.livingCost ? m.perMonth(`${monthly(stats.livingCost.min)}–${monthly(stats.livingCost.max)}`) : <span className="text-slate-400">{m.noData}</span>}
                    </Tile>
                    <Tile icon={GraduationCap} label={m.tuition} note={m.tuitionNote}>
                        {stats.tuition.bachelor === null && stats.tuition.master === null ? (
                            <span className="text-slate-400">{m.noData}</span>
                        ) : (
                            <div className="space-y-0.5 text-base">
                                {stats.tuition.bachelor !== null && <p>{m.bachelor}: {usd(stats.tuition.bachelor)}</p>}
                                {stats.tuition.master !== null && <p>{m.master}: {usd(stats.tuition.master)}</p>}
                            </div>
                        )}
                    </Tile>
                    <Tile icon={Trophy} label={m.scholarshipsTile} note={stats.fullyFunded > 0 ? m.fullyFundedCount(stats.fullyFunded) : undefined}>
                        {m.scholarships(stats.scholarships)}
                    </Tile>
                </div>

                <section className={`${card} mt-6`}>
                    <h2 className="font-display text-lg font-bold text-ink">{m.visaTitle}</h2>
                    <div className="mt-4 space-y-4">
                        <Rule icon={Plane} label={m.visa} text={guide.visa[locale]} />
                        <Rule icon={Briefcase} label={m.work} text={guide.workDuringStudies[locale]} />
                        <Rule icon={GraduationCap} label={m.after} text={guide.afterGraduation?.[locale] ?? m.afterUnknown} />
                    </div>
                    <div className="mt-5 border-t border-slate-100 pt-4">
                        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{m.sources}</p>
                        <ul className="mt-2 space-y-1.5">
                            {guide.sources.map((s) => (
                                <li key={s.url}>
                                    <a href={s.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-sm text-brand hover:underline">
                                        {s.label} <ExternalLink aria-hidden="true" className="h-3.5 w-3.5" />
                                    </a>
                                </li>
                            ))}
                        </ul>
                        <p className="mt-3 text-xs text-slate-400">{m.disclaimer}</p>
                    </div>
                </section>

                <div className="mt-6 grid gap-6 lg:grid-cols-2">
                    <section className={card}>
                        <h2 className="font-display text-lg font-bold text-ink">{m.scholarshipsTitle}</h2>
                        {scholarships.length === 0 ? (
                            <p className="mt-3 text-sm text-slate-500">{m.noScholarships}</p>
                        ) : (
                            <ul className="mt-3 divide-y divide-slate-100">
                                {scholarships.map((s) => (
                                    <li key={s.id} className="py-3 first:pt-0 last:pb-0">
                                        <Link href={`/scholarships/${encodeURIComponent(s.id)}`} className="text-sm font-semibold text-ink hover:text-brand">{s.name}</Link>
                                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                                            <DeadlinePill deadlines={s.deadlines} />
                                            {s.fullyFunded && <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">{m.fullyFunded}</span>}
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </section>

                    <section className={card}>
                        <h2 className="font-display text-lg font-bold text-ink">{m.topUniversities}</h2>
                        <ul className="mt-3 divide-y divide-slate-100">
                            {topUniversities.map((u) => (
                                <li key={u.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                                    <div className="min-w-0">
                                        <Link href={`/universities/${encodeURIComponent(u.id)}`} className="text-sm font-semibold text-ink hover:text-brand">{u.name}</Link>
                                        {u.city && <p className="text-xs text-slate-500">{u.city}</p>}
                                    </div>
                                    {u.rank !== null && <span className="shrink-0 rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-brand">{m.worldRank(u.rank)}</span>}
                                </li>
                            ))}
                        </ul>
                    </section>
                </div>

                <section className="mt-6 flex flex-col gap-4 rounded-3xl bg-gradient-to-br from-brand to-navy p-6 text-white sm:flex-row sm:items-center sm:justify-between">
                    <div className="max-w-xl">
                        <h2 className="font-display text-xl font-bold">{m.ctaTitle}</h2>
                        <p className="mt-1 text-sm text-blue-100/90">{m.ctaText}</p>
                    </div>
                    <div className="flex flex-col gap-2 sm:flex-row">
                        <Link href="/aibot" className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-white px-4 text-sm font-semibold text-brand hover:bg-blue-50">
                            <Bot aria-hidden="true" className="h-4 w-4" /> {m.askAi}
                        </Link>
                        <Link href="/calculator" className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-white/40 px-4 text-sm font-semibold text-white hover:bg-white/10">
                            <Calculator aria-hidden="true" className="h-4 w-4" /> {m.calculator} <ArrowRight aria-hidden="true" className="h-4 w-4" />
                        </Link>
                    </div>
                </section>
            </div>
        </div>
    );
}
