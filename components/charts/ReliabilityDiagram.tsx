export interface CalibrationBin {
  pMean: number;
  freq: number;
  count: number;
}

export function ReliabilityDiagram({ bins, brier }: { bins?: CalibrationBin[]; brier?: number }) {
  const size = 92;
  const pad = 6;
  const plot = size - pad * 2;
  return (
    <div className="flex items-center gap-3.5 rounded-[10px] bg-panel p-3">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={bins?.length ? "Reliability diagram from the simulator benchmark" : "Reliability diagram placeholder, waiting for a benchmark run"}>
        <rect x={pad} y={pad} width={plot} height={plot} fill="#fff" stroke="#E3E5E0" />
        <line x1={pad} y1={size - pad} x2={size - pad} y2={pad} stroke="#9AA0A8" strokeDasharray="3 3" />
        {(bins && bins.some((b) => b.count > 0) ? bins : [0.2, 0.4, 0.6, 0.8].map((p) => ({ pMean: p, freq: p, count: 0 }))).map((bin, i) => {
          const x = pad + bin.pMean * plot;
          const y = size - pad - (bin.count ? bin.freq : bin.pMean) * plot;
          return <circle key={i} cx={x} cy={y} r="3.5" fill={bin.count ? "#E8590C" : "none"} stroke={bin.count ? "#E8590C" : "#C9CCC4"} />;
        })}
      </svg>
      <div className="flex flex-col gap-1 text-[13px] leading-snug">
        <strong>Calibration</strong>
        <span className="text-[#4A505B]">Reliability diagram and Brier score across simulated incidents.</span>
        {typeof brier === "number" ? (
          <span className="font-mono text-[12px] text-accentDark">Brier {brier.toFixed(3)}</span>
        ) : (
          <span className="font-mono text-[12px] text-accentDark">[from benchmark run]</span>
        )}
      </div>
    </div>
  );
}
