export type CurrencyCode = 'TRY' | 'USD' | 'EUR';

export interface MikroCompany {
  id: string;
  dbName: string;
  shortName: string;
  fullName: string;
  taxNumber: string;
  fiscalYear: number;
}

export interface ExchangeRates {
  TRY: number;
  USD: number;
  EUR: number;
  updatedAt: string;
}

export type MikroWarehouse =
  | 'Merkez Depo'
  | 'ÜRÜN HAZIRLIK'
  | 'TEKNİK SERVİS DEPO'
  | 'YEDEK PARÇA DEPO'
  | 'ÜRETİM'
  | 'KONSİNYE';

export const MIKRO_COMPANIES: MikroCompany[] = [
  {
    id: 'comp-tuncmatik-2026',
    dbName: 'MikroDB_V16_TUNCMATIK_2026',
    shortName: 'Tunçmatik Elektrik (2026)',
    fullName: 'TUNÇMATİK ELEK. MLZ. PAZ. A.Ş. (2026)',
    taxNumber: '8690045128',
    fiscalYear: 2026,
  },
  {
    id: 'comp-bursa-2026',
    dbName: 'MikroDB_V16_BURSA_ENERJI_2026',
    shortName: 'Bursa Enerji (2026)',
    fullName: 'TUNÇMATİK BURSA ENERJİ ÇÖZ. SAN. TİC. A.Ş. (2026)',
    taxNumber: '8690712490',
    fiscalYear: 2026,
  },
  {
    id: 'comp-sarj-2026',
    dbName: 'MikroDB_V16_SARJ_TEK_2026',
    shortName: 'Şarj Teknolojileri (2026)',
    fullName: 'TUNÇMATİK ŞARJ TEKNOLOJİLERİ A.Ş. (2026)',
    taxNumber: '8690983312',
    fiscalYear: 2026,
  },
];

export const DEFAULT_EXCHANGE_RATES: ExchangeRates = {
  TRY: 1,
  USD: 35.4,
  EUR: 38.2,
  updatedAt: '01.12.2026 14:30 (TCMB / Mikro)',
};

export const MIKRO_WAREHOUSES: MikroWarehouse[] = [
  'Merkez Depo',
  'ÜRÜN HAZIRLIK',
  'TEKNİK SERVİS DEPO',
  'YEDEK PARÇA DEPO',
  'ÜRETİM',
  'KONSİNYE',
];

export const RESPONSIBILITY_CENTERS = [
  { code: 'N01', name: 'N01 - NORMAL SATIŞ' },
  { code: 'S01', name: 'S.01 - İHRACAT' },
  { code: 'SRV', name: 'SRV - TEKNİK SERVİS & BAKIM' },
  { code: 'GES', name: 'GES - GÜNEŞ ENERJİSİ PROJELERİ' },
];

export function formatMoney(
  amountTRY: number,
  currency: CurrencyCode = 'TRY',
  rates: ExchangeRates = DEFAULT_EXCHANGE_RATES
): string {
  const converted = currency === 'TRY' ? amountTRY : amountTRY / rates[currency];
  return new Intl.NumberFormat('tr-TR', {
    style: 'currency',
    currency,
    maximumFractionDigits: currency === 'TRY' ? 0 : 2,
  }).format(converted);
}
