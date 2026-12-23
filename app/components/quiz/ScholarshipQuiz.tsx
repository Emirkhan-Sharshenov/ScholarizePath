'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, CalendarDays, Info, Loader2, RotateCcw, Share2 } from 'lucide-react';
import { buttonClass, Chip, useIsClient, useStudentProfile } from '@/components/common/detailUi';
import { flagFor } from '@/components/profile/countryList';
import { useI18n } from '@/i18n/I18nProvider';
import { localizeCountry } from '@/i18n/countries';
import { formatDate, intlLocale } from '@/i18n/format';
import { getDeadlineInfo } from '@/lib/scholarshipDisplay';
import {
    matchScholarships, QUIZ_FIELDS, QUIZ_LEVELS, QUIZ_MAX_AGE, QUIZ_MIN_AGE,
    type QuizAnswers, type QuizMatch, type QuizScholarship,
} from '@/lib/scholarshipQuiz';
import { CITIZENSHIPS } from './citizenships';
import { drawShareCard, shareOrDownload } from './shareCard';

const STEPS = ['level', 'citizenship', 'field', 'age', 'funding'] as const;
const FIRST_SHOWN = 8;
const card = 'rounded-3xl border border-slate-200/80 bg-white shadow-[0_4px_12px_rgba(10,26,63,0.04)]';

// Kept for this tab only, so opening a scholarship or signing in and coming back shows the result again.
const STORAGE_KEY = 'quiz-answers';

function readAnswers(): QuizAnswers | null {
    try {
        const a = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? 'null') as QuizAnswers | null;
        const valid = a
            && QUIZ_LEVELS.includes(a.level)
            && CITIZENSHIPS.some((c) => c.name === a.citizenship)
            && (a.field === null || QUIZ_FIELDS.includes(a.field))
            && isValidAge(a.age)
            && typeof a.fullOnly === 'boolean';
        return valid ? a : null;
    } catch {
        return null;
    }
}

function saveAnswers(a: QuizAnswers | null) {
    try {
        if (a) sessionStorage.setItem(STORAGE_KEY, JSON.stringify(a));
        else sessionStorage.removeItem(STORAGE_KEY);
    } catch {
        // Storage blocked: the result just won't be there after leaving the page.
    }
}

const isValidAge = (n: unknown): n is number => Number.isInteger(n) && (n as number) >= QUIZ_MIN_AGE && (n as number) <= QUIZ_MAX_AGE;

export default function ScholarshipQuiz({ scholarships }: { scholarships: QuizScholarship[] | null }) {
    const { t } = useI18n();
    const m = t.quiz;
    // Saved answers are in sessionStorage, which the server can't read: remount with them on the client.
    const isClient = useIsClient();
    return (
        <div className="min-h-screen bg-[#f7f9fc] px-4 pb-16 pt-5 font-body sm:px-6 md:px-10 md:pt-8">
            <div className="mx-auto max-w-2xl">
                {scholarships
                    ? <Quiz key={isClient ? 'client' : 'server'} scholarships={scholarships} saved={isClient ? readAnswers() : null} />
                    : (
                        <div className={`${card} p-6`}>
                            <h1 className="font-display text-2xl font-bold text-ink">{m.title}</h1>
                            <p className="mt-2 text-sm text-slate-600">{m.loadError}</p>
                            <Link href="/scholarships" className={`${buttonClass.primary} mt-5`}>{m.browse}</Link>
                        </div>
                    )}
            </div>
        </div>
    );
}

function Quiz({ scholarships, saved }: { scholarships: QuizScholarship[]; saved: QuizAnswers | null }) {
    const [draft, setDraft] = useState<Partial<QuizAnswers>>(saved ?? {});
    const [result, setResult] = useState<QuizAnswers | null>(saved);
    const [step, setStep] = useState(0);

    if (result) {
        return (
            <Results
                scholarships={scholarships}
                answers={result}
                onChange={() => { setResult(null); setStep(0); }}
                onRestart={() => { saveAnswers(null); setDraft({}); setResult(null); setStep(0); }}
            />
        );
    }
    return (
        <Questions
            step={step}
            draft={draft}
            onBack={() => setStep(step - 1)}
            onAnswer={(part) => {
                const next = { ...draft, ...part };
                setDraft(next);
                if (step < STEPS.length - 1) return setStep(step + 1);
                const answers = next as QuizAnswers;
                saveAnswers(answers);
                setResult(answers);
                window.scrollTo(0, 0);
            }}
        />
    );
}

function Option({ selected, onClick, hint, children }: { selected: boolean; onClick: () => void; hint?: string; children: React.ReactNode }) {
    return (
        <button
            type="button"
            aria-pressed={selected}
            onClick={onClick}
            className={`min-h-14 rounded-2xl border px-4 py-3 text-left transition active:scale-[0.99] ${selected ? 'border-brand bg-blue-50 text-brand' : 'border-slate-200 bg-white text-ink hover:border-blue-300 hover:bg-blue-50/40'}`}
        >
            <span className="block text-[15px] font-semibold">{children}</span>
            {hint && <span className="mt-0.5 block text-sm text-slate-500">{hint}</span>}
        </button>
    );
}

function Questions({ step, draft, onAnswer, onBack }: {
    step: number;
    draft: Partial<QuizAnswers>;
    onAnswer: (part: Partial<QuizAnswers>) => void;
    onBack: () => void;
}) {
    const { t, locale } = useI18n();
    const m = t.quiz;
    const name = STEPS[step];
    const headingRef = useRef<HTMLHeadingElement>(null);
    const firstRender = useRef(true);
    const [age, setAge] = useState(draft.age ? String(draft.age) : '');
    const [ageError, setAgeError] = useState(false);
    const [country, setCountry] = useState(draft.citizenship ?? '');

    // Moves keyboard and screen-reader users to the new question.
    useEffect(() => {
        if (firstRender.current) firstRender.current = false;
        else headingRef.current?.focus();
    }, [step]);

    const countries = useMemo(
        () => CITIZENSHIPS
            .map((c) => ({ ...c, label: localizeCountry(c.name, locale) }))
            .sort((a, b) => a.label.localeCompare(b.label, intlLocale(locale))),
        [locale],
    );

    const submitAge = () => {
        if (isValidAge(Number(age))) onAnswer({ age: Number(age) });
        else setAgeError(true);
    };

    return (
        <>
            <h1 className="font-display text-2xl font-bold tracking-tight text-ink md:text-4xl">{m.title}</h1>
            <p className="mt-1.5 text-sm text-slate-500 md:text-base">{m.lead}</p>

            <section className={`${card} mt-6 p-5 sm:p-7`}>
                <p className="text-sm font-semibold text-slate-500">{m.progress(step + 1, STEPS.length)}</p>
                <div aria-hidden="true" className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full rounded-full bg-brand transition-[width] duration-300" style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} />
                </div>
                <h2 ref={headingRef} tabIndex={-1} className="mt-5 font-display text-xl font-bold text-ink outline-none sm:text-2xl">{m.questions[name]}</h2>

                {name === 'level' && (
                    <div className="mt-4 grid gap-3">
                        {QUIZ_LEVELS.map((l) => <Option key={l} selected={draft.level === l} onClick={() => onAnswer({ level: l })}>{t.scholarships.studyLevels[l]}</Option>)}
                    </div>
                )}

                {name === 'citizenship' && (
                    <form className="mt-4" onSubmit={(e) => { e.preventDefault(); if (country) onAnswer({ citizenship: country }); }}>
                        <select
                            value={country}
                            onChange={(e) => setCountry(e.target.value)}
                            aria-label={m.questions.citizenship}
                            className="h-14 w-full rounded-2xl border border-slate-200 bg-white px-4 text-base text-ink focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand/10"
                        >
                            <option value="" disabled>{m.chooseCountry}</option>
                            {countries.map((c) => <option key={c.name} value={c.name}>{c.flag} {c.label}</option>)}
                        </select>
                        <p className="mt-2 text-sm text-slate-500">{m.citizenshipHint}</p>
                        <button type="submit" disabled={!country} className={`${buttonClass.primary} mt-5 w-full disabled:cursor-not-allowed disabled:bg-slate-300 sm:w-auto`}>
                            {m.next} <ArrowRight aria-hidden="true" className="h-4 w-4" />
                        </button>
                    </form>
                )}

                {name === 'field' && (
                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                        {QUIZ_FIELDS.map((f) => <Option key={f} selected={draft.field === f} onClick={() => onAnswer({ field: f })}>{m.fields[f]}</Option>)}
                        <Option selected={draft.field === null} onClick={() => onAnswer({ field: null })}>{m.undecided}</Option>
                    </div>
                )}

                {name === 'age' && (
                    <form className="mt-4" noValidate onSubmit={(e) => { e.preventDefault(); submitAge(); }}>
                        <input
                            inputMode="numeric"
                            autoComplete="off"
                            maxLength={2}
                            value={age}
                            onChange={(e) => { setAge(e.target.value.replace(/\D/g, '')); setAgeError(false); }}
                            aria-label={m.ageLabel}
                            aria-invalid={ageError}
                            aria-describedby="quiz-age-hint"
                            className={`h-14 w-32 rounded-2xl border bg-white px-4 text-xl font-semibold text-ink focus:outline-none focus:ring-4 ${ageError ? 'border-rose-400 focus:ring-rose-100' : 'border-slate-200 focus:border-brand focus:ring-brand/10'}`}
                        />
                        <p id="quiz-age-hint" role={ageError ? 'alert' : undefined} className={`mt-2 text-sm ${ageError ? 'font-semibold text-rose-600' : 'text-slate-500'}`}>
                            {ageError ? m.ageError(QUIZ_MIN_AGE, QUIZ_MAX_AGE) : m.ageHint}
                        </p>
                        <button type="submit" disabled={!age} className={`${buttonClass.primary} mt-5 w-full disabled:cursor-not-allowed disabled:bg-slate-300 sm:w-auto`}>
                            {m.next} <ArrowRight aria-hidden="true" className="h-4 w-4" />
                        </button>
                    </form>
                )}

                {name === 'funding' && (
                    <div className="mt-4 grid gap-3">
                        <Option selected={draft.fullOnly === true} hint={m.fullOnlyHint} onClick={() => onAnswer({ fullOnly: true })}>{m.fullOnly}</Option>
                        <Option selected={draft.fullOnly === false} hint={m.anyFundingHint} onClick={() => onAnswer({ fullOnly: false })}>{m.anyFunding}</Option>
                    </div>
                )}

                {step > 0 && (
                    <button type="button" onClick={onBack} className="mt-5 inline-flex h-11 items-center gap-1.5 text-sm font-semibold text-slate-600 hover:text-ink">
                        <ArrowLeft aria-hidden="true" className="h-4 w-4" /> {m.back}
                    </button>
                )}
            </section>
        </>
    );
}

interface Row extends QuizMatch { deadline: ReturnType<typeof getDeadlineInfo> }

/** Upcoming deadlines first (soonest on top), then unknown ones, then those that have passed. */
function byDeadline(a: Row, b: Row): number {
    const group = (r: Row) => (r.deadline.passed ? 2 : r.deadline.date ? 0 : 1);
    return group(a) - group(b) || (a.deadline.date ?? '').localeCompare(b.deadline.date ?? '') || a.scholarship.name.localeCompare(b.scholarship.name);
}

function ResultList({ rows }: { rows: Row[] }) {
    const { t, locale } = useI18n();
    const m = t.quiz;
    const [all, setAll] = useState(false);
    const shown = all ? rows : rows.slice(0, FIRST_SHOWN);

    return (
        <>
            <ul className={`${card} mt-4 divide-y divide-slate-100 overflow-hidden`}>
                {shown.map(({ scholarship: s, toCheck, deadline }) => {
                    const original = { citizenship: s.nationality, field: s.fieldText, age: s.ageText ?? (s.ageMax ? String(s.ageMax) : null), funding: null };
                    return (
                        <li key={s.id}>
                            <Link href={`/scholarships/${encodeURIComponent(s.id)}`} className="group flex items-start gap-3 p-4 transition-colors hover:bg-slate-50 sm:p-5">
                                <div className="min-w-0 flex-1">
                                    <p className="font-semibold leading-snug text-ink group-hover:text-brand">{s.name}</p>
                                    <p className="mt-1 text-sm text-slate-500"><span aria-hidden="true">{flagFor(s.country)}</span> {[localizeCountry(s.country, locale), s.provider].filter(Boolean).join(' · ')}</p>
                                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5">
                                        {s.funding && <Chip className={s.funding === 'full' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}>{s.funding === 'full' ? m.full : m.partial}</Chip>}
                                        <span className={`inline-flex items-center gap-1.5 text-xs ${deadline.date && !deadline.passed ? 'font-semibold text-ink' : 'text-slate-500'}`}>
                                            <CalendarDays aria-hidden="true" className="h-3.5 w-3.5" />
                                            {deadline.passed ? m.deadlinePassed : deadline.date ? m.deadline(formatDate(locale, deadline.date, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })) : m.deadlineUnknown}
                                        </span>
                                    </div>
                                    {toCheck.length > 0 && (
                                        <ul className="mt-3 space-y-1 text-sm text-slate-600">
                                            {toCheck.map((c) => <li key={c}><span className="font-semibold text-amber-700">{m.criteria[c]}:</span> {original[c] ?? m.notStated}</li>)}
                                        </ul>
                                    )}
                                </div>
                                <ArrowRight aria-hidden="true" className="mt-1 h-4 w-4 shrink-0 text-slate-300 group-hover:text-brand" />
                            </Link>
                        </li>
                    );
                })}
            </ul>
            {rows.length > shown.length && (
                <button type="button" onClick={() => setAll(true)} className={`${buttonClass.secondary} mt-3 w-full`}>{m.showAll(rows.length)}</button>
            )}
        </>
    );
}

function Results({ scholarships, answers, onChange, onRestart }: {
    scholarships: QuizScholarship[];
    answers: QuizAnswers;
    onChange: () => void;
    onRestart: () => void;
}) {
    const { t } = useI18n();
    const m = t.quiz;
    const guest = useStudentProfile().status === 'guest';
    const headingRef = useRef<HTMLHeadingElement>(null);
    const [sharing, setSharing] = useState(false);
    const [shareError, setShareError] = useState(false);

    const { fits, maybe } = useMemo(() => {
        const rows: Row[] = matchScholarships(scholarships, answers).map((r) => ({ ...r, deadline: getDeadlineInfo(r.scholarship.deadlines) }));
        return {
            fits: rows.filter((r) => r.toCheck.length === 0).sort(byDeadline),
            // The fewer open questions, the likelier the fit.
            maybe: rows.filter((r) => r.toCheck.length > 0).sort((a, b) => a.toCheck.length - b.toCheck.length || byDeadline(a, b)),
        };
    }, [scholarships, answers]);
    const open = fits.filter((r) => r.deadline.date && !r.deadline.passed).length;

    useEffect(() => { headingRef.current?.focus({ preventScroll: true }); }, []);

    const share = async () => {
        setSharing(true);
        setShareError(false);
        try {
            const names = fits.slice(0, 3).map((r) => r.scholarship.name);
            const blob = await drawShareCard({
                top: m.cardTop,
                count: fits.length,
                fits: m.cardFits(fits.length),
                names,
                more: fits.length > names.length ? m.cardMore(fits.length - names.length) : null,
                cta: m.cardCta,
                fontFamily: headingRef.current ? getComputedStyle(headingRef.current).fontFamily : 'sans-serif',
            });
            await shareOrDownload(blob, m.shareText);
        } catch (err) {
            console.error('[quiz] Sharing failed:', err);
            setShareError(true);
        } finally {
            setSharing(false);
        }
    };

    return (
        <>
            <h1 ref={headingRef} tabIndex={-1} className="font-display text-3xl font-bold tracking-tight text-ink outline-none md:text-4xl">{m.fitCount(fits.length)}</h1>
            <p className="mt-2 text-base text-slate-600">
                {fits.length > 0 ? m.openCount(open) : maybe.length > 0 ? m.noFit : m.nothing}
            </p>

            <div className="mt-5 flex flex-wrap gap-3">
                {fits.length > 0 && (
                    <button type="button" onClick={share} disabled={sharing} className={buttonClass.primary}>
                        {sharing ? <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" /> : <Share2 aria-hidden="true" className="h-4 w-4" />} {m.share}
                    </button>
                )}
                <button type="button" onClick={onChange} className={buttonClass.secondary}>{m.change}</button>
                <button type="button" onClick={onRestart} className="inline-flex h-11 items-center gap-1.5 px-2 text-sm font-semibold text-slate-600 hover:text-ink">
                    <RotateCcw aria-hidden="true" className="h-4 w-4" /> {m.restart}
                </button>
            </div>
            {shareError && <p role="alert" className="mt-2 text-sm font-semibold text-rose-600">{m.shareError}</p>}

            {fits.length > 0 && <ResultList rows={fits} />}

            <p className="mt-4 flex items-start gap-2 text-sm leading-relaxed text-slate-500">
                <Info aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" /> {m.basis}
            </p>

            {guest && fits.length > 0 && (
                <section className="mt-6 rounded-3xl border border-blue-200 bg-blue-50 p-5 sm:p-6">
                    <h2 className="font-display text-lg font-bold text-ink">{m.accountTitle}</h2>
                    <p className="mt-1 text-sm leading-relaxed text-slate-600">{m.accountText}</p>
                    <Link href="/login?mode=register&from=/quiz" className={`${buttonClass.primary} mt-4`}>{m.createAccount} <ArrowRight aria-hidden="true" className="h-4 w-4" /></Link>
                </section>
            )}

            {maybe.length > 0 && (
                <section className="mt-10">
                    <h2 className="font-display text-xl font-bold text-ink">{m.toCheckTitle(maybe.length)}</h2>
                    <p className="mt-1 text-sm text-slate-500">{m.toCheckLead}</p>
                    <ResultList rows={maybe} />
                </section>
            )}
        </>
    );
}
