// Visa and work rules for international students, by study destination.
//
// Hand-written and checked against official pages (listed in `sources`) in
// November 2026. These rules change: keep `checked` honest, re-check before
// editing, and leave out anything the official pages don't confirm. Where
// official guidance is vague or varies by city or university, the text says
// so and points to the source instead of quoting a number.
//
// Costs, universities and scholarships on the guide pages come from the
// database, not from here.

export interface LocalizedText {
    en: string;
    ru: string;
}

export interface CountryGuide {
    /** URL segment: /countries/<slug>. */
    slug: string;
    /** The country name exactly as the universities and scholarships collections store it. */
    country: string;
    visa: LocalizedText;
    workDuringStudies: LocalizedText;
    /** A route to stay and work after graduating; null when there isn't a dedicated one. */
    afterGraduation: LocalizedText | null;
    sources: { label: string; url: string }[];
    /** "YYYY-MM": when the facts above were last checked against the sources. */
    checked: string;
}

export const COUNTRY_GUIDES: CountryGuide[] = [
    {
        slug: 'germany',
        country: 'Germany',
        visa: {
            en: 'National visa for study (type D), then a residence permit for study from the local immigration office.',
            ru: 'Национальная учебная виза (тип D), затем вид на жительство для учёбы в местном ведомстве по делам иностранцев.',
        },
        workDuringStudies: {
            en: '140 full or 280 half days a year, or up to 20 hours a week during the semester. Compulsory internships don’t count.',
            ru: '140 полных или 280 половинных рабочих дней в год либо до 20 часов в неделю во время семестра. Обязательная практика не считается.',
        },
        afterGraduation: {
            en: 'A residence permit of up to 18 months to look for a job that matches your degree.',
            ru: 'Вид на жительство до 18 месяцев для поиска работы по специальности.',
        },
        sources: [
            { label: 'Make it in Germany: study and work', url: 'https://www.make-it-in-germany.com/en/study-vocational-training/studies-in-germany/work' },
            { label: 'DAAD: side jobs', url: 'https://www.daad.de/en/study-and-research-in-germany/first-steps-germany/side-jobs/' },
        ],
        checked: '2026-11',
    },
    {
        slug: 'united-kingdom',
        country: 'United Kingdom',
        visa: { en: 'Student visa.', ru: 'Студенческая виза (Student visa).' },
        workDuringStudies: {
            en: 'At degree level, up to 20 hours a week in term time and full-time in official vacations.',
            ru: 'На бакалавриате и выше до 20 часов в неделю во время учёбы и полный день на официальных каникулах.',
        },
        afterGraduation: {
            en: 'Graduate visa: 2 years if you apply by 31 December 2026, 18 months from 1 January 2027; 3 years after a PhD.',
            ru: 'Graduate visa: 2 года при подаче до 31 декабря 2026 года, 18 месяцев с 1 января 2027 года, 3 года после PhD.',
        },
        sources: [
            { label: 'GOV.UK: Student visa', url: 'https://www.gov.uk/student-visa' },
            { label: 'GOV.UK: Graduate visa', url: 'https://www.gov.uk/graduate-visa' },
        ],
        checked: '2026-11',
    },
    {
        slug: 'united-states',
        country: 'United States',
        visa: { en: 'F-1 student visa, with a Form I-20 from your university.', ru: 'Студенческая виза F-1 с формой I-20 от университета.' },
        workDuringStudies: {
            en: 'On campus, up to 20 hours a week during term and full-time in breaks. Off-campus work only through CPT or OPT.',
            ru: 'На кампусе до 20 часов в неделю во время учёбы и полный день на каникулах. Вне кампуса только по программам CPT или OPT.',
        },
        afterGraduation: {
            en: 'OPT: 12 months of work in your field. STEM graduates can extend it by 24 months.',
            ru: 'OPT: 12 месяцев работы по специальности. Выпускники STEM могут продлить ещё на 24 месяца.',
        },
        sources: [
            { label: 'Study in the States (DHS)', url: 'https://studyinthestates.dhs.gov/' },
            { label: 'USCIS: OPT for F-1 students', url: 'https://www.uscis.gov/working-in-the-united-states/students-and-exchange-visitors/optional-practical-training-opt-for-f-1-students' },
        ],
        checked: '2026-11',
    },
    {
        slug: 'canada',
        country: 'Canada',
        visa: { en: 'Study permit.', ru: 'Разрешение на учёбу (study permit).' },
        workDuringStudies: {
            en: 'Off campus, up to 24 hours a week while classes are in session and unlimited hours in scheduled breaks.',
            ru: 'Вне кампуса до 24 часов в неделю во время занятий, на каникулах без ограничений.',
        },
        afterGraduation: {
            en: 'Post-graduation work permit (PGWP) of up to 3 years. Master’s graduates can get 3 years even after a programme shorter than 2 years.',
            ru: 'Разрешение на работу после выпуска (PGWP) до 3 лет. Выпускники магистратуры могут получить 3 года, даже если программа была короче двух лет.',
        },
        sources: [
            { label: 'IRCC: work off campus', url: 'https://www.canada.ca/en/immigration-refugees-citizenship/services/study-canada/work/work-off-campus.html' },
            { label: 'IRCC: post-graduation work permit', url: 'https://www.canada.ca/en/immigration-refugees-citizenship/services/study-canada/work/after-graduation/about.html' },
        ],
        checked: '2026-11',
    },
    {
        slug: 'australia',
        country: 'Australia',
        visa: { en: 'Student visa (subclass 500).', ru: 'Студенческая виза (subclass 500).' },
        workDuringStudies: {
            en: 'Up to 48 hours a fortnight during study periods, unlimited in scheduled breaks. No limit for research master’s and PhD students.',
            ru: 'До 48 часов за две недели во время учёбы, на каникулах без ограничений. Для исследовательской магистратуры и PhD ограничений нет.',
        },
        afterGraduation: {
            en: 'Temporary Graduate visa (subclass 485) with unrestricted work rights. How long it lasts depends on your degree.',
            ru: 'Temporary Graduate visa (subclass 485) с правом работать без ограничений. Срок зависит от степени.',
        },
        sources: [
            { label: 'Home Affairs: Student visa (500)', url: 'https://immi.homeaffairs.gov.au/visas/getting-a-visa/visa-listing/student-500' },
            { label: 'Study Australia: Temporary Graduate visa (485)', url: 'https://www.studyaustralia.gov.au/en/plan-your-move/your-guide-to-visas/temporary-graduate-visa-subclass-485' },
        ],
        checked: '2026-11',
    },
    {
        slug: 'japan',
        country: 'Japan',
        visa: { en: '“Student” status of residence (ryūgaku).', ru: 'Статус проживания «студент» (рюгаку).' },
        workDuringStudies: {
            en: 'Only with a permit from immigration: up to 28 hours a week during term and up to 8 hours a day in long breaks.',
            ru: 'Только с разрешением иммиграционной службы: до 28 часов в неделю во время учёбы и до 8 часов в день на длинных каникулах.',
        },
        afterGraduation: null,
        sources: [{ label: 'Study in Japan (JASSO): part-time jobs', url: 'https://www.studyinjapan.go.jp/en/work-in-japan/part-time-jobs/index.html' }],
        checked: '2026-11',
    },
    {
        slug: 'south-korea',
        country: 'South Korea',
        visa: { en: 'D-2 student visa.', ru: 'Студенческая виза D-2.' },
        workDuringStudies: {
            en: 'Only with permission from immigration. The weekly limit depends on your Korean level (TOPIK), your year and the university, so ask the international office.',
            ru: 'Только с разрешением иммиграционной службы. Лимит часов зависит от уровня корейского (TOPIK), курса и университета, поэтому уточните его в международном отделе вуза.',
        },
        afterGraduation: {
            en: 'D-10 job-seeker visa to look for work after graduating.',
            ru: 'Виза D-10 для поиска работы после выпуска.',
        },
        sources: [
            { label: 'Study in Korea (NIIED)', url: 'https://www.studyinkorea.go.kr/' },
            { label: 'HiKorea (immigration)', url: 'https://www.hikorea.go.kr/' },
        ],
        checked: '2026-11',
    },
    {
        slug: 'france',
        country: 'France',
        visa: { en: 'Long-stay student visa (VLS-TS étudiant).', ru: 'Долгосрочная студенческая виза (VLS-TS étudiant).' },
        workDuringStudies: {
            en: 'Up to 964 hours a year without a separate work permit. Internships that are part of the degree don’t count.',
            ru: 'До 964 часов в год без отдельного разрешения на работу. Практика в рамках программы не считается.',
        },
        afterGraduation: {
            en: 'Master’s graduates can get a one-time residence permit to look for a job or start a business.',
            ru: 'Выпускники магистратуры могут один раз получить вид на жительство для поиска работы или открытия бизнеса.',
        },
        sources: [{ label: 'Service-Public.fr: can a non-European student work in France?', url: 'https://www.service-public.gouv.fr/particuliers/vosdroits/F2713?lang=en' }],
        checked: '2026-11',
    },
    {
        slug: 'netherlands',
        country: 'Netherlands',
        visa: { en: 'Residence permit for study: the university applies for it.', ru: 'Вид на жительство для учёбы: за него подаёт университет.' },
        workDuringStudies: {
            en: 'Either up to 16 hours a week or full-time in June, July and August, not both. The employer needs a work permit (TWV) for you.',
            ru: 'Либо до 16 часов в неделю, либо полный день в июне, июле и августе, но не то и другое. Работодателю нужно разрешение на работу (TWV).',
        },
        afterGraduation: {
            en: 'Orientation year (zoekjaar): a year to work without a work permit. Apply within 3 years of graduating.',
            ru: 'Год для ориентации (zoekjaar): год работы без разрешения на работу. Подать нужно в течение 3 лет после выпуска.',
        },
        sources: [
            { label: 'IND: international students', url: 'https://ind.nl/en/about-us/background-articles/international-students-and-the-ind' },
            { label: 'IND: orientation year', url: 'https://ind.nl/en/residence-permits/work/residence-permit-for-orientation-year' },
        ],
        checked: '2026-11',
    },
    {
        slug: 'italy',
        country: 'Italy',
        visa: {
            en: 'National study visa (type D), then a residence permit for study (permesso di soggiorno).',
            ru: 'Национальная учебная виза (тип D), затем вид на жительство для учёбы (permesso di soggiorno).',
        },
        workDuringStudies: { en: 'Up to 20 hours a week, 1,040 hours a year.', ru: 'До 20 часов в неделю, не больше 1040 часов в год.' },
        afterGraduation: {
            en: 'A permit of up to 12 months to look for a job, which you then convert into a work permit.',
            ru: 'Разрешение до 12 месяцев на поиск работы, которое потом переводится в рабочее.',
        },
        sources: [{ label: 'EU Immigration Portal: student in Italy', url: 'https://home-affairs.ec.europa.eu/policies/migration-and-asylum/eu-immigration-portal/student-italy_en' }],
        checked: '2026-11',
    },
    {
        slug: 'turkey',
        country: 'Turkey',
        visa: {
            en: 'Student visa, then a student residence permit (öğrenci ikamet izni).',
            ru: 'Студенческая виза, затем студенческий вид на жительство (öğrenci ikamet izni).',
        },
        workDuringStudies: {
            en: 'The residence permit alone doesn’t let you work: you need a work permit. Bachelor’s students can usually apply only after the first year. Ask your university.',
            ru: 'Студенческий ВНЖ сам по себе не даёт права работать: нужно разрешение на работу. Бакалавры обычно могут подать на него только после первого курса. Уточните в своём вузе.',
        },
        afterGraduation: null,
        sources: [
            { label: 'Presidency of Migration Management', url: 'https://www.goc.gov.tr/' },
            { label: 'Study in Türkiye', url: 'https://www.studyinturkiye.gov.tr/' },
        ],
        checked: '2026-11',
    },
    {
        slug: 'china',
        country: 'China',
        visa: {
            en: 'X1 student visa, converted into a residence permit within 30 days of arrival.',
            ru: 'Студенческая виза X1, которую нужно в течение 30 дней после приезда заменить на вид на жительство.',
        },
        workDuringStudies: {
            en: 'Part-time work or internships off campus only with approval from the university and the employer, noted on your residence permit.',
            ru: 'Подработка или стажировка вне кампуса только с согласия университета и работодателя и с отметкой в виде на жительство.',
        },
        afterGraduation: null,
        sources: [{ label: 'Shanghai: study residence permits', url: 'https://english.shanghai.gov.cn/en-FAQs-StudyinShanghai/20250828/4aa4af7d361b4e39b0499362890c5b03.html' }],
        checked: '2026-11',
    },
];

export const guideBySlug = (slug: string) => COUNTRY_GUIDES.find((g) => g.slug === slug) ?? null;
export const guideByCountry = (country: string | null | undefined) => (country ? COUNTRY_GUIDES.find((g) => g.country === country) ?? null : null);
