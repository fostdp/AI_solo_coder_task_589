import { 
  SState, 
  SimulationState, 
  Electron, 
  OxygenBubble, 
  SStateDistribution,
  SStateTimeSeries,
  ProtonReleaseTimeSeries
} from '../types';

export class KokCycleEngine {
  private state: SimulationState;
  private electronIdCounter: number = 0;
  private bubbleIdCounter: number = 0;
  private lastOxygenRelease: number = 0;
  private sStateDistribution: SStateDistribution;
  private totalStateTransitions: number = 0;
  
  private simulationStartTime: number = 0;
  private elapsedTime: number = 0;
  private sStateTimeSeries: SStateTimeSeries;
  private protonTimeSeries: ProtonReleaseTimeSeries[];
  private timeSeriesSampleRate: number = 0.1;
  private lastSampleTime: number = 0;
  private cumulativeProtonsReleased: number = 0;

  constructor() {
    this.sStateDistribution = { S0: 0, S1: 1, S2: 0, S3: 0, S4: 0 };
    this.sStateTimeSeries = { S0: [], S1: [], S2: [], S3: [], S4: [] };
    this.protonTimeSeries = [];
    this.state = {
      sState: 'S1',
      lightIntensity: 0,
      protonGradient: 50,
      oxygenRate: 0,
      totalOxygen: 0,
      score: 0,
      isDarkAdapted: true,
      darkStartTime: Date.now(),
      cyclesCompleted: 0,
      transitionProgress: 0,
      electrons: [],
      oxygenBubbles: [],
      sStateDistribution: this.sStateDistribution,
      productInhibitionFactor: 1.0,
      pmf: 0,
    };
  }

  getState(): Readonly<SimulationState> {
    return this.state;
  }

  getSStateDistribution(): Readonly<SStateDistribution> {
    return this.sStateDistribution;
  }

  getSStateTimeSeries(): Readonly<SStateTimeSeries> {
    return this.sStateTimeSeries;
  }

  getProtonTimeSeries(): Readonly<ProtonReleaseTimeSeries[]> {
    return this.protonTimeSeries;
  }

  getSimulationDuration(): number {
    return this.elapsedTime;
  }

  getCumulativeProtonsReleased(): number {
    return this.cumulativeProtonsReleased;
  }

  setLightIntensity(value: number): void {
    const wasDark = this.state.lightIntensity === 0;
    this.state.lightIntensity = Math.max(0, Math.min(100, value));

    if (this.state.lightIntensity > 0) {
      if (wasDark) {
        this.simulationStartTime = Date.now();
        this.elapsedTime = 0;
        this.lastSampleTime = 0;
        this.cumulativeProtonsReleased = 0;
        this.sStateTimeSeries = { S0: [], S1: [], S2: [], S3: [], S4: [] };
        this.protonTimeSeries = [];
      }
      this.state.darkStartTime = null;
      if (wasDark && this.state.isDarkAdapted) {
        this.state.isDarkAdapted = false;
      }
    } else {
      this.state.darkStartTime = Date.now();
      this.state.isDarkAdapted = true;
      this.state.sState = 'S1';
      this.state.transitionProgress = 0;
      this.state.oxygenRate = 0;
      
      this.sStateDistribution = { S0: 0, S1: 1, S2: 0, S3: 0, S4: 0 };
      this.state.sStateDistribution = { ...this.sStateDistribution };
    }
  }

  setProtonGradient(value: number): void {
    this.state.protonGradient = Math.max(0, Math.min(100, value));
    this.updateProductInhibition();
  }

  private updateProductInhibition(): void {
    const protonGradient = this.state.protonGradient;
    
    if (protonGradient <= 70) {
      this.state.productInhibitionFactor = 1.0;
    } else {
      const excessGradient = (protonGradient - 70) / 30;
      this.state.productInhibitionFactor = Math.max(0.1, 1 - excessGradient * 0.9);
    }
  }

  private sampleTimeSeries(): void {
    if (this.state.lightIntensity === 0 || this.state.isDarkAdapted) {
      return;
    }

    this.elapsedTime = (Date.now() - this.simulationStartTime) / 1000;

    if (this.elapsedTime - this.lastSampleTime >= this.timeSeriesSampleRate) {
      this.lastSampleTime = this.elapsedTime;

      const totalTransitions = Math.max(1, this.totalStateTransitions);
      (Object.keys(this.sStateDistribution) as SState[]).forEach(state => {
        this.sStateTimeSeries[state].push({
          time: this.elapsedTime,
          value: this.sStateDistribution[state] / totalTransitions,
        });
      });

      const lumenConcentration = 0.1 + (this.state.protonGradient / 100) * 0.9;
      const pmf = 0.06 * Math.log10(lumenConcentration / 0.1) + 0.05;
      this.state.pmf = pmf;

      this.protonTimeSeries.push({
        time: this.elapsedTime,
        lumenConcentration,
        gradient: this.state.protonGradient,
        pmf,
        protonsReleased: this.cumulativeProtonsReleased,
      });
    }
  }

  resetDarkAdaptation(): void {
    this.state.sState = 'S1';
    this.state.isDarkAdapted = true;
    this.state.darkStartTime = Date.now();
    this.state.oxygenRate = 0;
    this.state.transitionProgress = 0;
    
    this.sStateDistribution = { S0: 0, S1: 1, S2: 0, S3: 0, S4: 0 };
    this.totalStateTransitions = 0;
    this.state.sStateDistribution = { ...this.sStateDistribution };
  }

  private checkDarkAdaptation(): void {
    if (this.state.lightIntensity === 0) {
      if (!this.state.isDarkAdapted) {
        this.state.isDarkAdapted = true;
        this.state.sState = 'S1';
        this.state.oxygenRate = 0;
        this.state.transitionProgress = 0;
        
        this.sStateDistribution = { S0: 0, S1: 1, S2: 0, S3: 0, S4: 0 };
        this.state.sStateDistribution = { ...this.sStateDistribution };
      }
    } else {
      this.state.darkStartTime = null;
      this.state.isDarkAdapted = false;
    }
  }

  private calculateTransitionRate(): number {
    if (this.state.lightIntensity === 0) {
      return 0;
    }
    
    const baseRate = 0.8;
    const lightFactor = this.state.lightIntensity / 100;
    const optimalProtonFactor = 1 - Math.abs(this.state.protonGradient - 50) / 50;
    const protonFactor = 0.5 + 0.5 * optimalProtonFactor;
    
    return baseRate * lightFactor * protonFactor * this.state.productInhibitionFactor;
  }

  private getNextState(current: SState): SState {
    const states: SState[] = ['S0', 'S1', 'S2', 'S3', 'S4'];
    const currentIndex = states.indexOf(current);
    return states[(currentIndex + 1) % 5];
  }

  private recordStateDistribution(state: SState): void {
    this.sStateDistribution[state]++;
    this.totalStateTransitions++;
    this.state.sStateDistribution = { ...this.sStateDistribution };
  }

  private releaseOxygen(): void {
    if (this.state.productInhibitionFactor < 0.3) {
      return;
    }
    
    const oxygenMultiplier = this.state.productInhibitionFactor;
    const oxygenAmount = Math.max(0.1, oxygenMultiplier);
    
    this.state.totalOxygen += oxygenAmount;
    this.state.oxygenRate = oxygenMultiplier;
    this.lastOxygenRelease = Date.now();

    const bubbleCount = Math.max(1, Math.floor(3 * oxygenMultiplier));
    for (let i = 0; i < bubbleCount; i++) {
      this.state.oxygenBubbles.push({
        id: this.bubbleIdCounter++,
        x: 400 + (Math.random() - 0.5) * 60,
        y: 300 + (Math.random() - 0.5) * 40,
        size: 8 + Math.random() * 8 * oxygenMultiplier,
        opacity: 0.8 * oxygenMultiplier,
        vy: -1 - Math.random() * 0.5,
      });
    }

    this.createElectron();
    this.calculateScore();
  }

  private createElectron(): void {
    this.state.electrons.push({
      id: this.electronIdCounter++,
      x: 400,
      y: 300,
      targetX: 600,
      targetY: 200,
      progress: 0,
      active: true,
    });
  }

  private calculateScore(): void {
    const efficiency = this.calculateEfficiency();
    const cycleScore = Math.floor(100 * efficiency * this.state.productInhibitionFactor);
    this.state.score += cycleScore;
    this.state.cyclesCompleted++;
  }

  calculateEfficiency(): number {
    if (this.state.lightIntensity === 0) {
      return 0;
    }
    
    const lightEfficiency = 1 - Math.abs(this.state.lightIntensity - 70) / 70;
    const protonEfficiency = 1 - Math.abs(this.state.protonGradient - 50) / 50;
    
    const baseEfficiency = 0.6 * Math.max(0, lightEfficiency) + 0.4 * Math.max(0, protonEfficiency);
    return Math.max(0, baseEfficiency * this.state.productInhibitionFactor);
  }

  private getProtonsPerTransition(state: SState): number {
    const protonReleaseMap: Record<SState, number> = {
      S0: 1,
      S1: 0,
      S2: 1,
      S3: 2,
      S4: 0,
    };
    return protonReleaseMap[state];
  }

  private performStateTransition(deltaTime: number): void {
    if (this.state.lightIntensity === 0 || this.state.isDarkAdapted) {
      return;
    }

    const rate = this.calculateTransitionRate();
    if (rate <= 0) {
      if (Date.now() - this.lastOxygenRelease > 500) {
        this.state.oxygenRate = Math.max(0, this.state.oxygenRate - deltaTime * 2);
      }
      return;
    }

    this.state.transitionProgress += rate * deltaTime;

    if (this.state.transitionProgress >= 1) {
      this.state.transitionProgress = 0;
      
      const currentState = this.state.sState;
      const protonsReleased = this.getProtonsPerTransition(currentState);
      this.cumulativeProtonsReleased += protonsReleased;
      
      if (this.state.sState === 'S4') {
        this.state.sState = 'S0';
        this.releaseOxygen();
      } else {
        this.state.sState = this.getNextState(this.state.sState);
      }
      
      this.recordStateDistribution(this.state.sState);
    }

    if (Date.now() - this.lastOxygenRelease > 1000) {
      this.state.oxygenRate = Math.max(0, this.state.oxygenRate - deltaTime * 2);
    }
  }

  private updateElectrons(deltaTime: number): void {
    this.state.electrons = this.state.electrons.filter(e => {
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
    this.state.oxygenBubbles = this.state.oxygenBubbles.filter(b => {
      b.y += b.vy * deltaTime * 60;
      b.opacity -= deltaTime * 0.3;
      b.size += deltaTime * 2;
      return b.opacity > 0 && b.y > 0;
    });
  }

  update(deltaTime: number): void {
    this.checkDarkAdaptation();
    this.updateProductInhibition();

    if (this.state.isDarkAdapted || this.state.lightIntensity === 0) {
      this.updateOxygenBubbles(deltaTime);
      this.updateElectrons(deltaTime);
      return;
    }

    this.performStateTransition(deltaTime);
    this.updateElectrons(deltaTime);
    this.updateOxygenBubbles(deltaTime);
    this.sampleTimeSeries();
  }

  reset(): void {
    this.sStateDistribution = { S0: 0, S1: 1, S2: 0, S3: 0, S4: 0 };
    this.totalStateTransitions = 0;
    this.simulationStartTime = 0;
    this.elapsedTime = 0;
    this.lastSampleTime = 0;
    this.cumulativeProtonsReleased = 0;
    this.sStateTimeSeries = { S0: [], S1: [], S2: [], S3: [], S4: [] };
    this.protonTimeSeries = [];
    this.state = {
      sState: 'S1',
      lightIntensity: 0,
      protonGradient: 50,
      oxygenRate: 0,
      totalOxygen: 0,
      score: 0,
      isDarkAdapted: true,
      darkStartTime: Date.now(),
      cyclesCompleted: 0,
      transitionProgress: 0,
      electrons: [],
      oxygenBubbles: [],
      sStateDistribution: { ...this.sStateDistribution },
      productInhibitionFactor: 1.0,
      pmf: 0,
    };
  }
}
