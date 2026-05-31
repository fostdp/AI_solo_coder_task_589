export interface InhibitionConfig {
  thresholdGradient: number;
  maxInhibition: number;
  minInhibition: number;
  hillCoefficient: number;
  recoveryRate: number;
  inhibitionRate: number;
  protonSensitivity: number;
  electronSensitivity: number;
}

export interface InhibitionState {
  currentFactor: number;
  protonContribution: number;
  electronContribution: number;
  combinedInhibition: number;
  isInhibited: boolean;
  inhibitionLevel: 'none' | 'mild' | 'moderate' | 'severe';
  recoveryProgress: number;
}

export interface InhibitionTarget {
  protonGradient: number;
  electronPool: number;
  redoxPotential: number;
}

export class ProductInhibition {
  private config: InhibitionConfig;
  private state: InhibitionState;
  private inhibitionHistory: Array<{
    timestamp: number;
    factor: number;
    protonGradient: number;
  }>;
  private targetState: InhibitionTarget;

  constructor(config?: Partial<InhibitionConfig>) {
    this.config = {
      thresholdGradient: 70,
      maxInhibition: 0.9,
      minInhibition: 0.1,
      hillCoefficient: 2.5,
      recoveryRate: 0.3,
      inhibitionRate: 0.5,
      protonSensitivity: 1.0,
      electronSensitivity: 0.5,
      ...config,
    };
    this.state = {
      currentFactor: 1.0,
      protonContribution: 0,
      electronContribution: 0,
      combinedInhibition: 0,
      isInhibited: false,
      inhibitionLevel: 'none',
      recoveryProgress: 0,
    };
    this.targetState = {
      protonGradient: 50,
      electronPool: 0,
      redoxPotential: 0.8,
    };
    this.inhibitionHistory = [];
  }

  getState(): Readonly<InhibitionState> {
    return { ...this.state };
  }

  getInhibitionFactor(): number {
    return this.state.currentFactor;
  }

  isInhibited(): boolean {
    return this.state.isInhibited;
  }

  getInhibitionLevel(): string {
    return this.state.inhibitionLevel;
  }

  updateTarget(target: Partial<InhibitionTarget>): void {
    this.targetState = { ...this.targetState, ...target };
  }

  update(deltaTime: number): number {
    const protonInhibition = this.calculateProtonInhibition();
    const electronInhibition = this.calculateElectronInhibition();
    
    this.state.protonContribution = protonInhibition;
    this.state.electronContribution = electronInhibition;

    const combined = this.combineInhibitions(protonInhibition, electronInhibition);
    this.state.combinedInhibition = combined;

    const targetFactor = 1 - combined;
    const currentDistance = targetFactor - this.state.currentFactor;

    if (currentDistance > 0) {
      this.state.currentFactor += currentDistance * this.config.recoveryRate * deltaTime;
      this.state.recoveryProgress = Math.min(1, this.state.recoveryProgress + deltaTime * 0.5);
    } else {
      this.state.currentFactor += currentDistance * this.config.inhibitionRate * deltaTime;
      this.state.recoveryProgress = 0;
    }

    this.state.currentFactor = Math.max(
      this.config.minInhibition,
      Math.min(1.0, this.state.currentFactor)
    );

    this.state.isInhibited = this.state.currentFactor < 0.95;
    this.state.inhibitionLevel = this.determineInhibitionLevel(this.state.currentFactor);

    this.inhibitionHistory.push({
      timestamp: Date.now(),
      factor: this.state.currentFactor,
      protonGradient: this.targetState.protonGradient,
    });

    if (this.inhibitionHistory.length > 100) {
      this.inhibitionHistory.shift();
    }

    return this.state.currentFactor;
  }

  private calculateProtonInhibition(): number {
    const gradient = this.targetState.protonGradient;
    const threshold = this.config.thresholdGradient;

    if (gradient <= threshold) {
      return 0;
    }

    const excess = (gradient - threshold) / (100 - threshold);
    const hillExponent = this.config.hillCoefficient;
    
    const inhibition = (Math.pow(excess, hillExponent) * this.config.maxInhibition) /
                      (1 + Math.pow(excess, hillExponent));

    return Math.min(this.config.maxInhibition, inhibition * this.config.protonSensitivity);
  }

  private calculateElectronInhibition(): number {
    const pool = this.targetState.electronPool;
    const maxPool = 50;
    
    if (pool <= maxPool * 0.5) {
      return 0;
    }

    const poolFactor = (pool - maxPool * 0.5) / (maxPool * 0.5);
    const inhibition = poolFactor * 0.3 * this.config.electronSensitivity;

    return Math.min(0.3, inhibition);
  }

  private combineInhibitions(proton: number, electron: number): number {
    return 1 - (1 - proton) * (1 - electron);
  }

  private determineInhibitionLevel(factor: number): 'none' | 'mild' | 'moderate' | 'severe' {
    if (factor >= 0.95) return 'none';
    if (factor >= 0.75) return 'mild';
    if (factor >= 0.4) return 'moderate';
    return 'severe';
  }

  getInhibitionRate(): number {
    const now = Date.now();
    const window = 2000;
    
    const recent = this.inhibitionHistory.filter(
      h => now - h.timestamp < window
    );
    
    if (recent.length < 2) return 0;
    
    const startFactor = recent[0].factor;
    const endFactor = recent[recent.length - 1].factor;
    
    return (endFactor - startFactor) / (window / 1000);
  }

  getAverageInhibition(windowMs: number = 5000): number {
    const now = Date.now();
    const recent = this.inhibitionHistory.filter(
      h => now - h.timestamp < windowMs
    );
    
    if (recent.length === 0) return 1.0;
    
    const total = recent.reduce((sum, h) => sum + h.factor, 0);
    return total / recent.length;
  }

  getInhibitionThreshold(): number {
    return this.config.thresholdGradient;
  }

  setThresholdGradient(value: number): void {
    this.config.thresholdGradient = Math.max(30, Math.min(90, value));
  }

  isReversible(): boolean {
    return this.state.currentFactor < 1.0 && 
           this.targetState.protonGradient < this.config.thresholdGradient;
  }

  getRecoveryTimeEstimate(): number {
    if (!this.state.isInhibited) return 0;
    if (this.targetState.protonGradient >= this.config.thresholdGradient) return Infinity;

    const currentInhibition = 1 - this.state.currentFactor;
    const recoveryPerSecond = this.config.recoveryRate;
    
    return currentInhibition / recoveryPerSecond;
  }

  reset(): void {
    this.state = {
      currentFactor: 1.0,
      protonContribution: 0,
      electronContribution: 0,
      combinedInhibition: 0,
      isInhibited: false,
      inhibitionLevel: 'none',
      recoveryProgress: 0,
    };
    this.targetState = {
      protonGradient: 50,
      electronPool: 0,
      redoxPotential: 0.8,
    };
    this.inhibitionHistory = [];
  }

  getConfig(): Readonly<InhibitionConfig> {
    return { ...this.config };
  }

  setConfig(config: Partial<InhibitionConfig>): void {
    this.config = { ...this.config, ...config };
  }
}
