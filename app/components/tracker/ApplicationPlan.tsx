'use client';

import { CalendarPlus, CalendarRange, CheckCircle2, FileCheck2, Flag, Send, type LucideIcon } from 'lucide-react';
import { buttonClass, TONES } from '@/components/common/detailUi';
import { buildPlan, planToIcs, todayUtc, type PlanStep, type StepKind } from '@/lib/applicationPlan';
import { useI18n } from '@/i18n/I18nProvider';
import { formatDate } from '@/i18n/format';
import { daysUntil, type TrackedApplication } from './trackerConstants';

const KIND_STYLE: Record<StepKind, { icon: LucideIcon; dot: string }> = {
    documents: { icon: FileCheck2, dot: 'bg-violet-50 text-violet-600' },
    submit: { icon: Send, dot: 'bg-blue-50 text-brand' },
    deadline: { icon: Flag, dot: 'bg-rose-50 text-rose-600' },
};

function StepRow({ step, onOpen }: { step: PlanStep; onOpen: (app: TrackedApplication) => void }) {
    const { t, locale } = useI18n();
    const m = t.plan;
    const days = daysUntil(step.date) ?? 0;
    const { icon: Icon, dot } = KIND_STYLE[step.kind];
    const day = new Date(`${step.date}T00:00:00Z`);

    let when: { label: string; className: string };
    if (step.done) when = { label: '', className: '' };
    else if (days < 0) when = step.kind === 'deadline' ? { label: m.missedDeadline, className: 'bg-rose-50 text-rose-600' } : { label: m.late, className: 'bg-amber-50 text-amber-700' };
    else if (days === 0) when = { label: m.today, className: 'bg-red-50 text-red-600' };
    else when = { label: m.inDays(days), className: days <= 7 ? 'bg-red-50 text-red-600' : 'bg-slate-100 text-slate-600' };

    return (
        <li className="flex gap-3 py-3 first:pt-0 last:pb-0 sm:gap-4">
            <div className="w-12 shrink-0 text-center">
                <p className="font-display text-xl font-bold leading-none text-ink">{day.getUTCDate()}</p>
                <p className="mt-1 text-xs uppercase text-slate-400">{formatDate(locale, day, { weekday: 'short', timeZone: 'UTC' })}</p>
            </div>
            <span className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${step.done ? 'bg-emerald-50 text-emerald-600' : dot}`}>
                {step.done ? <CheckCircle2 aria-hidden="true" className="h-4 w-4" /> : <Icon aria-hidden="true" className="h-4 w-4" />}
            </span>
            <div className="min-w-0 flex-1">
                <p className={`text-sm font-semibold ${step.done ? 'text-slate-400 line-through' : 'text-ink'}`}>{m.step[step.kind]}</p>
                <button
                    type="button"
                    onClick={() => onOpen(step.application)}
                    aria-label={m.open(step.application.itemName)}
                    className="mt-0.5 max-w-full truncate text-left text-sm text-brand hover:underline"
                >
                    {step.application.itemName}
                </button>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {when.label && <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${when.className}`}>{when.label}</span>}
                    {step.kind === 'documents' && (
                        step.documents
                            ? <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${step.done ? 'bg-emerald-50 text-emerald-700' : 'bg-violet-50 text-violet-700'}`}>{m.docsProgress(step.documents.done, step.documents.total)}</span>
                            : <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs text-slate-500">{m.noChecklist}</span>
                    )}
                </div>
            </div>
        </li>
    );
}

function Group({ title, tone, children }: { title: string; tone?: 'danger'; children: React.ReactNode }) {
    return (
        <section className="rounded-3xl border border-slate-200/80 bg-white p-4 shadow-[0_2px_8px_rgba(10,26,63,0.03)] sm:p-5">
            <h3 className={`mb-3 text-xs font-semibold uppercase tracking-wider ${tone === 'danger' ? 'text-rose-600' : 'text-slate-500'}`}>{title}</h3>
            <ul className="divide-y divide-slate-100">{children}</ul>
        </section>
    );
}

/** The tracker's applications as one dated plan, with a calendar export. */
export default function ApplicationPlan({ applications, onOpen }: { applications: TrackedApplication[]; onOpen: (app: TrackedApplication) => void }) {
    const { t, locale } = useI18n();
    const m = t.plan;
    const { steps, undated, sentCount } = buildPlan(applications);
    const today = todayUtc();

    // Missed steps first; finished steps in the past no longer need attention.
    const overdue = steps.filter((s) => !s.done && s.date < today);
    const upcoming = steps.filter((s) => s.date >= today);
    const months = new Map<string, PlanStep[]>();
    for (const s of upcoming) months.set(s.date.slice(0, 7), [...(months.get(s.date.slice(0, 7)) ?? []), s]);

    const downloadIcs = () => {
        const ics = planToIcs(steps, (s) => m.stepFor(m.step[s.kind], s.application.itemName), m.calendarName);
        const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
        const a = document.createElement('a');
        a.href = url;
        a.download = 'scholarizepath-plan.ics';
        a.click();
        URL.revokeObjectURL(url);
    };

    const hasPlan = overdue.length > 0 || upcoming.length > 0;

    return (
        <div className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3 rounded-3xl border border-slate-200/80 bg-white p-4 sm:p-5">
                <div className="min-w-0 max-w-2xl">
                    <h2 className="font-display text-lg font-bold text-ink">{m.title}</h2>
                    <p className="mt-1 text-sm text-slate-500">{m.lead}</p>
                    {sentCount > 0 && <p className="mt-2 text-xs font-medium text-emerald-700">{m.sent(sentCount)}</p>}
                </div>
                {steps.some((s) => !s.done && s.date >= today) && (
                    <button type="button" onClick={downloadIcs} title={m.exportTitle} className={buttonClass.secondary}>
                        <CalendarPlus aria-hidden="true" className="h-4 w-4" /> {m.exportIcs}
                    </button>
                )}
            </div>

            {!hasPlan && undated.length === 0 && (
                <div className="flex flex-col items-center rounded-3xl border border-slate-200/80 bg-white px-6 py-14 text-center">
                    <span className={`flex h-14 w-14 items-center justify-center rounded-2xl ${TONES.blue}`}><CalendarRange aria-hidden="true" className="h-6 w-6" /></span>
                    <h3 className="mt-4 font-display text-lg font-bold text-ink">{m.emptyTitle}</h3>
                    <p className="mt-1 max-w-sm text-sm text-slate-500">{m.emptyText}</p>
                </div>
            )}

            {overdue.length > 0 && (
                <Group title={m.overdue} tone="danger">
                    {overdue.map((s) => <StepRow key={s.id} step={s} onOpen={onOpen} />)}
                </Group>
            )}

            {[...months.entries()].map(([month, items]) => (
                // Month and year formatted apart: Russian "month + year" adds "г." ("декабрь 2026 г.").
                <Group key={month} title={`${formatDate(locale, `${month}-01T00:00:00Z`, { month: 'long', timeZone: 'UTC' })} ${month.slice(0, 4)}`}>
                    {items.map((s) => <StepRow key={s.id} step={s} onOpen={onOpen} />)}
                </Group>
            ))}

            {undated.length > 0 && (
                <section className="rounded-3xl border border-dashed border-slate-300 bg-white/60 p-4 sm:p-5">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">{m.undatedTitle}</h3>
                    <p className="mt-1 text-sm text-slate-500">{m.undatedText}</p>
                    <ul className="mt-3 space-y-2">
                        {undated.map((app) => (
                            <li key={app._id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white px-3 py-2.5">
                                <span className="min-w-0 truncate text-sm font-medium text-ink">{app.itemName}</span>
                                <button type="button" onClick={() => onOpen(app)} className="text-sm font-semibold text-brand hover:underline">{m.addDeadline}</button>
                            </li>
                        ))}
                    </ul>
                </section>
            )}
        </div>
    );
}
