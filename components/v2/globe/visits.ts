import { VISITED_COUNTRIES, VISITED_STAMP_CODES } from 'lib/countries';

// Longitude of the city each tooltip names, used to turn a clicked country to face the viewer.
const LON: Record<string, number> = {
  AUT: 16.3738,
  BEL: 4.3517,
  BGR: 23.3219,
  BIH: 18.4131,
  CHE: 7.7491,
  CYP: 32.4297,
  CZE: 14.4378,
  DEU: 13.405,
  DNK: 12.5683,
  ESP: 2.1686,
  FIN: 24.9384,
  FRA: 2.3522,
  GBR: -0.1276,
  GRC: 23.7275,
  HRV: 16.4402,
  HUN: 19.0402,
  IRL: -6.2603,
  ITA: 12.4964,
  LIE: 9.5209,
  MCO: 7.4276,
  MLT: 14.5146,
  NLD: 4.9041,
  NOR: 5.3221,
  POL: 19.945,
  PRT: -9.1393,
  ROU: 26.1025,
  SMR: 12.4578,
  SRB: 20.4489,
  SVK: 17.1077,
  SVN: 14.5058,
  SWE: 18.0686,
  TUR: 28.9784,
  VAT: 12.4534,
  MAR: -7.9811,
  ISR: 34.7818,
  CAN: -79.3832,
  USA: -74.006,
  ARG: -58.3816,
  BRA: -43.1729,
  PRY: -57.5759,
  URY: -56.1645,
  JPN: 139.6503,
  MYS: 101.6869,
  SGP: 103.8198,
  THA: 100.5018,
  VNM: 106.6297,
  CHN: 116.4074,
};

// Most recent dated trip per country, from the concert log in lib/data.ts.
const DATE: Record<string, string> = {
  POL: 'Aug 2026',
  USA: 'Apr 2026',
  AUT: 'Dec 2025',
  BEL: 'Dec 2025',
  HRV: 'Aug 2025',
  IRL: 'May 2025',
  ITA: 'Jan 2025',
  NLD: 'Nov 2024',
};

export const HOME_LON = 15.982;

// Order matters: ids-2k.png stores (index + 1) of this list in its red channel.
export const VISITS = VISITED_STAMP_CODES.map((iso) => ({
  iso,
  name: VISITED_COUNTRIES[iso].name,
  city: VISITED_COUNTRIES[iso].city,
  lon: LON[iso] ?? 0,
  date: DATE[iso],
}));
