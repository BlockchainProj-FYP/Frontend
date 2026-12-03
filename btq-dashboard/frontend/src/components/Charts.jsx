import { useState } from 'react';

export const SCRIPT_COLORS = {
  bech32: '#38bdf8',
  witness_v0_keyhash: '#38bdf8',
  bech32m: '#60a5fa',
  witness_v1_taproot: '#60a5fa',
  'p2sh-segwit': '#fbbf24',
  scripthash: '#fbbf24',
  legacy: '#94a3b8',
  pubkeyhash: '#94a3b8',
  p2mr: '#a78bfa',
  witness_v2_p2mr: '#a78bfa',
};

export const SERIES_COLORS = {
  E0: '#60a5fa',
  E1: '#38bdf8',
  E2: '#a78bfa',
  other: '#94a3b8',
};

export function StackedBar({ items, total: explicitTotal }) {
  const entries = Object.entries(items || {}).filter(([, v]) => Number(v) > 0);
  const total = explicitTotal ?? entries.reduce((s, [, v]) => s + Number(v), 0);
  if (!total || entries.length === 0) {
    return <div className="stack-bar" />;
  }
  return (
    <div>
      <div className="stack-bar">
        {entries.map(([k, v]) => (
          <div
            key={k}
            className="stack-seg"
            title={`${k}: ${v} (${((v / total) * 100).toFixed(1)}%)`}
            style={{
              width: `${(v / total) * 100}%`,
              background: SCRIPT_COLORS[k] || '#64748b',
            }}
          />
        ))}
      </div>
      <div className="row" style={{ margin: '6px 0 0', gap: 8 }}>
        {entries.map(([k, v]) => (
          <span key={k} className="small" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <span style={{ width: 8, height: 8, borderRadius: 2, background: SCRIPT_COLORS[k] || '#64748b', display: 'inline-block' }} />
            <span className="mono">{k}</span>: {v}
          </span>
        ))}
      </div>
    </div>
  );
}

const NODE_POS = {
  node1: { x: 118, y: 128, region: 'Hussain · Dubai-A', ip: '145.241.118.62' },
  node2: { x: 118, y: 286, region: 'Hussain · Dubai-A', ip: '84.235.244.35' },
  node5: { x: 380, y: 76, region: 'DRP · Dubai-B', ip: '139.185.54.59' },
  node6: { x: 380, y: 336, region: 'DRP · Dubai-B', ip: '139.185.60.229' },
  node3: { x: 642, y: 128, region: 'Abyaan · Mumbai', ip: '130.210.56.76' },
  node4: { x: 642, y: 286, region: 'Abyaan · Mumbai', ip: '132.226.188.199' },
};

const PAIRS = [
  { a: 'node1', b: 'node2', t: 0.50, pill: true },
  { a: 'node3', b: 'node4', t: 0.50, pill: true },
  { a: 'node5', b: 'node6', t: 0.50, pill: true },
  { a: 'node1', b: 'node5', t: 0.50, pill: true },
  { a: 'node5', b: 'node3', t: 0.50, pill: true },
  { a: 'node2', b: 'node6', t: 0.50, pill: true },
  { a: 'node6', b: 'node4', t: 0.50, pill: true },
  { a: 'node1', b: 'node3', t: 0.25, pill: true },
  { a: 'node2', b: 'node4', t: 0.75, pill: true },
  { a: 'node1', b: 'node4', t: 0.30, pill: false },
  { a: 'node2', b: 'node3', t: 0.70, pill: false },
  { a: 'node1', b: 'node6', t: 0.35, pill: false },
  { a: 'node2', b: 'node5', t: 0.65, pill: false },
  { a: 'node5', b: 'node4', t: 0.65, pill: false },
  { a: 'node6', b: 'node3', t: 0.35, pill: false },
];

export function NetworkTopologySvg({ cluster, peersMatrix = [], selectedNode, onSelectNode }) {
  const [hoverEdge, setHoverEdge] = useState(null);
  const nodeMap = {};
  (cluster?.nodes || []).forEach(n => { nodeMap[n.node] = n; });
  const peerGoal = Math.max(1, Object.keys(NODE_POS).length - 1);

  const linkBetween = (a, b) => {
    const fwd = peersMatrix.find(m => m.from === a && m.to === b);
    const rev = peersMatrix.find(m => m.from === b && m.to === a);
    const up = Boolean(fwd?.connected || rev?.connected);
    const pings = [fwd?.min_ping_ms, rev?.min_ping_ms].filter(x => x != null);
    const ping = pings.length ? (pings.reduce((s, v) => s + v, 0) / pings.length).toFixed(1) : null;
    const isLan =
      (a === 'node1' && b === 'node2') ||
      (a === 'node3' && b === 'node4') ||
      (a === 'node5' && b === 'node6');
    return { up, ping, isLan, fwd, rev };
  };

  return (
    <div style={{ position: 'relative' }}>
      <svg viewBox="0 0 760 404" style={{ width: '100%', height: 'auto', display: 'block' }}>
        {/* Header Title */}
        <text x="380" y="16" textAnchor="middle" fill="#8b9bb0" fontSize="10.5" fontWeight="600" letterSpacing="0.06em">
          K6 FULL P2P MESH · BIP324 v2 · 3 TENANCIES
        </text>

        {/* Region Enclosures */}
        <rect x="28" y="56" width="180" height="292" rx="14" fill="rgba(56, 189, 248, 0.04)" stroke="rgba(56, 189, 248, 0.25)" strokeDasharray="5 4" />
        <text x="118" y="76" textAnchor="middle" fill="#38bdf8" fontSize="10.5" fontWeight="700" letterSpacing="0.04em">
          HUSSAIN · DUBAI-A
        </text>

        <rect x="304" y="24" width="152" height="368" rx="14" fill="rgba(192, 132, 252, 0.04)" stroke="rgba(192, 132, 252, 0.25)" strokeDasharray="5 4" />
        <text x="380" y="40" textAnchor="middle" fill="#c084fc" fontSize="10.5" fontWeight="700" letterSpacing="0.04em">
          DRP · DUBAI-B
        </text>

        <rect x="552" y="56" width="180" height="292" rx="14" fill="rgba(251, 191, 36, 0.04)" stroke="rgba(251, 191, 36, 0.25)" strokeDasharray="5 4" />
        <text x="642" y="76" textAnchor="middle" fill="#fbbf24" fontSize="10.5" fontWeight="700" letterSpacing="0.04em">
          ABYAAN · MUMBAI
        </text>

        {/* Edges */}
        {PAIRS.map(({ a, b, t, pill }) => {
          const p1 = NODE_POS[a];
          const p2 = NODE_POS[b];
          const info = linkBetween(a, b);
          const hasMatrix = peersMatrix.length > 0;
          const isHover = hoverEdge?.a === a && hoverEdge?.b === b;
          const stroke = !hasMatrix
            ? (info.isLan ? 'rgba(56,189,248,0.45)' : 'rgba(52,211,153,0.30)')
            : info.up
              ? (info.isLan ? '#38bdf8' : '#34d399')
              : '#f87171';
          const lx = p1.x + (p2.x - p1.x) * t;
          const ly = p1.y + (p2.y - p1.y) * t;
          return (
            <g
              key={`${a}-${b}`}
              style={{ cursor: 'pointer' }}
              onMouseEnter={() => setHoverEdge({ a, b, ...info })}
              onMouseLeave={() => setHoverEdge(null)}
            >
              <line x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke="transparent" strokeWidth="10" />
              <line
                x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y}
                stroke={stroke}
                strokeWidth={isHover ? 3 : 1.5}
                strokeDasharray={hasMatrix && !info.up ? '4 4' : undefined}
                opacity={hoverEdge && !isHover ? 0.22 : 0.82}
              />
              {info.ping && (isHover || (!hoverEdge && pill)) && (
                <g transform={`translate(${lx}, ${ly})`}>
                  <rect x="-23" y="-9" width="46" height="18" rx="8" fill="#0b0f14" stroke={stroke} strokeWidth="1.1" />
                  <text x="0" y="3.5" textAnchor="middle" fill="#e6edf3" fontSize="9" fontFamily="monospace">
                    {info.ping}ms
                  </text>
                </g>
              )}
            </g>
          );
        })}

        {/* Nodes */}
        {Object.entries(NODE_POS).map(([name, pos]) => {
          const st = nodeMap[name];
          const healthy = st ? Boolean(st.mesh && !st.error && clkNormal(st.clock)) : true;
          const active = selectedNode === name;
          const ring = !st ? '#38bdf8' : healthy ? '#34d399' : '#f87171';
          return (
            <g
              key={name}
              transform={`translate(${pos.x}, ${pos.y})`}
              style={{ cursor: onSelectNode ? 'pointer' : 'default' }}
              onClick={() => onSelectNode && onSelectNode(name)}
            >
              {active && <circle r="31" fill="none" stroke="#38bdf8" strokeWidth="2" opacity="0.75" />}
              <circle r="24" fill="#121821" stroke={ring} strokeWidth="2.5" />
              <text x="0" y="-3" textAnchor="middle" fill="#e6edf3" fontSize="12" fontWeight="700" fontFamily="monospace">
                {name}
              </text>
              <text x="0" y="11" textAnchor="middle" fill="#8b9bb0" fontSize="9.5" fontFamily="monospace">
                {st?.mesh?.height != null ? `#${st.mesh.height}` : pos.ip.split('.')[0]}
              </text>
              {st?.clock?.rms_ms != null && (
                <text x="0" y="38" textAnchor="middle" fill="#8b9bb0" fontSize="9" fontFamily="monospace">
                  clk {st.clock.rms_ms}ms · {st.mesh?.peer_ips?.length ?? 0}/{peerGoal}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      {hoverEdge && (
        <div className="small" style={{ marginTop: 4, textAlign: 'center' }}>
          <strong className="mono">{hoverEdge.a} ↔ {hoverEdge.b}</strong> ·{' '}
          {hoverEdge.up ? 'Connected' : 'Link missing'}
          {hoverEdge.ping ? ` · avg min ping ${hoverEdge.ping} ms` : ''}
        </div>
      )}
    </div>
  );
}

function clkNormal(clock) {
  return clock?.leap_status === 'Normal';
}

export function CrossRunBarSvg({ runs = [], metric = 'wan_p50', selectedRunId, onSelect }) {
  const [hover, setHover] = useState(null);

  const getVal = (r) => {
    if (metric === 'wan_p50') return r.wan?.p50_ms ?? r.network?.p50_ms ?? null;
    if (metric === 'wan_p95') return r.wan?.p95_ms ?? r.network?.p95_ms ?? null;
    if (metric === 'lan_p50') return r.lan?.p50_ms ?? null;
    if (metric === 'tx_p50') return r.tx?.p50_ms ?? null;
    if (metric === 'weight') return r.block_stats?.avg_weight ?? null;
    return null;
  };

  const valid = runs;
  const numericVals = valid.map(getVal).filter(v => v != null && Number.isFinite(Number(v)));
  if (valid.length === 0 || numericVals.length === 0) {
    return <div className="small" style={{ padding: 20 }}>No numeric samples for this metric across the filtered runs.</div>;
  }

  const maxV = Math.max(1, ...numericVals.map(v => Math.max(0, Number(v)))) * 1.12;
  const W = Math.max(760, valid.length * 40 + 68);
  const H = 225;
  const padL = 52;
  const padR = 16;
  const padT = 18;
  const padB = 58;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const step = plotW / valid.length;
  const barW = Math.min(34, Math.max(14, step * 0.62));
  const unit = metric === 'weight' ? 'WU' : 'ms';

  return (
    <div>
      <div style={{ overflowX: 'auto' }}>
        <svg
          viewBox={`0 0 ${W} ${H}`}
          style={{ width: valid.length > 16 ? W : '100%', minWidth: '100%', height: 'auto', display: 'block' }}
        >
        {[0, 0.25, 0.5, 0.75, 1].map(t => {
          const y = padT + plotH * (1 - t);
          const v = maxV * t;
          return (
            <g key={t}>
              <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="rgba(255,255,255,0.06)" />
              <text x={padL - 6} y={y + 3} textAnchor="end" fill="#8b9bb0" fontSize="10" fontFamily="monospace">
                {metric === 'weight' ? Math.round(v) : v.toFixed(0)}
              </text>
            </g>
          );
        })}

        {valid.map((r, i) => {
          const rawVal = getVal(r);
          const posVal = rawVal != null ? Math.max(0, Number(rawVal)) : 0;
          const bh = (posVal / maxV) * plotH;
          const x = padL + i * step + (step - barW) / 2;
          const drawH = rawVal == null ? 2 : Math.max(3, bh);
          const y = padT + plotH - drawH;
          const isSel = r.run_id === selectedRunId;
          const fill = rawVal == null ? '#334155' : (SERIES_COLORS[r.series] || SERIES_COLORS.other);
          const barOpacity = rawVal == null ? 0.35 : (rawVal <= 0 ? 0.45 : (isSel ? 1 : 0.75));
          const label = r.run_id.length > 12 ? `${r.run_id.slice(0, 11)}…` : r.run_id;
          return (
            <g
              key={r.run_id}
              style={{ cursor: 'pointer' }}
              onClick={() => onSelect && onSelect(r.run_id)}
              onMouseEnter={() => setHover({ r, val: rawVal })}
              onMouseLeave={() => setHover(null)}
            >
              <rect
                x={x}
                y={y}
                width={barW}
                height={drawH}
                rx="3"
                fill={fill}
                opacity={barOpacity}
                stroke={isSel ? '#ffffff' : 'none'}
                strokeWidth={isSel ? 1.5 : 0}
              />
              <text
                x={x + barW / 2}
                y={H - padB + 12}
                textAnchor="end"
                transform={`rotate(-28, ${x + barW / 2}, ${H - padB + 12})`}
                fill={isSel ? '#e6edf3' : '#8b9bb0'}
                fontSize="9.5"
                fontFamily="monospace"
              >
                {label}
              </text>
            </g>
          );
        })}
        </svg>
      </div>
      <div className="small" style={{ minHeight: 18, textAlign: 'right', marginTop: 4 }}>
        {hover ? (
          <span>
            <strong className="mono" style={{ color: '#e6edf3' }}>{hover.r.run_id}</strong> ({hover.r.series}):{' '}
            <span className="mono" style={{ color: '#38bdf8' }}>
              {hover.val == null ? 'no sample' : `${Number(hover.val).toFixed(metric === 'weight' ? 0 : 2)} ${unit}`}
            </span>
            {hover.r.blocks ? ` · ${hover.r.blocks} blocks` : ''}
            {hover.r.unique_txs ? ` · ${hover.r.unique_txs} txs` : ''}
          </span>
        ) : (
          'Click any bar to inspect full percentile & block breakdown'
        )}
      </div>
    </div>
  );
}

export function LatencyRangeSvg({ rows = [] }) {
  const active = rows.filter(r => r.stats && r.stats.n > 0);
  if (active.length === 0) {
    return <div className="small">No latency distributions available for this run.</div>;
  }
  const maxMs = Math.max(5, ...active.map(r => r.stats.p95_ms || r.stats.max_ms || 10)) * 1.1;
  const W = 700;
  const rowH = 38;
  const padL = 128;
  const padR = 76;
  const padT = 18;
  const padB = 26;
  const H = padT + padB + active.length * rowH;
  const plotW = W - padL - padR;
  const sx = (ms) => padL + Math.min(1, Math.max(0, ms / maxMs)) * plotW;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
      {[0, 0.25, 0.5, 0.75, 1].map(t => {
        const ms = maxMs * t;
        const x = sx(ms);
        return (
          <g key={t}>
            <line x1={x} y1={padT} x2={x} y2={H - padB} stroke="rgba(255,255,255,0.06)" />
            <text x={x} y={H - 6} textAnchor="middle" fill="#8b9bb0" fontSize="10" fontFamily="monospace">
              {ms.toFixed(1)}ms
            </text>
          </g>
        );
      })}

      {active.map((row, idx) => {
        const st = row.stats;
        const y = padT + idx * rowH + rowH / 2;
        const xMin = sx(st.min_ms);
        const xP50 = sx(st.p50_ms);
        const xP95 = sx(st.p95_ms);
        const xMax = sx(Math.min(maxMs, st.max_ms));
        const color = row.color || '#38bdf8';
        return (
          <g key={row.label}>
            <text x={padL - 10} y={y + 4} textAnchor="end" fill="#e6edf3" fontSize="11.5" fontWeight="600">
              {row.label}
            </text>
            {/* min -> max whisker */}
            <line x1={xMin} y1={y} x2={xMax} y2={y} stroke={color} strokeWidth="1.5" opacity="0.45" />
            <line x1={xMin} y1={y - 5} x2={xMin} y2={y + 5} stroke={color} strokeWidth="1.5" opacity="0.6" />
            <line x1={xMax} y1={y - 5} x2={xMax} y2={y + 5} stroke={color} strokeWidth="1.5" opacity="0.6" />
            {/* p50 -> p95 band */}
            <rect
              x={Math.min(xP50, xP95)}
              y={y - 7}
              width={Math.max(3, Math.abs(xP95 - xP50))}
              height="14"
              rx="3"
              fill={color}
              opacity="0.35"
              stroke={color}
              strokeWidth="1"
            />
            {/* p50 median dot */}
            <circle cx={xP50} cy={y} r="5" fill={color} stroke="#0b0f14" strokeWidth="1.5" />
            <text x={W - padR + 8} y={y + 4} fill="#8b9bb0" fontSize="10.5" fontFamily="monospace">
              {st.p50_ms.toFixed(2)}ms
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export function BlockTimelineSvg({ blocks = [] }) {
  if (!blocks.length) {
    return <div className="small">No per-block events recorded.</div>;
  }
  const rows = blocks.slice(0, 60);
  const maxArr = (b) => {
    const vals = Object.values(b.arrivals || {}).filter(v => v > 0.05);
    return vals.length ? Math.max(...vals) : 0;
  };
  const maxLat = Math.max(5, ...rows.map(maxLatFn => maxArr(maxLatFn))) * 1.15;
  const hasWeight = rows.some(b => b.weight != null);
  const maxW = Math.max(1000, ...rows.map(b => b.weight || 0)) * 1.15;

  const W = 760;
  const H = hasWeight ? 225 : 150;
  const padL = 46;
  const padR = 16;
  const plotW = W - padL - padR;
  const step = plotW / rows.length;
  const barW = Math.min(24, Math.max(4, step * 0.65));

  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
      <text x={padL} y="14" fill="#8b9bb0" fontSize="10" fontWeight="600">MAX ARRIVAL DELAY PER BLOCK (ms)</text>
      {[0, 0.5, 1].map(t => {
        const y = 22 + 95 * (1 - t);
        return (
          <g key={t}>
            <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="rgba(255,255,255,0.06)" />
            <text x={padL - 6} y={y + 3} textAnchor="end" fill="#8b9bb0" fontSize="9.5" fontFamily="monospace">
              {(maxLat * t).toFixed(0)}
            </text>
          </g>
        );
      })}

      {hasWeight && (
        <text x={padL} y="142" fill="#8b9bb0" fontSize="10" fontWeight="600">BLOCK WEIGHT (WU)</text>
      )}

      {rows.map((b, i) => {
        const lat = maxArr(b);
        const lh = (lat / maxLat) * 95;
        const x = padL + i * step + (step - barW) / 2;
        const y = 22 + 95 - lh;
        const wH = hasWeight ? ((b.weight || 0) / maxW) * 58 : 0;
        const wY = 148 + 58 - wH;
        return (
          <g key={b.block_id}>
            <title>
              {`#${b.height ?? i + 1} (${b.origin || '—'}) · max ${lat.toFixed(2)} ms${b.weight ? ` · ${b.weight} WU · ${b.tx_count} txs` : ''}`}
            </title>
            <rect x={x} y={y} width={barW} height={Math.max(2, lh)} rx="2" fill="#38bdf8" opacity="0.85" />
            {hasWeight && (
              <rect x={x} y={wY} width={barW} height={Math.max(2, wH)} rx="2" fill="#a78bfa" opacity="0.78" />
            )}
          </g>
        );
      })}
    </svg>
  );
}

export function SkewVectorSvg({ pair }) {
  if (!pair) return null;
  const maxV = Math.max(pair.fwd_p50_ms || 0, pair.rev_p50_ms || 0, pair.true_one_way_p50_ms || 0, 5) * 1.15;
  const W = 620;
  const H = 145;
  const padL = 155;
  const padR = 80;
  const plotW = W - padL - padR;
  const sx = v => (Math.max(0, v) / maxV) * plotW;

  const bars = [
    { label: `Fwd (${pair.origin_a} → ${pair.origin_b})`, val: pair.fwd_p50_ms, color: '#38bdf8' },
    { label: `Rev (${pair.origin_b} → ${pair.origin_a})`, val: pair.rev_p50_ms, color: '#fbbf24' },
    { label: 'True 1-Way (Skew-Free)', val: pair.true_one_way_p50_ms, color: '#34d399' },
  ];

  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
      {bars.map((b, i) => {
        const y = 20 + i * 38;
        const w = sx(b.val || 0);
        return (
          <g key={b.label}>
            <text x={padL - 10} y={y + 13} textAnchor="end" fill="#e6edf3" fontSize="11.5" fontWeight="600">
              {b.label}
            </text>
            <rect x={padL} y={y} width={Math.max(4, w)} height="18" rx="4" fill={b.color} opacity="0.85" />
            <text x={padL + Math.max(4, w) + 8} y={y + 13} fill="#e6edf3" fontSize="11" fontFamily="monospace">
              {(b.val ?? 0).toFixed(2)} ms
            </text>
          </g>
        );
      })}
      <text x={padL} y={H - 6} fill="#8b9bb0" fontSize="10.5" fontFamily="monospace">
        Estimated clock skew: {pair.est_skew_ms >= 0 ? '+' : ''}{(pair.est_skew_ms ?? 0).toFixed(2)} ms
      </text>
    </svg>
  );
}

const MF_NODES = {
  node1: { x: 100, y: 132, region: 'Hussain · Dubai', accent: '#38bdf8' },
  node2: { x: 100, y: 300, region: 'Hussain · Dubai', accent: '#34d399' },
  node5: { x: 390, y: 74, region: 'DRP · Dubai', accent: '#c084fc' },
  node6: { x: 390, y: 354, region: 'DRP · Dubai', accent: '#f472b6' },
  node3: { x: 680, y: 132, region: 'Abyaan · Mumbai', accent: '#a78bfa' },
  node4: { x: 680, y: 300, region: 'Abyaan · Mumbai', accent: '#fbbf24' },
};

export function MoneyFlowSvg({ nodeFlows = [], minerStats = {} }) {
  const [focusNode, setFocusNode] = useState(null);
  const [hoverEdge, setHoverEdge] = useState(null);

  const maxBtq = Math.max(0.0001, ...nodeFlows.map(e => Number(e.btq) || 0));
  const nodeTotals = {};
  Object.keys(MF_NODES).forEach(n => { nodeTotals[n] = { sent: 0, recv: 0 }; });
  nodeFlows.forEach(e => {
    if (nodeTotals[e.from]) nodeTotals[e.from].sent += Number(e.btq) || 0;
    if (nodeTotals[e.to]) nodeTotals[e.to].recv += Number(e.btq) || 0;
  });

  const edgeGeometry = (fromId, toId) => {
    const a = MF_NODES[fromId];
    const b = MF_NODES[toId];
    if (!a || !b) return null;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dist = Math.hypot(dx, dy) || 1;
    const ux = dx / dist;
    const uy = dy / dist;
    const px = -uy;
    const py = ux;
    const curve = Math.abs(dx) < 20 ? 34 : 26;
    const startX = a.x + ux * 80 + px * 7;
    const startY = a.y + uy * 40 + py * 7;
    const endX = b.x - ux * 86 + px * 7;
    const endY = b.y - uy * 44 + py * 7;
    const cx = (startX + endX) / 2 + px * curve;
    const cy = (startY + endY) / 2 + py * curve;
    const mx = 0.25 * startX + 0.5 * cx + 0.25 * endX;
    const my = 0.25 * startY + 0.5 * cy + 0.25 * endY;
    return { d: `M ${startX.toFixed(1)} ${startY.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${endX.toFixed(1)} ${endY.toFixed(1)}`, mx, my };
  };

  return (
    <div style={{ position: 'relative' }}>
      <svg viewBox="0 0 780 426" style={{ width: '100%', height: 'auto', display: 'block' }}>
        <defs>
          <marker id="mfArrowCyan" markerWidth="7" markerHeight="7" refX="5.5" refY="3.5" orient="auto">
            <polygon points="0 0, 7 3.5, 0 7" fill="#38bdf8" />
          </marker>
          <marker id="mfArrowGold" markerWidth="7" markerHeight="7" refX="5.5" refY="3.5" orient="auto">
            <polygon points="0 0, 7 3.5, 0 7" fill="#fbbf24" />
          </marker>
        </defs>

        <text x="390" y="18" textAnchor="middle" fill="#8b9bb0" fontSize="10.5" fontWeight="600" letterSpacing="0.06em">
          CROSS-NODE VALUE FLOW &amp; MINING COMPETITION (CLICK A NODE OR HOVER AN EDGE)
        </text>

        {/* Directed transfer arcs */}
        {nodeFlows.map(edge => {
          const geom = edgeGeometry(edge.from, edge.to);
          if (!geom) return null;
          const isFocus = focusNode
            ? (edge.from === focusNode || edge.to === focusNode)
            : (hoverEdge && hoverEdge.from === edge.from && hoverEdge.to === edge.to);
          const isMuted = (focusNode && !isFocus) || (hoverEdge && !isFocus);
          const width = 1.6 + (Number(edge.btq || 0) / maxBtq) * 5.2;
          const color = edge.from === focusNode ? '#34d399' : (edge.to === focusNode ? '#fbbf24' : '#38bdf8');
          const marker = edge.to === focusNode ? 'url(#mfArrowGold)' : 'url(#mfArrowCyan)';
          return (
            <g
              key={`${edge.from}-${edge.to}`}
              style={{ cursor: 'pointer', opacity: isMuted ? 0.16 : 0.92 }}
              onMouseEnter={() => setHoverEdge(edge)}
              onMouseLeave={() => setHoverEdge(null)}
            >
              <path d={geom.d} fill="none" stroke="transparent" strokeWidth="14" />
              <path
                d={geom.d}
                fill="none"
                stroke={isFocus ? (edge.to === focusNode ? '#fbbf24' : '#38bdf8') : color}
                strokeWidth={width}
                markerEnd={marker}
              />
              {(isFocus || (!focusNode && !hoverEdge && edge.btq >= maxBtq * 0.35)) && (
                <g transform={`translate(${geom.mx}, ${geom.my})`}>
                  <rect x="-32" y="-9.5" width="64" height="18" rx="5" fill="#0d141d" stroke="rgba(56,189,248,0.4)" />
                  <text x="0" y="3" textAnchor="middle" fill="#e6edf3" fontSize="9" fontFamily="monospace">
                    {Number(edge.btq).toFixed(2)} BTQ
                  </text>
                </g>
              )}
            </g>
          );
        })}

        {/* Node cards */}
        {Object.entries(MF_NODES).map(([id, pos]) => {
          const ms = minerStats[id] || { accepted: 0, unaccepted: 0, coinbase_btq: 0 };
          const tot = nodeTotals[id] || { sent: 0, recv: 0 };
          const active = focusNode === id;
          return (
            <g
              key={id}
              transform={`translate(${pos.x - 78}, ${pos.y - 38})`}
              style={{ cursor: 'pointer' }}
              onClick={() => setFocusNode(active ? null : id)}
            >
              <rect
                width="156"
                height="76"
                rx="10"
                fill="#111822"
                stroke={active ? pos.accent : 'rgba(255,255,255,0.14)'}
                strokeWidth={active ? 2.2 : 1.2}
              />
              <text x="10" y="18" fill="#e6edf3" fontSize="12" fontWeight="700" fontFamily="monospace">
                {id}
              </text>
              <text x="146" y="18" textAnchor="end" fill="#8b9bb0" fontSize="8.5">
                {pos.region}
              </text>
              <text x="10" y="35" fill="#34d399" fontSize="10" fontFamily="monospace">
                {ms.accepted} won{ms.unaccepted > 0 ? ` · ${ms.unaccepted} stale` : ''}
              </text>
              <text x="10" y="51" fill="#cbd5e1" fontSize="9.5" fontFamily="monospace">
                Mined: {Number(ms.coinbase_btq || 0).toFixed(2)} BTQ
              </text>
              <text x="10" y="66" fill="#8b9bb0" fontSize="9" fontFamily="monospace">
                Out {tot.sent.toFixed(2)} · In {tot.recv.toFixed(2)}
              </text>
            </g>
          );
        })}

        {/* Footer inspection status */}
        <text x="390" y="416" textAnchor="middle" fill="#8b9bb0" fontSize="10.5" fontFamily="monospace">
          {hoverEdge
            ? `${hoverEdge.from} -> ${hoverEdge.to}: ${Number(hoverEdge.btq).toFixed(4)} BTQ across ${hoverEdge.outputs} outputs`
            : focusNode
              ? `Filtering flows connected to ${focusNode} (click ${focusNode} again to clear)`
              : `${nodeFlows.length} active node-to-node transfer paths · click any node to isolate its inflows & outflows`}
        </text>
      </svg>
    </div>
  );
}

export function TimeSeriesSvgPanel({ data }) {
  const [hoverTime, setHoverTime] = useState(null);

  if (!data || !data.duration_s) {
    return <div className="small">No time-series events recorded for this run.</div>;
  }

  const dur = Math.max(1, Number(data.duration_s) || 1);
  const snaps = data.snapshots || [];
  const blocks = data.blocks || [];
  const buckets = data.buckets || [];

  const W = 780;
  const padL = 54;
  const padR = 52;
  const plotW = W - padL - padR;
  const sx = t => padL + (Math.max(0, Math.min(dur, Number(t) || 0)) / dur) * plotW;

  const polyline = (pts) => pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const ticks = [0, 0.25, 0.5, 0.75, 1].map(f => Math.round(dur * f));

  // Chart 1: Mempool congestion sawtooth
  const H1 = 155;
  const maxKb = Math.max(5, ...snaps.map(s => Number(s.max_mempool_kb) || 0)) * 1.15;
  const sy1 = kb => 24 + 106 * (1 - Math.max(0, kb) / maxKb);
  const avgKbPts = snaps.map(s => ({ x: sx(s.t_s), y: sy1(s.avg_mempool_kb || 0) }));
  const maxKbPts = snaps.map(s => ({ x: sx(s.t_s), y: sy1(s.max_mempool_kb || 0) }));
  const area1 = avgKbPts.length
    ? `${polyline(avgKbPts)} L ${avgKbPts[avgKbPts.length - 1].x.toFixed(1)} 130 L ${avgKbPts[0].x.toFixed(1)} 130 Z`
    : '';

  // Chart 2: Block Weight (bars) + Tx/s (line)
  const H2 = 165;
  const maxWu = Math.max(10000, ...blocks.map(b => Number(b.weight) || 0)) * 1.15;
  const maxRate = Math.max(5, ...buckets.map(b => Number(b.tx_rate_s) || 0)) * 1.15;
  const syWu = wu => 24 + 114 * (1 - Math.max(0, wu) / maxWu);
  const syRate = r => 24 + 114 * (1 - Math.max(0, r) / maxRate);
  const ratePts = buckets.map(b => ({ x: sx(b.t_mid_s), y: syRate(b.tx_rate_s || 0) }));
  const barW = Math.min(12, Math.max(3, plotW / Math.max(25, blocks.length * 1.8)));

  // Chart 3: Block Propagation Latency (left axis) & hashtx Trickle Latency (right axis)
  const H3 = 165;
  const blkLatVals = [];
  const txLatVals = [];
  const hasMinTxSample = b => (b.txs_seen || 0) >= 5 || ((b.blocks_won || 0) + (b.blocks_stale || 0)) > 0;
  buckets.forEach(b => {
    [b.wan_p95_ms, b.wan_p50_ms].forEach(v => {
      if (v != null && v > 0) blkLatVals.push(Number(v));
    });
    if (b.hashtx_p50_ms != null && b.hashtx_p50_ms > 0 && hasMinTxSample(b)) {
      txLatVals.push(Number(b.hashtx_p50_ms));
    }
  });
  const maxBlkLat = Math.max(40, ...blkLatVals) * 1.15;
  const maxTxLat = Math.max(40, ...txLatVals) * 1.15;
  const syBlkLat = ms => 24 + 114 * (1 - Math.max(0, Math.min(maxBlkLat, ms)) / maxBlkLat);
  const syTxLat = ms => 24 + 114 * (1 - Math.max(0, Math.min(maxTxLat, ms)) / maxTxLat);
  const wan95Pts = buckets.filter(b => b.wan_p95_ms != null).map(b => ({ x: sx(b.t_mid_s), y: syBlkLat(Math.max(0, b.wan_p95_ms)) }));
  const wan50Pts = buckets.filter(b => b.wan_p50_ms != null).map(b => ({ x: sx(b.t_mid_s), y: syBlkLat(Math.max(0, b.wan_p50_ms)) }));
  const tx50Pts = buckets.filter(b => b.hashtx_p50_ms != null && hasMinTxSample(b)).map(b => ({ x: sx(b.t_mid_s), y: syTxLat(Math.max(0, b.hashtx_p50_ms)) }));

  const hoverBucket = hoverTime != null
    ? buckets.find(b => hoverTime >= b.t_start_s && hoverTime <= b.t_end_s) || buckets[buckets.length - 1]
    : null;
  const hoverSnap = hoverTime != null && snaps.length
    ? snaps.reduce((best, s) => (Math.abs(s.t_s - hoverTime) < Math.abs(best.t_s - hoverTime) ? s : best), snaps[0])
    : null;

  const onSvgMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const xSvg = ((e.clientX - rect.left) / rect.width) * W;
    const t = ((xSvg - padL) / plotW) * dur;
    if (t >= 0 && t <= dur) setHoverTime(t);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Hover inspection bar */}
      <div className="row" style={{ margin: 0, justifyContent: 'space-between', background: '#0e151f', padding: '7px 12px', borderRadius: 8, border: '1px solid rgba(255,255,255,0.08)' }}>
        <span className="small mono">
          {hoverTime != null ? `t = ${hoverTime.toFixed(1)}s` : `Hover any chart to inspect readings across 0s → ${dur.toFixed(0)}s (${data.bucket_s}s buckets)`}
        </span>
        <span className="small mono" style={{ color: '#cbd5e1' }}>
          {hoverBucket
            ? `Tx rate: ${hoverBucket.tx_rate_s}/s · Won/Stale: ${hoverBucket.blocks_won}/${hoverBucket.blocks_stale} · WAN p50/p95: ${hoverBucket.wan_p50_ms ?? '—'}/${hoverBucket.wan_p95_ms ?? '—'} ms · hashtx p50: ${hoverBucket.hashtx_p50_ms ?? '—'} ms${hoverSnap ? ` · Mempool: ${hoverSnap.avg_mempool_txs} txs (${hoverSnap.avg_mempool_kb} KB)` : ''}`
            : `${blocks.length} blocks · ${snaps.length} mempool snapshots`}
        </span>
      </div>

      {/* Chart 1: Mempool Sawtooth */}
      <div className="chart-card" style={{ padding: '12px 14px' }}>
        <div className="card-head" style={{ marginBottom: 4 }}>
          <h3 className="card-title">1. Mempool Congestion Sawtooth (KB) &amp; Block Clears</h3>
          <div className="row" style={{ margin: 0, gap: 12 }}>
            <span className="small"><span style={{ color: '#38bdf8' }}>●</span> Avg KB</span>
            <span className="small"><span style={{ color: '#fbbf24' }}>┈</span> Max Node KB</span>
            <span className="small"><span style={{ color: '#34d399' }}>╷</span> Block WON</span>
            <span className="small"><span style={{ color: '#f59e0b' }}>╷</span> Block STALE</span>
          </div>
        </div>
        {snaps.length === 0 ? (
          <div className="small" style={{ padding: '12px 0' }}>No periodic mempool snapshots recorded for this older run — run a new timed test to see the live mempool sawtooth.</div>
        ) : (
          <svg
            viewBox={`0 0 ${W} ${H1}`}
            style={{ width: '100%', height: 'auto', display: 'block' }}
            onMouseMove={onSvgMove}
            onMouseLeave={() => setHoverTime(null)}
          >
            {[0, 0.5, 1].map(f => {
              const y = 24 + 106 * (1 - f);
              return (
                <g key={f}>
                  <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="rgba(255,255,255,0.06)" />
                  <text x={padL - 6} y={y + 3} textAnchor="end" fill="#8b9bb0" fontSize="9.5" fontFamily="monospace">
                    {(maxKb * f).toFixed(0)} KB
                  </text>
                </g>
              );
            })}
            {blocks.map(b => (
              <line
                key={b.block_id}
                x1={sx(b.t_s)} y1="24" x2={sx(b.t_s)} y2="130"
                stroke={b.status === 'active' ? 'rgba(52,211,153,0.32)' : '#f59e0b'}
                strokeWidth={b.status === 'active' ? 1 : 1.8}
                strokeDasharray={b.status === 'active' ? '2 2' : undefined}
              />
            ))}
            {area1 && <path d={area1} fill="rgba(56,189,248,0.16)" />}
            {maxKbPts.length > 1 && <path d={polyline(maxKbPts)} fill="none" stroke="#fbbf24" strokeWidth="1.3" strokeDasharray="4 3" />}
            {avgKbPts.length > 1 && <path d={polyline(avgKbPts)} fill="none" stroke="#38bdf8" strokeWidth="2.2" />}
            {hoverTime != null && <line x1={sx(hoverTime)} y1="20" x2={sx(hoverTime)} y2="132" stroke="#e2e8f0" strokeWidth="1" opacity="0.55" />}
            {ticks.map(t => (
              <text key={t} x={sx(t)} y={H1 - 4} textAnchor="middle" fill="#8b9bb0" fontSize="9.5" fontFamily="monospace">{t}s</text>
            ))}
          </svg>
        )}
      </div>

      {/* Chart 2: Block Weight & Tx/s */}
      <div className="chart-card" style={{ padding: '12px 14px' }}>
        <div className="card-head" style={{ marginBottom: 4 }}>
          <h3 className="card-title">2. Poisson Block Weight (WU) &amp; Network Tx Rate (tx/s)</h3>
          <div className="row" style={{ margin: 0, gap: 12 }}>
            <span className="small"><span style={{ color: '#38bdf8' }}>▮</span> Won WU</span>
            <span className="small"><span style={{ color: '#f59e0b' }}>▮</span> Stale WU</span>
            <span className="small"><span style={{ color: '#34d399' }}>━</span> Tx/s (right axis)</span>
          </div>
        </div>
        <svg
          viewBox={`0 0 ${W} ${H2}`}
          style={{ width: '100%', height: 'auto', display: 'block' }}
          onMouseMove={onSvgMove}
          onMouseLeave={() => setHoverTime(null)}
        >
          {[0, 0.5, 1].map(f => {
            const y = 24 + 114 * (1 - f);
            return (
              <g key={f}>
                <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="rgba(255,255,255,0.06)" />
                <text x={padL - 6} y={y + 3} textAnchor="end" fill="#8b9bb0" fontSize="9.5" fontFamily="monospace">
                  {Math.round((maxWu * f) / 1000)}k WU
                </text>
                <text x={W - padR + 6} y={y + 3} textAnchor="start" fill="#34d399" fontSize="9.5" fontFamily="monospace">
                  {(maxRate * f).toFixed(0)}/s
                </text>
              </g>
            );
          })}
          {blocks.map(b => {
            const wu = Number(b.weight) || 0;
            const y = syWu(wu);
            const h = Math.max(2, 138 - y);
            const isFork = b.status !== 'active';
            return (
              <rect
                key={b.block_id}
                x={sx(b.t_s) - barW / 2}
                y={y}
                width={barW}
                height={h}
                rx="1.5"
                fill={isFork ? '#f59e0b' : '#38bdf8'}
                opacity={isFork ? 0.95 : 0.72}
              >
                <title>{`t=${b.t_s}s · #${b.height ?? '?'} (${b.origin_node || '—'}, ${b.status}) · ${b.tx_count ?? 0} txs · ${wu} WU`}</title>
              </rect>
            );
          })}
          {ratePts.length > 1 && <path d={polyline(ratePts)} fill="none" stroke="#34d399" strokeWidth="2.2" />}
          {hoverTime != null && <line x1={sx(hoverTime)} y1="20" x2={sx(hoverTime)} y2="140" stroke="#e2e8f0" strokeWidth="1" opacity="0.55" />}
          {ticks.map(t => (
            <text key={t} x={sx(t)} y={H2 - 4} textAnchor="middle" fill="#8b9bb0" fontSize="9.5" fontFamily="monospace">{t}s</text>
          ))}
        </svg>
      </div>

      {/* Chart 3: Propagation Delay Over Time */}
      <div className="chart-card" style={{ padding: '12px 14px' }}>
        <div className="card-head" style={{ marginBottom: 4 }}>
          <h3 className="card-title">3. Propagation Latency Readings Over Time (ms)</h3>
          <div className="row" style={{ margin: 0, gap: 12 }}>
            <span className="small"><span style={{ color: '#fbbf24' }}>┈</span> WAN p95</span>
            <span className="small"><span style={{ color: '#38bdf8' }}>━</span> WAN p50</span>
            <span className="small"><span style={{ color: '#a78bfa' }}>━</span> hashtx p50 (right axis)</span>
          </div>
        </div>
        <svg
          viewBox={`0 0 ${W} ${H3}`}
          style={{ width: '100%', height: 'auto', display: 'block' }}
          onMouseMove={onSvgMove}
          onMouseLeave={() => setHoverTime(null)}
        >
          {[0, 0.5, 1].map(f => {
            const y = 24 + 114 * (1 - f);
            const rightVal = maxTxLat * f;
            const rightLabel = maxTxLat >= 1000 ? `${(rightVal / 1000).toFixed(1)}s` : `${rightVal.toFixed(0)}ms`;
            return (
              <g key={f}>
                <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="rgba(255,255,255,0.06)" />
                <text x={padL - 6} y={y + 3} textAnchor="end" fill="#8b9bb0" fontSize="9.5" fontFamily="monospace">
                  {(maxBlkLat * f).toFixed(0)}ms
                </text>
                <text x={W - padR + 6} y={y + 3} textAnchor="start" fill="#a78bfa" fontSize="9.5" fontFamily="monospace">
                  {rightLabel}
                </text>
              </g>
            );
          })}
          {wan95Pts.length > 1 && <path d={polyline(wan95Pts)} fill="none" stroke="#fbbf24" strokeWidth="1.6" strokeDasharray="4 3" />}
          {wan50Pts.length > 1 && <path d={polyline(wan50Pts)} fill="none" stroke="#38bdf8" strokeWidth="2.1" />}
          {tx50Pts.length > 1 && <path d={polyline(tx50Pts)} fill="none" stroke="#a78bfa" strokeWidth="2" />}
          {hoverTime != null && <line x1={sx(hoverTime)} y1="20" x2={sx(hoverTime)} y2="140" stroke="#e2e8f0" strokeWidth="1" opacity="0.55" />}
          {ticks.map(t => (
            <text key={t} x={sx(t)} y={H3 - 4} textAnchor="middle" fill="#8b9bb0" fontSize="9.5" fontFamily="monospace">{t}s</text>
          ))}
        </svg>
      </div>
    </div>
  );
}
