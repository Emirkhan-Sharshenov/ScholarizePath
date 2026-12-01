'use client';

import Link from 'next/link';
import { Globe2 } from 'lucide-react';
import { guideByCountry } from '@/lib/countryGuides';
import { useI18n } from '@/i18n/I18nProvider';
import { localizeCountry } from '@/i18n/countries';

/** "Guide: studying in Germany" — only for countries that have a guide. */
export default function CountryGuideLink({ country, className = '' }: { country?: string | null; className?: string }) {
    const { t, locale } = useI18n();
    const guide = guideByCountry(country);
    if (!guide) return null;
    return (
        <Link href={`/countries/${guide.slug}`} className={`inline-flex items-center gap-1.5 text-sm font-semibold text-brand hover:underline ${className}`}>
            <Globe2 aria-hidden="true" className="h-4 w-4" /> {t.guides.guideLink(localizeCountry(guide.country, locale))}
        </Link>
    );
}
