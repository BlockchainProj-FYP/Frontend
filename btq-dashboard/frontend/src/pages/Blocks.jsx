import { useEffect, useState } from 'react';
import { apiGet } from '../api';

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
    const id = setInterval(loadChain, 4000);
    return () => clearInterval(id);
  }, []);

  return (
    <div>
      <h1>Blocks & Cross-Node Block Checker {tip != null && `(tip: ${tip})`}</h1>
      <div className="row">
        <input
          placeholder="height or block hash (blank = current tip)"
          value={target}
          onChange={e => setTarget(e.target.value)}
          style={{ width: 380 }}
        />
        <button onClick={() => runBlockCheck(target)} disabled={checking}>
          {checking ? 'Checking 4 nodes…' : 'Verify Block Across All 4 Nodes'}
        </button>
        {check && (
          <span className={`badge ${check.consistent ? 'badge-ok' : 'badge-fail'}`}>
            {check.consistent ? '4-NODE BLOCK PARITY PASS' : 'BLOCK MISMATCH'}
          </span>
        )}
      </div>

      {err && <div className="error">{err}</div>}

      {check && (
        <div className="panel">
          <h3 style={{ marginTop: 0 }}>Cross-Node Block Verification</h3>
          <table className="table">
            <thead><tr><th>Node</th><th>Height</th><th>Hash</th><th>nTx</th><th>Size (B)</th><th>Weight (WU)</th></tr></thead>
            <tbody>
              {Object.entries(check.nodes).map(([n, info]) => (
                <tr key={n}>
                  <td className="mono"><strong>{n}</strong></td>
                  <td>{info.height ?? '—'}</td>
                  <td className="mono truncate" title={info.hash}>{info.error || info.hash}</td>
                  <td>{info.nTx ?? '—'}</td>
                  <td>{info.size ?? '—'}</td>
                  <td>{info.weight ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>

          {Object.keys(check.script_counts || {}).length > 0 && (
            <div className="row">
              <span className="small">Output scripts:</span>
              {Object.entries(check.script_counts).map(([k, v]) => (
                <span key={k} className={`badge ${k.includes('p2mr') ? 'badge-pqc' : 'badge-classical'}`}>
                  {k}: {v}
                </span>
              ))}
            </div>
          )}

          {check.telemetry?.length > 0 && (
            <div style={{ marginTop: 10 }}>
              <div className="small">Recorded ZMQ arrivals in metrics.sqlite:</div>
              <table className="table">
                <thead><tr><th>Run ID</th><th>Node</th><th>t_unix_ns</th><th>ZMQ seq</th><th>Gap</th></tr></thead>
                <tbody>
                  {check.telemetry.map((t, i) => (
                    <tr key={i}>
                      <td className="mono">{t.run_id}</td>
                      <td>{t.node_id}</td>
                      <td className="mono">{t.t_ns}</td>
                      <td>{t.seq}</td>
                      <td>{String(t.gap)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      <h2>Recent Blocks (Click to Inspect or Verify)</h2>
      <div className="chain-scroll">
        {blocks.map((b, i) => (
          <div key={b.hash} className="chain-block" onClick={() => { setSelectedTx(null); setSelected(b); runBlockCheck(String(b.height)); }}>
            <div className="chain-block-height">#{b.height}</div>
            <div className="mono small truncate">{b.hash}</div>
            <div className="small">{b.tx.length} tx · {b.size}B · {b.weight}WU</div>
            <div className="small">{new Date(b.time * 1000).toLocaleTimeString()}</div>
            {i < blocks.length - 1 && <div className="chain-link" />}
          </div>
        ))}
      </div>

      {selected && !selectedTx && (
        <div className="panel">
          <h3>Block #{selected.height}</h3>
          <div className="mono small">hash: {selected.hash}</div>
          <div className="mono small">merkleroot: {selected.merkleroot}</div>
          <table className="table">
            <thead><tr><th>txid</th><th>types</th><th>in</th><th>out</th><th>weight</th></tr></thead>
            <tbody>
              {selected.tx.map(t => (
                <tr key={t.txid} className="clickable" onClick={() => setSelectedTx(t)}>
                  <td className="mono truncate">{t.txid}</td>
                  <td>{t.vout.map(v => v.scriptPubKey?.type).join(', ')}</td>
                  <td>{t.vin.length}</td>
                  <td>{t.vout.length}</td>
                  <td>{t.weight}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <button onClick={() => setSelected(null)}>close</button>
        </div>
      )}

      {selectedTx && (
        <div className="panel">
          <h3>Transaction {selectedTx.txid}</h3>
          <pre className="mono">{JSON.stringify(selectedTx, null, 2)}</pre>
          <button onClick={() => setSelectedTx(null)}>back to block</button>
        </div>
      )}
    </div>
  );
}
