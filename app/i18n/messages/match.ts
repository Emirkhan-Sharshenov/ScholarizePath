import { defineMessages } from '../define';

// How a list card sums up the student's profile against the requirements.
export default defineMessages({
    en: {
        fits: (met: number, total: number) => `Fits you · ${met} of ${total}`,
        fitsTitle: 'Your profile meets every requirement that can be checked automatically. Open it to see each one.',
        short: (what: string) => `Short on: ${what}`,
        shortTitle: 'Your profile is below what this one asks for. Open it to see the numbers.',
        fillProfile: 'Add your scores to compare',
        criteria: {
            level: 'study level',
            field: 'field',
            nationality: 'nationality',
            age: 'age',
            gpa: 'GPA',
            language: 'language',
            experience: 'experience',
            english: 'English',
            sat: 'SAT',
        },
        forMe: 'For my level',
        forMeTitle: (level: string) => `Show only what's open to ${level} applicants, from your profile`,
    },
    ru: {
        fits: (met: number, total: number) => `Подходит вам · ${met} из ${total}`,
        fitsTitle: 'Ваш профиль проходит по всем условиям, которые можно проверить автоматически. Откройте, чтобы увидеть каждое.',
        short: (what: string) => `Не хватает: ${what}`,
        shortTitle: 'Ваш профиль не дотягивает до требований. Откройте, чтобы увидеть цифры.',
        fillProfile: 'Добавьте баллы, чтобы сравнить',
        criteria: {
            level: 'уровень обучения',
            field: 'направление',
            nationality: 'гражданство',
            age: 'возраст',
            gpa: 'GPA',
            language: 'язык',
            experience: 'опыт работы',
            english: 'английский',
            sat: 'SAT',
        },
        forMe: 'Для моего уровня',
        forMeTitle: (level: string) => `Показать только то, что открыто для уровня «${level}» из вашего профиля`,
    },
});
