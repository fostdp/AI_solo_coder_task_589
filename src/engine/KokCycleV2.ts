import { SState, SStateDistribution, Electron, OxygenBubble } from '../types';
import {
  ManganeseCluster,
  SStateTransitions,
  ProtonRelease,
  ElectronTransfer,
  ProductInhibition,
} from './modules';

export interface KokCycleConfig {
  enableProductInhibition: boolean;
  enableProtonRelease: boolean;
  enableElectronTransfer: boolean;
  baseOxygenMultiplier: number;
  scoreMultiplier: number;
}

export interface KokCycleState {
  sState: SState;
  lightIntensity: number;
  protonGradient: number;
  oxygenRate: number;
  totalOxygen: number;
  score: number;
  isDarkAdapted: boolean;
  cyclesCompleted: number;
  transitionProgress: number;
  electrons: Electron[];
  oxygenBubbles: OxygenBubble[];
  sStateDistribution: SStateDistribution;
  productInhibitionFactor: number;
  overallOxidation: number;
  electronDeficit: number;
  quantumEfficiency: number;
  pmf: number;
}

export interface CycleEvent {
  timestamp: number;
  type: 'transition' | 'oxygen_release' | 'proton_release' | 'electron_transfer';
  data: Record<string, unknown>;
}

export class KokCycleEngineV2 {
  private manganeseCluster: ManganeseCluster;
  private sStateTransitions: SStateTransitions;
  private protonRelease: ProtonRelease;
  private electronTransfer: ElectronTransfer;
  private productInhibition: ProductInhibition;
  private config: KokCycleConfig;

  private electronIdCounter: number = 0;
  private bubbleIdCounter: number = 0;
  private lastOxygenRelease: number = 0;
  private sStateDistribution: SStateDistribution;
  private totalStateTransitions: number = 0;

  private electrons: Electron[] = [];
  private oxygenBubbles: OxygenBubble[] = [];
  private totalOxygen: number = 0;
  private score: number = 0;
  private cyclesCompleted: number = 0;
  private oxygenRate: number = 0;

  private eventHistory: CycleEvent[] = [];
  private isDarkAdapted: boolean = true;

  constructor(config?: Partial<KokCycleConfig>) {
    this.config = {
      enableProductInhibition: true,
      enableProtonRelease: true,
      enableElectronTransfer: true,
      baseOxygenMultiplier: 1.0,
      scoreMultiplier: 100,
      ...config,
    };

    this.manganeseCluster = new ManganeseCluster();
    this.sStateTransitions = new SStateTransitions(this.manganeseCluster);
    this.protonRelease = new ProtonRelease();
    this.electronTransfer = new ElectronTransfer();
    this.productInhibition = new ProductInhibition();

    this.sStateDistribution = { S0: 0, S1: 1, S2: 0, S3: 0, S4: 0 };
    this.isDarkAdapted = true;
  }

  getState(): Readonly<KokCycleState> {
    const redoxState = this.manganeseCluster.getRedoxState();
    const protonState = this.protonRelease.getState();
    const electronState = this.electronTransfer.getState();
    const inhibitionState = this.productInhibition.getState();
    const transitionState = this.sStateTransitions.getState();

    return {
      sState: this.manganeseCluster.getSState(),
      lightIntensity: this.sStateTransitions['lightIntensity'],
      protonGradient: protonState.protonGradient,
      oxygenRate: this.oxygenRate,
      totalOxygen: this.totalOxygen,
      score: this.score,
      isDarkAdapted: this.isDarkAdapted,
      cyclesCompleted: this.cyclesCompleted,
      transitionProgress: transitionState.progress,
      electrons: this.electrons,
      oxygenBubbles: this.oxygenBubbles,
      sStateDistribution: { ...this.sStateDistribution },
      productInhibitionFactor: inhibitionState.currentFactor,
      overallOxidation: redoxState.overallOxidation,
      electronDeficit: redoxState.electronDeficit,
      quantumEfficiency: electronState.quantumEfficiency,
      pmf: protonState.pmf,
    };
  }

  getModules() {
    return {
      manganeseCluster: this.manganeseCluster,
      sStateTransitions: this.sStateTransitions,
      protonRelease: this.protonRelease,
      electronTransfer: this.electronTransfer,
      productInhibition: this.productInhibition,
    };
  }

  setLightIntensity(value: number): void {
    const clampedValue = Math.max(0, Math.min(100, value));
    this.sStateTransitions.setLightIntensity(clampedValue);

    if (clampedValue === 0) {
      this.isDarkAdapted = true;
      this.manganeseCluster.darkAdapt();
      this.oxygenRate = 0;
      this.recordStateDistribution('S1');
    } else {
      this.isDarkAdapted = false;
    }
  }

  setProtonGradient(value: number): void {
    const clampedValue = Math.max(0, Math.min(100, value));
    this.sStateTransitions.setProtonGradient(clampedValue);
    this.protonRelease.setProtonGradient(clampedValue);
  }

  update(deltaTime: number): void {
    const state = this.getState();

    if (state.lightIntensity === 0 || this.isDarkAdapted) {
      this.updateOxygenBubbles(deltaTime);
      this.updateElectrons(deltaTime);
      this.protonRelease.update(deltaTime);
      return;
    }

    this.updateCoupledModules(deltaTime);
    this.updateOxygenBubbles(deltaTime);
    this.updateElectrons(deltaTime);
  }

  private updateCoupledModules(deltaTime: number): void {
    const protonState = this.protonRelease.getState();
    const electronState = this.electronTransfer.getState();
    const redoxPotential = this.manganeseCluster.getRedoxPotential();

    if (this.config.enableProductInhibition) {
      this.productInhibition.updateTarget({
        protonGradient: protonState.protonGradient,
        electronPool: electronState.electronPool,
        redoxPotential,
      });
    }

    const inhibitionFactor = this.config.enableProductInhibition
      ? this.productInhibition.update(deltaTime)
      : 1.0;

    const transitionResult = this.sStateTransitions.update(deltaTime, inhibitionFactor);

    if (transitionResult.transitionOccurred && transitionResult.toState) {
      this.recordStateDistribution(transitionResult.toState);

      if (this.config.enableProtonRelease && transitionResult.protonsReleased > 0) {
        this.protonRelease.releaseProtons(
          transitionResult.protonsReleased,
          transitionResult.fromState || 'background'
        );
      }

      if (this.config.enableElectronTransfer && transitionResult.electronsExtracted > 0) {
        this.electronTransfer.extractElectrons(
          transitionResult.electronsExtracted,
          transitionResult.fromState || 'water'
        );
      }

      if (transitionResult.fromState === 'S4' && transitionResult.toState === 'S0') {
        this.performWaterSplitting(inhibitionFactor);
      }

      this.addEvent('transition', {
        from: transitionResult.fromState,
        to: transitionResult.toState,
        protons: transitionResult.protonsReleased,
        electrons: transitionResult.electronsExtracted,
      });
    }

    if (this.config.enableProtonRelease) {
      this.protonRelease.update(deltaTime);
    }

    if (this.config.enableElectronTransfer) {
      this.electronTransfer.update(deltaTime, this.getState().lightIntensity);
    }

    this.decayOxygenRate(deltaTime);
  }

  private performWaterSplitting(inhibitionFactor: number): void {
    const oxygenAmount = this.config.baseOxygenMultiplier * 
                        Math.max(0.1, inhibitionFactor);
    
    this.totalOxygen += oxygenAmount;
    this.oxygenRate = inhibitionFactor;
    this.lastOxygenRelease = Date.now();
    this.cyclesCompleted++;

    const bubbleCount = Math.max(1, Math.floor(3 * inhibitionFactor));
    for (let i = 0; i < bubbleCount; i++) {
      this.oxygenBubbles.push({
        id: this.bubbleIdCounter++,
        x: 400 + (Math.random() - 0.5) * 60,
        y: 300 + (Math.random() - 0.5) * 40,
        size: 8 + Math.random() * 8 * inhibitionFactor,
        opacity: 0.8 * inhibitionFactor,
        vy: -1 - Math.random() * 0.5,
      });
    }

    this.calculateScore(inhibitionFactor);

    this.addEvent('oxygen_release', {
      amount: oxygenAmount,
      inhibitionFactor,
      bubbles: bubbleCount,
    });
  }

  private calculateScore(inhibitionFactor: number): void {
    const state = this.getState();
    const lightEfficiency = 1 - Math.abs(state.lightIntensity - 70) / 70;
    const protonEfficiency = 1 - Math.abs(state.protonGradient - 50) / 50;
    
    const baseEfficiency = 0.6 * Math.max(0, lightEfficiency) + 
                          0.4 * Math.max(0, protonEfficiency);
    const efficiency = Math.max(0, baseEfficiency * inhibitionFactor);
    
    const cycleScore = Math.floor(this.config.scoreMultiplier * efficiency);
    this.score += cycleScore;
  }

  private decayOxygenRate(deltaTime: number): void {
    if (Date.now() - this.lastOxygenRelease > 500) {
      this.oxygenRate = Math.max(0, this.oxygenRate - deltaTime * 2);
    }
  }

  private recordStateDistribution(state: SState): void {
    this.sStateDistribution[state]++;
    this.totalStateTransitions++;
  }

  private updateElectrons(deltaTime: number): void {
    this.electrons = this.electrons.filter(e => {
      if (!e.active) return false;
      e.progress += deltaTime * 0.5;
      const t = e.progress;
      e.x = 400 + t * 200 + Math.sin(t * Math.PI * 4) * 20;
      e.y = 300 - t * 100 + Math.cos(t * Math.PI * 2) * 15;
      if (e.progress >= 1) {
        e.active = false;
        return false;
      }
      return true;
    });
  }

  private updateOxygenBubbles(deltaTime: number): void {
    this.oxygenBubbles = this.oxygenBubbles.filter(b => {
      b.y += b.vy * deltaTime * 60;
      b.opacity -= deltaTime * 0.3;
      b.size += deltaTime * 2;
      return b.opacity > 0 && b.y > 0;
    });
  }

  private addEvent(type: CycleEvent['type'], data: Record<string, unknown>): void {
    this.eventHistory.push({
      timestamp: Date.now(),
      type,
      data,
    });
    if (this.eventHistory.length > 50) {
      this.eventHistory.shift();
    }
  }

  getEventHistory(): Readonly<CycleEvent[]> {
    return [...this.eventHistory];
  }

  getSStateDistribution(): Readonly<SStateDistribution> {
    return { ...this.sStateDistribution };
  }

  getConfig(): Readonly<KokCycleConfig> {
    return { ...this.config };
  }

  setConfig(config: Partial<KokCycleConfig>): void {
    this.config = { ...this.config, ...config };
  }

  reset(): void {
    this.manganeseCluster.reset();
    this.sStateTransitions.reset();
    this.protonRelease.reset();
    this.electronTransfer.reset();
    this.productInhibition.reset();

    this.sStateDistribution = { S0: 0, S1: 1, S2: 0, S3: 0, S4: 0 };
    this.totalStateTransitions = 0;
    this.electrons = [];
    this.oxygenBubbles = [];
    this.totalOxygen = 0;
    this.score = 0;
    this.cyclesCompleted = 0;
    this.oxygenRate = 0;
    this.eventHistory = [];
    this.isDarkAdapted = true;
    this.electronIdCounter = 0;
    this.bubbleIdCounter = 0;
  }

  darkAdapt(): void {
    this.setLightIntensity(0);
    this.manganeseCluster.darkAdapt();
    this.isDarkAdapted = true;
  }
}
