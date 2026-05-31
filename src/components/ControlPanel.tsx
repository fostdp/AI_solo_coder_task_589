import React from 'react';
import { Sun, Zap, RotateCcw, Play, Pause } from 'lucide-react';

interface ControlPanelProps {
  lightIntensity: number;
  protonGradient: number;
  isRunning: boolean;
  onLightChange: (value: number) => void;
  onProtonChange: (value: number) => void;
  onToggleRun: () => void;
  onReset: () => void;
  onResetDark: () => void;
}

const ControlPanel: React.FC<ControlPanelProps> = ({
  lightIntensity,
  protonGradient,
  isRunning,
  onLightChange,
  onProtonChange,
  onToggleRun,
  onReset,
  onResetDark,
}) => {
  return (
    <div className="bg-slate-800/80 backdrop-blur-sm rounded-xl p-6 border border-slate-700 shadow-xl">
      <h2 className="text-xl font-bold text-white mb-6 flex items-center gap-2">
        <Zap className="w-5 h-5 text-yellow-400" />
        控制面板
      </h2>

      <div className="space-y-6">
        <div className="space-y-3">
          <div className="flex justify-between items-center">
            <label className="flex items-center gap-2 text-slate-300 font-medium">
              <Sun className="w-4 h-4 text-yellow-400" />
              光照强度
            </label>
            <span className="text-yellow-400 font-bold font-mono">
              {lightIntensity}%
            </span>
          </div>
          <div className="relative">
            <input
              type="range"
              min="0"
              max="100"
              value={lightIntensity}
              onChange={(e) => onLightChange(Number(e.target.value))}
              className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer
                         [&::-webkit-slider-thumb]:appearance-none
                         [&::-webkit-slider-thumb]:w-5
                         [&::-webkit-slider-thumb]:h-5
                         [&::-webkit-slider-thumb]:rounded-full
                         [&::-webkit-slider-thumb]:bg-yellow-400
                         [&::-webkit-slider-thumb]:shadow-lg
                         [&::-webkit-slider-thumb]:shadow-yellow-400/50
                         [&::-webkit-slider-thumb]:cursor-pointer
                         [&::-webkit-slider-thumb]:transition-all
                         [&::-webkit-slider-thumb]:hover:scale-110"
            />
            <div 
              className="absolute top-0 left-0 h-2 rounded-lg bg-gradient-to-r from-yellow-600 to-yellow-400 pointer-events-none"
              style={{ width: `${lightIntensity}%` }}
            />
          </div>
          <div className="flex justify-between text-xs text-slate-500">
            <span>暗 (0%)</span>
            <span>强光 (100%)</span>
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex justify-between items-center">
            <label className="flex items-center gap-2 text-slate-300 font-medium">
              <Zap className="w-4 h-4 text-cyan-400" />
              质子梯度
            </label>
            <span className="text-cyan-400 font-bold font-mono">
              {protonGradient}%
            </span>
          </div>
          <div className="relative">
            <input
              type="range"
              min="0"
              max="100"
              value={protonGradient}
              onChange={(e) => onProtonChange(Number(e.target.value))}
              className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer
                         [&::-webkit-slider-thumb]:appearance-none
                         [&::-webkit-slider-thumb]:w-5
                         [&::-webkit-slider-thumb]:h-5
                         [&::-webkit-slider-thumb]:rounded-full
                         [&::-webkit-slider-thumb]:bg-cyan-400
                         [&::-webkit-slider-thumb]:shadow-lg
                         [&::-webkit-slider-thumb]:shadow-cyan-400/50
                         [&::-webkit-slider-thumb]:cursor-pointer
                         [&::-webkit-slider-thumb]:transition-all
                         [&::-webkit-slider-thumb]:hover:scale-110"
            />
            <div 
              className="absolute top-0 left-0 h-2 rounded-lg bg-gradient-to-r from-cyan-600 to-cyan-400 pointer-events-none"
              style={{ width: `${protonGradient}%` }}
            />
          </div>
          <div className="flex justify-between text-xs text-slate-500">
            <span>低梯度</span>
            <span>高梯度</span>
          </div>
        </div>

        <div className="pt-4 border-t border-slate-700 space-y-3">
          <button
            onClick={onToggleRun}
            className={`w-full py-3 px-4 rounded-lg font-bold transition-all flex items-center justify-center gap-2
              ${isRunning 
                ? 'bg-red-600 hover:bg-red-700 text-white shadow-lg shadow-red-600/30' 
                : 'bg-green-600 hover:bg-green-700 text-white shadow-lg shadow-green-600/30'
              }`}
          >
            {isRunning ? (
              <>
                <Pause className="w-5 h-5" />
                暂停模拟
              </>
            ) : (
              <>
                <Play className="w-5 h-5" />
                开始模拟
              </>
            )}
          </button>

          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={onReset}
              className="py-2 px-4 rounded-lg font-medium bg-slate-700 hover:bg-slate-600 
                         text-slate-300 transition-all flex items-center justify-center gap-2"
            >
              <RotateCcw className="w-4 h-4" />
              全部重置
            </button>
            <button
              onClick={onResetDark}
              className="py-2 px-4 rounded-lg font-medium bg-emerald-700 hover:bg-emerald-600 
                         text-white transition-all flex items-center justify-center gap-2"
            >
              <RotateCcw className="w-4 h-4" />
              暗适应重置
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ControlPanel;
