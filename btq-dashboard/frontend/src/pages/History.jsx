import React, { useEffect, useState } from 'react';
import NodeRpcHeader from '../components/NodeRpcHeader';

export default function History() {
  const [entries, setEntries] = useState([]);
  const [filter, setFilter] = useState('');
  const [open, setOpen] = useState(null);

  const load = async () => setEntries(await (await fetch('/api/history')).json());
  useEffect(() => { load(); }, []);

  const filtered = entries.filter(e =>
    !filter || e.method.toLowerCase().includes(filter.toLowerCase()) || (e.wallet || '').includes(filter)
  );

  return (
    <div>
      <NodeRpcHeader title="Node RPC Inspector" sub="Server-persisted audit trail of executed RPC & testbed operations." />
      <div className="row">
        <input placeholder="Filter by method or wallet…" value={filter} onChange={e => setFilter(e.target.value)} style={{ width: 260 }} />
        <button className="primary" onClick={load}>Refresh</button>
      </div>
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>Time</th><th>Node</th><th>Method</th><th>Wallet</th><th>Status</th><th>ms</th></tr></thead>
          <tbody>
            {filtered.map((e, i) => (
              <React.Fragment key={i}>
                <tr className="clickable" onClick={() => setOpen(open === i ? null : i)}>
                  <td className="small">{new Date(e.timestamp).toLocaleTimeString()}</td>
                  <td className="mono">{e.node || 'node1'}</td>
                  <td className="mono">{e.method}</td>
                  <td>{e.wallet || '—'}</td>
                  <td><span className={`badge ${e.status === 'ok' ? 'badge-ok' : 'badge-fail'}`}>{e.status}</span></td>
                  <td className="mono">{e.durationMs}</td>
                </tr>
                {open === i && (
                  <tr>
                    <td colSpan={6} style={{ background: 'var(--bg)' }}>
                      <pre className="mono small" style={{ margin: '0 0 6px' }}>{JSON.stringify(e.params)}</pre>
                      <pre className="mono small" style={{ margin: 0 }}>{JSON.stringify(e.result ?? e.error, null, 2)}</pre>
                    </td>
                  </tr>
                )}
              </React.Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
