import React, { useCallback, useRef } from 'react';

interface RotaryKnobProps {
  label: string;
  subLabel?: string;
  value: number; // 0..1 normalized
  displayValue?: string;
  onChange: (nextNorm: number) => void;
  defaultValue?: number;
  size?: number;
  accentColor?: string;
  learning?: boolean;
  onLearnClick?: () => void;
  className?: string;
}

export const RotaryKnob: React.FC<RotaryKnobProps> = ({
  label,
  subLabel,
  value,
  displayValue,
  onChange,
  defaultValue = 0.5,
  size = 46,
  accentColor = '#e02424',
  learning = false,
  onLearnClick,
  className = '',
}) => {
  const dragRef = useRef<{ startY: number; startVal: number } | null>(null);
  const clamped = Math.max(0, Math.min(1, value));

  // Arc sweep from 135° to 405° (270° total)
  const startAngle = -135;
  const currentAngle = startAngle + clamped * 270;

  const r = size * 0.42;
  const cx = size / 2;
  const cy = size / 2;

  const polar = (deg: number, radius: number) => {
    const rad = ((deg - 90) * Math.PI) / 180;
    return { x: cx + radius * Math.cos(rad), y: cy + radius * Math.sin(rad) };
  };

  const describeArc = (fromDeg: number, toDeg: number, radius: number) => {
    if (Math.abs(toDeg - fromDeg) < 0.5) return '';
    const start = polar(fromDeg, radius);
    const end = polar(toDeg, radius);
    const largeArc = Math.abs(toDeg - fromDeg) > 180 ? 1 : 0;
    return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${radius} ${radius} 0 ${largeArc} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
  };

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (learning && onLearnClick) {
        return;
      }
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      dragRef.current = { startY: e.clientY, startVal: clamped };
    },
    [clamped, learning, onLearnClick]
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!dragRef.current) return;
      const dy = dragRef.current.startY - e.clientY;
      const sensitivity = e.shiftKey ? 460 : 165;
      const next = Math.max(0, Math.min(1, dragRef.current.startVal + dy / sensitivity));
      onChange(next);
    },
    [onChange]
  );

  const handlePointerUp = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (dragRef.current) {
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      dragRef.current = null;
    }
  }, []);

  const handleWheel = useCallback(
    (e: React.WheelEvent<HTMLDivElement>) => {
      e.preventDefault();
      const step = e.shiftKey ? 0.008 : 0.032;
      const delta = e.deltaY < 0 ? step : -step;
      onChange(Math.max(0, Math.min(1, clamped + delta)));
    },
    [clamped, onChange]
  );

  const pointerTip = polar(currentAngle, r * 0.72);
  const pointerBase = polar(currentAngle, r * 0.22);

  return (
    <div className={`flex flex-col items-center select-none ${className}`}>
      <div
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(clamped * 100)}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onDoubleClick={() => onChange(defaultValue)}
        onWheel={handleWheel}
        onKeyDown={(e) => {
          const step = e.shiftKey ? 0.01 : 0.05;
          if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
            e.preventDefault();
            onChange(Math.min(1, clamped + step));
          } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
            e.preventDefault();
            onChange(Math.max(0, clamped - step));
          }
        }}
        className={`relative rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e02424] cursor-ns-resize touch-none ${
          learning ? 'ring-2 ring-[#e59a1a] animate-pulse' : ''
        }`}
        style={{ width: size, height: size }}
        title={`${label}${displayValue ? `: ${displayValue}` : ''} (Przeciągnij pionowo, Shift = precyzja, 2×klik = reset)`}
      >
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
          {/* Track */}
          <path
            d={describeArc(-135, 135, r)}
            fill="none"
            stroke="#2c313a"
            strokeWidth={3}
            strokeLinecap="round"
          />
          {/* Value arc */}
          {clamped > 0.005 && (
            <path
              d={describeArc(-135, currentAngle, r)}
              fill="none"
              stroke={learning ? '#e59a1a' : accentColor}
              strokeWidth={3}
              strokeLinecap="round"
            />
          )}
          {/* Knurled aluminum body */}
          <circle
            cx={cx}
            cy={cy}
            r={r * 0.78}
            fill="#1f2329"
            stroke="#363c46"
            strokeWidth={1.2}
          />
          <circle cx={cx} cy={cy} r={r * 0.62} fill="#14161a" />
          {/* Indicator line */}
          <line
            x1={pointerBase.x}
            y1={pointerBase.y}
            x2={pointerTip.x}
            y2={pointerTip.y}
            stroke="#f5f7fa"
            strokeWidth={2}
            strokeLinecap="round"
          />
        </svg>
      </div>
      <div className="mt-1 text-center leading-tight max-w-[66px]">
        <div className="text-[11px] font-medium text-[#d0d5dd] truncate whitespace-nowrap">
          {label}
        </div>
        {(displayValue || subLabel) && (
          <div className="text-[10px] font-mono tabular-nums text-[#8a93a2] truncate whitespace-nowrap">
            {displayValue ?? subLabel}
          </div>
        )}
      </div>
    </div>
  );
};
