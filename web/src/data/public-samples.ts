export interface PublicSample {
  readonly id: string;
  readonly text: string;
  readonly public: true;
  readonly invented: true;
  readonly vetted: true;
}

export interface PublicSampleSet {
  readonly id: string;
  readonly label: string;
  readonly direction: 'credit' | 'debit';
  readonly bankName: string;
  readonly samples: readonly PublicSample[];
}

const bankName = 'Zunvella Bank';
const credit = [
  'Zunvella Bank | reference: ZVQ-731 | credit alert | amount: NGN 1,250.00 | from Tovrali | balance: NGN 12,540.00',
  'Zunvella Bank | reference: ZVQ-842 | credit alert | amount: NGN 2,430.50 | from Pemzuri | balance: NGN 24,680.50',
  'Zunvella Bank | reference: ZVQ-953 | credit alert | amount: NGN 3,610.25 | from Falquni | balance: NGN 36,820.25',
  'Zunvella Bank | reference: ZVQ-164 | credit alert | amount: NGN 4,790.75 | from Sovreli | balance: NGN 48,960.75',
];
const debit = [
  'Zunvella Bank | reference: ZVQ-275 | debit alert | amount: NGN 1,370.25 | to Nuvrali | balance: NGN 11,430.75',
  'Zunvella Bank | reference: ZVQ-386 | debit alert | amount: NGN 2,590.50 | to Zelmuri | balance: NGN 22,650.50',
  'Zunvella Bank | reference: ZVQ-497 | debit alert | amount: NGN 3,710.75 | to Velquni | balance: NGN 33,870.25',
  'Zunvella Bank | reference: ZVQ-518 | debit alert | amount: NGN 4,930.00 | to Rovzeli | balance: NGN 45,090.00',
];

export const PUBLIC_SAMPLE_SETS: readonly PublicSampleSet[] = Object.freeze([
  { id: 'zunvella-credit', label: 'Zunvella credit alerts', direction: 'credit' as const, texts: credit },
  { id: 'zunvella-debit', label: 'Zunvella debit alerts', direction: 'debit' as const, texts: debit },
].map(({ texts, ...set }) => Object.freeze({
  ...set, bankName,
  samples: Object.freeze(texts.map((text, index) => Object.freeze({
    id: `${set.id}-${index + 1}`, text, public: true as const, invented: true as const, vetted: true as const,
  }))),
})));
