import { SState } from '../../types';

export interface RedoxState {
  mnOxidationStates: [number, number, number, number];
  overallOxidation: number;
  electronDeficit: number;
}

export interface ClusterConfig {
  baseRedoxPotential: number;
  electronTransferRate: number;
  protonCouplingFactor: number;
}

export class ManganeseCluster {
  private sState: SState;
  private redoxState: RedoxState;
  private config: ClusterConfig;
  private boundWater: number;
  private protonBuffer: number;
  private electronBuffer: number;

  private static readonly S_STATE_REDOX: Record<SState, RedoxState> = {
    S0: { mnOxidationStates: [3, 3, 3, 4], overallOxidation: 13, electronDeficit: 0 },
    S1: { mnOxidationStates: [3, 3, 4, 4], overallOxidation: 14, electronDeficit: 1 },
    S2: { mnOxidationStates: [3, 4, 4, 4], overallOxidation: 15, electronDeficit: 2 },
    S3: { mnOxidationStates: [4, 4, 4, 4], overallOxidation: 16, electronDeficit: 3 },
    S4: { mnOxidationStates: [4, 4, 4, 5], overallOxidation: 17, electronDeficit: 4 },
  };

  private static readonly S_STATE_ORDER: SState[] = ['S0', 'S1', 'S2', 'S3', 'S4'];

  constructor(config?: Partial<ClusterConfig>) {
    this.config = {
      baseRedoxPotential: 0.8,
      electronTransferRate: 1.0,
      protonCouplingFactor: 0.7,
      ...config,
    };
    this.sState = 'S1';
    this.redoxState = { ...ManganeseCluster.S_STATE_REDOX.S1 };
    this.boundWater = 2;
    this.protonBuffer = 0;
    this.electronBuffer = 0;
  }

  getSState(): SState {
    return this.sState;
  }

  getRedoxState(): Readonly<RedoxState> {
    return { ...this.redoxState };
  }

  getOverallOxidation(): number {
    return this.redoxState.overallOxidation;
  }

  getElectronDeficit(): number {
    return this.redoxState.electronDeficit;
  }

  getBoundWater(): number {
    return this.boundWater;
  }

  getProtonBuffer(): number {
    return this.protonBuffer;
  }

  getElectronBuffer(): number {
    return this.electronBuffer;
  }

  getConfig(): Readonly<ClusterConfig> {
    return { ...this.config };
  }

  canAdvanceState(lightEnergy: number, protonGradient: number): boolean {
    if (lightEnergy <= 0) return false;
    
    const requiredEnergy = 0.1 + this.redoxState.electronDeficit * 0.05;
    const protonBackPressure = protonGradient / 100;
    const effectiveEnergy = lightEnergy * (1 - protonBackPressure * 0.3);
    
    return effectiveEnergy >= requiredEnergy;
  }

  advanceState(): { protonsReleased: number; electronsExtracted: number } {
    const currentIndex = ManganeseCluster.S_STATE_ORDER.indexOf(this.sState);
    const nextIndex = (currentIndex + 1) % 5;
    const nextState = ManganeseCluster.S_STATE_ORDER[nextIndex];
    
    const electronsExtracted = this.calculateElectronExtraction(this.sState, nextState);
    const protonsReleased = this.calculateProtonRelease(this.sState, nextState);
    
    this.sState = nextState;
    this.redoxState = { ...ManganeseCluster.S_STATE_REDOX[nextState] };
    
    this.electronBuffer += electronsExtracted;
    this.protonBuffer += protonsReleased;
    
    if (nextState === 'S0') {
      this.boundWater = 2;
    } else if (nextState === 'S4') {
      this.boundWater = 0;
    }
    
    return { protonsReleased, electronsExtracted };
  }

  private calculateElectronExtraction(from: SState, to: SState): number {
    const fromDeficit = ManganeseCluster.S_STATE_REDOX[from].electronDeficit;
    const toDeficit = ManganeseCluster.S_STATE_REDOX[to].electronDeficit;
    return Math.max(0, toDeficit - fromDeficit);
  }

  private calculateProtonRelease(from: SState, to: SState): number {
    const protonReleasePattern: Record<SState, number> = {
      S0: 1,
      S1: 0,
      S2: 1,
      S3: 2,
      S4: 0,
    };
    return protonReleasePattern[from] * this.config.protonCouplingFactor;
  }

  extractElectrons(amount: number): number {
    const extracted = Math.min(this.electronBuffer, amount);
    this.electronBuffer -= extracted;
    return extracted;
  }

  releaseProtons(amount: number): number {
    const released = Math.min(this.protonBuffer, amount);
    this.protonBuffer -= released;
    return released;
  }

  bindWater(amount: number): void {
    this.boundWater = Math.min(2, this.boundWater + amount);
  }

  getRedoxPotential(): number {
    const base = this.config.baseRedoxPotential;
    const deficitFactor = 1 + this.redoxState.electronDeficit * 0.1;
    const protonFactor = 1 + this.protonBuffer * 0.05;
    return base * deficitFactor * protonFactor;
  }

  reset(): void {
    this.sState = 'S1';
    this.redoxState = { ...ManganeseCluster.S_STATE_REDOX.S1 };
    this.boundWater = 2;
    this.protonBuffer = 0;
    this.electronBuffer = 0;
  }

  darkAdapt(): void {
    this.sState = 'S1';
    this.redoxState = { ...ManganeseCluster.S_STATE_REDOX.S1 };
    this.electronBuffer = 0;
  }
}
