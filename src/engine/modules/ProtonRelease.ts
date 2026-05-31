import { SState } from '../../types';

export interface ProtonReleaseConfig {
  lumenVolume: number;
  bufferingCapacity: number;
  diffusionRate: number;
  atpSynthaseActivity: number;
  maxProtonGradient: number;
  relaxationTime: number;
}

export interface ProtonState {
  lumenProtonConcentration: number;
  stromaProtonConcentration: number;
  protonGradient: number;
  pmf: number;
  totalProtonsReleased: number;
  protonsInTransit: number;
  bufferingUtilization: number;
}

export class ProtonRelease {
  private config: ProtonReleaseConfig;
  private state: ProtonState;
  private protonReleaseHistory: Array<{
    timestamp: number;
    amount: number;
    source: SState | 'background';
  }>;

  private static readonly S_STATE_PROTON_PATTERN: Record<SState, number> = {
    S0: 1,
    S1: 0,
    S2: 1,
    S3: 2,
    S4: 0,
  };

  constructor(config?: Partial<ProtonReleaseConfig>) {
    this.config = {
      lumenVolume: 1.0,
      bufferingCapacity: 100,
      diffusionRate: 0.1,
      atpSynthaseActivity: 0.3,
      maxProtonGradient: 100,
      relaxationTime: 5.0,
      ...config,
    };
    this.state = {
      lumenProtonConcentration: 50,
      stromaProtonConcentration: 50,
      protonGradient: 50,
      pmf: 0.2,
      totalProtonsReleased: 0,
      protonsInTransit: 0,
      bufferingUtilization: 0,
    };
    this.protonReleaseHistory = [];
  }

  getState(): Readonly<ProtonState> {
    return { ...this.state };
  }

  getProtonGradient(): number {
    return this.state.protonGradient;
  }

  getPMF(): number {
    return this.state.pmf;
  }

  getTotalProtonsReleased(): number {
    return this.state.totalProtonsReleased;
  }

  releaseProtons(amount: number, source: SState | 'background' = 'background'): number {
    const effectiveAmount = amount * (1 - this.state.bufferingUtilization * 0.5);
    const actualReleased = Math.min(
      effectiveAmount,
      this.config.maxProtonGradient - this.state.lumenProtonConcentration
    );

    if (actualReleased > 0) {
      this.state.lumenProtonConcentration += actualReleased;
      this.state.totalProtonsReleased += actualReleased;
      this.state.protonsInTransit += actualReleased * 0.3;
      
      this.protonReleaseHistory.push({
        timestamp: Date.now(),
        amount: actualReleased,
        source,
      });

      if (this.protonReleaseHistory.length > 50) {
        this.protonReleaseHistory.shift();
      }
    }

    this.updateGradientAndPMF();
    this.updateBuffering();

    return actualReleased;
  }

  releaseForSState(sState: SState): number {
    const baseAmount = ProtonRelease.S_STATE_PROTON_PATTERN[sState];
    if (baseAmount === 0) return 0;
    return this.releaseProtons(baseAmount, sState);
  }

  update(deltaTime: number): {
    protonsDiffused: number;
    gradientChange: number;
  } {
    const gradientDrivingForce = this.state.protonGradient / 100;
    
    const protonsDiffused = this.state.protonsInTransit * this.config.diffusionRate * deltaTime;
    this.state.protonsInTransit -= protonsDiffused;
    this.state.stromaProtonConcentration += protonsDiffused * 0.5;
    
    const atpConsumption = gradientDrivingForce * this.config.atpSynthaseActivity * deltaTime;
    const lumenReduction = atpConsumption * 10;
    this.state.lumenProtonConcentration = Math.max(
      10,
      this.state.lumenProtonConcentration - lumenReduction
    );

    const relaxationFactor = deltaTime / this.config.relaxationTime;
    this.state.stromaProtonConcentration = this.state.stromaProtonConcentration * (1 - relaxationFactor) +
                                            50 * relaxationFactor;

    this.updateGradientAndPMF();

    return {
      protonsDiffused,
      gradientChange: this.state.protonGradient - 50,
    };
  }

  private updateGradientAndPMF(): void {
    this.state.protonGradient = Math.min(
      100,
      Math.max(0, this.state.lumenProtonConcentration)
    );

    const deltaPh = Math.log10(this.state.stromaProtonConcentration / 
                               Math.max(1, this.state.lumenProtonConcentration));
    const membranePotential = 0.1;
    this.state.pmf = deltaPh * 0.06 + membranePotential;
  }

  private updateBuffering(): void {
    const bufferStress = (this.state.lumenProtonConcentration - 50) / 50;
    this.state.bufferingUtilization = Math.max(0, Math.min(1, bufferStress * 0.5));
  }

  setProtonGradient(value: number): void {
    const clampedValue = Math.max(0, Math.min(100, value));
    this.state.lumenProtonConcentration = clampedValue;
    this.state.protonGradient = clampedValue;
    this.state.pmf = 0.2 + (clampedValue - 50) / 100;
  }

  getProtonReleaseRate(source?: SState): number {
    const now = Date.now();
    const window = 1000;
    
    const relevant = this.protonReleaseHistory.filter(
      h => now - h.timestamp < window && (!source || h.source === source)
    );
    
    const total = relevant.reduce((sum, h) => sum + h.amount, 0);
    return total / (window / 1000);
  }

  getSStateProtonContribution(): Record<SState, number> {
    const now = Date.now();
    const window = 5000;
    
    const contribution: Record<SState, number> = {
      S0: 0, S1: 0, S2: 0, S3: 0, S4: 0,
    };

    this.protonReleaseHistory
      .filter(h => now - h.timestamp < window && h.source !== 'background')
      .forEach(h => {
        const source = h.source as SState;
        contribution[source] += h.amount;
      });

    return contribution;
  }

  canAcceptMoreProtons(): boolean {
    return this.state.lumenProtonConcentration < this.config.maxProtonGradient * 0.9;
  }

  getBackPressureFactor(): number {
    const gradientFactor = this.state.protonGradient / 100;
    const bufferFactor = this.state.bufferingUtilization;
    return 1 - (gradientFactor * 0.5 + bufferFactor * 0.3);
  }

  reset(): void {
    this.state = {
      lumenProtonConcentration: 50,
      stromaProtonConcentration: 50,
      protonGradient: 50,
      pmf: 0.2,
      totalProtonsReleased: 0,
      protonsInTransit: 0,
      bufferingUtilization: 0,
    };
    this.protonReleaseHistory = [];
  }

  getConfig(): Readonly<ProtonReleaseConfig> {
    return { ...this.config };
  }

  setConfig(config: Partial<ProtonReleaseConfig>): void {
    this.config = { ...this.config, ...config };
  }
}
