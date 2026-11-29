import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';

const SLIDES = [
  {
    id: 'overview',
    num: 1,
    title: 'Cluster Overview & Live Topology',
    route: '/cluster',
    cta: 'Open Live Cluster',
    summary: 'Your health radar. Verify all 4 VMs agree on chain tip height, peer count, and Chrony clock lock in one glance.',
    annotations: [
      { id: 1, kind: 'rect', x: 18, y: 12, w: 320, h: 32, rx: 14, color: '#34d399', ax: 180, ay: 46, px: 195, py: 76, label: 'Health & Tip Bar' },
      { id: 2, kind: 'circle', cx: 215, cy: 235, r: 95, color: '#38bdf8', ax: 298, ay: 175, px: 382, py: 122, label: 'Click Nodes & Pings' },
      { id: 3, kind: 'rect', x: 485, y: 82, w: 290, h: 175, rx: 10, color: '#fbbf24', ax: 560, ay: 258, px: 500, py: 325, label: 'Latest Run KPIs' },
    ],
    steps: [
      { n: 1, title: 'Check Top Health Bar', text: 'Green "4/4 PASS" confirms all nodes share the exact block hash, binary version, and 3/3 unique peers.' },
      { n: 2, title: 'Inspect Topology & Click Any Node', text: 'Blue cluster = Hussain LAN (~0.4ms). Amber cluster = Abyaan LAN (~0.8ms). Green lines = WAN (~32ms). Click a node to target it.' },
      { n: 3, title: 'Review Latest Telemetry Snapshot', text: 'Shows the most recent experiment run (WAN p50, LAN p50, Tx p50, Avg Weight) with a 1-click jump to all charts.' },
    ],
    renderMock: () => (
      <div className="mock-screen">
        <div className="mock-topbar">
          <span className="mock-pill green">● Mesh 4/4 PASS</span>
          <span className="mock-pill">Tip #767</span>
          <span className="mock-pill">Target node1</span>
          <span className="mock-btn">Activity Log</span>
        </div>
        <div className="mock-split">
          <div className="mock-panel" style={{ flex: 1.45 }}>
            <div className="mock-cap">Live K4 Topology &amp; Ping Map</div>
            <div className="mock-topo">
              <div className="mock-region cyan"><span>node1 #767</span><span>node2 #767</span></div>
              <div className="mock-wan">31.7ms<br />32.5ms</div>
              <div className="mock-region amber"><span>node3 #767</span><span>node4 #767</span></div>
            </div>
          </div>
          <div className="mock-panel" style={{ flex: 1 }}>
            <div className="mock-cap">Latest Telemetry Run</div>
            <div className="mock-kpi-grid">
              <div><small>WAN p50</small><strong>25.67ms</strong></div>
              <div><small>LAN p50</small><strong>0.89ms</strong></div>
              <div><small>Tx p50</small><strong>46.79ms</strong></div>
              <div><small>Weight</small><strong>9,840 WU</strong></div>
            </div>
            <div className="mock-cap" style={{ marginTop: 10 }}>Quick Actions</div>
            <div className="mock-btn-row">
              <span className="mock-btn">Create Tx</span>
              <span className="mock-btn">Mine</span>
            </div>
          </div>
        </div>
      </div>
    ),
  },
  {
    id: 'mesh',
    num: 2,
    title: 'Mesh, Peers & Live Mempool',
    route: '/mesh',
    cta: 'Open Mesh & Peers',
    summary: 'Diagnose peer-to-peer links, dial missing connections with onetry, and confirm unconfirmed txs propagate across all 4 nodes.',
    annotations: [
      { id: 1, kind: 'rect', x: 22, y: 74, w: 430, h: 195, rx: 10, color: '#34d399', ax: 300, ay: 72, px: 390, py: 40, label: '4x4 Directed Matrix' },
      { id: 2, kind: 'rect', x: 28, y: 285, w: 390, h: 42, rx: 8, color: '#38bdf8', ax: 215, ay: 328, px: 280, py: 372, label: 'Runtime Dialer' },
      { id: 3, kind: 'circle', cx: 625, cy: 185, r: 90, color: '#a78bfa', ax: 560, ay: 112, px: 500, py: 54, label: 'Topology Graph' },
    ],
    steps: [
      { n: 1, title: 'Read the 4x4 Peer Heatmap', text: 'Every row->column cell shows green ping ms & BIP324 v2 transport. A red "NO LINK" cell pinpoints a broken direction.' },
      { n: 2, title: 'Dial Peers on Demand', text: 'Select any node and enter IP:19444 to test direct runtime dialing (addnode ... onetry).' },
      { n: 3, title: 'Watch Mempool Parity', text: 'Visit Live Mempool from the sidebar to confirm unconfirmed txs appear identically on node1 through node4.' },
    ],
    renderMock: () => (
      <div className="mock-screen">
        <div className="mock-head-row">
          <span className="mock-h">Mesh &amp; Peer Checker</span>
          <span className="mock-pill green">FULL MESH PASS</span>
        </div>
        <div className="mock-split">
          <div className="mock-panel" style={{ flex: 1.3 }}>
            <div className="mock-cap">4x4 Directed Heatmap</div>
            <div className="mock-matrix">
              {['node1', 'node2', 'node3', 'node4'].map(r => (
                <div key={r} className="mock-mrow">
                  <span className="mock-mhdr">{r}</span>
                  {[0, 1, 2, 3].map(c => (
                    <span key={c} className={r === `node${c + 1}` ? 'mock-mcell dim' : 'mock-mcell ok'}>
                      {r === `node${c + 1}` ? '—' : c < 2 ? '0.4ms' : '31ms'}
                    </span>
                  ))}
                </div>
              ))}
            </div>
            <div className="mock-btn-row" style={{ marginTop: 14 }}>
              <span className="mock-input">node1 ▾</span>
              <span className="mock-input">130.210.56.76:19444</span>
              <span className="mock-btn primary">Dial</span>
            </div>
          </div>
          <div className="mock-panel" style={{ flex: 1 }}>
            <div className="mock-cap">Interactive Topology</div>
            <div className="mock-topo compact">
              <div className="mock-region cyan"><span>n1</span><span>n2</span></div>
              <div className="mock-wan">32ms</div>
              <div className="mock-region amber"><span>n3</span><span>n4</span></div>
            </div>
          </div>
        </div>
      </div>
    ),
  },
  {
    id: 'wallets',
    num: 3,
    title: 'Role Wallets & UTXO Fan-Out',
    route: '/wallets',
    cta: 'Open Role Wallets',
    summary: 'Inspect mainnet-calibrated wallets (Retail 72%, Exchange 20%, Legacy 8%) and mint fresh UTXO pools before running E1 or E2.',
    annotations: [
      { id: 1, kind: 'rect', x: 520, y: 14, w: 185, h: 34, rx: 8, color: '#38bdf8', ax: 550, ay: 48, px: 470, py: 82, label: 'Fan-Out Drawer' },
      { id: 2, kind: 'rect', x: 24, y: 138, w: 360, h: 120, rx: 10, color: '#34d399', ax: 204, ay: 258, px: 225, py: 325, label: 'Wallet Script Bars' },
      { id: 3, kind: 'rect', x: 400, y: 138, w: 375, h: 120, rx: 10, color: '#a78bfa', ax: 585, ay: 258, px: 590, py: 325, label: 'UTXO Size Tiers' },
    ],
    steps: [
      { n: 1, title: 'Top Up / Fan Out UTXOs', text: 'Click "Fan-Out / Top Up UTXOs", pick "mixed" (Condition E1) or "p2mr" (Condition E2 Dilithium5), and run live setup.' },
      { n: 2, title: 'Read Script Composition Bars', text: 'Stacked color bars show exact proportions of bech32 (cyan), bech32m (blue), p2sh (amber), and P2MR (purple) coins.' },
      { n: 3, title: 'Verify Denomination Tiers', text: 'Badges display micro through whale coin counts modeled after real mainnet block distributions.' },
    ],
    renderMock: () => (
      <div className="mock-screen">
        <div className="mock-head-row">
          <span className="mock-h">Role Wallets &amp; UTXO Pools</span>
          <span className="mock-btn primary">Fan-Out / Top Up UTXOs</span>
        </div>
        <div className="mock-kpi-strip">
          <div><small>Role Wallets</small><strong>8</strong></div>
          <div><small>Confirmed UTXOs</small><strong>520+</strong></div>
          <div><small>Total Balance</small><strong>48.92 BTQ</strong></div>
        </div>
        <div className="mock-split">
          <div className="mock-panel">
            <div className="mock-cap">node1 / retail_modern · 88 UTXOs</div>
            <div className="mock-stack"><i style={{ width: '65%', background: '#38bdf8' }} /><i style={{ width: '20%', background: '#60a5fa' }} /><i style={{ width: '15%', background: '#a78bfa' }} /></div>
            <div className="mock-tags"><span>micro: 39</span><span>small: 26</span><span>med: 16</span></div>
          </div>
          <div className="mock-panel">
            <div className="mock-cap">node3 / exchange_hot · 70 UTXOs</div>
            <div className="mock-stack"><i style={{ width: '40%', background: '#38bdf8' }} /><i style={{ width: '60%', background: '#a78bfa' }} /></div>
            <div className="mock-tags"><span>large: 28</span><span>whale: 14</span><span>p2mr: 42</span></div>
          </div>
        </div>
      </div>
    ),
  },
  {
    id: 'txstudio',
    num: 4,
    title: 'Transaction Studio (ECDSA vs P2MR)',
    route: '/tx-studio',
    cta: 'Open Create Transaction',
    summary: 'Build custom multi-input/multi-output transactions, compare classical ECDSA vs Dilithium5 P2MR byte sizes safely, or broadcast live.',
    annotations: [
      { id: 1, kind: 'rect', x: 350, y: 12, w: 430, h: 34, rx: 8, color: '#a78bfa', ax: 620, ay: 48, px: 660, py: 82, label: '1-Click Role Presets' },
      { id: 2, kind: 'rect', x: 22, y: 80, w: 755, h: 125, rx: 10, color: '#38bdf8', ax: 395, ay: 205, px: 395, py: 245, label: '3-Step Sender -> Script -> Target' },
      { id: 3, kind: 'rect', x: 22, y: 228, w: 340, h: 36, rx: 8, color: '#34d399', ax: 165, ay: 265, px: 195, py: 325, label: 'Preview vs Broadcast' },
    ],
    steps: [
      { n: 1, title: 'Use Quick Role Presets', text: 'Pick "Retail (1in/2out)", "Batch (1in/4out)", "Consolidate (4in/1out)", or "Post-Quantum P2MR" to prefill realistic shapes.' },
      { n: 2, title: 'Choose Sender, Script & Target', text: 'Select any node/wallet pair and script type (from 141 vB bech32 up to multi-KB Dilithium5 p2mr).' },
      { n: 3, title: 'Preview Signed Size (Safe Dry-Run)', text: 'Inspect exact wire bytes, virtual size, weight units, and fee BEFORE broadcasting to the live mempool.' },
    ],
    renderMock: () => (
      <div className="mock-screen">
        <div className="mock-head-row">
          <span className="mock-h">Transaction Studio</span>
          <div className="mock-btn-row">
            <span className="mock-btn">Retail</span>
            <span className="mock-btn">Batch</span>
            <span className="mock-btn">Consolidate</span>
            <span className="mock-btn pqc">P2MR</span>
          </div>
        </div>
        <div className="mock-3col">
          <div className="mock-panel"><div className="mock-cap">1. Sender</div><div className="mock-input">node1 · retail_modern</div></div>
          <div className="mock-panel"><div className="mock-cap">2. Shape &amp; Script</div><div className="mock-input">p2mr (Dilithium5) · 1in/2out</div></div>
          <div className="mock-panel"><div className="mock-cap">3. Recipient</div><div className="mock-input">node3 · retail_modern</div></div>
        </div>
        <div className="mock-btn-row" style={{ marginTop: 12 }}>
          <span className="mock-btn">Preview Signed Size (Dry Run)</span>
          <span className="mock-btn primary">Sign &amp; Broadcast</span>
        </div>
        <div className="mock-kpi-strip" style={{ marginTop: 10 }}>
          <div><small>Wire Size</small><strong>4,740 B</strong></div>
          <div><small>vSize</small><strong>1,245 vB</strong></div>
          <div><small>Weight</small><strong>4,980 WU</strong></div>
          <div><small>Fee</small><strong>0.00012 BTQ</strong></div>
        </div>
      </div>
    ),
  },
  {
    id: 'blocks',
    num: 5,
    title: 'Mining & Block Transaction Inspector',
    route: '/blocks',
    cta: 'Open Blocks & Parity',
    summary: 'Mine blocks across nodes and click any block card to trace sender/recipient wallets, node origins, amounts, and parity.',
    annotations: [
      { id: 1, kind: 'rect', x: 22, y: 66, w: 755, h: 70, rx: 10, color: '#38bdf8', ax: 240, ay: 65, px: 300, py: 34, label: 'Click Any Block Card' },
      { id: 2, kind: 'rect', x: 22, y: 150, w: 755, h: 145, rx: 10, color: '#34d399', ax: 430, ay: 295, px: 430, py: 345, label: 'Wallet-Attributed Tx Flow' },
      { id: 3, kind: 'circle', cx: 690, cy: 230, r: 46, color: '#a78bfa', ax: 645, ay: 205, px: 590, py: 155, label: 'Click Row for Full IO' },
    ],
    steps: [
      { n: 1, title: 'Click Any Block in the Ribbon', text: 'Both Blocks & Parity and Mining Control let you click any block height to inspect its transactions immediately.' },
      { n: 2, title: 'See Wallet & Node Attribution', text: 'Each tx displays shortened TxID, From (node/wallet + short addr), To (node/wallet + short addr), Amount BTQ, and script type.' },
      { n: 3, title: 'Expand Input/Output Breakdown', text: 'Click any tx row to verify individual inputs, change outputs, miner fee, and copyable full addresses.' },
    ],
    renderMock: () => (
      <div className="mock-screen">
        <div className="mock-head-row">
          <span className="mock-h">Blocks &amp; 4-Node Parity</span>
          <span className="mock-pill green">PARITY PASS</span>
        </div>
        <div className="mock-ribbon">
          <div className="mock-blk active"><strong>#767</strong><small>2 tx · 5793 WU</small></div>
          <div className="mock-blk"><strong>#766</strong><small>4 tx · 8420 WU</small></div>
          <div className="mock-blk"><strong>#765</strong><small>10 tx · 14.1k WU</small></div>
          <div className="mock-blk"><strong>#764</strong><small>1 tx · Coinbase</small></div>
        </div>
        <div className="mock-panel" style={{ marginTop: 10 }}>
          <div className="mock-cap">Block #767 Transactions</div>
          <div className="mock-trow"><span>d9f6ad…c05a8</span><span className="mock-pill cyan">node1/retail</span><span>→</span><span className="mock-pill cyan">node3/exchange</span><strong>0.1450 BTQ</strong></div>
          <div className="mock-trow"><span>a41bc0…8812f</span><span className="mock-pill green">Coinbase Reward</span><span>→</span><span className="mock-pill">node1/miner</span><strong>6.2500 BTQ</strong></div>
        </div>
      </div>
    ),
  },
  {
    id: 'runner',
    num: 6,
    title: 'Running Live Telemetry Experiments',
    route: '/tests',
    cta: 'Open Run Experiment',
    summary: 'Orchestrate full multi-VM benchmarks with automatic NTP gates, ZMQ nanosecond logging, and SQLite ingestion.',
    annotations: [
      { id: 1, kind: 'rect', x: 22, y: 56, w: 380, h: 32, rx: 10, color: '#34d399', ax: 190, ay: 88, px: 215, py: 122, label: 'Mesh & Clock Gate' },
      { id: 2, kind: 'rect', x: 420, y: 12, w: 355, h: 36, rx: 8, color: '#a78bfa', ax: 620, ay: 48, px: 660, py: 82, label: 'E1 / E2 Presets' },
      { id: 3, kind: 'rect', x: 22, y: 205, w: 755, h: 115, rx: 10, color: '#38bdf8', ax: 410, ay: 320, px: 430, py: 365, label: 'Live SSE Console Stream' },
    ],
    steps: [
      { n: 1, title: 'Confirm Preflight Badges', text: 'Ensure Mesh Gate is PASS (4/4) and Chrony RMS Max is below the gate threshold (normally ~0.003ms).' },
      { n: 2, title: 'Pick E1 Calibrated or E2 P2MR Preset', text: 'Set a unique Run ID, block count, tx emission rate, and Poisson mean interval (or choose a 1-click preset).' },
      { n: 3, title: 'Start Run & Watch Live Logs', text: 'Monitor ZMQ probe collection across all 4 VMs live; click "View Charts ->" when finished.' },
    ],
    renderMock: () => (
      <div className="mock-screen">
        <div className="mock-head-row">
          <span className="mock-h">Run Experiment</span>
          <div className="mock-btn-row">
            <span className="mock-btn">Preset: E1 Calibrated</span>
            <span className="mock-btn pqc">Preset: E2 P2MR</span>
          </div>
        </div>
        <div className="mock-btn-row" style={{ marginBottom: 8 }}>
          <span className="mock-pill green">Mesh Gate: PASS (4/4)</span>
          <span className="mock-pill green">Chrony RMS Max: 0.003 ms</span>
        </div>
        <div className="mock-kpi-strip">
          <div><small>Run ID</small><strong>E2_p2mr_run</strong></div>
          <div><small>Origin</small><strong>all miners</strong></div>
          <div><small>Blocks / Rate</small><strong>15 · 4 tx/s</strong></div>
          <div><small>Profile</small><strong>p2mr</strong></div>
        </div>
        <div className="mock-log">
          <div>[06:14:02] Preflight PASS: 4/4 peers, max clock RMS 0.003ms</div>
          <div>[06:14:04] Started ZMQ rawblock + hashtx probes on node1..node4</div>
          <div>[06:14:19] Archived 60 block_events, 0 ZMQ gaps → metrics.sqlite</div>
        </div>
      </div>
    ),
  },
  {
    id: 'analytics',
    num: 7,
    title: 'Past Telemetry Explorer & Analytics',
    route: '/analytics',
    cta: 'Open Past Telemetry',
    summary: 'Compare 22+ historical E0, E1, and E2 runs with interactive percentile charts, block timelines, and skew-cancelled WAN calculations.',
    annotations: [
      { id: 1, kind: 'rect', x: 22, y: 54, w: 320, h: 32, rx: 8, color: '#a78bfa', ax: 140, ay: 52, px: 160, py: 22, label: 'Filter Series (E0/E1/E2)' },
      { id: 2, kind: 'rect', x: 22, y: 92, w: 755, h: 120, rx: 10, color: '#38bdf8', ax: 410, ay: 150, px: 470, py: 50, label: 'Click Any Run Bar' },
      { id: 3, kind: 'rect', x: 22, y: 222, w: 755, h: 95, rx: 10, color: '#fbbf24', ax: 390, ay: 318, px: 390, py: 365, label: 'Whiskers · Timeline · Skew' },
    ],
    steps: [
      { n: 1, title: 'Filter & Choose Any Metric', text: 'Slice runs by E0 Baseline, E1 Calibrated, or E2 P2MR, and toggle between WAN p50, WAN p95, LAN p50, Tx p50, and Avg Weight.' },
      { n: 2, title: 'Click Any Bar to Inspect a Run', text: 'Hover for exact values and click any bar to focus that run in the spotlight below.' },
      { n: 3, title: 'Switch Visual Sub-Tabs', text: 'Compare min-p50-p95-max whiskers, per-block delay vs weight timelines, A-vs-B deltas, and paired forward/reverse skew cancellation.' },
    ],
    renderMock: () => (
      <div className="mock-screen">
        <div className="mock-head-row">
          <span className="mock-h">Past Telemetry Explorer</span>
          <span className="mock-btn primary">+ New Run</span>
        </div>
        <div className="mock-panel" style={{ padding: 10 }}>
          <div className="mock-cap">All Runs Comparison (WAN Block p50 ms)</div>
          <div className="mock-bars">
            {[28, 30, 31, 45, 80, 76, 36, 44, 92, 68].map((h, i) => (
              <div key={i} className="mock-bar" style={{ height: `${h}%`, background: i > 7 ? '#a78bfa' : i > 3 ? '#38bdf8' : '#60a5fa' }} />
            ))}
          </div>
        </div>
        <div className="mock-btn-row" style={{ marginTop: 10 }}>
          <span className="mock-btn primary">Latency Ranges</span>
          <span className="mock-btn">Per-Block Timeline</span>
          <span className="mock-btn">Compare Runs</span>
          <span className="mock-btn">Paired Skew Cancel</span>
        </div>
      </div>
    ),
  },
  {
    id: 'noderpc',
    num: 8,
    title: 'Single-Node RPC Debugger',
    route: '/addresses',
    cta: 'Open Node RPC',
    summary: 'Drop down to raw btq-cli control on any individual node for wallet address creation, deployment checks, mocktime, and RPC logs.',
    annotations: [
      { id: 1, kind: 'rect', x: 500, y: 12, w: 275, h: 32, rx: 8, color: '#38bdf8', ax: 640, ay: 44, px: 620, py: 82, label: 'Select Target Node' },
      { id: 2, kind: 'rect', x: 22, y: 56, w: 500, h: 32, rx: 8, color: '#34d399', ax: 240, ay: 90, px: 240, py: 126, label: '5 Specialized Tools' },
      { id: 3, kind: 'rect', x: 22, y: 150, w: 755, h: 140, rx: 10, color: '#fbbf24', ax: 410, ay: 290, px: 410, py: 345, label: 'Live JSON / Action Output' },
    ],
    steps: [
      { n: 1, title: 'Switch Active Node Anytime', text: 'Pick node1, node2, node3, or node4; Node1 uses local loopback HTTP while node2-4 proxy cleanly over SSH.' },
      { n: 2, title: 'Pick Any of the 5 Tabs', text: 'Generate p2mr/bech32m addresses, inspect wallet transactions, shift mocktime, execute raw RPC JSON, or audit RPC History.' },
      { n: 3, title: 'Inspect Raw Outputs & History', text: 'Every manual command is logged in the top-right Activity Log drawer and persisted server-side.' },
    ],
    renderMock: () => (
      <div className="mock-screen">
        <div className="mock-head-row">
          <span className="mock-h">Node RPC Inspector</span>
          <div className="mock-btn-row"><span className="mock-btn primary">node1</span><span className="mock-btn">node2</span><span className="mock-btn">node3</span><span className="mock-btn">node4</span></div>
        </div>
        <div className="mock-btn-row" style={{ marginBottom: 10 }}>
          <span className="mock-btn primary">Addresses</span>
          <span className="mock-btn">Wallet Txs</span>
          <span className="mock-btn">Deployments</span>
          <span className="mock-btn">Raw Console</span>
          <span className="mock-btn">RPC History</span>
        </div>
        <div className="mock-panel" style={{ fontFamily: 'monospace', fontSize: 11 }}>
          <div>{'> btq-cli -regtest getblockchaininfo'}</div>
          <div style={{ color: '#34d399', marginTop: 6 }}>{'{ "chain": "regtest", "blocks": 767, "softforks": { ... } }'}</div>
        </div>
      </div>
    ),
  },
];

export default function TutorialDeck() {
  const [idx, setIdx] = useState(0);
  const [activePin, setActivePin] = useState(null);
  const dragStartX = useRef(null);

  const slide = SLIDES[idx];
  const prev = () => { setActivePin(null); setIdx(i => (i - 1 + SLIDES.length) % SLIDES.length); };
  const next = () => { setActivePin(null); setIdx(i => (i + 1) % SLIDES.length); };
  const jump = (targetIdx) => { setActivePin(null); setIdx(targetIdx); };

  const onPointerDown = (e) => {
    dragStartX.current = e.clientX;
  };
  const onPointerUp = (e) => {
    if (dragStartX.current === null) return;
    const dx = e.clientX - dragStartX.current;
    dragStartX.current = null;
    if (Math.abs(dx) > 48) {
      if (dx < 0) next();
      else prev();
    }
  };

  const onKeyDown = (e) => {
    if (e.key === 'ArrowRight') next();
    else if (e.key === 'ArrowLeft') prev();
  };

  return (
    <div className="tutorial-deck" tabIndex={0} onKeyDown={onKeyDown}>
      {/* Chapter Pills */}
      <div className="chapter-strip">
        {SLIDES.map((s, i) => (
          <button
            key={s.id}
            className={`chapter-pill ${i === idx ? 'active' : ''}`}
            onClick={() => jump(i)}
          >
            <span className="chapter-num">{s.num}</span>
            <span>{s.title.split(' (')[0]}</span>
          </button>
        ))}
      </div>

      {/* Swipable Page-in-Page Area */}
      <div
        className="deck-stage"
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
      >
        {/* Left: Annotated Browser Frame */}
        <div className="browser-frame">
          <div className="browser-chrome">
            <div className="traffic-lights">
              <i style={{ background: '#f87171' }} />
              <i style={{ background: '#fbbf24' }} />
              <i style={{ background: '#34d399' }} />
            </div>
            <div className="browser-url mono">127.0.0.1:4000{slide.route}</div>
            <Link to={slide.route}>
              <button className="primary" style={{ padding: '4px 10px', fontSize: 11 }}>
                {slide.cta} ↗
              </button>
            </Link>
          </div>

          <div className="browser-viewport">
            {slide.renderMock()}

            {/* Crisp SVG Circle + Arrow Annotations */}
            <svg className="annot-svg" viewBox="0 0 800 390" preserveAspectRatio="none">
              <defs>
                {slide.annotations.map(a => (
                  <marker
                    key={a.id}
                    id={`arr-${slide.id}-${a.id}`}
                    markerWidth="8"
                    markerHeight="8"
                    refX="6"
                    refY="3.5"
                    orient="auto"
                  >
                    <path d="M0,0 L7,3.5 L0,7 z" fill={a.color} />
                  </marker>
                ))}
              </defs>

              {slide.annotations.map(a => {
                const hi = activePin === null || activePin === a.id;
                const op = hi ? 0.95 : 0.25;
                const midX = (a.px + a.ax) / 2;
                const midY = Math.min(a.py, a.ay) - 22;
                return (
                  <g
                    key={a.id}
                    opacity={op}
                    style={{ cursor: 'pointer', transition: 'opacity 0.2s' }}
                    onMouseEnter={() => setActivePin(a.id)}
                    onMouseLeave={() => setActivePin(null)}
                  >
                    {a.kind === 'rect' ? (
                      <rect
                        x={a.x}
                        y={a.y}
                        width={a.w}
                        height={a.h}
                        rx={a.rx || 8}
                        fill="none"
                        stroke={a.color}
                        strokeWidth={activePin === a.id ? 3 : 2.2}
                        strokeDasharray="7 4"
                      />
                    ) : (
                      <circle
                        cx={a.cx}
                        cy={a.cy}
                        r={a.r}
                        fill="none"
                        stroke={a.color}
                        strokeWidth={activePin === a.id ? 3 : 2.2}
                        strokeDasharray="7 4"
                      />
                    )}
                    <path
                      d={`M ${a.px} ${a.py} Q ${midX} ${midY} ${a.ax} ${a.ay}`}
                      fill="none"
                      stroke={a.color}
                      strokeWidth="2.2"
                      markerEnd={`url(#arr-${slide.id}-${a.id})`}
                    />
                    <g transform={`translate(${a.px}, ${a.py})`}>
                      <circle r="13" fill="#0b0f14" stroke={a.color} strokeWidth="2.2" />
                      <text x="0" y="4" textAnchor="middle" fill={a.color} fontSize="12" fontWeight="700">
                        {a.id}
                      </text>
                    </g>
                    <g transform={`translate(${a.px + 18}, ${a.py - 10})`}>
                      <rect x="0" y="0" width={a.label.length * 6.8 + 14} height="20" rx="5" fill="#0b0f14" stroke={a.color} strokeWidth="1" />
                      <text x="7" y="13.5" fill="#e6edf3" fontSize="10.5" fontWeight="600">{a.label}</text>
                    </g>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Right: Concise Guided Steps */}
        <div className="deck-guide">
          <div className="row" style={{ margin: '0 0 6px', justifyContent: 'space-between' }}>
            <span className="badge badge-classical">Step {slide.num} of {SLIDES.length}</span>
            <span className="small">Swipe, drag, or use ← → keys</span>
          </div>
          <h3 style={{ margin: '0 0 6px', fontSize: 18 }}>{slide.title}</h3>
          <p className="small" style={{ margin: '0 0 14px' }}>{slide.summary}</p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {slide.steps.map(st => {
              const ann = slide.annotations.find(a => a.id === st.n);
              const isHot = activePin === st.n;
              return (
                <div
                  key={st.n}
                  className={`guide-step-card ${isHot ? 'hot' : ''}`}
                  onMouseEnter={() => setActivePin(st.n)}
                  onMouseLeave={() => setActivePin(null)}
                >
                  <div className="guide-step-num" style={{ borderColor: ann?.color, color: ann?.color }}>
                    {st.n}
                  </div>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 13 }}>{st.title}</div>
                    <div className="small" style={{ marginTop: 2 }}>{st.text}</div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="deck-controls">
            <button onClick={prev}>← Previous</button>
            <div className="deck-dots">
              {SLIDES.map((s, i) => (
                <button
                  key={s.id}
                  aria-label={`Go to step ${i + 1}`}
                  className={`deck-dot ${i === idx ? 'active' : ''}`}
                  onClick={() => jump(i)}
                />
              ))}
            </div>
            <button className="primary" onClick={next}>Next →</button>
          </div>
        </div>
      </div>
    </div>
  );
}
