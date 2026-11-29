import { useEffect, useState } from 'react';
import { apiGet, apiPost } from '../api';

export default function Wallets() {
  const [wallets, setWallets] = useState([]);
  const [addrType, setAddrType] = useState('mixed');
  const [scale, setScale] = useState(1.0);
  const [seed, setSeed] = useState(7);
  const [jobLogs, setJobLogs] = useState([]);
  const [jobStatus, setJobStatus] = useState(null);
  const [err, setErr] = useState(null);

  const load = async () => {
    try {
      const data = await apiGet('/api/testbed/wallets');
      setWallets(data.wallets || []);
      setErr(null);
    } catch (e) { setErr(e.message); }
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
      <h1>Role Wallets, Balances & UTXO Pool</h1>
      {err && <div className="error">{err}</div>}

      <div className="stat-grid">
        <div className="card">
          <div className="card-label">Role Wallets</div>
          <div className="card-value">{roleWallets.length}</div>
        </div>
        <div className="card">
          <div className="card-label">Confirmed Role UTXOs</div>
          <div className="card-value">{totalRoleUtxos}</div>
        </div>
        <div className="card">
          <div className="card-label">Confirmed Role Balance</div>
          <div className="card-value">{totalRoleBtq.toFixed(4)} BTQ</div>
        </div>
      </div>

      <h2>UTXO Fan-Out (`tx_workload.py setup`)</h2>
      <div className="form-grid">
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
          <label>Pool Scale Factor</label>
          <input type="number" step="0.5" min="0.5" max="5" value={scale} onChange={e => setScale(Number(e.target.value))} />
        </div>
        <div className="field">
          <label>Seed</label>
          <input type="number" value={seed} onChange={e => setSeed(Number(e.target.value))} />
        </div>
        <div className="field" style={{ display: 'flex', alignItems: 'flex-end', gap: 8 }}>
          <button onClick={runFanOut} disabled={jobStatus === 'running'}>
            {jobStatus === 'running' ? 'Funding UTXOs…' : 'Top Up / Fan Out UTXOs'}
          </button>
          <button onClick={load}>Refresh</button>
        </div>
      </div>

      {jobLogs.length > 0 && (
        <div className="logbox">{jobLogs.join('\n')}</div>
      )}

      <h2>Active Role Wallets</h2>
      <table className="table">
        <thead>
          <tr><th>Node / Wallet</th><th>Confirmed BTQ</th><th>Unconf</th><th>UTXOs</th><th>Script Breakdown</th><th>Denomination Tiers</th></tr>
        </thead>
        <tbody>
          {roleWallets.map(w => (
            <tr key={`${w.host}/${w.wallet}`}>
              <td className="mono"><strong>{w.host}/{w.wallet}</strong></td>
              <td>{(w.confirmed_btq ?? 0).toFixed(4)}</td>
              <td>{(w.unconfirmed_balance ?? 0).toFixed(4)}</td>
              <td>{w.utxos}</td>
              <td>
                {Object.entries(w.by_kind || {}).map(([k, v]) => (
                  <span key={k} className={`badge ${k === 'p2mr' ? 'badge-pqc' : 'badge-classical'}`} style={{ marginRight: 4 }}>
                    {k}:{v}
                  </span>
                ))}
              </td>
              <td className="mono small">
                {Object.entries(w.by_tier || {}).map(([k, v]) => `${k.split('_')[0]}:${v}`).join(' · ')}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2>Miner & Legacy Pool Wallets</h2>
      <table className="table">
        <thead><tr><th>Node / Wallet</th><th>Role</th><th>Confirmed BTQ</th><th>Immature BTQ</th><th>UTXOs</th><th>Txs</th></tr></thead>
        <tbody>
          {otherWallets.map(w => (
            <tr key={`${w.host}/${w.wallet}`}>
              <td className="mono">{w.host}/{w.wallet}</td>
              <td>{w.role}</td>
              <td>{w.error ? <span className="error">{w.error}</span> : (w.confirmed_btq ?? 0).toFixed(4)}</td>
              <td>{(w.immature_balance ?? 0).toFixed(4)}</td>
              <td>{w.utxos ?? '—'}</td>
              <td>{w.txcount ?? '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
