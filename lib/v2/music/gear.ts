export type GearItem = {
  name: string;
  type: 'camera' | 'lens';
  acquired: string;
};

// Mirrors the gear list in components/@index/photography.tsx.
export const gear: GearItem[] = [
  { name: 'Fuji X100VI', type: 'camera', acquired: '07/24' },
  { name: 'TTArtisan 50mm f/1.2', type: 'lens', acquired: '11/24' },
  { name: 'Voigtlander 35mm f/1.2', type: 'lens', acquired: '12/24' },
  { name: 'Sigma 12mm f/1.4', type: 'lens', acquired: '12/24' },
  { name: 'Fuji X-E5', type: 'camera', acquired: '11/25' },
];
