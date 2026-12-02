import { concerts } from 'lib/data';

/**
 * Ticket furniture for each concert, from the WWW-4 "Ticket sheet v2" board.
 * Only artist, city and date are real; serials, seats and codes are generic.
 */
export type StubSpec =
  | {
      format: 'wristband';
      tone: 'orange' | 'green' | 'white';
      title?: string;
      dateLine: string;
      day: string;
      serial: string;
    }
  | {
      format: 'holo';
      header: string;
      title: string;
      serial: string;
      tint: string;
      kinegram?: boolean;
    }
  | {
      format: 'rfid';
      variant: 'grey' | 'clear' | 'black';
      header: string;
      title: string;
      place: string;
      uid: string;
    }
  | {
      format: 'dotmatrix';
      band: string;
      header: string;
      code: string;
      title: string;
      dateLine: string;
      placeLine: string;
      stubDate: string;
      stubTitle?: string;
      offRegister?: boolean;
    }
  | {
      format: 'print';
      header: string;
      page: string;
      dateLine: string;
      placeLine: string;
      number: string;
      footer?: string;
      crease: number;
      short?: boolean;
      crumpled?: boolean;
    }
  | {
      format: 'fiscal';
      header: string;
      lines: [string, string];
      seal: [string, string];
      matrice: string;
    }
  | {
      format: 'roll';
      lines: string;
      seal: string;
    }
  | {
      format: 'manila';
      header: string;
      stamp: string;
    };

const SPECS: Record<string, StubSpec> = {
  '2026-08-09|Ninajirachi': {
    format: 'wristband',
    tone: 'orange',
    dateLine: 'Sun 09.08.2026',
    day: 'SUN',
    serial: '№ 260809-0417',
  },
  '2026-08-09|LSD and the Search for God': {
    format: 'holo',
    header: 'DAY TICKET · SUNDAY',
    title: 'LSD and the\nSearch for God',
    serial: '№ 260809·0902',
    tint: '#1E5B3A38',
  },
  '2026-08-08|Yung Lean & Bladee': {
    format: 'rfid',
    variant: 'grey',
    header: 'ACCESS · SAT 08.08.2026',
    title: 'Yung Lean\n& Bladee',
    place: 'KATOWICE',
    uid: 'UID 04:A2:19:6E:31:80',
  },
  '2026-08-08|Sega Bodega': {
    format: 'wristband',
    tone: 'green',
    dateLine: 'Sat 08.08.2026',
    day: 'SAT',
    serial: '№ 260808-1288',
  },
  '2026-08-07|Black Country, New Road': {
    format: 'holo',
    header: 'DAY TICKET · FRIDAY',
    title: 'Black Country,\nNew Road',
    serial: '№ 260807·0311',
    tint: '#7A2E8C38',
    kinegram: true,
  },
  '2026-04-16|STRFKR': {
    format: 'dotmatrix',
    band: '#CFDDF0',
    header: 'ADMIT ONE · SUBJECT TO CONDITIONS ON REVERSE',
    code: '160426BRK',
    title: 'STRFKR',
    dateLine: 'THU APR 16 2026',
    placeLine: 'BERKELEY CA',
    stubDate: '16APR26',
  },
  '2025-12-07|Bladee': {
    format: 'print',
    header: 'PRINT@HOME · E-TICKET',
    page: 'Seite 1 / 1',
    dateLine: 'So, 07.12.2025',
    placeLine: 'Wien · Stehplatz',
    number: '2512 0719 0019 4410',
    footer: '✂ hier falten / fold here · Jedes Ticket ist nur einmal gültig',
    crease: 262,
  },
  '2025-12-01|Snow Strippers': {
    format: 'print',
    header: 'E-TICKET · À IMPRIMER',
    page: 'Page 1 / 1',
    dateLine: 'Lun. 01.12.2025',
    placeLine: 'Bruxelles · Debout / Staan',
    number: '2512 0101 0019 7720',
    footer: '✂ plier ici / hier vouwen · Un seul passage autorisé',
    crease: 120,
    crumpled: true,
  },
  '2025-08-05|Röyksopp': {
    format: 'dotmatrix',
    band: '#F0D9B5',
    header: 'ULAZNICA · ADMIT ONE',
    code: '050825SIB',
    title: 'ROYKSOPP',
    dateLine: 'UTO 05.08.2025',
    placeLine: 'SIBENIK HR',
    stubDate: '05AUG25',
  },
  '2025-08-03|The Hellp': {
    format: 'holo',
    header: 'DAY TICKET · SUNDAY',
    title: 'The Hellp',
    serial: '№ 250803·1187',
    tint: '#C21F3A38',
  },
  '2025-08-02|Ecco2k / Have a Nice Life / Panchiko': {
    format: 'wristband',
    tone: 'white',
    title: 'Ecco2k · HANL · Panchiko',
    dateLine: 'Sat 02.08.2025',
    day: 'SAT',
    serial: '№ 250802-0662',
  },
  '2025-08-01|Kraftwerk': {
    format: 'dotmatrix',
    band: '#C7E1CF',
    header: 'ADMIT ONE · RETAIN THIS PORTION',
    code: '0108KTW',
    title: 'KRAFTWERK',
    dateLine: 'FRI AUG 01 2025',
    placeLine: 'KATOWICE',
    stubDate: '01AUG25',
  },
  '2025-05-22|2hollis': {
    format: 'print',
    header: 'PRINT AT HOME · E-TICKET',
    page: 'Page 1 of 1',
    dateLine: 'Thu 22 May 2025',
    placeLine: 'Dublin · Standing',
    number: '2205 25 0019 3381',
    crease: 300,
    short: true,
  },
  '2025-01-25|Röyksopp': {
    format: 'fiscal',
    header: 'TITOLO DI ACCESSO',
    lines: ['MILANO · SAB 25/01/2025', 'POSTO UNICO · ORDINE DI POSTO: —'],
    seal: [
      'SIGILLO FISCALE 7F3A 91C0 2B4E 6D18',
      'CARTA 0019 · PROGR. 250125·004417',
    ],
    matrice: 'MATRICE\n25/01/25\nINTERO',
  },
  '2025-01-22|JPEGMAFIA': {
    format: 'roll',
    lines: 'MILANO\nMER 22/01/2025\nPOSTO UNICO · INTERO',
    seal: 'SIGILLO FISCALE\nA10C 3E77 90F2 5B61\nPROGR. 250122·001930',
  },
  '2024-11-12|Snow Strippers': {
    format: 'rfid',
    variant: 'clear',
    header: 'TOEGANG · DI 12.11.2024',
    title: 'Snow\nStrippers',
    place: 'AMSTERDAM',
    uid: 'UID 04:7C:11:B2:9A:41',
  },
  '2024-10-21|The Voidz': {
    format: 'dotmatrix',
    band: '#F2CFCF',
    header: 'ADMIT ONE · NO REFUNDS · NO EXCHANGES',
    code: '211024NYC',
    title: 'THE VOIDZ',
    dateLine: 'MON OCT 21 2024',
    placeLine: 'NEW YORK NY',
    stubDate: '21OCT24',
    stubTitle: 'VOIDZ',
    offRegister: true,
  },
  '2024-10-17|Bladee': {
    format: 'rfid',
    variant: 'black',
    header: 'THU 17.10.24',
    title: 'Bladee',
    place: 'NEW YORK',
    uid: 'UID 04:19:1A:0E:77:D2',
  },
  '2024-10-15|Xiu Xiu': {
    format: 'manila',
    header: 'BROOKLYN · 15 OCT 2024',
    stamp: 'PAID\n15 OCT',
  },
};

export type Stub = {
  number: string;
  artist: string;
  city: string;
  date: string;
  spec: StubSpec;
};

const formatDate = (iso: string) => iso.split('-').toReversed().join('.');

/** Concerts newest first, each with its ticket format. */
export const stubs: Stub[] = concerts
  .toSorted((a, b) => b.date.localeCompare(a.date))
  .map((concert, index) => {
    const date = formatDate(concert.date);
    return {
      number: String(index + 1).padStart(2, '0'),
      artist: concert.artist,
      city: concert.location,
      date,
      spec: SPECS[`${concert.date}|${concert.artist}`] ?? {
        format: 'print',
        header: 'PRINT AT HOME · E-TICKET',
        page: 'Page 1 of 1',
        dateLine: date,
        placeLine: concert.location,
        number: concert.date.replaceAll('-', ' '),
        crease: 300,
        short: true,
      },
    };
  });
