import React from 'react';
import { Droplets, Wind, Trophy, RefreshCw, Activity, Gauge, AlertTriangle, BarChart3 } from 'lucide-react';
import { S_STATE_COLORS, S_STATE_LABELS, SimulationState, SStateDistribution } from '../types';

interface DataPanelProps {
  state: SimulationState;
  efficiency: number;
}

const DataPanel: React.FC<DataPanelProps> = ({ state, efficiency }) => {
  const getEfficiencyColor = (eff: number) => {
    if (eff >= 0.8) return 'text-green-400';
    if (eff >= 0.5) return 'text-yellow-400';
    return 'text-red-400';
  };

  const getEfficiencyLabel = (eff: number) => {
    if (eff >= 0.8) return '优秀';
    if (eff >= 0.5) return '良好';
    return '低效';
  };

  return (
    <div className="bg-slate-800/80 backdrop-blur-sm rounded-xl p-6 border border-slate-700 shadow-xl">
      <h2 className="text-xl font-bold text-white mb-6 flex items-center gap-2">
        <Activity className="w-5 h-5 text-green-400" />
        实时数据
      </h2>

      <div className="grid grid-cols-2 gap-4">
        <div className="bg-slate-900/50 rounded-lg p-4 border border-slate-700">
          <div className="flex items-center gap-2 text-slate-400 text-sm mb-2">
            <Gauge className="w-4 h-4" />
            锰簇状态
          </div>
          <div className="flex items-center gap-3">
            <div 
              className="w-8 h-8 rounded-full flex items-center justify-center shadow-lg"
              style={{ 
                backgroundColor: S_STATE_COLORS[state.sState],
                boxShadow: `0 0 20px ${S_STATE_COLORS[state.sState]}`
              }}
            >
              <span className="text-white text-xs font-bold">
                {state.sState.charAt(1)}
              </span>
            </div>
            <div>
              <div className="text-white font-bold text-lg">
                {S_STATE_LABELS[state.sState]}
              </div>
              <div className="text-xs text-slate-500">
                {state.isDarkAdapted ? '暗适应稳定' : '活性状态'}
              </div>
            </div>
          </div>
        </div>

        <div className="bg-slate-900/50 rounded-lg p-4 border border-slate-700">
          <div className="flex items-center gap-2 text-slate-400 text-sm mb-2">
            <Wind className="w-4 h-4" />
            氧气释放速率
          </div>
          <div className="text-white font-bold text-2xl">
            {(state.oxygenRate * 100).toFixed(1)}
            <span className="text-sm text-slate-400 ml-1">%</span>
          </div>
          <div className="mt-2 h-2 bg-slate-700 rounded-full overflow-hidden">
            <div 
              className="h-full bg-gradient-to-r from-blue-500 to-cyan-400 transition-all duration-300"
              style={{ width: `${state.oxygenRate * 100}%` }}
            />
          </div>
        </div>

        <div className="bg-slate-900/50 rounded-lg p-4 border border-slate-700">
          <div className="flex items-center gap-2 text-slate-400 text-sm mb-2">
            <Droplets className="w-4 h-4" />
            累计产氧量
          </div>
          <div className="text-white font-bold text-2xl">
            {state.totalOxygen}
            <span className="text-sm text-slate-400 ml-1">分子</span>
          </div>
          <div className="text-xs text-slate-500 mt-1">
            H₂O → O₂ + 4H⁺ + 4e⁻
          </div>
        </div>

        <div className="bg-slate-900/50 rounded-lg p-4 border border-slate-700">
          <div className="flex items-center gap-2 text-slate-400 text-sm mb-2">
            <RefreshCw className="w-4 h-4" />
            循环完成
          </div>
          <div className="text-white font-bold text-2xl">
            {state.cyclesCompleted}
            <span className="text-sm text-slate-400 ml-1">次</span>
          </div>
          <div className="text-xs text-slate-500 mt-1">
            Kok 循环次数
          </div>
        </div>

        <div className="bg-slate-900/50 rounded-lg p-4 border border-slate-700">
          <div className="flex items-center gap-2 text-slate-400 text-sm mb-2">
            <AlertTriangle className="w-4 h-4" />
            产物抑制因子
          </div>
          <div className={`font-bold text-2xl ${
            state.productInhibitionFactor >= 0.8 ? 'text-green-400' :
            state.productInhibitionFactor >= 0.5 ? 'text-yellow-400' : 'text-red-400'
          }`}>
            {(state.productInhibitionFactor * 100).toFixed(0)}
            <span className="text-sm text-slate-400 ml-1">%</span>
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {state.productInhibitionFactor < 0.8 ? '质子梯度过高' : '正常水平'}
          </div>
        </div>

        <div className="col-span-2 bg-slate-900/50 rounded-lg p-4 border border-slate-700">
          <div className="flex items-center gap-2 text-slate-400 text-sm mb-3">
            <Trophy className="w-4 h-4" />
            得分与效率
          </div>
          <div className="flex items-center justify-between">
            <div>
              <div className="text-3xl font-bold text-yellow-400">
                {state.score.toLocaleString()}
              </div>
              <div className="text-xs text-slate-500">总得分</div>
            </div>
            <div className="text-right">
              <div className={`text-2xl font-bold ${getEfficiencyColor(efficiency)}`}>
                {(efficiency * 100).toFixed(0)}%
              </div>
              <div className="text-xs text-slate-500">
                效率: {getEfficiencyLabel(efficiency)}
              </div>
            </div>
          </div>
          <div className="mt-3 h-3 bg-slate-700 rounded-full overflow-hidden">
            <div 
              className={`h-full transition-all duration-500 rounded-full ${
                efficiency >= 0.8 ? 'bg-gradient-to-r from-green-600 to-green-400' :
                efficiency >= 0.5 ? 'bg-gradient-to-r from-yellow-600 to-yellow-400' :
                'bg-gradient-to-r from-red-600 to-red-400'
              }`}
              style={{ width: `${efficiency * 100}%` }}
            />
          </div>
        </div>
      </div>

      <div className="mt-6 p-4 bg-slate-900/30 rounded-lg border border-slate-700">
        <h3 className="text-sm font-medium text-slate-400 mb-3 flex items-center gap-2">
          <BarChart3 className="w-4 h-4" />
          S态分布统计
        </h3>
        <div className="space-y-2">
          {(['S0', 'S1', 'S2', 'S3', 'S4'] as const).map((s) => {
            const total = Object.values(state.sStateDistribution).reduce((a, b) => a + b, 0);
            const percentage = total > 0 ? (state.sStateDistribution[s] / total) * 100 : 0;
            return (
              <div key={s} className="flex items-center gap-3">
                <div 
                  className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 ${
                    state.sState === s ? 'ring-2 ring-white ring-offset-1 ring-offset-slate-900' : ''
                  }`}
                  style={{ 
                    backgroundColor: S_STATE_COLORS[s],
                  }}
                >
                  <span className="text-white">{s.charAt(1)}</span>
                </div>
                <div className="flex-1 h-3 bg-slate-700 rounded-full overflow-hidden">
                  <div 
                    className="h-full rounded-full transition-all duration-300"
                    style={{ 
                      width: `${percentage}%`,
                      backgroundColor: S_STATE_COLORS[s],
                    }}
                  />
                </div>
                <span className="text-xs text-slate-400 w-12 text-right">
                  {percentage.toFixed(1)}%
                </span>
              </div>
            );
          })}
        </div>
        <div className="mt-3 text-xs text-slate-500 text-center">
          当前状态: {S_STATE_LABELS[state.sState]} | S₄ → S₀ 释放 O₂
        </div>
      </div>
    </div>
  );
};

export default DataPanel;
