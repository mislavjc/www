import countries from './countries.json';

export const supportsStamp = (iso3: string): iso3 is keyof typeof countries => Object.hasOwn(countries, iso3);
export const countryName = (iso3: string) => (supportsStamp(iso3) ? countries[iso3] : iso3);
