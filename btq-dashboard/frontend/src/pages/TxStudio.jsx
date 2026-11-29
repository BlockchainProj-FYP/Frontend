import { useEffect, useState } from 'react';
import { apiGet, apiPost } from '../api';

const NODES = ['node1', 'node2', 'node3', 'node4'];
const WALLETS_BY_NODE = {
  node1: ['retail_modern', 'exchange_hot', 'txbench', 'miner'],
  node2: ['retail_modern', 'legacy_svc', 'txbench'],
  node3: ['retail_modern', 'exchange_hot', 'txbench'],
  node4: ['retail_modern', 'legacy_svc', 'txbench'],
};

export default function TxStudio() {
  const [fromNode, setFromNode] = useState('node1');
  const [fromWallet, setFromWallet] = useState('retail_modern');
  const [toNode, setToNode] = useState('node3');
  const [toWallet, setToWallet] = useState('retail_modern');
  const [toAddress, setToAddress] = useState('');
  const [addrType, setAddrType] = useState('bech32');
  const [nIn, setNIn] = useState(1);
  const [nOut, setNOut] = useState(2);
  const [profile, setProfile] = useState(null);
  const [result, setResult] = useState(null);
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    apiGet('/api/testbed/profile').then(setProfile).catch(() => {});
  }, []);

  const submit = async (dryRun) => {
    setBusy(true);
    try {
      const data = await apiPost(
        '/api/testbed/tx/create',
        { fromNode, fromWallet, toNode, toWallet, toAddress, addrType, nIn, nOut, dryRun },
        `${dryRun ? 'preview' : 'send'} ${fromNode}/${fromWallet} -> ${toAddress || `${toNode}/${toWallet}`} (${addrType}, ${nIn}in/${nOut}out)`
      );
      setResult(data);
      setErr(null);
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <h1>Transaction Creation Studio</h1>
      <div className="small">
        Construct, inspect weight/witness size, and broadcast real multi-input/multi-output transactions from any role wallet.
      </div>

      <div className="form-grid">
        <div className="field">
          <label>Sender Node</label>
          <select value={fromNode} onChange={e => { setFromNode(e.target.value); setFromWallet(WALLETS_BY_NODE[e.target.value][0]); }}>
            {NODES.map(n => <option key={n} value={n}>{n}</option>)}
          </select>
        </div>
        <div className="field">
          <label>Sender Wallet</label>
          <select value={fromWallet} onChange={e => setFromWallet(e.target.value)}>
            {WALLETS_BY_NODE[fromNode].map(w => <option key={w} value={w}>{w}</option>)}
          </select>
        </div>
        <div className="field">
          <label>Recipient Node</label>
          <select value={toNode} onChange={e => { setToNode(e.target.value); setToWallet(WALLETS_BY_NODE[e.target.value][0]); }}>
            {NODES.map(n => <option key={n} value={n}>{n}</option>)}
          </select>
        </div>
        <div className="field">
          <label>Recipient Wallet</label>
          <select value={toWallet} onChange={e => setToWallet(e.target.value)}>
            {WALLETS_BY_NODE[toNode].map(w => <option key={w} value={w}>{w}</option>)}
          </select>
        </div>
        <div className="field">
          <label>Script / Address Type</label>
          <select value={addrType} onChange={e => setAddrType(e.target.value)}>
            <option value="bech32">bech32 (P2WPKH)</option>
            <option value="bech32m">bech32m (P2TR)</option>
            <option value="p2sh-segwit">p2sh-segwit</option>
            <option value="legacy">legacy (P2PKH)</option>
            <option value="p2mr">p2mr (Dilithium5)</option>
            <option value="mixed">mixed</option>
          </select>
        </div>
        <div className="field">
          <label>Inputs (n_in)</label>
          <input type="number" min="1" max="10" value={nIn} onChange={e => setNIn(Number(e.target.value))} />
        </div>
        <div className="field">
          <label>Outputs (n_out)</label>
          <input type="number" min="1" max="10" value={nOut} onChange={e => setNOut(Number(e.target.value))} />
        </div>
        <div className="field">
          <label>Custom Destination Address (optional)</label>
          <input placeholder="leave blank for fresh target wallet addr" value={toAddress} onChange={e => setToAddress(e.target.value)} />
        </div>
      </div>

      <div className="row">
        <button onClick={() => submit(true)} disabled={busy}>Preview Size & Sign (Dry Run)</button>
        <button onClick={() => submit(false)} disabled={busy}>Sign & Broadcast Transaction</button>
        <button onClick={() => { setNIn(1); setNOut(4); setFromNode('node1'); setFromWallet('exchange_hot'); }}>Preset: Exchange Batch (1in/4out)</button>
        <button onClick={() => { setNIn(4); setNOut(1); setFromNode('node3'); setFromWallet('exchange_hot'); }}>Preset: Consolidation (4in/1out)</button>
      </div>

      {err && <div className="error">{err}</div>}

      {result && (
        <div className="panel">
          <div className="row" style={{ marginTop: 0 }}>
            <span className={`badge ${result.broadcast ? 'badge-ok' : 'badge-warn'}`}>
              {result.broadcast ? 'BROADCASTED TO MEMPOOL' : 'SIGNED DRY-RUN'}
            </span>
            <span className="mono small">txid: {result.txid}</span>
          </div>
          <div className="stat-grid">
            <div className="card"><div className="card-label">Size</div><div className="card-value">{result.size} B</div></div>
            <div className="card"><div className="card-label">vSize</div><div className="card-value">{result.vsize} vB</div></div>
            <div className="card"><div className="card-label">Weight</div><div className="card-value">{result.weight} WU</div></div>
            <div className="card"><div className="card-label">Fee</div><div className="card-value">{result.fee_btq} BTQ</div></div>
          </div>
          <pre className="mono small">{JSON.stringify({ inputs: result.inputs, outputs: result.outputs }, null, 2)}</pre>
        </div>
      )}

      {profile && (
        <div className="panel">
          <h3 style={{ marginTop: 0 }}>Calibrated Mainnet Reference (`blocks {profile.source?.block_height_min}–{profile.source?.block_height_max}`)</h3>
          <div className="mono small">
            Address weights: {JSON.stringify(profile.address_weights)}<br />
            Shape weights: {JSON.stringify(profile.tx_shape_weights)}<br />
            Wallet roles: {JSON.stringify(profile.wallet_role_weights)}
          </div>
        </div>
      )}
    </div>
  );
}
