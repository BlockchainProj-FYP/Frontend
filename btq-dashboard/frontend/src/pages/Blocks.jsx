import { useEffect, useState } from 'react';
import { apiGet } from '../api';
import { StackedBar } from '../components/Charts';

export default function Blocks() {
  const [tip, setTip] = useState(null);
  const [blocks, setBlocks] = useState([]);
  const [target, setTarget] = useState('');
  const [check, setCheck] = useState(null);
  const [selected, setSelected] = useState(null);
  const [selectedTx, setSelectedTx] = useState(null);
  const [err, setErr] = useState(null);
  const [checking, setChecking] = useState(false);

  const loadChain = async () => {
    const res = await fetch('/api/blocks?limit=20');
    const data = await res.json();
    setTip(data.tip);
    setBlocks(data.blocks || []);
  };

  const runBlockCheck = async (val = '') => {
    setChecking(true);
    try {
      const q = val ? `?target=${encodeURIComponent(val)}` : '';
      const data = await apiGet(`/api/cluster/block-check${q}`, `block-check ${val || 'tip'}`);
      setCheck(data);
      setErr(null);
    } catch (e) {
      setErr(e.message);
    } finally {
      setChecking(false);
    }
  };

  useEffect(() => {
    loadChain();
    runBlockCheck('');
    const id = setInterval(loadChain, 6000);
    return () => clearInterval(id);
  }, []);

  return (
    <div>
      <div className="page-head">
        <div>
          <h1 className="page-title">Blocks &amp; 4-Node Parity</h1>
          <p className="page-sub">Verify block hashes across all nodes, inspect output scripts, and review recorded ZMQ arrivals.</p>
        </div>
        <div className="row" style={{ margin: 0 }}>
          <input
            placeholder="Height or block hash (blank = tip)"
            value={target}
            onChange={e => setTarget(e.target.value)}
            className="mono"
            style={{ width: 280 }}
          />
          <button className="primary" onClick={() => runBlockCheck(target)} disabled={checking}>
            {checking ? 'Checking…' : 'Verify Block'}
          </button>
          {check && (
            <span className={`badge ${check.consistent ? 'badge-ok' : 'badge-fail'}`}>
              {check.consistent ? 'PARITY PASS' : 'MISMATCH'}
            </span>
          )}
        </div>
      </div>

      {err && <div className="error-banner">{err}</div>}

      {/* Chain Strip */}
      <div className="chain-scroll" style={{ marginBottom: 16 }}>
        {blocks.map(b => (
          <div
            key={b.hash}
            className={`chain-block ${selected?.hash === b.hash ? 'active' : ''}`}
            onClick={() => { setSelectedTx(null); setSelected(b); runBlockCheck(String(b.height)); }}
          >
            <div className="row" style={{ margin: '0 0 4px', justifyContent: 'space-between' }}>
              <span className="chain-block-height">#{b.height}</span>
              <span className="badge badge-dim">{b.tx.length} tx</span>
            </div>
            <div className="mono small truncate">{b.hash}</div>
            <div className="small" style={{ marginTop: 4 }}>{b.weight.toLocaleString()} WU · {b.size} B</div>
          </div>
        ))}
      </div>

      {check && (
        <div className="grid-2" style={{ marginBottom: 16 }}>
          <div className="card">
            <div className="card-head">
              <h3 className="card-title">4-Node Parity Check {tip != null && `(tip #${tip})`}</h3>
              <span className={`badge ${check.consistent ? 'badge-ok' : 'badge-fail'}`}>
                {check.consistent ? 'All hashes match' : 'Divergence'}
              </span>
            </div>
            <div className="table-wrap">
              <table className="table">
                <thead><tr><th>Node</th><th>Height</th><th>Block Hash</th><th>nTx</th><th>Weight</th></tr></thead>
                <tbody>
                  {Object.entries(check.nodes || {}).map(([n, info]) => (
                    <tr key={n}>
                      <td className="mono"><strong>{n}</strong></td>
                      <td className="mono">{info.height ?? '—'}</td>
                      <td className="mono small truncate" title={info.hash}>{info.error || info.hash}</td>
                      <td className="mono">{info.nTx ?? '—'}</td>
                      <td className="mono">{info.weight ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card">
            <div className="card-head">
              <h3 className="card-title">Script Output Mix &amp; ZMQ Arrivals</h3>
            </div>
            {Object.keys(check.script_counts || {}).length > 0 ? (
              <div style={{ marginBottom: 14 }}>
                <StackedBar items={check.script_counts} />
              </div>
            ) : (
              <div className="small" style={{ marginBottom: 12 }}>No non-coinbase output script summary returned.</div>
            )}

            {check.telemetry?.length > 0 ? (
              <div className="table-wrap">
                <table className="table">
                  <thead><tr><th>Run ID</th><th>Node</th><th>ZMQ Seq</th><th>Gap</th></tr></thead>
                  <tbody>
                    {check.telemetry.map((t, i) => (
                      <tr key={i}>
                        <td className="mono">{t.run_id}</td>
                        <td className="mono">{t.node_id}</td>
                        <td className="mono">{t.seq}</td>
                        <td><span className={`badge ${t.gap ? 'badge-fail' : 'badge-ok'}`}>{t.gap}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="small">No recorded telemetry arrival rows match this block hash.</div>
            )}
          </div>
        </div>
      )}

      {selected && !selectedTx && (
        <div className="card">
          <div className="card-head">
            <h3 className="card-title">Block #{selected.height} Transactions ({selected.tx.length})</h3>
            <button onClick={() => setSelected(null)}>Close</button>
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Txid</th><th>Output Types</th><th>In / Out</th><th>Weight</th></tr></thead>
              <tbody>
                {selected.tx.map(t => (
                  <tr key={t.txid} className="clickable" onClick={() => setSelectedTx(t)}>
                    <td className="mono truncate">{t.txid}</td>
                    <td>
                      {[...new Set(t.vout.map(v => v.scriptPubKey?.type))].map(tp => (
                        <span key={tp} className={`badge ${tp?.includes('p2mr') ? 'badge-pqc' : 'badge-classical'}`} style={{ marginRight: 4 }}>
                          {tp}
                        </span>
                      ))}
                    </td>
                    <td className="mono">{t.vin.length} / {t.vout.length}</td>
                    <td className="mono">{t.weight} WU</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {selectedTx && (
        <div className="card">
          <div className="card-head">
            <h3 className="card-title">Transaction <span className="mono">{selectedTx.txid.slice(0, 18)}…</span></h3>
            <button onClick={() => setSelectedTx(null)}>← Back to Block</button>
          </div>
          <div className="row" style={{ marginTop: 0 }}>
            {selectedTx.vout.map((v, i) => (
              <span key={i} className={`badge ${v.scriptPubKey?.type?.includes('p2mr') ? 'badge-pqc' : 'badge-classical'}`}>
                out #{i}: {v.value} BTQ ({v.scriptPubKey?.type})
              </span>
            ))}
          </div>
          <details className="disclosure">
            <summary>Raw Decoded Transaction JSON</summary>
            <pre className="mono">{JSON.stringify(selectedTx, null, 2)}</pre>
          </details>
        </div>
      )}
    </div>
  );
}
