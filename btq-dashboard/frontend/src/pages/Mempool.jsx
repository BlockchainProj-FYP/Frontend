import { useEffect, useState } from 'react';
import { apiGet, rpc } from '../api';
import { getCached, setCached } from '../cacheStore';
import { StackedBar } from '../components/Charts';

const NODES = ['node1', 'node2', 'node3', 'node4'];

export default function Mempool() {
  const [data, setData] = useState(() => getCached('mempool'));
  const [filter, setFilter] = useState('');
  const [decoded, setDecoded] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const load = async (manual = false) => {
    setLoading(true);
    setError(null);
    try {
      setData(setCached('mempool', await apiGet(`/api/cluster/mempool${manual ? '?fresh=1' : ''}`)));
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
  const filteredTxs = (data?.txs || []).filter(t => !filter || t.txid.toLowerCase().includes(filter.toLowerCase()));

  const decodedScripts = (decoded?.raw?.vout || []).reduce((acc, v) => {
    const tp = v.scriptPubKey?.type || 'unknown';
    acc[tp] = (acc[tp] || 0) + 1;
    return acc;
  }, {});

  return (
    <div>
      <div className="page-head">
        <div>
          <h1 className="page-title">Live Cluster Mempool</h1>
          <p className="page-sub">Unconfirmed transaction parity and fee rates across all 4 nodes.</p>
        </div>
        <div className="row" style={{ margin: 0 }}>
          {data && (
            <span className={`badge ${parityOk ? 'badge-ok' : 'badge-warn'}`}>
              {parityOk ? `PARITY OK (${counts[0] ?? 0} txs)` : 'COUNTS DIFFER'}
            </span>
          )}
          <input placeholder="Filter txid…" value={filter} onChange={e => setFilter(e.target.value)} className="mono" style={{ width: 220 }} />
          <button className="primary" onClick={() => load(true)} disabled={loading}>{loading ? 'Refreshing…' : 'Refresh'}</button>
        </div>
      </div>

      {error && <div className="error-banner">{error}</div>}

      <div className="kpi-grid">
        {NODES.map(n => {
          const nd = data?.nodes?.[n];
          const info = nd?.info;
          return (
            <div key={n} className="card">
              <div className="card-head" style={{ marginBottom: 4 }}>
                <span className="card-label mono">{n}</span>
                {nd?.error ? <span className="badge badge-fail">ERR</span> : <span className="badge badge-ok">{nd?.count ?? 0} txs</span>}
              </div>
              <div className="card-value">{nd?.count ?? 0}</div>
              <div className="card-meta mono">
                {info ? `${info.bytes} B · min ${info.mempoolminfee}` : nd?.error || '—'}
              </div>
            </div>
          );
        })}
      </div>

      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr><th>Txid</th><th>vSize</th><th>Weight</th><th>Fee (BTQ)</th><th>sat/vB</th><th>Nodes Holding</th><th>Seen</th></tr>
          </thead>
          <tbody>
            {filteredTxs.length === 0 && (
              <tr><td colSpan={7} className="small">Mempool is currently empty. Broadcast a transaction in Create Transaction to see live propagation.</td></tr>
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
      </div>

      {decoded && (
        <div className="card" style={{ marginTop: 16 }}>
          <div className="card-head">
            <h3 className="card-title">Transaction Inspector ({decoded.srcNode})</h3>
            <button onClick={() => setDecoded(null)}>Close</button>
          </div>
          <StackedBar items={decodedScripts} />
          <details className="disclosure">
            <summary>Raw Decoded JSON</summary>
            <pre className="mono">{JSON.stringify(decoded.raw, null, 2)}</pre>
          </details>
        </div>
      )}
    </div>
  );
}
