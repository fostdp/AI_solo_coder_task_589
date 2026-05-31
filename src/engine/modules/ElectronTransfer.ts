import { SState } from '../../types';

export interface Electron {
  id: number;
  source: SState | 'water';
  energy: number;
  createdAt: number;
  currentStep: number;
  totalSteps: number;
  progress: number;
  status: 'active' | 'transferred' | 'lost';
}

export interface ElectronTransferConfig {
  transferRate: number;
  quantumYield: number;
  recombinationRate: number;
  maxElectronPool: number;
  electronEnergyBase: number;
  psiiEnergyLevel: number;
}

export interface ElectronTransferState {
  activeElectrons: Electron[];
  electronPool: number;
  transferredCount: number;
  lostCount: number;
  totalElectronsExtracted: number;
  currentTransferRate: number;
  quantumEfficiency: number;
}

export class ElectronTransfer {
  private config: ElectronTransferConfig;
  private state: ElectronTransferState;
  private electronIdCounter: number;
  private transferHistory: Array<{
    timestamp: number;
    electrons: number;
    source: SState | 'water';
  }>;

  private static readonly ELECTRON_TRANSFER_STEPS = [
    'MnCluster', 'Yz', 'P680', 'Pheo', 'QA', 'QB', 'PQPool'
  ];

  constructor(config?: Partial<ElectronTransferConfig>) {
    this.config = {
      transferRate: 1.0,
      quantumYield: 0.85,
      recombinationRate: 0.05,
      maxElectronPool: 50,
      electronEnergyBase: 1.5,
      psiiEnergyLevel: 1.8,
      ...config,
    };
    this.state = {
      activeElectrons: [],
      electronPool: 0,
      transferredCount: 0,
      lostCount: 0,
      totalElectronsExtracted: 0,
      currentTransferRate: 0,
      quantumEfficiency: this.config.quantumYield,
    };
    this.electronIdCounter = 0;
    this.transferHistory = [];
  }

  getState(): Readonly<ElectronTransferState> {
    return {
      ...this.state,
      activeElectrons: [...this.state.activeElectrons],
    };
  }

  getActiveElectrons(): Readonly<Electron[]> {
    return [...this.state.activeElectrons];
  }

  getElectronPool(): number {
    return this.state.electronPool;
  }

  getTotalTransferred(): number {
    return this.state.transferredCount;
  }

  getQuantumEfficiency(): number {
    return this.state.quantumEfficiency;
  }

  extractElectrons(count: number, source: SState | 'water' = 'water'): number {
    const effectiveCount = Math.min(
      count,
      this.config.maxElectronPool - this.state.electronPool
    );

    if (effectiveCount <= 0) return 0;

    const successfulExtractions = Math.floor(
      effectiveCount * this.config.quantumYield
    );

    for (let i = 0; i < successfulExtractions; i++) {
      this.state.activeElectrons.push({
        id: this.electronIdCounter++,
        source,
        energy: this.config.electronEnergyBase,
        createdAt: Date.now(),
        currentStep: 0,
        totalSteps: ElectronTransfer.ELECTRON_TRANSFER_STEPS.length,
        progress: 0,
        status: 'active',
      });
    }

    this.state.totalElectronsExtracted += successfulExtractions;
    this.state.electronPool += successfulExtractions;

    this.transferHistory.push({
      timestamp: Date.now(),
      electrons: successfulExtractions,
      source,
    });

    if (this.transferHistory.length > 30) {
      this.transferHistory.shift();
    }

    return successfulExtractions;
  }

  update(deltaTime: number, lightIntensity: number): {
    transferred: number;
    lost: number;
    currentElectronCount: number;
  } {
    let transferred = 0;
    let lost = 0;

    const effectiveTransferRate = this.config.transferRate * 
                                (lightIntensity / 100) * 
                                this.config.quantumYield;

    this.state.currentTransferRate = effectiveTransferRate;

    this.state.activeElectrons = this.state.activeElectrons.filter(electron => {
      if (electron.status !== 'active') return false;

      electron.progress += effectiveTransferRate * deltaTime;
      electron.currentStep = Math.floor(
        electron.progress * electron.totalSteps
      );

      const energyLoss = deltaTime * 0.1;
      electron.energy = Math.max(0, electron.energy - energyLoss);

      if (Math.random() < this.config.recombinationRate * deltaTime) {
        electron.status = 'lost';
        lost++;
        this.state.lostCount++;
        this.state.electronPool--;
        return false;
      }

      if (electron.progress >= 1.0) {
        electron.status = 'transferred';
        transferred++;
        this.state.transferredCount++;
        this.state.electronPool--;
        return false;
      }

      return true;
    });

    this.updateQuantumEfficiency(lightIntensity);

    return {
      transferred,
      lost,
      currentElectronCount: this.state.activeElectrons.length,
    };
  }

  private updateQuantumEfficiency(lightIntensity: number): void {
    const lightFactor = lightIntensity / 100;
    const optimalLight = 0.7;
    const lightEfficiency = 1 - Math.abs(lightFactor - optimalLight) * 0.5;
    
    const poolFactor = 1 - (this.state.electronPool / this.config.maxElectronPool) * 0.3;
    
    this.state.quantumEfficiency = this.config.quantumYield * lightEfficiency * poolFactor;
  }

  getElectronTransferRate(): number {
    const now = Date.now();
    const window = 1000;
    
    const recentTransfers = this.transferHistory.filter(
      h => now - h.timestamp < window
    );
    
    const total = recentTransfers.reduce((sum, h) => sum + h.electrons, 0);
    return total / (window / 1000);
  }

  getElectronsBySource(): Record<SState | 'water' | string, number> {
    const counts: Record<string, number> = {};
    
    this.state.activeElectrons.forEach(e => {
      counts[e.source] = (counts[e.source] || 0) + 1;
    });
    
    return counts;
  }

  getAverageElectronEnergy(): number {
    if (this.state.activeElectrons.length === 0) return 0;
    
    const total = this.state.activeElectrons.reduce(
      (sum, e) => sum + e.energy, 0
    );
    return total / this.state.activeElectrons.length;
  }

  isElectronPoolFull(): boolean {
    return this.state.electronPool >= this.config.maxElectronPool * 0.9;
  }

  getBackPressureFactor(): number {
    const poolFactor = this.state.electronPool / this.config.maxElectronPool;
    return 1 - poolFactor * 0.4;
  }

  reset(): void {
    this.state = {
      activeElectrons: [],
      electronPool: 0,
      transferredCount: 0,
      lostCount: 0,
      totalElectronsExtracted: 0,
      currentTransferRate: 0,
      quantumEfficiency: this.config.quantumYield,
    };
    this.transferHistory = [];
  }

  getConfig(): Readonly<ElectronTransferConfig> {
    return { ...this.config };
  }

  setConfig(config: Partial<ElectronTransferConfig>): void {
    this.config = { ...this.config, ...config };
  }
}
