import { SState } from '../../types';
import { ManganeseCluster } from './ManganeseCluster';

export interface TransitionConfig {
  baseRate: number;
  lightSensitivity: number;
  temperatureFactor: number;
  backTransitionProbability: number;
}

export interface TransitionState {
  progress: number;
  currentRate: number;
  isTransitioning: boolean;
  lastTransitionTime: number;
  totalTransitions: number;
  successfulTransitions: number;
  failedTransitions: number;
}

export class SStateTransitions {
  private cluster: ManganeseCluster;
  private config: TransitionConfig;
  private state: TransitionState;
  private lightIntensity: number;
  private protonGradient: number;
  private transitionHistory: Array<{
    from: SState;
    to: SState;
    timestamp: number;
    success: boolean;
  }>;

  private static readonly S_STATE_ORDER: SState[] = ['S0', 'S1', 'S2', 'S3', 'S4'];

  constructor(cluster: ManganeseCluster, config?: Partial<TransitionConfig>) {
    this.cluster = cluster;
    this.config = {
      baseRate: 0.8,
      lightSensitivity: 1.0,
      temperatureFactor: 1.0,
      backTransitionProbability: 0.05,
      ...config,
    };
    this.state = {
      progress: 0,
      currentRate: 0,
      isTransitioning: false,
      lastTransitionTime: 0,
      totalTransitions: 0,
      successfulTransitions: 0,
      failedTransitions: 0,
    };
    this.lightIntensity = 0;
    this.protonGradient = 50;
    this.transitionHistory = [];
  }

  getState(): Readonly<TransitionState> {
    return { ...this.state };
  }

  getTransitionProgress(): number {
    return this.state.progress;
  }

  isTransitioning(): boolean {
    return this.state.isTransitioning;
  }

  getTransitionRate(): number {
    return this.state.currentRate;
  }

  setLightIntensity(value: number): void {
    this.lightIntensity = Math.max(0, Math.min(100, value));
  }

  setProtonGradient(value: number): void {
    this.protonGradient = Math.max(0, Math.min(100, value));
  }

  calculateTransitionRate(): number {
    if (this.lightIntensity <= 0) {
      return 0;
    }

    const lightFactor = (this.lightIntensity / 100) * this.config.lightSensitivity;
    const redoxState = this.cluster.getRedoxState();
    const deficitFactor = 1 - redoxState.electronDeficit * 0.08;
    const protonBackPressure = this.protonGradient / 100;
    const protonFactor = 1 - protonBackPressure * 0.4;

    const effectiveRate = this.config.baseRate * lightFactor * 
                         Math.max(0.1, deficitFactor) * 
                         Math.max(0.1, protonFactor) * 
                         this.config.temperatureFactor;

    return Math.max(0, effectiveRate);
  }

  update(deltaTime: number, inhibitionFactor: number = 1.0): {
    transitionOccurred: boolean;
    fromState: SState | null;
    toState: SState | null;
    protonsReleased: number;
    electronsExtracted: number;
  } {
    const result = {
      transitionOccurred: false,
      fromState: null as SState | null,
      toState: null as SState | null,
      protonsReleased: 0,
      electronsExtracted: 0,
    };

    if (this.lightIntensity <= 0) {
      this.state.currentRate = 0;
      this.state.isTransitioning = false;
      return result;
    }

    const effectiveRate = this.calculateTransitionRate() * inhibitionFactor;
    this.state.currentRate = effectiveRate;

    if (effectiveRate <= 0) {
      this.state.isTransitioning = false;
      return result;
    }

    this.state.isTransitioning = true;
    this.state.progress += effectiveRate * deltaTime;

    if (this.state.progress >= 1.0) {
      this.state.progress = 0;
      this.state.totalTransitions++;

      const fromState = this.cluster.getSState();
      
      if (this.cluster.canAdvanceState(this.lightIntensity / 100, this.protonGradient)) {
        const backTransition = Math.random() < this.config.backTransitionProbability;
        
        if (backTransition) {
          this.state.failedTransitions++;
          this.recordTransition(fromState, fromState, false);
        } else {
          const { protonsReleased, electronsExtracted } = this.cluster.advanceState();
          const toState = this.cluster.getSState();
          
          result.transitionOccurred = true;
          result.fromState = fromState;
          result.toState = toState;
          result.protonsReleased = protonsReleased;
          result.electronsExtracted = electronsExtracted;
          
          this.state.successfulTransitions++;
          this.state.lastTransitionTime = Date.now();
          this.recordTransition(fromState, toState, true);
        }
      } else {
        this.state.failedTransitions++;
        this.recordTransition(fromState, fromState, false);
      }
    }

    return result;
  }

  private recordTransition(from: SState, to: SState, success: boolean): void {
    this.transitionHistory.push({
      from,
      to,
      timestamp: Date.now(),
      success,
    });
    
    if (this.transitionHistory.length > 100) {
      this.transitionHistory.shift();
    }
  }

  getTransitionHistory(): ReadonlyArray<{
    from: SState;
    to: SState;
    timestamp: number;
    success: boolean;
  }> {
    return [...this.transitionHistory];
  }

  getSuccessRate(): number {
    if (this.state.totalTransitions === 0) return 1.0;
    return this.state.successfulTransitions / this.state.totalTransitions;
  }

  getAverageTransitionInterval(): number {
    if (this.transitionHistory.length < 2) return 0;
    const times = this.transitionHistory.filter(t => t.success).map(t => t.timestamp);
    if (times.length < 2) return 0;
    
    let total = 0;
    for (let i = 1; i < times.length; i++) {
      total += times[i] - times[i - 1];
    }
    return total / (times.length - 1);
  }

  getSStateResidenceTime(sState: SState): number {
    const relevantTransitions = this.transitionHistory.filter(
      t => t.success && t.from === sState
    );
    return relevantTransitions.length;
  }

  reset(): void {
    this.state = {
      progress: 0,
      currentRate: 0,
      isTransitioning: false,
      lastTransitionTime: 0,
      totalTransitions: 0,
      successfulTransitions: 0,
      failedTransitions: 0,
    };
    this.transitionHistory = [];
    this.lightIntensity = 0;
    this.protonGradient = 50;
  }

  getConfig(): Readonly<TransitionConfig> {
    return { ...this.config };
  }

  setConfig(config: Partial<TransitionConfig>): void {
    this.config = { ...this.config, ...config };
  }
}
