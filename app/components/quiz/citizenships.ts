import { COUNTRY_LIST, type CountryOption } from "@/components/profile/countryList";
import { countryCode } from "@/i18n/countries";

// The profile list leaves out countries we have no universities in. Here everyone
// has to find their own, or they can't get past the question.
const MORE_COUNTRIES = [
    "Antigua and Barbuda", "Barbados", "Cape Verde", "Central African Republic", "Chad", "Comoros", "Democratic Republic of the Congo",
    "Djibouti", "Dominica", "Equatorial Guinea", "Eritrea", "Eswatini", "Fiji", "Gabon", "Gambia", "Grenada", "Guinea", "Guinea-Bissau",
    "Guyana", "Haiti", "Hong Kong", "Ivory Coast", "Kiribati", "Kosovo", "Laos", "Lesotho", "Liberia", "Liechtenstein", "Macau", "Madagascar",
    "Malawi", "Mali", "Malta", "Marshall Islands", "Mauritania", "Mauritius", "Micronesia", "Mozambique", "Myanmar", "Namibia", "Nauru", "Niger",
    "North Korea", "Palau", "Palestine", "Papua New Guinea", "Republic of the Congo", "Saint Kitts and Nevis", "Saint Lucia",
    "Saint Vincent and the Grenadines", "Samoa", "San Marino", "Sao Tome and Principe", "Senegal", "Seychelles", "Sierra Leone",
    "Solomon Islands", "Somalia", "South Sudan", "Suriname", "Timor-Leste", "Togo", "Tonga", "Trinidad and Tobago", "Tuvalu", "Vanuatu",
];

/** "KG" → 🇰🇬: a flag is its two code letters written in regional-indicator symbols. */
const flagOf = (code: string) => [...code].map((c) => String.fromCodePoint(0x1f1a5 + c.charCodeAt(0))).join("");

export const CITIZENSHIPS: CountryOption[] = [
    ...COUNTRY_LIST,
    ...MORE_COUNTRIES.map((name) => ({ name, flag: flagOf(countryCode(name) ?? "") })),
];
