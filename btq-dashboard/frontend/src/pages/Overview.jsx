import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiGet, rpc } from '../api';

export default function Overview() {
  const [cluster, setCluster] = useState(null);
  const [supply, setSupply] = useState(null);
  const [runs, setRuns] = useState([]);
  const [job, setJob] = useState(null);
  const [err, setErr] = useState(null);
  const [loading, setLoading] = useState(false);

  const load = async (logCmd = false) => {
    setLoading(true);
    try {
      const [c, r, j] = await Promise.all([
        apiGet('/api/cluster/status', logCmd ? 'cluster_inspect.py status' : null),
        apiGet('/api/experiments/runs'),
        apiGet('/api/jobs/current'),
      ]);
      setCluster(c);
      setRuns(r.runs || []);
      setJob(j.job);
      try {
        setSupply(await rpc('gettxoutsetinfo', [], null, 'node1'));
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
    const id = setInterval(() => load(false), 12000);
    return () => clearInterval(id);
  }, []);

  const tipHeight = cluster?.nodes?.[0]?.mesh?.height ?? '…';
  const totalMempool = cluster?.nodes?.reduce((acc, n) => acc + (n.mempool?.size || 0), 0) ?? 0;

  return (
    <div>
      <h1>4-Node BTQ Testbed Overview</h1>
      <div className="row">
        <button onClick={() => load(true)} disabled={loading}>
          {loading ? 'Checking mesh & clocks…' : 'Run Mesh & Clock Check'}
        </button>
        <Link to="/tests"><button>Launch Telemetry Test</button></Link>
        <Link to="/tx-studio"><button>Create Transaction</button></Link>
        <Link to="/mining"><button>Mine Blocks</button></Link>
        {cluster && (
          <span className={`badge ${cluster.pass ? 'badge-ok' : 'badge-fail'}`}>
            MESH: {cluster.pass ? 'PASS' : 'FAIL'}
          </span>
        )}
        {job?.status === 'running' && (
          <span className="badge badge-warn">JOB RUNNING: {job.kind}</span>
        )}
      </div>

      {err && <div className="error">{err}</div>}
      {cluster?.failures?.length > 0 && (
        <div className="error">{cluster.failures.join(' · ')}</div>
      )}

      <div className="stat-grid">
        <div className="card">
          <div className="card-label">Chain Height</div>
          <div className="card-value">{tipHeight}</div>
        </div>
        <div className="card">
          <div className="card-label">Global UTXOs</div>
          <div className="card-value">{supply?.txouts ?? '…'}</div>
        </div>
        <div className="card">
          <div className="card-label">Supply (BTQ)</div>
          <div className="card-value">{supply?.total_amount ?? '…'}</div>
        </div>
        <div className="card">
          <div className="card-label">Total Mempool (4 nodes)</div>
          <div className="card-value">{totalMempool}</div>
        </div>
        <div className="card">
          <div className="card-label">Saved Experiment Runs</div>
          <div className="card-value">{runs.length}</div>
        </div>
      </div>

      <h2>Live Nodes (K4 Mesh + Chrony NTP)</h2>
      <div className="node-grid">
        {(cluster?.nodes || []).map(n => {
          const m = n.mesh;
          const clk = n.clock;
          const ok = Boolean(m && !n.error && clk?.leap_status === 'Normal');
          return (
            <div className="card" key={n.node}>
              <div className="row" style={{ margin: '0 0 6px 0', justifyContent: 'space-between' }}>
                <strong style={{ color: '#4fc3f7' }}>{n.node} ({n.owner})</strong>
                <span className={`badge ${ok ? 'badge-ok' : 'badge-fail'}`}>{ok ? 'HEALTHY' : 'ISSUE'}</span>
              </div>
              <div className="mono small">IP: {n.public_ip}</div>
              <div className="mono small">Binary: {m?.binary_version || '—'}</div>
              <div className="mono small">Height: {m?.height ?? '—'} · Peers: {m?.peer_ips?.length ?? 0} ({m?.connections ?? 0} conns)</div>
              <div className="mono small truncate" title={m?.hash}>Hash: {m?.hash || '—'}</div>
              <div className="mono small">Rev: {m?.revision?.slice(0, 12) || '—'} · Src: {m?.source_tree?.slice(0, 10) || '—'}</div>
              <div className="mono small">
                Clock: sys {clk?.sys_ms ?? '—'}ms · rms {clk?.rms_ms ?? '—'}ms · disp {clk?.disp_ms ?? '—'}ms ({clk?.leap_status || '—'})
              </div>
              <div className="mono small">Mempool: {n.mempool?.size ?? '—'} txs ({n.mempool?.bytes ?? 0} B)</div>
              {n.error && <div className="error">{n.error}</div>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
