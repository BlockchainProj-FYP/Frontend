import { useEffect, useState } from 'react';
import { apiGet, rpc } from '../api';
import { getCached, setCached } from '../cacheStore';
import { NetworkTopologySvg } from '../components/Charts';

const NODE_NAMES = ['node1', 'node2', 'node3', 'node4', 'node5', 'node6'];

export default function MeshPeers() {
  const [status, setStatus] = useState(() => getCached('cluster'));
  const [peersData, setPeersData] = useState(() => getCached('peers_full'));
  const [tab, setTab] = useState('matrix');
  const [addTarget, setAddTarget] = useState('node1');
  const [peerAddr, setPeerAddr] = useState('');
  const [err, setErr] = useState(null);
  const [loading, setLoading] = useState(false);

  const load = async (manual = false) => {
    setLoading(true);
    const qs = manual ? '?fresh=1' : '';
    try {
      const [s, p] = await Promise.all([
        apiGet(`/api/cluster/status${qs}`, manual ? 'cluster_inspect.py status' : null),
        apiGet(`/api/cluster/peers${qs}`, manual ? 'cluster_inspect.py peers' : null),
      ]);
      setStatus(setCached('cluster', s));
      setPeersData(setCached('peers_full', p));
      setCached('peers_matrix', p.matrix || []);
      setErr(null);
    } catch (e) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(false); }, []);

  const addNode = async () => {
    if (!peerAddr) return;
    try {
      await rpc('addnode', [peerAddr, 'onetry'], null, addTarget);
      setPeerAddr('');
      load(false);
    } catch (e) { setErr(e.message); }
  };

  const cellFor = (from, to) => {
    if (from === to) return <span className="small">—</span>;
    const item = (peersData?.matrix || []).find(m => m.from === from && m.to === to);
    if (!item || !item.connected) return <span className="badge badge-fail">NO LINK</span>;
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
        <span className="badge badge-ok">
          {item.min_ping_ms != null ? `${item.min_ping_ms} ms` : 'UP'}
        </span>
        <span className="mono small">
          {item.transports?.join(',') || 'v2'}
        </span>
      </div>
    );
  };

  return (
    <div>
      <div className="page-head">
        <div>
          <h1 className="page-title">Mesh &amp; Peer Checker</h1>
          <p className="page-sub">Directed K4 peer connectivity, transport protocol, and ping times.</p>
        </div>
        <div className="row" style={{ margin: 0 }}>
          {status && (
            <span className={`badge ${status.pass ? 'badge-ok' : 'badge-fail'}`}>
              {status.pass ? 'FULL MESH PASS' : 'MESH ISSUE'}
            </span>
          )}
          <div className="tabs">
            <button className={`tab ${tab === 'matrix' ? 'active' : ''}`} onClick={() => setTab('matrix')}>4×4 Matrix &amp; Map</button>
            <button className={`tab ${tab === 'sessions' ? 'active' : ''}`} onClick={() => setTab('sessions')}>Sessions List</button>
          </div>
          <button className="primary" onClick={() => load(true)} disabled={loading}>
            {loading ? 'Checking…' : 'Run Check'}
          </button>
        </div>
      </div>

      {err && <div className="error-banner">{err}</div>}
      {status?.failures?.length > 0 && <div className="error-banner">{status.failures.join(' · ')}</div>}

      {tab === 'matrix' && (
        <div className="grid-2-wide">
          <div className="chart-card" style={{ marginBottom: 0 }}>
            <div className="card-head">
              <h3 className="card-title">Directed Connection Heatmap</h3>
              <span className="small">Row → Column</span>
            </div>
            <div className="table-wrap" style={{ border: 'none' }}>
              <table className="table">
                <thead>
                  <tr><th>From \ To</th>{NODE_NAMES.map(n => <th key={n}>{n}</th>)}</tr>
                </thead>
                <tbody>
                  {NODE_NAMES.map(from => (
                    <tr key={from}>
                      <td className="mono"><strong>{from}</strong></td>
                      {NODE_NAMES.map(to => <td key={to}>{cellFor(from, to)}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="row" style={{ marginTop: 14, marginBottom: 0 }}>
              <span className="small">Test dial (`onetry`):</span>
              <select value={addTarget} onChange={e => setAddTarget(e.target.value)}>
                {NODE_NAMES.map(n => <option key={n} value={n}>{n}</option>)}
              </select>
              <input placeholder="IP:19444" value={peerAddr} onChange={e => setPeerAddr(e.target.value)} style={{ width: 160 }} />
              <button onClick={addNode}>Dial</button>
            </div>
          </div>

          <div className="chart-card" style={{ marginBottom: 0 }}>
            <div className="card-head">
              <h3 className="card-title">Interactive Topology</h3>
            </div>
            <NetworkTopologySvg cluster={status} peersMatrix={peersData?.matrix || []} />
          </div>
        </div>
      )}

      {tab === 'sessions' && (
        <div className="grid-2">
          {NODE_NAMES.map(n => {
            const info = peersData?.nodes?.[n];
            return (
              <div className="card" key={n}>
                <div className="card-head">
                  <h3 className="card-title mono">{n}</h3>
                  <span className="badge badge-dim">{info?.peers?.length ?? 0} sessions</span>
                </div>
                {info?.error && <div className="error-banner">{info.error}</div>}
                <div className="table-wrap">
                  <table className="table">
                    <thead><tr><th>Peer</th><th>Dir</th><th>Transport</th><th>Ping</th></tr></thead>
                    <tbody>
                      {(info?.peers || []).map((p, i) => (
                        <tr key={i}>
                          <td className="mono">{p.peer_node || p.addr}</td>
                          <td className="small">{p.inbound ? 'in' : 'out'}</td>
                          <td><span className="badge badge-classical">{p.transport || 'v1'}</span></td>
                          <td className="mono small">{p.pingtime_ms != null ? `${p.pingtime_ms}ms` : '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
