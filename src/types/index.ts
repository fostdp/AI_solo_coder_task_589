export type SState = 'S0' | 'S1' | 'S2' | 'S3' | 'S4';

export interface SStateDistribution {
  S0: number;
  S1: number;
  S2: number;
  S3: number;
  S4: number;
}

export interface TimeSeriesPoint {
  time: number;
  value: number;
}

export interface SStateTimeSeries {
  S0: TimeSeriesPoint[];
  S1: TimeSeriesPoint[];
  S2: TimeSeriesPoint[];
  S3: TimeSeriesPoint[];
  S4: TimeSeriesPoint[];
}

export interface ProtonReleaseTimeSeries {
  time: number;
  lumenConcentration: number;
  gradient: number;
  pmf: number;
  protonsReleased: number;
}

export interface SimulationState {
  sState: SState;
  lightIntensity: number;
  protonGradient: number;
  oxygenRate: number;
  totalOxygen: number;
  score: number;
  isDarkAdapted: boolean;
  darkStartTime: number | null;
  cyclesCompleted: number;
  transitionProgress: number;
  electrons: Electron[];
  oxygenBubbles: OxygenBubble[];
  sStateDistribution: SStateDistribution;
  productInhibitionFactor: number;
  overallOxidation?: number;
  electronDeficit?: number;
  quantumEfficiency?: number;
  pmf?: number;
}

export interface Electron {
  id: number;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  progress: number;
  active: boolean;
}

export interface OxygenBubble {
  id: number;
  x: number;
  y: number;
  size: number;
  opacity: number;
  vy: number;
}

export interface CycleRecord {
  id?: number;
  timestamp: number;
  duration: number;
  lightIntensity: number;
  protonGradient: number;
  cyclesCompleted: number;
  totalOxygen: number;
  finalScore: number;
  efficiency: number;
  sStateDistribution: SStateDistribution;
  avgProductInhibition: number;
  sStateTimeSeries?: SStateTimeSeries;
  protonTimeSeries?: ProtonReleaseTimeSeries[];
}

export const S_STATE_COLORS: Record<SState, string> = {
  S0: '#6B7280',
  S1: '#22C55E',
  S2: '#EAB308',
  S3: '#F97316',
  S4: '#EF4444',
};

export const S_STATE_LABELS: Record<SState, string> = {
  S0: 'S₀',
  S1: 'S₁',
  S2: 'S₂',
  S3: 'S₃',
  S4: 'S₄',
};
