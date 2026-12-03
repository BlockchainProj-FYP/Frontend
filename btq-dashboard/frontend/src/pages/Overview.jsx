import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiGet, rpc } from '../api';
import { getCached, setCached } from '../cacheStore';
import { useSelectedNode, setSelectedNode } from '../nodeStore';
import { NetworkTopologySvg } from '../components/Charts';

const REGION_INFO = {
  node1: 'Dubai-A',
  node2: 'Dubai-A',
  node5: 'Dubai-B',
  node6: 'Dubai-B',
  node3: 'Mumbai',
  node4: 'Mumbai',
};

const PHASES = [
  {
    code: 'E0',
    badgeClass: 'badge-dim',
    title: 'Empty-Block Network Baseline',
    desc: 'Zero-payload blocks measuring pure Dubai ↔ Mumbai fiber RTT and chrony clock precision.',
  },
  {
    code: 'E1',
    badgeClass: 'badge-classical',
    title: 'Classical Traffic Baseline',
    desc: 'Mainnet-calibrated Bitcoin shapes (~2,253 WU/tx) stress-testing queues under a 3,996k WU cap.',
  },
  {
    code: 'E2',
    badgeClass: 'badge-pqc',
    title: 'BIP-361 P2MR (Dilithium5)',
    desc: 'Post-quantum 7.2 KB+ witnesses measuring block saturation, WAN delay, and verify CPU.',
  },
];

export default function Overview() {
  const selectedNode = useSelectedNode();
  const [cluster, setCluster] = useState(() => getCached('cluster'));
  const [peers, setPeers] = useState(() => getCached('peers_matrix', []));
  const [supply, setSupply] = useState(() => getCached('supply'));
  const [runs, setRuns] = useState(() => getCached('runs', []));
  const [job, setJob] = useState(() => getCached('job'));
  const [err, setErr] = useState(null);
  const [loading, setLoading] = useState(false);

  const load = async (manual = false) => {
    setLoading(true);
    const qs = manual ? '?fresh=1' : '';
    try {
      const [c, p, r, j] = await Promise.all([
        apiGet(`/api/cluster/status${qs}`, manual ? 'cluster_inspect.py status' : null),
        apiGet(`/api/cluster/peers${qs}`),
        apiGet('/api/experiments/runs'),
        apiGet('/api/jobs/current'),
      ]);
      setCluster(setCached('cluster', c));
      setPeers(setCached('peers_matrix', p.matrix || []));
      setCached('peers_full', p);
      setRuns(setCached('runs', r.runs || []));
      setJob(setCached('job', j.job));
      try {
        setSupply(setCached('supply', await rpc('gettxoutsetinfo', [], null, 'node1')));
      } catch { /* ignore if node1 busy */ }
      setErr(null);
    } catch (e) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load(false);
    const id = setInterval(() => load(false), 15000);
    return () => clearInterval(id);
  }, []);

  const nodes = cluster?.nodes || [];
  const nodeCount = nodes.length || 6;
  const peerGoal = Math.max(1, nodeCount - 1);
  const tipHeight = nodes[0]?.mesh?.height ?? '…';
  const totalMempool = nodes.reduce((acc, n) => acc + (n.mempool?.size || 0), 0);
  const maxMempoolKb = nodes.reduce((m, n) => Math.max(m, (n.mempool?.bytes || 0) / 1000), 0);
  const maxClkRms = nodes.reduce((m, n) => Math.max(m, Number(n.clock?.rms_ms || 0)), 0);
  const upLinks = peers.filter(p => p.connected).length;
  const expectedLinks = nodeCount * peerGoal;
  const latestRun = runs[0] || null;
  const capPct = latestRun?.block_stats?.avg_weight
    ? Math.min(100, (latestRun.block_stats.avg_weight / 3996000) * 100).toFixed(1)
    : null;

  return (
    <div>
      {/* Descriptive Observatory Hero Banner */}
      <section className="overview-hero">
        <div className="overview-hero-grid">
          <div>
            <div className="row" style={{ margin: '0 0 10px' }}>
              <span className="badge badge-classical">BTQ Core v0.6.0 · Regtest</span>
              <span className="badge badge-pqc">BIP-360 / BIP-361 Research</span>
              <span className="badge badge-dim mono">blockmaxweight = 3,996,000 WU (WSF=16)</span>
            </div>
            <h1 className="page-title" style={{ fontSize: 25, lineHeight: 1.2 }}>
              Post-Quantum Blockchain Telemetry Observatory
            </h1>
            <p className="hero-sub" style={{ marginTop: 8 }}>
              A live <strong>{nodeCount}-node geo-distributed BTQ mesh</strong> spanning three independent cloud tenancies
              (<span className="mono">Dubai-A · Dubai-B · Mumbai</span>). It measures real P2P block relay, mempool
              congestion waves, stale forks, and ECDSA vs. Dilithium5 CPU cost under realistic Bitcoin-like traffic.
            </p>
            <div className="row" style={{ margin: '16px 0 0' }}>
              <Link to="/analytics"><button className="primary">Explore Results ({runs.length}) →</button></Link>
              <Link to="/tests"><button>Run Experiment</button></Link>
              <button onClick={() => load(true)} disabled={loading}>
                {loading ? 'Refreshing…' : 'Refresh Live Mesh'}
              </button>
            </div>
          </div>

          <div className="phase-stack">
            <div className="small" style={{ fontWeight: 600, letterSpacing: '0.05em', textTransform: 'uppercase' }}>
              Experiment Ladder
            </div>
            {PHASES.map(ph => (
              <div key={ph.code} className="phase-item">
                <span className={`badge ${ph.badgeClass} mono`} style={{ marginTop: 2 }}>{ph.code}</span>
                <div>
                  <div className="phase-item-title">{ph.title}</div>
                  <div className="phase-item-desc">{ph.desc}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {err && <div className="error-banner">{err}</div>}
      {cluster?.failures?.length > 0 && <div className="error-banner">{cluster.failures.join(' · ')}</div>}
      {job?.status === 'running' && (
        <div className="row" style={{ marginBottom: 14 }}>
          <span className="badge badge-warn">Active Job: {job.kind}</span>
          <Link to="/tests" className="small" style={{ color: 'var(--accent)' }}>Watch live stream →</Link>
        </div>
      )}

      {/* 4 Crisp Live Cluster KPIs */}
      <div className="kpi-grid">
        <div className="card">
          <div className="card-label">Mesh &amp; Clock Gate</div>
          <div className="card-value" style={{ color: cluster?.pass ? 'var(--green)' : 'var(--red)' }}>
            {cluster ? (cluster.pass ? `${nodeCount}/${nodeCount} PASS` : 'ISSUE') : '…'}
          </div>
          <div className="card-meta">
            <span>{peers.length ? `${upLinks}/${expectedLinks} links` : `K${nodeCount} full mesh`}</span>
            <span>·</span>
            <span className="mono">clk {maxClkRms.toFixed(3)}ms</span>
          </div>
        </div>

        <div className="card">
          <div className="card-label">Synced Chain Tip</div>
          <div className="card-value mono">#{tipHeight}</div>
          <div className="card-meta">
            {supply?.txouts ? `${supply.txouts.toLocaleString()} UTXOs` : 'regtest'}
            {supply?.total_amount ? ` · ${Number(supply.total_amount).toFixed(0)} BTQ` : ''}
          </div>
        </div>

        <div className="card">
          <div className="card-label">Live Mempool Load</div>
          <div className="card-value">{totalMempool > 0 ? `${Math.round(totalMempool / nodeCount)} avg` : '0 txs'}</div>
          <div className="card-meta">
            <span>{maxMempoolKb > 0 ? `Max node ${maxMempoolKb.toFixed(1)} KB` : 'Mempool idle'}</span>
            <span>·</span>
            <Link to="/mempool" style={{ color: 'var(--accent)' }}>Inspect →</Link>
          </div>
        </div>

        <div className="card">
          <div className="card-label">Recorded Runs</div>
          <div className="card-value">{runs.length} Tests</div>
          <div className="card-meta">
            {latestRun ? (
              <Link to={`/analytics?run=${encodeURIComponent(latestRun.run_id)}`} style={{ color: 'var(--accent)' }} className="mono truncate">
                Latest: {latestRun.run_id} →
              </Link>
            ) : 'No runs yet'}
          </div>
        </div>
      </div>

      {/* Hero Visual Stage: K6 Topology + Latest Run Spotlight */}
      <div className="grid-2-wide" style={{ marginBottom: 18 }}>
        <div className="chart-card" style={{ marginBottom: 0 }}>
          <div className="card-head">
            <div>
              <h3 className="card-title">Live K6 Geo-Topology &amp; RTT Map</h3>
              <div className="small">3 cloud tenancies · click a node to highlight, hover edges for ping RTT</div>
            </div>
            <Link to="/mesh" className="small" style={{ color: 'var(--accent)' }}>Peer Matrix →</Link>
          </div>
          <NetworkTopologySvg
            cluster={cluster}
            peersMatrix={peers}
            selectedNode={selectedNode}
            onSelectNode={setSelectedNode}
          />
          <div className="row" style={{ margin: '6px 0 0', gap: 14, justifyContent: 'center' }}>
            <span className="small"><span style={{ color: '#38bdf8' }}>━</span> Intra-Region LAN (&lt; 1 ms)</span>
            <span className="small"><span style={{ color: '#34d399' }}>━</span> Cross-Tenancy WAN (~1–35 ms)</span>
            <span className="small"><span style={{ color: '#f87171' }}>┈</span> Disconnected</span>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="card">
            <div className="card-head">
              <div>
                <h3 className="card-title">Latest Telemetry Snapshot</h3>
                <div className="small">Most recent completed experiment in SQLite</div>
              </div>
              {latestRun && (
                <Link to={`/analytics?run=${encodeURIComponent(latestRun.run_id)}`} className="small" style={{ color: 'var(--accent)' }}>
                  Open Charts →
                </Link>
              )}
            </div>
            {latestRun ? (
              <div>
                <div className="row" style={{ margin: '0 0 10px' }}>
                  <span className="mono" style={{ fontWeight: 700, fontSize: 14.5 }}>{latestRun.run_id}</span>
                  <span className={`badge ${latestRun.series === 'E2' ? 'badge-pqc' : latestRun.series === 'E1' ? 'badge-classical' : 'badge-dim'}`}>
                    {latestRun.series}
                  </span>
                  <span className="badge badge-dim">{latestRun.blocks} blocks</span>
                  {latestRun.unique_txs > 0 && <span className="badge badge-dim">{latestRun.unique_txs.toLocaleString()} txs</span>}
                </div>
                <div className="grid-2" style={{ gap: 10 }}>
                  <div style={{ background: 'var(--surface-2)', padding: 10, borderRadius: 8 }}>
                    <div className="card-label">WAN p50 / p95</div>
                    <div className="mono" style={{ fontSize: 16, fontWeight: 700, color: 'var(--amber)' }}>
                      {latestRun.wan?.p50_ms != null ? `${latestRun.wan.p50_ms.toFixed(1)} ms` : '—'}
                    </div>
                    <div className="small mono">p95 {latestRun.wan?.p95_ms != null ? `${latestRun.wan.p95_ms.toFixed(1)} ms` : '—'}</div>
                  </div>
                  <div style={{ background: 'var(--surface-2)', padding: 10, borderRadius: 8 }}>
                    <div className="card-label">LAN p50</div>
                    <div className="mono" style={{ fontSize: 16, fontWeight: 700, color: 'var(--accent)' }}>
                      {latestRun.lan?.p50_ms != null ? `${latestRun.lan.p50_ms.toFixed(1)} ms` : '—'}
                    </div>
                    <div className="small">Same-region transit</div>
                  </div>
                  <div style={{ background: 'var(--surface-2)', padding: 10, borderRadius: 8 }}>
                    <div className="card-label">Mempool Gossip (hashtx)</div>
                    <div className="mono" style={{ fontSize: 16, fontWeight: 700, color: 'var(--purple)' }}>
                      {latestRun.tx?.p50_ms != null ? `${latestRun.tx.p50_ms.toFixed(1)} ms` : '—'}
                    </div>
                    <div className="small">P2P INV trickle median</div>
                  </div>
                  <div style={{ background: 'var(--surface-2)', padding: 10, borderRadius: 8 }}>
                    <div className="card-label">Avg Block Weight</div>
                    <div className="mono" style={{ fontSize: 16, fontWeight: 700 }}>
                      {latestRun.block_stats?.avg_weight ? `${(latestRun.block_stats.avg_weight / 1000).toFixed(0)}k WU` : '—'}
                    </div>
                    <div className="small">{capPct ? `${capPct}% of 3,996k WU cap` : 'Empty / no weight'}</div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="small">No telemetry runs recorded yet. Launch one in Run Test.</div>
            )}
          </div>

          <div className="card">
            <div className="card-head" style={{ marginBottom: 6 }}>
              <h3 className="card-title">How Congestion Appears Here</h3>
            </div>
            <div className="small" style={{ lineHeight: 1.55 }}>
              Each experiment runs Poisson block races across all {nodeCount} VMs while nanosecond ZMQ probes capture
              every <span className="mono">hashblock</span> and <span className="mono">hashtx</span> arrival. As blocks fill
              toward <span className="mono">3,996k WU</span>, mempools diverge across Dubai and Mumbai—driving compact-block
              retries, stale forks, and rising WAN tail latency.
            </div>
          </div>
        </div>
      </div>

      {/* 6-Node Health Grid */}
      <div className="card-head" style={{ marginBottom: 10 }}>
        <div>
          <h3 className="card-title">Live Node Status ({nodeCount} VMs)</h3>
          <div className="small">Every node synced to OCI local NTP (169.254.169.254) with isolated P2P + loopback ZMQ probes</div>
        </div>
      </div>
      <div className="grid-3">
        {nodes.map(n => {
          const m = n.mesh;
          const clk = n.clock;
          const ok = Boolean(m && !n.error && clk?.leap_status === 'Normal');
          const active = selectedNode === n.node;
          const region = REGION_INFO[n.node] || 'Cloud';
          return (
            <div
              key={n.node}
              className="card card-hover"
              onClick={() => setSelectedNode(n.node)}
              style={{ cursor: 'pointer', borderColor: active ? 'var(--accent)' : undefined }}
            >
              <div className="card-head" style={{ marginBottom: 6 }}>
                <div>
                  <strong className="mono" style={{ fontSize: 14 }}>{n.node}</strong>{' '}
                  <span className="small">· {region} ({n.owner})</span>
                </div>
                <span className={`badge ${ok ? 'badge-ok' : 'badge-fail'}`}>{ok ? 'OK' : 'ISSUE'}</span>
              </div>
              <div className="row" style={{ margin: '4px 0', justifyContent: 'space-between' }}>
                <span className="small">Tip <strong className="mono" style={{ color: 'var(--text)' }}>#{m?.height ?? '—'}</strong></span>
                <span className="small">Peers <strong className="mono" style={{ color: 'var(--text)' }}>{m?.peer_ips?.length ?? 0}/{peerGoal}</strong></span>
                <span className="small">Mempool <strong className="mono" style={{ color: 'var(--text)' }}>{n.mempool?.size ?? 0}</strong></span>
                <span className="small">Clk <strong className="mono" style={{ color: 'var(--green)' }}>{clk?.rms_ms ?? '—'}ms</strong></span>
              </div>
              <details className="disclosure" onClick={e => e.stopPropagation()}>
                <summary>Technical details</summary>
                <div className="mono small" style={{ padding: '8px 10px', borderTop: '1px solid var(--border)' }}>
                  <div>IP: {n.public_ip}</div>
                  <div>Mempool: {n.mempool?.size ?? 0} txs ({((n.mempool?.bytes ?? 0) / 1000).toFixed(1)} KB)</div>
                  <div>Tip hash: {m?.hash?.slice(0, 18) || '—'}…</div>
                  <div>Chrony sys {clk?.sys_ms ?? '—'}ms · disp {clk?.disp_ms ?? '—'}ms</div>
                </div>
              </details>
            </div>
          );
        })}
      </div>
    </div>
  );
}
