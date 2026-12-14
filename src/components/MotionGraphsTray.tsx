import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { TelemetrySample } from '../kinematics/kinematicsEngine';
import { Translations } from '../i18n/translations';

export type GraphSecondaryMode = 'error' | 'velocity';

interface MotionGraphsTrayProps {
  historyRef: React.MutableRefObject<TelemetrySample[]>;
  latestSample: TelemetrySample;
  isExpanded: boolean;
  onToggleExpand: () => void;
  t: Translations['graphs'];
}

interface ChartSeries {
  label: string;
  color: string;
  dashed?: boolean;
  getValue: (s: TelemetrySample) => number;
}

interface TimeChartProps {
  title: string;
  unit: string;
  historyRef: React.MutableRefObject<TelemetrySample[]>;
  series: ChartSeries[];
  fixedDomain?: [number, number];
  hoverRatio: number | null;
  onHoverRatioChange: (ratio: number | null) => void;
  tickDecimals?: number;
}

const TimeSeriesCanvasChart: React.FC<TimeChartProps> = ({
  title,
  unit,
  historyRef,
  series,
  fixedDomain,
  hoverRatio,
  onHoverRatioChange,
  tickDecimals = 1,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const hoverRatioRef = useRef<number | null>(hoverRatio);
  hoverRatioRef.current = hoverRatio;

  useEffect(() => {
    let rafId = 0;
    let disposed = false;

    const draw = () => {
      if (disposed) return;
      const canvas = canvasRef.current;
      const container = containerRef.current;
      if (canvas && container) {
        const w = container.clientWidth;
        const h = container.clientHeight;
        if (w > 20 && h > 20) {
          const dpr = Math.min(window.devicePixelRatio || 1, 2);
          if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
            canvas.width = Math.floor(w * dpr);
            canvas.height = Math.floor(h * dpr);
          }

          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.save();
            ctx.scale(dpr, dpr);

            // Clear background
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, w, h);

            const padL = 44;
            const padR = 12;
            const padT = 10;
            const padB = 20;
            const plotW = Math.max(w - padL - padR, 20);
            const plotH = Math.max(h - padT - padB, 20);

            const data = historyRef.current;
            let yMin = fixedDomain ? fixedDomain[0] : Infinity;
            let yMax = fixedDomain ? fixedDomain[1] : -Infinity;

            if (!fixedDomain) {
              for (let i = 0; i < data.length; i++) {
                const s = data[i];
                for (let k = 0; k < series.length; k++) {
                  const v = series[k].getValue(s);
                  if (v < yMin) yMin = v;
                  if (v > yMax) yMax = v;
                }
              }
              if (!isFinite(yMin) || !isFinite(yMax)) {
                yMin = -1;
                yMax = 1;
              } else if (Math.abs(yMax - yMin) < 1e-4) {
                yMin -= 0.5;
                yMax += 0.5;
              } else {
                const margin = (yMax - yMin) * 0.14;
                yMin -= margin;
                yMax += margin;
              }
            }

            // Grid lines (4 horizontal steps)
            ctx.strokeStyle = '#e2e8f0';
            ctx.lineWidth = 1;
            ctx.font = '10px "JetBrains Mono", monospace';
            ctx.fillStyle = '#64748b';
            ctx.textAlign = 'right';
            ctx.textBaseline = 'middle';

            const steps = 4;
            for (let i = 0; i <= steps; i++) {
              const frac = i / steps;
              const y = padT + frac * plotH;
              const val = yMax - frac * (yMax - yMin);

              ctx.beginPath();
              ctx.moveTo(padL, Math.round(y) + 0.5);
              ctx.lineTo(padL + plotW, Math.round(y) + 0.5);
              ctx.stroke();

              ctx.fillText(val.toFixed(tickDecimals), padL - 6, y);
            }

            // Vertical gridlines (5 divisions)
            const tStart = data.length > 0 ? data[0].t : 0;
            const tEnd = data.length > 0 ? data[data.length - 1].t : 10;
            const tSpan = Math.max(tEnd - tStart, 0.001);

            ctx.textAlign = 'center';
            ctx.textBaseline = 'top';
            for (let i = 0; i <= 4; i++) {
              const frac = i / 4;
              const x = padL + frac * plotW;
              ctx.beginPath();
              ctx.strokeStyle = '#f1f5f9';
              ctx.moveTo(Math.round(x) + 0.5, padT);
              ctx.lineTo(Math.round(x) + 0.5, padT + plotH);
              ctx.stroke();

              if (data.length > 1) {
                const tVal = tStart + frac * tSpan;
                ctx.fillStyle = '#64748b';
                ctx.fillText(`${tVal.toFixed(1)}s`, x, padT + plotH + 4);
              }
            }

            // Zero line accent if zero is inside [yMin, yMax]
            if (yMin < 0 && yMax > 0) {
              const yZero = padT + ((yMax - 0) / (yMax - yMin)) * plotH;
              ctx.beginPath();
              ctx.strokeStyle = '#cbd5e1';
              ctx.moveTo(padL, Math.round(yZero) + 0.5);
              ctx.lineTo(padL + plotW, Math.round(yZero) + 0.5);
              ctx.stroke();
            }

            // Plot border
            ctx.strokeStyle = '#cbd5e1';
            ctx.strokeRect(padL + 0.5, padT + 0.5, plotW - 1, plotH - 1);

            // Draw curves
            if (data.length >= 2) {
              ctx.save();
              ctx.beginPath();
              ctx.rect(padL, padT, plotW, plotH);
              ctx.clip();

              for (let k = 0; k < series.length; k++) {
                const ser = series[k];
                ctx.beginPath();
                ctx.strokeStyle = ser.color;
                ctx.lineWidth = ser.dashed ? 1.4 : 1.85;
                if (ser.dashed) {
                  ctx.setLineDash([4, 3]);
                } else {
                  ctx.setLineDash([]);
                }

                for (let i = 0; i < data.length; i++) {
                  const s = data[i];
                  const x = padL + ((s.t - tStart) / tSpan) * plotW;
                  const v = ser.getValue(s);
                  const y = padT + ((yMax - v) / (yMax - yMin)) * plotH;
                  if (i === 0) ctx.moveTo(x, y);
                  else ctx.lineTo(x, y);
                }
                ctx.stroke();
              }
              ctx.setLineDash([]);
              ctx.restore();
            }

            // Hover crosshair
            const hr = hoverRatioRef.current;
            if (hr !== null && data.length >= 2) {
              const hx = padL + hr * plotW;
              ctx.beginPath();
              ctx.strokeStyle = '#0f172a';
              ctx.lineWidth = 1;
              ctx.setLineDash([3, 3]);
              ctx.moveTo(hx, padT);
              ctx.lineTo(hx, padT + plotH);
              ctx.stroke();
              ctx.setLineDash([]);

              const idx = Math.min(
                data.length - 1,
                Math.max(0, Math.round(hr * (data.length - 1)))
              );
              const hs = data[idx];

              for (let k = 0; k < series.length; k++) {
                const ser = series[k];
                if (ser.dashed) continue;
                const v = ser.getValue(hs);
                const cy = padT + ((yMax - v) / (yMax - yMin)) * plotH;
                ctx.beginPath();
                ctx.fillStyle = ser.color;
                ctx.arc(hx, cy, 3, 0, Math.PI * 2);
                ctx.fill();
              }
            }

            ctx.restore();
          }
        }
      }
      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
    };
  }, [historyRef, series, fixedDomain, tickDecimals]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const padL = 44;
    const padR = 12;
    const plotW = Math.max(rect.width - padL - padR, 20);
    const rx = (e.clientX - rect.left - padL) / plotW;
    if (rx >= 0 && rx <= 1) {
      onHoverRatioChange(rx);
    } else {
      onHoverRatioChange(null);
    }
  };

  return (
    <div className="flex flex-col h-full min-w-0 bg-white border border-slate-200 rounded-md overflow-hidden">
      <div className="flex items-center justify-between px-3 py-1.5 border-b border-slate-100 bg-slate-50/70">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xs font-semibold text-slate-800 truncate">{title}</span>
          <span className="text-[11px] font-mono text-slate-500">[{unit}]</span>
        </div>
        <div className="flex items-center gap-2.5 text-[11px] font-mono shrink-0">
          {series
            .filter((s) => !s.dashed)
            .map((s) => (
              <span key={s.label} className="flex items-center gap-1 text-slate-700">
                <span
                  className="inline-block w-2.5 h-0.5 rounded-full"
                  style={{ backgroundColor: s.color }}
                />
                {s.label}
              </span>
            ))}
        </div>
      </div>
      <div
        ref={containerRef}
        onPointerMove={handlePointerMove}
        onPointerLeave={() => onHoverRatioChange(null)}
        className="relative flex-1 min-h-0 cursor-crosshair"
      >
        <canvas ref={canvasRef} className="block w-full h-full" />
      </div>
    </div>
  );
};

const JOINT_SERIES: ChartSeries[] = [
  { label: 'q1', color: '#dc2626', getValue: (s) => s.qDeg[0] },
  { label: 'q2', color: '#16a34a', getValue: (s) => s.qDeg[1] },
  { label: 'q3', color: '#2563eb', getValue: (s) => s.qDeg[2] },
];

const XYZ_SERIES: ChartSeries[] = [
  { label: 'Xd', color: '#dc2626', dashed: true, getValue: (s) => s.target[0] },
  { label: 'Yd', color: '#16a34a', dashed: true, getValue: (s) => s.target[1] },
  { label: 'Zd', color: '#2563eb', dashed: true, getValue: (s) => s.target[2] },
  { label: 'X', color: '#dc2626', getValue: (s) => s.actual[0] },
  { label: 'Y', color: '#16a34a', getValue: (s) => s.actual[1] },
  { label: 'Z', color: '#2563eb', getValue: (s) => s.actual[2] },
];

const VELOCITY_SERIES: ChartSeries[] = [
  { label: 'dq1', color: '#dc2626', getValue: (s) => s.qDotDeg[0] },
  { label: 'dq2', color: '#16a34a', getValue: (s) => s.qDotDeg[1] },
  { label: 'dq3', color: '#2563eb', getValue: (s) => s.qDotDeg[2] },
];

export const MotionGraphsTray: React.FC<MotionGraphsTrayProps> = ({
  historyRef,
  latestSample,
  isExpanded,
  onToggleExpand,
  t,
}) => {
  const [secondaryMode, setSecondaryMode] = useState<GraphSecondaryMode>('velocity');
  const [hoverRatio, setHoverRatio] = useState<number | null>(null);

  const errorSeries = useMemo<ChartSeries[]>(
    () => [
      { label: t.errorSeriesLabel, color: '#d97706', getValue: (s) => s.errorMm },
      { label: t.manipSeriesLabel, color: '#0891b2', getValue: (s) => s.manipulability * 100 },
    ],
    [t.errorSeriesLabel, t.manipSeriesLabel]
  );

  const inspectedSample = (() => {
    const data = historyRef.current;
    if (hoverRatio === null || data.length === 0) return latestSample;
    const idx = Math.min(data.length - 1, Math.max(0, Math.round(hoverRatio * (data.length - 1))));
    return data[idx] ?? latestSample;
  })();

  return (
    <section
      aria-label={t.ariaLabel}
      className="border-t border-slate-200 bg-slate-50 flex flex-col shrink-0"
    >
      {/* Tray Header Ribbon */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-1.5 border-b border-slate-200 bg-white">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onToggleExpand}
            className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 hover:text-blue-600 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
            <span>{t.trayTitle}</span>
          </button>

          <span className="text-slate-300" aria-hidden="true">|</span>

          {/* Synchronized numeric readout bar (latest or hovered crosshair sample) */}
          <div className="hidden md:flex items-center gap-3 text-[11px] font-mono tabular-nums text-slate-600 overflow-hidden">
            <span>
              t=<strong className="text-slate-900">{inspectedSample.t.toFixed(2)}s</strong>
            </span>
            <span>
              q=[<span className="text-red-600">{inspectedSample.qDeg[0].toFixed(1)}°</span>,{' '}
              <span className="text-emerald-600">{inspectedSample.qDeg[1].toFixed(1)}°</span>,{' '}
              <span className="text-blue-600">{inspectedSample.qDeg[2].toFixed(1)}°</span>]
            </span>
            <span>
              P=[<span className="text-red-600">{inspectedSample.actual[0].toFixed(3)}</span>,{' '}
              <span className="text-emerald-600">{inspectedSample.actual[1].toFixed(3)}</span>,{' '}
              <span className="text-blue-600">{inspectedSample.actual[2].toFixed(3)}</span>]m
            </span>
            <span>
              e=<strong className="text-slate-900">{inspectedSample.errorMm.toFixed(2)} mm</strong>
            </span>
          </div>
        </div>

        {/* Secondary chart toggle */}
        <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded border border-slate-200">
          <button
            type="button"
            onClick={() => setSecondaryMode('velocity')}
            className={`px-2 py-0.5 text-[11px] font-medium rounded whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              secondaryMode === 'velocity'
                ? 'bg-white text-slate-900 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {t.jointVelocityBtn}
          </button>
          <button
            type="button"
            onClick={() => setSecondaryMode('error')}
            className={`px-2 py-0.5 text-[11px] font-medium rounded whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              secondaryMode === 'error'
                ? 'bg-white text-slate-900 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {t.errorManipBtn}
          </button>
        </div>
      </div>

      {/* Multi-Channel Real-Time Charts */}
      {isExpanded && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-2.5 p-2.5 h-[220px]">
          <TimeSeriesCanvasChart
            title={t.jointAnglesTitle}
            unit="deg"
            historyRef={historyRef}
            series={JOINT_SERIES}
            hoverRatio={hoverRatio}
            onHoverRatioChange={setHoverRatio}
            tickDecimals={0}
          />
          <TimeSeriesCanvasChart
            title={t.cartesianTitle}
            unit="m"
            historyRef={historyRef}
            series={XYZ_SERIES}
            hoverRatio={hoverRatio}
            onHoverRatioChange={setHoverRatio}
            tickDecimals={2}
          />
          {secondaryMode === 'velocity' ? (
            <TimeSeriesCanvasChart
              title={t.velocityTitle}
              unit="deg/s"
              historyRef={historyRef}
              series={VELOCITY_SERIES}
              hoverRatio={hoverRatio}
              onHoverRatioChange={setHoverRatio}
              tickDecimals={0}
            />
          ) : (
            <TimeSeriesCanvasChart
              title={t.errorManipTitle}
              unit="mm / x100"
              historyRef={historyRef}
              series={errorSeries}
              hoverRatio={hoverRatio}
              onHoverRatioChange={setHoverRatio}
              tickDecimals={1}
            />
          )}
        </div>
      )}
    </section>
  );
};
