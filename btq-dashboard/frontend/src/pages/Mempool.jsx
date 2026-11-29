import { useEffect, useState } from 'react';
import { apiGet, rpc } from '../api';

const NODES = ['node1', 'node2', 'node3', 'node4'];

export default function Mempool() {
  const [data, setData] = useState(null);
  const [filter, setFilter] = useState('');
  const [decoded, setDecoded] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await apiGet('/api/cluster/mempool'));
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const inspectTx = async (tx) => {
    const srcNode = (tx.nodes && tx.nodes[0]) || 'node1';
    try {
      const raw = await rpc('getrawtransaction', [tx.txid, true], null, srcNode);
      setDecoded({ tx, srcNode, raw });
    } catch (e) {
      setError(e.message);
    }
  };

  const counts = NODES.map(n => data?.nodes?.[n]?.count ?? null).filter(c => c !== null);
  const parityOk = counts.length === NODES.length && new Set(counts).size <= 1;

  const filteredTxs = (data?.txs || []).filter(t =>
    !filter || t.txid.toLowerCase().includes(filter.toLowerCase())
  );

  return (
    <div>
      <h1>Live Cluster Mempool</h1>
      <p className="small">
        Mempool inventory and transaction parity across all 4 nodes (`node1`–`node4`).
      </p>

      <div className="row">
        <button onClick={load} disabled={loading}>{loading ? 'Refreshing…' : 'Refresh Mempool'}</button>
        <input
          placeholder="Filter by txid"
          value={filter}
          onChange={e => setFilter(e.target.value)}
          className="mono"
          style={{ width: 280 }}
        />
        {data && (
          <span className={`badge ${parityOk ? 'badge-ok' : 'badge-warn'}`}>
            {parityOk ? `PARITY OK (${counts[0] ?? 0} txs)` : 'COUNTS DIFFER ACROSS NODES'}
          </span>
        )}
      </div>

      {error && <div className="error">{error}</div>}

      <div className="node-grid">
        {NODES.map(n => {
          const nd = data?.nodes?.[n];
          const info = nd?.info;
          return (
            <div key={n} className="card">
              <div className="row" style={{ margin: '0 0 6px 0', justifyContent: 'space-between' }}>
                <strong className="mono">{n}</strong>
                {nd?.error
                  ? <span className="badge badge-fail">ERR</span>
                  : <span className="badge badge-ok">{nd?.count ?? 0} txs</span>}
              </div>
              {nd?.error && <div className="small error">{nd.error}</div>}
              {info && (
                <div className="small">
                  <div>bytes: <span className="mono">{info.bytes}</span> · usage: <span className="mono">{info.usage}</span> B</div>
                  <div>minfee: <span className="mono">{info.mempoolminfee}</span> BTQ/kvB</div>
                  <div>unbroadcast: <span className="mono">{info.unbroadcastcount ?? 0}</span></div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <h2>Transactions in Mempool ({filteredTxs.length})</h2>
      <table className="table">
        <thead>
          <tr>
            <th>txid</th>
            <th>vsize</th>
            <th>weight</th>
            <th>fee (BTQ)</th>
            <th>sat/vB</th>
            <th>nodes</th>
            <th>seen</th>
          </tr>
        </thead>
        <tbody>
          {filteredTxs.length === 0 && (
            <tr><td colSpan={7} className="small">Mempool is currently empty.</td></tr>
          )}
          {filteredTxs.map(t => {
            const satVb = t.vsize && t.fee_btq != null ? ((t.fee_btq * 1e8) / t.vsize).toFixed(2) : '—';
            return (
              <tr key={t.txid} className="clickable" onClick={() => inspectTx(t)}>
                <td className="mono truncate">{t.txid}</td>
                <td className="mono">{t.vsize ?? '—'}</td>
                <td className="mono">{t.weight ?? '—'}</td>
                <td className="mono">{t.fee_btq != null ? t.fee_btq.toFixed(8) : '—'}</td>
                <td className="mono">{satVb}</td>
                <td>
                  {(t.nodes || []).map(n => (
                    <span key={n} className="badge badge-ok" style={{ marginRight: 4 }}>{n}</span>
                  ))}
                </td>
                <td className="small">{t.time ? new Date(t.time * 1000).toLocaleTimeString() : '—'}</td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {decoded && (
        <div className="panel">
          <h3>Decoded Mempool Transaction (via {decoded.srcNode})</h3>
          <div className="small mono" style={{ marginBottom: 8 }}>
            {(decoded.raw?.vout || []).map((v, i) => (
              <div key={i} className={v.scriptPubKey?.type === 'witness_v2_p2mr' ? 'row-pqc' : ''}>
                vout {i}: {v.value} BTQ —{' '}
                <span className={`badge ${v.scriptPubKey?.type === 'witness_v2_p2mr' ? 'badge-pqc' : 'badge-classical'}`}>
                  {v.scriptPubKey?.type || 'unknown'}
                </span>
              </div>
            ))}
          </div>
          <pre className="mono small">{JSON.stringify(decoded.raw, null, 2)}</pre>
          <button onClick={() => setDecoded(null)}>Close</button>
        </div>
      )}
    </div>
  );
}
