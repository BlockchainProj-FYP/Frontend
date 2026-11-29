import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiGet, rpc } from '../api';
import { getCached, setCached } from '../cacheStore';
import { useSelectedNode, setSelectedNode } from '../nodeStore';
import { NetworkTopologySvg } from '../components/Charts';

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

  const tipHeight = cluster?.nodes?.[0]?.mesh?.height ?? '…';
  const totalMempool = cluster?.nodes?.reduce((acc, n) => acc + (n.mempool?.size || 0), 0) ?? 0;
  const latestRun = runs[0] || null;

  return (
    <div>
      <div className="page-head">
        <div>
          <h1 className="page-title">Cluster Overview</h1>
          <p className="page-sub">Live 4-VM regtest health, network topology, and latest telemetry snapshot.</p>
        </div>
        <div className="row" style={{ margin: 0 }}>
          <button onClick={() => load(true)} disabled={loading}>
            {loading ? 'Refreshing…' : 'Refresh Check'}
          </button>
          <Link to="/guide"><button>How It Works</button></Link>
          <Link to="/tests"><button className="primary">Run Experiment</button></Link>
        </div>
      </div>

      {err && <div className="error-banner">{err}</div>}
      {cluster?.failures?.length > 0 && <div className="error-banner">{cluster.failures.join(' · ')}</div>}
      {job?.status === 'running' && (
        <div className="row" style={{ marginBottom: 12 }}>
          <span className="badge badge-warn">Active Job: {job.kind}</span>
          <Link to="/tests" className="small" style={{ color: 'var(--accent)' }}>View live stream →</Link>
        </div>
      )}

      {/* KPI Strip */}
      <div className="kpi-grid">
        <div className="card">
          <div className="card-label">Mesh Status</div>
          <div className="card-value" style={{ color: cluster?.pass ? 'var(--green)' : 'var(--red)' }}>
            {cluster ? (cluster.pass ? 'PASS' : 'ISSUE') : '…'}
          </div>
          <div className="card-meta">4 active nodes · K4 full mesh</div>
        </div>
        <div className="card">
          <div className="card-label">Chain Tip</div>
          <div className="card-value mono">#{tipHeight}</div>
          <div className="card-meta">{supply?.txouts ? `${supply.txouts.toLocaleString()} UTXOs` : 'regtest'}</div>
        </div>
        <div className="card">
          <div className="card-label">Circulating Supply</div>
          <div className="card-value">{supply?.total_amount ? `${Number(supply.total_amount).toFixed(1)} BTQ` : '…'}</div>
          <div className="card-meta">v0.6.0 Dilithium5</div>
        </div>
        <div className="card">
          <div className="card-label">Live Mempool</div>
          <div className="card-value">{totalMempool} txs</div>
          <div className="card-meta"><Link to="/mempool" style={{ color: 'var(--accent)' }}>Inspect mempool →</Link></div>
        </div>
      </div>

      {/* Hero Visual: Topology + Latest Telemetry Snapshot */}
      <div className="grid-2-wide" style={{ marginBottom: 18 }}>
        <div className="chart-card" style={{ marginBottom: 0 }}>
          <div className="card-head">
            <h3 className="card-title">Live K4 Topology &amp; Ping Map</h3>
            <Link to="/mesh" className="small" style={{ color: 'var(--accent)' }}>Peer Matrix →</Link>
          </div>
          <NetworkTopologySvg
            cluster={cluster}
            peersMatrix={peers}
            selectedNode={selectedNode}
            onSelectNode={setSelectedNode}
          />
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="card">
            <div className="card-head">
              <h3 className="card-title">Latest Telemetry Run</h3>
              <Link to="/analytics" className="small" style={{ color: 'var(--accent)' }}>All {runs.length} runs →</Link>
            </div>
            {latestRun ? (
              <div>
                <div className="row" style={{ margin: '0 0 10px' }}>
                  <span className="mono" style={{ fontWeight: 700, fontSize: 15 }}>{latestRun.run_id}</span>
                  <span className="badge badge-classical">{latestRun.series}</span>
                  <span className="badge badge-dim">{latestRun.blocks} blocks</span>
                </div>
                <div className="grid-2" style={{ gap: 10 }}>
                  <div style={{ background: 'var(--surface-2)', padding: 10, borderRadius: 8 }}>
                    <div className="card-label">WAN p50</div>
                    <div className="mono" style={{ fontSize: 18, fontWeight: 700, color: 'var(--amber)' }}>
                      {latestRun.wan?.p50_ms != null ? `${latestRun.wan.p50_ms.toFixed(2)} ms` : '—'}
                    </div>
                  </div>
                  <div style={{ background: 'var(--surface-2)', padding: 10, borderRadius: 8 }}>
                    <div className="card-label">LAN p50</div>
                    <div className="mono" style={{ fontSize: 18, fontWeight: 700, color: 'var(--accent)' }}>
                      {latestRun.lan?.p50_ms != null ? `${latestRun.lan.p50_ms.toFixed(2)} ms` : '—'}
                    </div>
                  </div>
                  <div style={{ background: 'var(--surface-2)', padding: 10, borderRadius: 8 }}>
                    <div className="card-label">Tx (hashtx)</div>
                    <div className="mono" style={{ fontSize: 18, fontWeight: 700, color: 'var(--purple)' }}>
                      {latestRun.tx?.p50_ms != null ? `${latestRun.tx.p50_ms.toFixed(2)} ms` : '—'}
                    </div>
                  </div>
                  <div style={{ background: 'var(--surface-2)', padding: 10, borderRadius: 8 }}>
                    <div className="card-label">Avg Weight</div>
                    <div className="mono" style={{ fontSize: 18, fontWeight: 700 }}>
                      {latestRun.block_stats?.avg_weight ? `${Math.round(latestRun.block_stats.avg_weight)} WU` : '—'}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="small">No runs recorded yet.</div>
            )}
          </div>

          <div className="card">
            <div className="card-head" style={{ marginBottom: 8 }}>
              <h3 className="card-title">Quick Actions</h3>
            </div>
            <div className="row" style={{ margin: 0 }}>
              <Link to="/tx-studio"><button>Create Transaction</button></Link>
              <Link to="/wallets"><button>Role Wallets</button></Link>
              <Link to="/mining"><button>Mine Blocks</button></Link>
              <Link to="/blocks"><button>Check Block Parity</button></Link>
            </div>
          </div>
        </div>
      </div>

      {/* Compact Node Health Grid */}
      <div className="grid-4">
        {(cluster?.nodes || []).map(n => {
          const m = n.mesh;
          const clk = n.clock;
          const ok = Boolean(m && !n.error && clk?.leap_status === 'Normal');
          const active = selectedNode === n.node;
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
                  <span className="small">· {n.owner}</span>
                </div>
                <span className={`badge ${ok ? 'badge-ok' : 'badge-fail'}`}>{ok ? 'OK' : 'ISSUE'}</span>
              </div>
              <div className="row" style={{ margin: '4px 0', justifyContent: 'space-between' }}>
                <span className="small">Height <strong className="mono" style={{ color: 'var(--text)' }}>#{m?.height ?? '—'}</strong></span>
                <span className="small">Peers <strong className="mono" style={{ color: 'var(--text)' }}>{m?.peer_ips?.length ?? 0}/3</strong></span>
                <span className="small">Clk <strong className="mono" style={{ color: 'var(--green)' }}>{clk?.rms_ms ?? '—'}ms</strong></span>
              </div>
              <details className="disclosure" onClick={e => e.stopPropagation()}>
                <summary>Technical details</summary>
                <div className="mono small" style={{ padding: '8px 10px', borderTop: '1px solid var(--border)' }}>
                  <div>IP: {n.public_ip}</div>
                  <div>Mempool: {n.mempool?.size ?? 0} txs ({n.mempool?.bytes ?? 0} B)</div>
                  <div>Tip: {m?.hash?.slice(0, 16) || '—'}…</div>
                  <div>Rev: {m?.revision?.slice(0, 10) || '—'} · Src: {m?.source_tree?.slice(0, 10) || '—'}</div>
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
