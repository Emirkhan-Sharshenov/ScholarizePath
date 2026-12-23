'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, ArrowRight, Check, CheckCircle2, Copy, Info, Loader2, PenLine, Sparkles } from 'lucide-react';
import SearchPicker from '@/components/calculator/SearchPicker';
import type { PickerItem } from '@/components/calculator/calculatorTypes';
import { buttonClass, useIsClient, useStudentProfile } from '@/components/common/detailUi';
import { useI18n } from '@/i18n/I18nProvider';
import { localizeCountry } from '@/i18n/countries';
import { apiMessage, formatNumber } from '@/i18n/format';
import { LETTER_MAX_CHARS, LETTER_MIN_CHARS, type LetterReview, type LetterVerdict } from '@/lib/ai/letterReview';

const card = 'rounded-3xl border border-slate-200/80 bg-white p-5 shadow-[0_4px_12px_rgba(10,26,63,0.04)] sm:p-6';

const VERDICT_CLASS: Record<LetterVerdict, string> = {
    strong: 'bg-emerald-50 text-emerald-700',
    good: 'bg-blue-50 text-brand',
    needs_work: 'bg-amber-50 text-amber-700',
};

// The draft stays in this tab only, so signing in or opening a scholarship doesn't lose it.
const DRAFT_KEY = 'letter-draft';
const readDraft = () => {
    try {
        return sessionStorage.getItem(DRAFT_KEY) ?? '';
    } catch {
        return '';
    }
};

function CopyButton({ text }: { text: string }) {
    const { t } = useI18n();
    const [copied, setCopied] = useState(false);
    const Icon = copied ? Check : Copy;
    return (
        <button
            type="button"
            onClick={() => {
                navigator.clipboard?.writeText(text).then(() => {
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1500);
                }).catch(() => {});
            }}
            className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-brand hover:underline"
        >
            <Icon aria-hidden="true" className="h-3.5 w-3.5" /> {copied ? t.writing.copied : t.writing.copy}
        </button>
    );
}

function Review({ review }: { review: LetterReview }) {
    const { t } = useI18n();
    const m = t.writing;
    return (
        <div className="space-y-5">
            <section className={card}>
                <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${VERDICT_CLASS[review.verdict]}`}>{m.verdict[review.verdict]}</span>
                <p className="mt-3 text-base leading-relaxed text-ink">{review.summary}</p>
            </section>

            {review.gaps.length > 0 && (
                <section className={card}>
                    <h2 className="font-display text-lg font-bold text-ink">{m.gapsTitle}</h2>
                    <ol className="mt-3 divide-y divide-slate-100">
                        {review.gaps.map((g, i) => (
                            <li key={i} className="flex gap-3 py-3 first:pt-0 last:pb-0">
                                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-50 text-xs font-bold text-amber-700">{i + 1}</span>
                                <div className="min-w-0 text-sm">
                                    <p className="font-semibold text-ink">{g.title}</p>
                                    <p className="mt-0.5 leading-relaxed text-slate-600">{g.advice}</p>
                                </div>
                            </li>
                        ))}
                    </ol>
                </section>
            )}

            {review.rewrites.length > 0 && (
                <section className={card}>
                    <h2 className="font-display text-lg font-bold text-ink">{m.rewritesTitle}</h2>
                    <p className="mt-1 text-sm text-slate-500">{m.rewritesHint}</p>
                    <ul className="mt-4 space-y-4">
                        {review.rewrites.map((r, i) => (
                            <li key={i} className="overflow-hidden rounded-2xl border border-slate-200/80 text-sm leading-relaxed">
                                <div className="bg-slate-50 px-4 py-3">
                                    <p className="text-xs font-semibold text-slate-500">{m.before}</p>
                                    <p className="mt-1 break-words text-slate-600">{r.original}</p>
                                </div>
                                <div className="px-4 py-3">
                                    <div className="flex items-center justify-between gap-3">
                                        <p className="text-xs font-semibold text-emerald-700">{m.after}</p>
                                        <CopyButton text={r.improved} />
                                    </div>
                                    <p className="mt-1 break-words text-ink">{r.improved}</p>
                                    {r.why && <p className="mt-2 text-slate-500">{r.why}</p>}
                                </div>
                            </li>
                        ))}
                    </ul>
                </section>
            )}

            {review.strengths.length > 0 && (
                <section className={card}>
                    <h2 className="font-display text-lg font-bold text-ink">{m.strengthsTitle}</h2>
                    <ul className="mt-3 space-y-2.5 text-sm leading-relaxed text-slate-600">
                        {review.strengths.map((s, i) => (
                            <li key={i} className="flex gap-2.5">
                                <CheckCircle2 aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" /> {s}
                            </li>
                        ))}
                    </ul>
                </section>
            )}
        </div>
    );
}

export default function LetterReviewer({ initialScholarship }: { initialScholarship: PickerItem | null }) {
    // The draft is in sessionStorage, which the server can't read: remount with it on the client.
    const isClient = useIsClient();
    return <LetterForm key={isClient ? 'client' : 'server'} initialScholarship={initialScholarship} restore={isClient} />;
}

function LetterForm({ initialScholarship, restore }: { initialScholarship: PickerItem | null; restore: boolean }) {
    const { t, locale } = useI18n();
    const m = t.writing;
    const guest = useStudentProfile().status === 'guest';
    const [letter, setLetter] = useState(() => (restore ? readDraft() : ''));
    const [scholarship, setScholarship] = useState<PickerItem | null>(initialScholarship);
    const [review, setReview] = useState<LetterReview | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [needsAccount, setNeedsAccount] = useState(false);
    const [remaining, setRemaining] = useState<number | null>(null);
    const resultRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!restore) return;
        try {
            sessionStorage.setItem(DRAFT_KEY, letter);
        } catch {
            // Storage blocked: the draft just won't survive leaving the page.
        }
    }, [restore, letter]);

    const search = useCallback(async (q: string): Promise<PickerItem[]> => {
        const res = await fetch(`/api/scholarships?search=${encodeURIComponent(q)}&limit=6`).catch(() => null);
        if (!res?.ok) return [];
        const data: { data?: { _id: string; scholarshipName: string; country?: string; provider?: { name?: string } }[] } = await res.json();
        return (data.data ?? []).map((s) => ({
            id: String(s._id),
            name: s.scholarshipName,
            subtitle: [s.provider?.name, s.country && localizeCountry(s.country, locale)].filter(Boolean).join(' · '),
        }));
    }, [locale]);

    const length = letter.trim().length;
    // Come back from signing in to the same scholarship.
    const returnTo = encodeURIComponent(scholarship ? `/letter?scholarship=${encodeURIComponent(scholarship.id)}` : '/letter');
    const ready = length >= LETTER_MIN_CHARS && length <= LETTER_MAX_CHARS;

    const submit = async () => {
        if (!ready || loading) return;
        setLoading(true);
        setError(null);
        setNeedsAccount(false);
        try {
            const res = await fetch('/api/ai/letter', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ letter, scholarshipId: scholarship?.id }),
            });
            const left = res.headers.get('X-Guest-Remaining') ?? res.headers.get('X-RateLimit-Daily-Remaining');
            if (left !== null && Number.isFinite(Number(left))) setRemaining(Number(left));
            const data = await res.json().catch(() => ({}));
            if (res.status === 401) setNeedsAccount(true);
            else if (!res.ok || !data.review) setError(apiMessage(t, data.message, m.failed));
            else setReview(data.review);
        } catch {
            setError(m.failed);
        } finally {
            setLoading(false);
            // On phones the result is below the form.
            requestAnimationFrame(() => resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }));
        }
    };

    return (
        <div className="min-h-screen bg-[#f7f9fc] px-4 pb-16 pt-5 font-body sm:px-6 md:px-10 md:pt-8">
            <div className="mx-auto max-w-6xl">
                <h1 className="font-display text-2xl font-bold tracking-tight text-ink md:text-4xl">{m.title}</h1>
                <p className="mt-1.5 max-w-3xl text-sm text-slate-500 md:text-base">{m.lead}</p>

                <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2 lg:items-start">
                    <form onSubmit={(e) => { e.preventDefault(); submit(); }} className={card}>
                        <SearchPicker
                            label={m.scholarshipLabel}
                            placeholder={m.scholarshipPlaceholder}
                            tone="violet"
                            search={search}
                            favorites={[]}
                            selected={scholarship}
                            onSelect={setScholarship}
                            onClear={() => setScholarship(null)}
                        />

                        <label htmlFor="letter-text" className="mb-2 mt-5 block text-sm font-semibold text-ink">{m.letterLabel}</label>
                        <textarea
                            id="letter-text"
                            value={letter}
                            onChange={(e) => setLetter(e.target.value)}
                            aria-describedby="letter-length"
                            placeholder={m.letterPlaceholder}
                            className="min-h-[320px] w-full resize-y rounded-xl border border-slate-200 bg-white p-4 text-base leading-relaxed text-ink placeholder:text-slate-400 focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand/10 sm:text-sm"
                        />
                        <p id="letter-length" className={`mt-1.5 text-xs ${length > LETTER_MAX_CHARS ? 'font-semibold text-rose-600' : 'text-slate-500'}`}>
                            {length > LETTER_MAX_CHARS
                                ? m.tooLong(formatNumber(locale, length - LETTER_MAX_CHARS))
                                : length < LETTER_MIN_CHARS
                                    ? m.tooShort(formatNumber(locale, LETTER_MIN_CHARS - length))
                                    : m.length(formatNumber(locale, length), formatNumber(locale, LETTER_MAX_CHARS))}
                        </p>

                        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
                            <button type="submit" disabled={!ready || loading} className={`${buttonClass.primary} disabled:cursor-not-allowed disabled:bg-slate-300 disabled:shadow-none`}>
                                {loading ? <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" /> : <Sparkles aria-hidden="true" className="h-4 w-4" />}
                                {loading ? m.checking : review ? m.checkAgain : m.check}
                            </button>
                            {remaining !== null
                                ? <span className="text-xs text-slate-500">{m.remaining(remaining)}</span>
                                : guest && <span className="text-xs text-slate-500">{m.guestHint}</span>}
                        </div>

                        <p className="mt-4 flex items-start gap-1.5 text-xs leading-relaxed text-slate-500">
                            <Info aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                            <span>{m.privacy} <Link href="/privacy" className="font-semibold text-brand hover:underline">{m.privacyLink}</Link></span>
                        </p>
                    </form>

                    <div ref={resultRef} aria-live="polite" className="scroll-mt-6 space-y-5">
                        {error && (
                            <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                                <AlertTriangle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" /> {error}
                            </div>
                        )}
                        {needsAccount && (
                            <div className="rounded-3xl border border-blue-200 bg-blue-50 p-5 sm:p-6">
                                <p className="text-sm leading-relaxed text-ink">{m.needsAccount}</p>
                                <div className="mt-4 flex flex-wrap gap-3">
                                    <Link href={`/login?mode=register&from=${returnTo}`} className={buttonClass.primary}>{m.createAccount} <ArrowRight aria-hidden="true" className="h-4 w-4" /></Link>
                                    <Link href={`/login?from=${returnTo}`} className={buttonClass.secondary}>{m.signIn}</Link>
                                </div>
                            </div>
                        )}
                        {loading && !review ? (
                            <div className={card}>
                                <span className="sr-only">{m.checking}</span>
                                {['w-28', 'w-full', 'w-5/6', 'w-full', 'w-2/3'].map((w, i) => <div key={i} className={`mb-3 h-5 animate-pulse rounded-lg bg-slate-100 ${w}`} />)}
                            </div>
                        ) : review ? (
                            <div className={loading ? 'opacity-50 transition-opacity' : ''}><Review review={review} /></div>
                        ) : !needsAccount && !error && (
                            <section className={card}>
                                <h2 className="flex items-center gap-2 font-display text-lg font-bold text-ink">
                                    <PenLine aria-hidden="true" className="h-5 w-5 text-violet-600" /> {m.whatTitle}
                                </h2>
                                <ul className="mt-3 space-y-2.5 text-sm leading-relaxed text-slate-600">
                                    {m.what.map((line) => (
                                        <li key={line} className="flex gap-2.5">
                                            <CheckCircle2 aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-violet-500" /> {line}
                                        </li>
                                    ))}
                                </ul>
                            </section>
                        )}
                        {review && <p className="px-1 text-xs text-slate-500">{m.disclaimer}</p>}
                    </div>
                </div>
            </div>
        </div>
    );
}
