import React, { useEffect, useRef } from 'react';
import { audioEngine } from '../audio/audioEngine';

interface OscilloscopeProps {
  height?: number;
  className?: string;
}

export const Oscilloscope: React.FC<OscilloscopeProps> = ({ height = 64, className = '' }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const buffer = new Uint8Array(new ArrayBuffer(512));
    let rafId = 0;

    const draw = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      const w = Math.max(120, Math.floor(rect.width * dpr));
      const h = Math.max(40, Math.floor(height * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }

      audioEngine.getWaveformData(buffer);

      ctx.fillStyle = '#07080a';
      ctx.fillRect(0, 0, w, h);

      // Center zero line
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, h / 2);
      ctx.lineTo(w, h / 2);
      ctx.stroke();

      // Waveform
      ctx.strokeStyle = '#e02424';
      ctx.lineWidth = Math.max(1.5, dpr * 1.4);
      ctx.beginPath();
      const slice = w / buffer.length;
      for (let i = 0; i < buffer.length; i++) {
        const v = (buffer[i] - 128) / 128;
        const x = i * slice;
        const y = h / 2 + v * (h * 0.42);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [height]);

  return (
    <canvas
      ref={canvasRef}
      style={{ height }}
      className={`w-full block rounded-md border border-[#242931] bg-[#07080a] ${className}`}
      aria-label="Oscyloskop sygnału audio"
    />
  );
};
