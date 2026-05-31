import React, { useEffect, useRef, useCallback } from 'react';
import { SimulationState, S_STATE_COLORS, S_STATE_LABELS } from '../types';

interface CanvasViewProps {
  state: SimulationState;
  width?: number;
  height?: number;
}

const CanvasView: React.FC<CanvasViewProps> = ({ state, width = 800, height = 600 }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const backBufferRef = useRef<HTMLCanvasElement | null>(null);
  const animationRef = useRef<number>();
  const timeRef = useRef<number>(0);

  const initBackBuffer = useCallback(() => {
    if (!backBufferRef.current) {
      backBufferRef.current = document.createElement('canvas');
    }
    backBufferRef.current.width = width;
    backBufferRef.current.height = height;
    return backBufferRef.current.getContext('2d');
  }, [width, height]);

  const swapBuffers = useCallback(() => {
    const canvas = canvasRef.current;
    const backBuffer = backBufferRef.current;
    if (!canvas || !backBuffer) return;

    const frontCtx = canvas.getContext('2d');
    if (!frontCtx) return;

    frontCtx.clearRect(0, 0, width, height);
    frontCtx.drawImage(backBuffer, 0, 0);
  }, [width, height]);

  const drawComplex = useCallback((ctx: CanvasRenderingContext2D, time: number) => {
    const centerX = width / 2;
    const centerY = height / 2;

    const gradient = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, 400);
    gradient.addColorStop(0, '#0f2847');
    gradient.addColorStop(1, '#030712');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);

    if (state.lightIntensity > 0) {
      const lightGradient = ctx.createRadialGradient(centerX, 50, 0, centerX, 50, 300);
      lightGradient.addColorStop(0, `rgba(255, 255, 200, ${state.lightIntensity / 200})`);
      lightGradient.addColorStop(1, 'rgba(255, 255, 200, 0)');
      ctx.fillStyle = lightGradient;
      ctx.fillRect(0, 0, width, 200);

      ctx.strokeStyle = `rgba(255, 255, 150, ${state.lightIntensity / 150})`;
      ctx.lineWidth = 2;
      for (let i = 0; i < 8; i++) {
        const x = centerX - 200 + i * 60;
        const glow = Math.sin(time * 2 + i) * 0.5 + 0.5;
        ctx.globalAlpha = glow * (state.lightIntensity / 100);
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x + (Math.random() - 0.5) * 30, 100);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    ctx.save();
    ctx.translate(centerX, centerY);

    const proteinGradient = ctx.createRadialGradient(0, 0, 0, 0, 0, 150);
    proteinGradient.addColorStop(0, '#1e3a5f');
    proteinGradient.addColorStop(0.7, '#0f2847');
    proteinGradient.addColorStop(1, '#0a192f');
    ctx.fillStyle = proteinGradient;
    ctx.beginPath();
    ctx.ellipse(0, 0, 180, 120, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#2d4a6f';
    ctx.lineWidth = 1;
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.ellipse(0, 0, 160 - i * 25, 100 - i * 15, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = '#4ade80';
    ctx.shadowColor = '#4ade80';
    ctx.shadowBlur = 15;
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2;
      const r = 130;
      const x = Math.cos(angle) * r;
      const y = Math.sin(angle) * r * 0.65;
      ctx.beginPath();
      ctx.ellipse(x, y, 12, 6, angle, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.shadowBlur = 0;

    const mnX = 0;
    const mnY = 0;
    const mnClusterColors = ['#8B4513', '#A0522D', '#CD853F', '#DEB887'];
    
    const mnPositions = [
      [-15, -10],
      [15, -10],
      [-10, 15],
      [10, 15],
    ];

    mnPositions.forEach((pos, i) => {
      const pulseScale = 1 + Math.sin(time * 3 + i) * 0.1;
      ctx.fillStyle = mnClusterColors[i];
      ctx.shadowColor = S_STATE_COLORS[state.sState];
      ctx.shadowBlur = state.lightIntensity > 0 ? 20 : 5;
      ctx.beginPath();
      ctx.arc(pos[0], pos[1], 10 * pulseScale, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.shadowBlur = 0;

    ctx.strokeStyle = '#6B7280';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-15, -10);
    ctx.lineTo(15, -10);
    ctx.lineTo(10, 15);
    ctx.lineTo(-10, 15);
    ctx.closePath();
    ctx.stroke();

    ctx.fillStyle = S_STATE_COLORS[state.sState];
    ctx.shadowColor = S_STATE_COLORS[state.sState];
    ctx.shadowBlur = 25;
    ctx.beginPath();
    ctx.arc(0, 0, 55, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px Orbitron, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(S_STATE_LABELS[state.sState], 0, 0);

    if (!state.isDarkAdapted && state.lightIntensity > 0) {
      const nextStates = ['S0', 'S1', 'S2', 'S3', 'S4'];
      const currentIndex = nextStates.indexOf(state.sState);
      const nextIndex = (currentIndex + 1) % 5;
      const nextState = nextStates[nextIndex] as keyof typeof S_STATE_COLORS;

      const progressAngle = -Math.PI / 2 + state.transitionProgress * Math.PI * 2;
      ctx.strokeStyle = S_STATE_COLORS[nextState];
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, 70, -Math.PI / 2, progressAngle);
      ctx.stroke();
    }

    ctx.restore();

    state.electrons.forEach(e => {
      ctx.fillStyle = '#06B6D4';
      ctx.shadowColor = '#06B6D4';
      ctx.shadowBlur = 15;
      ctx.beginPath();
      ctx.arc(e.x, e.y, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    });

    state.oxygenBubbles.forEach(b => {
      ctx.fillStyle = `rgba(147, 197, 253, ${b.opacity})`;
      ctx.shadowColor = '#93C5FD';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.strokeStyle = `rgba(255, 255, 255, ${b.opacity * 0.5})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(b.x - b.size * 0.3, b.y - b.size * 0.3, b.size * 0.25, 0, Math.PI * 2);
      ctx.stroke();
    });

    ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.font = '12px Inter, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('D1/D2 蛋白复合体', 40, 80);
    ctx.fillText('锰簇 (Mn₄CaO₅)', 40, 100);
    ctx.fillText('叶绿素', 40, 120);

    ctx.fillStyle = '#4ade80';
    ctx.fillRect(25, 74, 10, 10);
    ctx.fillStyle = '#8B4513';
    ctx.fillRect(25, 94, 10, 10);
    ctx.fillStyle = '#22C55E';
    ctx.fillRect(25, 114, 10, 10);

    if (state.isDarkAdapted) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
      ctx.fillRect(width / 2 - 100, height - 80, 200, 40);
      ctx.fillStyle = '#22C55E';
      ctx.font = 'bold 16px Orbitron, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('暗适应状态', width / 2, height - 55);
    }
  }, [state, width, height]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const backCtx = initBackBuffer();
    if (!backCtx) return;

    const animate = () => {
      timeRef.current += 0.016;
      
      drawComplex(backCtx, timeRef.current);
      swapBuffers();
      
      animationRef.current = requestAnimationFrame(animate);
    };

    animate();

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [drawComplex, initBackBuffer, swapBuffers]);

  return (
    <div className="relative rounded-xl overflow-hidden shadow-2xl border border-slate-700">
      <canvas
        ref={canvasRef}
        width={width}
        height={height}
        className="block"
      />
    </div>
  );
};

export default CanvasView;
