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
  node1: { x: 145, y: 88, region: 'Hussain · LAN', ip: '145.241.118.62' },
  node2: { x: 145, y: 214, region: 'Hussain · LAN', ip: '84.235.244.35' },
  node3: { x: 495, y: 88, region: 'Abyaan · WAN', ip: '130.210.56.76' },
  node4: { x: 495, y: 214, region: 'Abyaan · WAN', ip: '132.226.188.199' },
};

const PAIRS = [
  ['node1', 'node2'],
  ['node3', 'node4'],
  ['node1', 'node3'],
  ['node1', 'node4'],
  ['node2', 'node3'],
  ['node2', 'node4'],
];

export function NetworkTopologySvg({ cluster, peersMatrix = [], selectedNode, onSelectNode }) {
  const [hoverEdge, setHoverEdge] = useState(null);
  const nodeMap = {};
  (cluster?.nodes || []).forEach(n => { nodeMap[n.node] = n; });

  const linkBetween = (a, b) => {
    const fwd = peersMatrix.find(m => m.from === a && m.to === b);
    const rev = peersMatrix.find(m => m.from === b && m.to === a);
    const up = Boolean(fwd?.connected || rev?.connected);
    const pings = [fwd?.min_ping_ms, rev?.min_ping_ms].filter(x => x != null);
    const ping = pings.length ? (pings.reduce((s, v) => s + v, 0) / pings.length).toFixed(1) : null;
    const isLan = (a === 'node1' && b === 'node2') || (a === 'node3' && b === 'node4');
    return { up, ping, isLan, fwd, rev };
  };

  return (
    <div style={{ position: 'relative' }}>
      <svg viewBox="0 0 640 300" style={{ width: '100%', height: 'auto', display: 'block' }}>
        {/* Region Enclosures */}
        <rect x="28" y="24" width="234" height="250" rx="14" fill="rgba(56, 189, 248, 0.04)" stroke="rgba(56, 189, 248, 0.25)" strokeDasharray="5 4" />
        <text x="145" y="45" textAnchor="middle" fill="#38bdf8" fontSize="11" fontWeight="600">HUSSAIN REGION · ~0.9ms LAN</text>

        <rect x="378" y="24" width="234" height="250" rx="14" fill="rgba(251, 191, 36, 0.04)" stroke="rgba(251, 191, 36, 0.25)" strokeDasharray="5 4" />
        <text x="495" y="45" textAnchor="middle" fill="#fbbf24" fontSize="11" fontWeight="600">ABYAAN REGION · ~17–19ms WAN</text>

        {/* WAN Bridge Label */}
        <text x="320" y="38" textAnchor="middle" fill="#8b9bb0" fontSize="10.5" fontWeight="600">K4 FULL P2P MESH (v2 BIP324)</text>

        {/* Edges */}
        {PAIRS.map(([a, b]) => {
          const p1 = NODE_POS[a];
          const p2 = NODE_POS[b];
          const info = linkBetween(a, b);
          const hasMatrix = peersMatrix.length > 0;
          const stroke = !hasMatrix
            ? (info.isLan ? 'rgba(56,189,248,0.4)' : 'rgba(251,191,36,0.3)')
            : info.up
              ? (info.isLan ? '#38bdf8' : '#34d399')
              : '#f87171';
          const mx = (p1.x + p2.x) / 2;
          const my = (p1.y + p2.y) / 2;
          return (
            <g
              key={`${a}-${b}`}
              style={{ cursor: 'pointer' }}
              onMouseEnter={() => setHoverEdge({ a, b, ...info })}
              onMouseLeave={() => setHoverEdge(null)}
            >
              <line
                x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y}
                stroke={stroke}
                strokeWidth={hoverEdge?.a === a && hoverEdge?.b === b ? 3 : 1.8}
                strokeDasharray={hasMatrix && !info.up ? '4 4' : undefined}
                opacity={0.85}
              />
              {info.ping && (
                <g transform={`translate(${mx}, ${my})`}>
                  <rect x="-24" y="-9" width="48" height="17" rx="8" fill="#0b0f14" stroke={stroke} strokeWidth="1" />
                  <text x="0" y="3" textAnchor="middle" fill="#e6edf3" fontSize="9.5" fontFamily="monospace">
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
          const healthy = st ? Boolean(st.mesh && !st.error && st.clock?.leap_status === 'Normal') : true;
          const active = selectedNode === name;
          const ring = !st ? '#38bdf8' : healthy ? '#34d399' : '#f87171';
          return (
            <g
              key={name}
              transform={`translate(${pos.x}, ${pos.y})`}
              style={{ cursor: onSelectNode ? 'pointer' : 'default' }}
              onClick={() => onSelectNode && onSelectNode(name)}
            >
              {active && <circle r="39" fill="none" stroke="#38bdf8" strokeWidth="2" opacity="0.7" />}
              <circle r="31" fill="#121821" stroke={ring} strokeWidth="2.5" />
              <text x="0" y="-4" textAnchor="middle" fill="#e6edf3" fontSize="13" fontWeight="700" fontFamily="monospace">
                {name}
              </text>
              <text x="0" y="12" textAnchor="middle" fill="#8b9bb0" fontSize="10" fontFamily="monospace">
                {st?.mesh?.height != null ? `#${st.mesh.height}` : pos.ip.split('.')[0]}
              </text>
              {st?.clock?.rms_ms != null && (
                <text x="0" y="45" textAnchor="middle" fill="#8b9bb0" fontSize="9.5" fontFamily="monospace">
                  clk {st.clock.rms_ms}ms · {st.mesh?.peer_ips?.length ?? 0}/3 peers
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

export function CrossRunBarSvg({ runs = [], metric = 'wan_p50', selectedRunId, onSelect }) {
  const [hover, setHover] = useState(null);

  const getVal = (r) => {
    if (metric === 'wan_p50') return r.wan?.p50_ms ?? r.network?.p50_ms ?? 0;
    if (metric === 'wan_p95') return r.wan?.p95_ms ?? r.network?.p95_ms ?? 0;
    if (metric === 'lan_p50') return r.lan?.p50_ms ?? 0;
    if (metric === 'tx_p50') return r.tx?.p50_ms ?? 0;
    if (metric === 'weight') return r.block_stats?.avg_weight ?? 0;
    return 0;
  };

  const valid = runs.filter(r => getVal(r) > 0);
  if (valid.length === 0) {
    return <div className="small" style={{ padding: 20 }}>No numeric samples for this metric across the filtered runs.</div>;
  }

  const maxV = Math.max(1, ...valid.map(getVal)) * 1.12;
  const W = 760;
  const H = 220;
  const padL = 48;
  const padR = 16;
  const padT = 18;
  const padB = 54;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const step = plotW / valid.length;
  const barW = Math.min(34, Math.max(10, step * 0.62));
  const unit = metric === 'weight' ? 'WU' : 'ms';

  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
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
          const val = getVal(r);
          const bh = (val / maxV) * plotH;
          const x = padL + i * step + (step - barW) / 2;
          const y = padT + plotH - bh;
          const fill = SERIES_COLORS[r.series] || SERIES_COLORS.other;
          const isSel = r.run_id === selectedRunId;
          const label = r.run_id.length > 12 ? `${r.run_id.slice(0, 11)}…` : r.run_id;
          return (
            <g
              key={r.run_id}
              style={{ cursor: 'pointer' }}
              onClick={() => onSelect && onSelect(r.run_id)}
              onMouseEnter={() => setHover({ r, val })}
              onMouseLeave={() => setHover(null)}
            >
              <rect
                x={x}
                y={y}
                width={barW}
                height={Math.max(2, bh)}
                rx="3"
                fill={fill}
                opacity={isSel ? 1 : 0.72}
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
      <div className="small" style={{ minHeight: 18, textAlign: 'right' }}>
        {hover ? (
          <span>
            <strong className="mono" style={{ color: '#e6edf3' }}>{hover.r.run_id}</strong> ({hover.r.series}):{' '}
            <span className="mono" style={{ color: '#38bdf8' }}>{hover.val.toFixed(metric === 'weight' ? 0 : 2)} {unit}</span>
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
