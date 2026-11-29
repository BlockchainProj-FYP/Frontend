import { useEffect, useState } from 'react';
import { apiGet, rpc } from '../api';

const NODE_NAMES = ['node1', 'node2', 'node3', 'node4'];

export default function MeshPeers() {
  const [status, setStatus] = useState(null);
  const [peersData, setPeersData] = useState(null);
  const [addTarget, setAddTarget] = useState('node1');
  const [peerAddr, setPeerAddr] = useState('');
  const [err, setErr] = useState(null);
  const [loading, setLoading] = useState(false);

  const load = async (logCmd = false) => {
    setLoading(true);
    try {
      const [s, p] = await Promise.all([
        apiGet('/api/cluster/status', logCmd ? 'mesh_check.py --json' : null),
        apiGet('/api/cluster/peers', logCmd ? 'cluster_inspect.py peers' : null),
      ]);
      setStatus(s);
      setPeersData(p);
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
      <div>
        <span className="badge badge-ok">OK</span>
        <div className="mono small">
          in:{item.inbound_count} out:{item.outbound_count}
          {item.min_ping_ms != null ? ` · ${item.min_ping_ms}ms` : ''}
          {item.transports?.length ? ` · ${item.transports.join(',')}` : ''}
        </div>
      </div>
    );
  };

  return (
    <div>
      <h1>Mesh & Peer Checker</h1>
      <div className="row">
        <button onClick={() => load(true)} disabled={loading}>
          {loading ? 'Inspecting 4-node mesh…' : 'Run Mesh & Peer Check'}
        </button>
        {status && (
          <span className={`badge ${status.pass ? 'badge-ok' : 'badge-fail'}`}>
            {status.pass ? 'FULL MESH PASS' : 'MESH FAIL'}
          </span>
        )}
      </div>

      {err && <div className="error">{err}</div>}
      {status?.failures?.length > 0 && <div className="error">{status.failures.join(' · ')}</div>}

      <h2>4x4 Directed Peer Matrix</h2>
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

      <h2>Test Runtime Peer Dial (`onetry`)</h2>
      <div className="row">
        <select value={addTarget} onChange={e => setAddTarget(e.target.value)}>
          {NODE_NAMES.map(n => <option key={n} value={n}>{n}</option>)}
        </select>
        <input placeholder="IP:19444" value={peerAddr} onChange={e => setPeerAddr(e.target.value)} />
        <button onClick={addNode}>Dial Peer (onetry)</button>
      </div>

      <h2>Per-Node Connected Sessions</h2>
      {NODE_NAMES.map(n => {
        const info = peersData?.nodes?.[n];
        return (
          <div className="panel" key={n}>
            <h3 style={{ marginTop: 0 }}>{n} ({info?.peers?.length ?? 0} sessions)</h3>
            {info?.error && <div className="error">{info.error}</div>}
            <table className="table">
              <thead><tr><th>Peer Node</th><th>Addr</th><th>Dir</th><th>Transport</th><th>Ping (ms)</th><th>Subver</th></tr></thead>
              <tbody>
                {(info?.peers || []).map((p, i) => (
                  <tr key={i}>
                    <td>{p.peer_node || 'external'}</td>
                    <td className="mono">{p.addr}</td>
                    <td>{p.inbound ? 'inbound' : 'outbound'}</td>
                    <td><span className="badge badge-classical">{p.transport || 'v1'}</span></td>
                    <td>{p.pingtime_ms ?? '—'}</td>
                    <td className="mono small">{p.subver}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      })}
    </div>
  );
}
