import { useEffect, useState } from 'react';
import { apiGet, apiPost } from '../api';
import { getCached, setCached } from '../cacheStore';
import { StackedBar } from '../components/Charts';

export default function Wallets() {
  const [wallets, setWallets] = useState(() => getCached('wallets', []));
  const [addrType, setAddrType] = useState('mixed');
  const [scale, setScale] = useState(1.0);
  const [seed, setSeed] = useState(7);
  const [showSetup, setShowSetup] = useState(false);
  const [jobLogs, setJobLogs] = useState([]);
  const [jobStatus, setJobStatus] = useState(null);
  const [loading, setLoading] = useState(() => !getCached('wallets'));
  const [err, setErr] = useState(null);

  const load = async (manual = false) => {
    setLoading(true);
    try {
      const data = await apiGet(`/api/testbed/wallets${manual ? '?fresh=1' : ''}`);
      setWallets(setCached('wallets', data.wallets || []));
      setErr(null);
    } catch (e) { setErr(e.message); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const runFanOut = async () => {
    try {
      setJobLogs([]);
      setJobStatus('running');
      const { jobId } = await apiPost('/api/testbed/wallets/setup', { addrType, scale, seed }, `tx_workload.py setup --addr-type ${addrType} --scale ${scale}`);
      const es = new EventSource(`/api/jobs/${jobId}/stream`);
      es.addEventListener('log', e => {
        const entry = JSON.parse(e.data);
        setJobLogs(prev => [...prev, entry.line]);
      });
      es.addEventListener('done', e => {
        const res = JSON.parse(e.data);
        setJobStatus(res.status);
        es.close();
        load();
      });
    } catch (e) {
      setErr(e.message);
      setJobStatus(null);
    }
  };

  const roleWallets = wallets.filter(w => ['retail_modern', 'exchange_hot', 'legacy_svc'].includes(w.role));
  const otherWallets = wallets.filter(w => !['retail_modern', 'exchange_hot', 'legacy_svc'].includes(w.role));
  const totalRoleBtq = roleWallets.reduce((s, w) => s + (w.confirmed_btq || 0), 0);
  const totalRoleUtxos = roleWallets.reduce((s, w) => s + (w.utxos || 0), 0);

  return (
    <div>
      <div className="page-head">
        <div>
          <h1 className="page-title">Role Wallets &amp; UTXO Pools</h1>
          <p className="page-sub">Confirmed balances, script distributions, and denomination tiers per role wallet.</p>
        </div>
        <div className="row" style={{ margin: 0 }}>
          <button onClick={() => setShowSetup(s => !s)}>{showSetup ? 'Hide Fan-Out Tool' : 'Fan-Out / Top Up UTXOs'}</button>
          <button className="primary" onClick={() => load(true)} disabled={loading}>{loading ? 'Refreshing…' : 'Refresh'}</button>
        </div>
      </div>

      {err && <div className="error-banner">{err}</div>}
      {loading && wallets.length === 0 && (
        <div className="card" style={{ marginBottom: 16 }}>
          <span className="small">Querying role wallets &amp; UTXOs across node1–node6…</span>
        </div>
      )}

      <div className="kpi-grid">
        <div className="card">
          <div className="card-label">Role Wallets</div>
          <div className="card-value">{roleWallets.length}</div>
          <div className="card-meta">Retail · Exchange · Legacy</div>
        </div>
        <div className="card">
          <div className="card-label">Confirmed UTXOs</div>
          <div className="card-value">{totalRoleUtxos}</div>
          <div className="card-meta">Ready for workload emission</div>
        </div>
        <div className="card">
          <div className="card-label">Role Pool Balance</div>
          <div className="card-value">{totalRoleBtq.toFixed(2)} BTQ</div>
          <div className="card-meta">Across 4 cluster nodes</div>
        </div>
      </div>

      {showSetup && (
        <div className="chart-card">
          <div className="card-head">
            <h3 className="card-title">UTXO Fan-Out (`tx_workload.py setup`)</h3>
          </div>
          <div className="form-grid" style={{ marginBottom: 10 }}>
            <div className="field">
              <label>Address Profile</label>
              <select value={addrType} onChange={e => setAddrType(e.target.value)}>
                <option value="mixed">mixed (E1 mainnet profile)</option>
                <option value="p2mr">p2mr (E2 Dilithium5)</option>
                <option value="bech32">bech32</option>
                <option value="bech32m">bech32m (P2TR)</option>
                <option value="p2sh-segwit">p2sh-segwit</option>
                <option value="legacy">legacy (P2PKH)</option>
              </select>
            </div>
            <div className="field">
              <label>Pool Scale</label>
              <input type="number" step="0.5" min="0.5" max="5" value={scale} onChange={e => setScale(Number(e.target.value))} />
            </div>
            <div className="field">
              <label>Seed</label>
              <input type="number" value={seed} onChange={e => setSeed(Number(e.target.value))} />
            </div>
            <div className="field" style={{ display: 'flex', alignItems: 'flex-end' }}>
              <button className="primary" onClick={runFanOut} disabled={jobStatus === 'running'}>
                {jobStatus === 'running' ? 'Funding UTXOs…' : 'Start Fan-Out'}
              </button>
            </div>
          </div>
          {jobLogs.length > 0 && <div className="logbox">{jobLogs.join('\n')}</div>}
        </div>
      )}

      <div className="grid-2" style={{ marginBottom: 18 }}>
        {roleWallets.map(w => (
          <div key={`${w.host}/${w.wallet}`} className="card">
            <div className="card-head">
              <div>
                <strong className="mono">{w.host} / {w.wallet}</strong>
              </div>
              <span className="badge badge-classical">{w.utxos} UTXOs · {(w.confirmed_btq ?? 0).toFixed(3)} BTQ</span>
            </div>

            <div style={{ marginBottom: 10 }}>
              <StackedBar items={w.by_kind || {}} total={w.utxos || 0} />
            </div>

            <div className="row" style={{ margin: '6px 0 0' }}>
              {Object.entries(w.by_tier || {}).map(([k, v]) => (
                <span key={k} className="badge badge-dim mono">
                  {k.split('_')[0]}: {v}
                </span>
              ))}
              {w.unconfirmed_balance > 0 && (
                <span className="badge badge-warn">unconf {w.unconfirmed_balance.toFixed(3)}</span>
              )}
            </div>
          </div>
        ))}
      </div>

      <details className="disclosure">
        <summary>Miner &amp; Legacy Utility Wallets ({otherWallets.length})</summary>
        <div className="table-wrap" style={{ border: 'none' }}>
          <table className="table">
            <thead><tr><th>Node / Wallet</th><th>Role</th><th>Confirmed BTQ</th><th>Immature BTQ</th><th>UTXOs</th><th>Txs</th></tr></thead>
            <tbody>
              {otherWallets.map(w => (
                <tr key={`${w.host}/${w.wallet}`}>
                  <td className="mono">{w.host}/{w.wallet}</td>
                  <td><span className="badge badge-dim">{w.role}</span></td>
                  <td className="mono">{w.error ? <span className="badge badge-fail">{w.error}</span> : (w.confirmed_btq ?? 0).toFixed(4)}</td>
                  <td className="mono">{(w.immature_balance ?? 0).toFixed(4)}</td>
                  <td className="mono">{w.utxos ?? '—'}</td>
                  <td className="mono">{w.txcount ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
