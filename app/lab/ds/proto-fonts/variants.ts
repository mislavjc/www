export type Variant = {
  id: string;
  name: string;
  axis: string;
  family: 'geist' | 'allo';
  strong: number;
  displayTracking: number;
  titleTracking: number;
  roundness: number | null;
  displayOpsz: number | null;
  displayFeatures: string;
};

export const variants: Variant[] = [
  {
    id: 'geist',
    name: 'Geist',
    axis: 'Neutral grotesk, what ships today',
    family: 'geist',
    strong: 600,
    displayTracking: -0.045,
    titleTracking: -0.025,
    roundness: null,
    displayOpsz: null,
    displayFeatures: 'normal',
  },
  {
    id: 'allo-crisp',
    name: 'Allo Crisp',
    axis: 'Sharp corners, optical size on auto',
    family: 'allo',
    strong: 600,
    displayTracking: -0.035,
    titleTracking: -0.02,
    roundness: 0,
    displayOpsz: null,
    displayFeatures: 'normal',
  },
  {
    id: 'allo-friendly',
    name: 'Allo Friendly',
    axis: 'Roundness 50, the face as designed',
    family: 'allo',
    strong: 600,
    displayTracking: -0.035,
    titleTracking: -0.02,
    roundness: 50,
    displayOpsz: null,
    displayFeatures: 'normal',
  },
  {
    id: 'allo-display',
    name: 'Allo Display',
    axis: 'Display cut at opsz 32, single-story a, open figures',
    family: 'allo',
    strong: 700,
    displayTracking: -0.04,
    titleTracking: -0.025,
    roundness: 20,
    displayOpsz: 32,
    displayFeatures: '"ss01" 1, "ss03" 1',
  },
];
