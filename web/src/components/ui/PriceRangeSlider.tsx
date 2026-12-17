import { formatINR } from '@/lib/format';

interface PriceRangeSliderProps {
  min?: number;
  max?: number;
  step?: number;
  valueMin: number;
  valueMax: number;
  onChange: (minVal: number, maxVal: number) => void;
}

export function PriceRangeSlider({
  min = 0,
  max = 50000,
  step = 500,
  valueMin,
  valueMax,
  onChange,
}: PriceRangeSliderProps) {
  const safeMin = Math.max(min, Math.min(valueMin, valueMax - step));
  const safeMax = Math.min(max, Math.max(valueMax, safeMin + step));

  const leftPct = ((safeMin - min) / (max - min)) * 100;
  const rightPct = 100 - ((safeMax - min) / (max - min)) * 100;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between font-mono-code text-[11px] text-[var(--text-secondary)]">
        <span>{formatINR(safeMin)}</span>
        <span>{formatINR(safeMax)}</span>
      </div>

      <div className="relative flex h-6 items-center">
        {/* Background track */}
        <div className="h-1.5 w-full rounded-full bg-[var(--bg-elevated)]" />

        {/* Active progress bar */}
        <div
          className="absolute h-1.5 rounded-full bg-[var(--accent-primary)]"
          style={{ left: `${leftPct}%`, right: `${rightPct}%` }}
        />

        {/* Min thumb */}
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={safeMin}
          aria-label="Minimum price slider"
          onChange={(e) => {
            const nextMin = Math.min(Number(e.target.value), safeMax - step);
            onChange(nextMin, safeMax);
          }}
          className="pointer-events-none absolute inset-0 h-full w-full appearance-none bg-transparent [&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:h-4 [&::-moz-range-thumb]:w-4 [&::-moz-range-thumb]:cursor-pointer [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-[var(--accent-primary)] [&::-moz-range-thumb]:bg-[var(--bg-surface)] [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-[var(--accent-primary)] [&::-webkit-slider-thumb]:bg-[var(--bg-surface)]"
        />

        {/* Max thumb */}
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={safeMax}
          aria-label="Maximum price slider"
          onChange={(e) => {
            const nextMax = Math.max(Number(e.target.value), safeMin + step);
            onChange(safeMin, nextMax);
          }}
          className="pointer-events-none absolute inset-0 h-full w-full appearance-none bg-transparent [&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:h-4 [&::-moz-range-thumb]:w-4 [&::-moz-range-thumb]:cursor-pointer [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-[var(--accent-primary)] [&::-moz-range-thumb]:bg-[var(--bg-surface)] [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-[var(--accent-primary)] [&::-webkit-slider-thumb]:bg-[var(--bg-surface)]"
        />
      </div>
    </div>
  );
}
