import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Leaf, Database, Info } from 'lucide-react';
import CanvasView from '../components/CanvasView';
import ControlPanel from '../components/ControlPanel';
import DataPanel from '../components/DataPanel';
import { KokCycleEngine } from '../engine/KokCycle';
import { CycleRecord } from '../types';

const Home: React.FC = () => {
  const engineRef = useRef<KokCycleEngine>(new KokCycleEngine());
  const [simulationState, setSimulationState] = useState(engineRef.current.getState());
  const [isRunning, setIsRunning] = useState(false);
  const [records, setRecords] = useState<CycleRecord[]>([]);
  const [showRecords, setShowRecords] = useState(false);
  const animationRef = useRef<number>();
  const lastTimeRef = useRef<number>(0);

  useEffect(() => {
    loadRecords();
  }, []);

  const loadRecords = async () => {
    try {
      const response = await fetch('/api/records');
      if (response.ok) {
        const data = await response.json();
        setRecords(data);
      }
    } catch (error) {
      console.error('Failed to load records:', error);
    }
  };

  const saveRecord = useCallback(async () => {
    const state = engineRef.current.getState();
    if (state.cyclesCompleted > 0) {
      const record: CycleRecord = {
        timestamp: Date.now(),
        duration: engineRef.current.getSimulationDuration(),
        lightIntensity: state.lightIntensity,
        protonGradient: state.protonGradient,
        cyclesCompleted: state.cyclesCompleted,
        totalOxygen: state.totalOxygen,
        finalScore: state.score,
        efficiency: engineRef.current.calculateEfficiency(),
        sStateDistribution: { ...state.sStateDistribution },
        avgProductInhibition: state.productInhibitionFactor,
        sStateTimeSeries: JSON.parse(JSON.stringify(engineRef.current.getSStateTimeSeries())),
        protonTimeSeries: [...engineRef.current.getProtonTimeSeries()],
      };

      try {
        const response = await fetch('/api/records', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(record),
        });
        if (response.ok) {
          loadRecords();
        }
      } catch (error) {
        console.error('Failed to save record:', error);
      }
    }
  }, []);

  const animate = useCallback((timestamp: number) => {
    if (!lastTimeRef.current) lastTimeRef.current = timestamp;
    const deltaTime = (timestamp - lastTimeRef.current) / 1000;
    lastTimeRef.current = timestamp;

    if (isRunning) {
      engineRef.current.update(deltaTime);
    }

    setSimulationState({ ...engineRef.current.getState() });
    animationRef.current = requestAnimationFrame(animate);
  }, [isRunning]);

  useEffect(() => {
    animationRef.current = requestAnimationFrame(animate);

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [animate]);

  const handleLightChange = (value: number) => {
    engineRef.current.setLightIntensity(value);
  };

  const handleProtonChange = (value: number) => {
    engineRef.current.setProtonGradient(value);
  };

  const handleToggleRun = () => {
    if (isRunning) {
      saveRecord();
    }
    setIsRunning(!isRunning);
  };

  const handleReset = () => {
    saveRecord();
    engineRef.current.reset();
    setIsRunning(false);
    setSimulationState({ ...engineRef.current.getState() });
  };

  const handleResetDark = () => {
    engineRef.current.resetDarkAdaptation();
    setSimulationState({ ...engineRef.current.getState() });
  };

  const efficiency = engineRef.current.calculateEfficiency();

  const formatDate = (timestamp: number) => {
    return new Date(timestamp).toLocaleString('zh-CN');
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
      <header className="bg-slate-900/80 backdrop-blur-sm border-b border-slate-700 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-gradient-to-br from-green-500 to-emerald-600 rounded-lg flex items-center justify-center shadow-lg shadow-green-500/30">
                <Leaf className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-white">光合系统II 水裂解放氧模拟</h1>
                <p className="text-xs text-slate-400">Photosystem II Oxygen Evolution Simulator</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={() => setShowRecords(!showRecords)}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-all ${
                  showRecords 
                    ? 'bg-emerald-600 text-white' 
                    : 'bg-slate-700 hover:bg-slate-600 text-slate-300'
                }`}
              >
                <Database className="w-4 h-4" />
                历史记录
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6">
        {showRecords ? (
          <div className="bg-slate-800/80 backdrop-blur-sm rounded-xl p-6 border border-slate-700">
            <h2 className="text-xl font-bold text-white mb-6 flex items-center gap-2">
              <Database className="w-5 h-5 text-emerald-400" />
              催化循环历史记录
            </h2>
            {records.length === 0 ? (
              <div className="text-center py-12 text-slate-400">
                <Database className="w-12 h-12 mx-auto mb-4 opacity-50" />
                <p>暂无记录</p>
                <p className="text-sm">完成模拟后点击"暂停"或"全部重置"将自动保存记录</p>
              </div>
            ) : (
              <div className="space-y-4">
                {records.slice().reverse().map((record, index) => (
                  <div key={index} className="bg-slate-900/50 rounded-lg border border-slate-700 overflow-hidden">
                    <div className="p-4 flex items-center justify-between hover:bg-slate-700/20 transition-colors cursor-pointer">
                      <div className="flex items-center gap-4">
                        <span className="text-slate-400 text-sm">{formatDate(record.timestamp)}</span>
                        <span className="text-yellow-400">光照: {record.lightIntensity}%</span>
                        <span className="text-cyan-400">质子: {record.protonGradient}%</span>
                      </div>
                      <div className="flex items-center gap-6">
                        <span className="text-white">循环: {record.cyclesCompleted}</span>
                        <span className="text-blue-400">O₂: {record.totalOxygen}</span>
                        <span className="text-emerald-400 font-bold">得分: {record.finalScore}</span>
                        <span className={`font-bold ${
                          record.efficiency >= 0.8 ? 'text-green-400' :
                          record.efficiency >= 0.5 ? 'text-yellow-400' : 'text-red-400'
                        }`}>
                          效率: {(record.efficiency * 100).toFixed(0)}%
                        </span>
                      </div>
                    </div>
                    
                    {record.sStateDistribution && (
                      <div className="px-4 pb-4 pt-2 border-t border-slate-700/50 bg-slate-900/30">
                        <div className="flex items-center justify-between mb-3">
                          <span className="text-sm text-slate-400">锰簇S态分布统计</span>
                          {record.avgProductInhibition !== undefined && (
                            <span className={`text-sm ${
                              record.avgProductInhibition >= 0.8 ? 'text-green-400' :
                              record.avgProductInhibition >= 0.5 ? 'text-yellow-400' : 'text-red-400'
                            }`}>
                              产物抑制: {(record.avgProductInhibition * 100).toFixed(0)}%
                            </span>
                          )}
                        </div>
                        <div className="flex gap-2">
                          {(['S0', 'S1', 'S2', 'S3', 'S4'] as const).map((s) => {
                            const dist = record.sStateDistribution || { S0: 0, S1: 0, S2: 0, S3: 0, S4: 0 };
                            const total = Object.values(dist).reduce((a, b) => a + b, 0);
                            const percentage = total > 0 ? (dist[s] / total) * 100 : 0;
                            const colors = {
                              S0: '#6B7280',
                              S1: '#22C55E',
                              S2: '#EAB308',
                              S3: '#F97316',
                              S4: '#EF4444',
                            };
                            return (
                              <div key={s} className="flex-1 text-center">
                                <div 
                                  className="h-12 rounded-t-lg flex items-end justify-center pb-1"
                                  style={{ 
                                    background: `linear-gradient(to top, ${colors[s]} ${percentage}%, transparent ${percentage}%)`
                                  }}
                                >
                                  <span className="text-xs text-white font-bold">
                                    {percentage.toFixed(1)}%
                                  </span>
                                </div>
                                <div 
                                  className="text-xs py-1 rounded-b-lg font-medium"
                                  style={{ backgroundColor: colors[s], color: 'white' }}
                                >
                                  {s.charAt(0)}ₛ{s.charAt(1)}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2">
              <CanvasView 
                state={simulationState} 
                width={800} 
                height={600} 
              />
              
              <div className="mt-4 bg-slate-800/60 backdrop-blur-sm rounded-xl p-4 border border-slate-700">
                <div className="flex items-start gap-3">
                  <Info className="w-5 h-5 text-blue-400 flex-shrink-0 mt-0.5" />
                  <div className="text-sm text-slate-300">
                    <p className="font-medium text-slate-200 mb-1">暗适应基线归零说明</p>
                    <p className="text-slate-400">
                      当光照强度设为 0% 并持续 3 秒后，系统将自动进入暗适应状态。
                      此时锰簇 S 态将稳定在 S₁ 态，且无氧气释放。重新开启光照时，将从 S₁ 态开始循环。
                      这确保了模拟的生物学准确性，避免了暗处虚假放氧现象。
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-6">
              <ControlPanel
                lightIntensity={simulationState.lightIntensity}
                protonGradient={simulationState.protonGradient}
                isRunning={isRunning}
                onLightChange={handleLightChange}
                onProtonChange={handleProtonChange}
                onToggleRun={handleToggleRun}
                onReset={handleReset}
                onResetDark={handleResetDark}
              />

              <DataPanel
                state={simulationState}
                efficiency={efficiency}
              />
            </div>
          </div>
        )}
      </main>

      <footer className="mt-12 py-6 border-t border-slate-700">
        <div className="max-w-7xl mx-auto px-4 text-center text-sm text-slate-500">
          <p>光合系统II 水裂解放氧模拟 | Kok 循环模型</p>
          <p className="mt-1">2H₂O → O₂ + 4H⁺ + 4e⁻</p>
        </div>
      </footer>
    </div>
  );
};

export default Home;
