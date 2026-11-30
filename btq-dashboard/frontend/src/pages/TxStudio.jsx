import { useEffect, useState } from 'react';
import { apiGet, apiPost } from '../api';
import { StackedBar } from '../components/Charts';

const NODES = ['node1', 'node2', 'node3', 'node4', 'node5', 'node6'];
const WALLETS_BY_NODE = {
  node1: ['retail_modern', 'exchange_hot', 'txbench', 'miner'],
  node2: ['retail_modern', 'legacy_svc', 'txbench', 'miner'],
  node3: ['retail_modern', 'exchange_hot', 'txbench', 'miner'],
  node4: ['retail_modern', 'legacy_svc', 'txbench', 'miner'],
  node5: ['retail_modern', 'exchange_hot', 'txbench', 'miner'],
  node6: ['retail_modern', 'legacy_svc', 'txbench', 'miner'],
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

  const applyPreset = (fn) => {
    setResult(null);
    fn();
  };

  const submit = async (dryRun) => {
    setBusy(true);
    try {
      const cleanAddr = toAddress.trim();
      const data = await apiPost(
        '/api/testbed/tx/create',
        { fromNode, fromWallet, toNode, toWallet, toAddress: cleanAddr, addrType, nIn, nOut, dryRun },
        `${dryRun ? 'preview' : 'send'} ${fromNode}/${fromWallet} -> ${cleanAddr || `${toNode}/${toWallet}`} (${addrType}, ${nIn}in/${nOut}out)`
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
      <div className="page-head">
        <div>
          <h1 className="page-title">Transaction Studio</h1>
          <p className="page-sub">Construct, preview witness weight, and broadcast real multi-shape transactions.</p>
        </div>
        <div className="row" style={{ margin: 0 }}>
          <button onClick={() => applyPreset(() => { setFromNode('node1'); setFromWallet('retail_modern'); setAddrType('bech32'); setNIn(1); setNOut(2); })}>
            Retail (1in/2out)
          </button>
          <button onClick={() => applyPreset(() => { setFromNode('node1'); setFromWallet('exchange_hot'); setAddrType('bech32m'); setNIn(1); setNOut(4); })}>
            Batch (1in/4out)
          </button>
          <button onClick={() => applyPreset(() => { setFromNode('node3'); setFromWallet('exchange_hot'); setAddrType('bech32'); setNIn(4); setNOut(1); })}>
            Consolidate (4in/1out)
          </button>
          <button onClick={() => applyPreset(() => { setFromNode('node1'); setFromWallet('retail_modern'); setAddrType('p2mr'); setNIn(1); setNOut(2); })}>
            Post-Quantum P2MR
          </button>
        </div>
      </div>

      {/* Visual 3-Step Builder */}
      <div className="flow-grid" style={{ marginBottom: 14 }}>
        <div className="card">
          <div className="flow-num">1</div>
          <div className="card-label" style={{ marginBottom: 8 }}>Sender Source</div>
          <div className="field" style={{ marginBottom: 8 }}>
            <label>Node</label>
            <select value={fromNode} onChange={e => { setFromNode(e.target.value); setFromWallet(WALLETS_BY_NODE[e.target.value][0]); }}>
              {NODES.map(n => <option key={n} value={n}>{n}</option>)}
            </select>
          </div>
          <div className="field">
            <label>Role Wallet</label>
            <select value={fromWallet} onChange={e => setFromWallet(e.target.value)}>
              {WALLETS_BY_NODE[fromNode].map(w => <option key={w} value={w}>{w}</option>)}
            </select>
          </div>
        </div>

        <div className="card">
          <div className="flow-num">2</div>
          <div className="card-label" style={{ marginBottom: 8 }}>Shape &amp; Script Type</div>
          <div className="field" style={{ marginBottom: 8 }}>
            <label>Output Script</label>
            <select value={addrType} onChange={e => setAddrType(e.target.value)}>
              <option value="bech32">bech32 (P2WPKH)</option>
              <option value="bech32m">bech32m (P2TR)</option>
              <option value="p2sh-segwit">p2sh-segwit</option>
              <option value="legacy">legacy (P2PKH)</option>
              <option value="p2mr">p2mr (Dilithium5)</option>
              <option value="mixed">mixed</option>
            </select>
          </div>
          <div className="grid-2" style={{ gap: 8 }}>
            <div className="field">
              <label>Inputs</label>
              <input type="number" min="1" max="10" value={nIn} onChange={e => setNIn(Number(e.target.value))} />
            </div>
            <div className="field">
              <label>Outputs</label>
              <input type="number" min="1" max="10" value={nOut} onChange={e => setNOut(Number(e.target.value))} />
            </div>
          </div>
        </div>

        <div className="card">
          <div className="flow-num">3</div>
          <div className="card-label" style={{ marginBottom: 8 }}>Recipient Target</div>
          <div className="grid-2" style={{ gap: 8, marginBottom: 8 }}>
            <div className="field">
              <label>Node</label>
              <select value={toNode} onChange={e => { setToNode(e.target.value); setToWallet(WALLETS_BY_NODE[e.target.value][0]); }}>
                {NODES.map(n => <option key={n} value={n}>{n}</option>)}
              </select>
            </div>
            <div className="field">
              <label>Wallet</label>
              <select value={toWallet} onChange={e => setToWallet(e.target.value)}>
                {WALLETS_BY_NODE[toNode].map(w => <option key={w} value={w}>{w}</option>)}
              </select>
            </div>
          </div>
          <div className="field">
            <label>Custom Address (optional)</label>
            <input placeholder="blank = fresh wallet addr" value={toAddress} onChange={e => setToAddress(e.target.value)} className="mono" />
          </div>
        </div>
      </div>

      <div className="row">
        <button onClick={() => submit(true)} disabled={busy}>{busy ? 'Building…' : 'Preview Signed Size (Dry Run)'}</button>
        <button className="primary" onClick={() => submit(false)} disabled={busy}>Sign &amp; Broadcast</button>
      </div>

      {err && <div className="error-banner">{err}</div>}

      {result && (() => {
        const outCount = Array.isArray(result.outputs)
          ? result.outputs.length
          : Object.keys(result.outputs || {}).length;
        const inKinds = [...new Set((result.inputs || []).map(i => i.kind).filter(Boolean))];
        const p2mrFallback = addrType === 'p2mr' && !inKinds.includes('p2mr');
        return (
          <div className="chart-card" style={{ marginTop: 14 }}>
            <div className="card-head" style={{ flexWrap: 'wrap' }}>
              <div className="row" style={{ margin: 0 }}>
                <span className={`badge ${result.broadcast ? 'badge-ok' : 'badge-warn'}`}>
                  {result.broadcast ? 'BROADCASTED' : 'DRY-RUN PREVIEW'}
                </span>
                <span className="mono small">{result.txid}</span>
              </div>
              <div className="row" style={{ margin: 0 }}>
                <span className="badge badge-dim">{result.inputs?.length ?? 0} in ({inKinds.join('+') || '—'}) → {outCount} out</span>
              </div>
            </div>

            {p2mrFallback && (
              <div className="error-banner" style={{ background: 'rgba(251, 191, 36, 0.12)', borderColor: 'rgba(251, 191, 36, 0.45)', color: '#fbbf24', marginBottom: 10 }}>
                <strong>Note:</strong> {fromNode}/{fromWallet} has no funded <code>p2mr</code> UTXOs yet, so this spent a <code>{inKinds[0] || 'classical'}</code> input and only sent <strong>TO</strong> a <code>p2mr</code> address (34 B output). Dilithium5 signature witness (~4.5 KB) only appears when <strong>spending FROM</strong> a funded <code>p2mr</code> UTXO.
              </div>
            )}

            <div className="kpi-grid" style={{ marginBottom: 10 }}>
              <div className="card"><div className="card-label">Wire Size</div><div className="card-value">{result.size} B</div></div>
              <div className="card"><div className="card-label">Virtual Size</div><div className="card-value">{result.vsize} vB</div></div>
              <div className="card"><div className="card-label">Block Weight</div><div className="card-value">{result.weight} WU</div></div>
              <div className="card"><div className="card-label">Miner Fee</div><div className="card-value">{result.fee_btq} BTQ</div></div>
            </div>

            <details className="disclosure">
              <summary>Inputs &amp; Outputs JSON</summary>
              <pre className="mono">{JSON.stringify({ inputs: result.inputs, outputs: result.outputs }, null, 2)}</pre>
            </details>
          </div>
        );
      })()}

      {profile && (
        <div className="card" style={{ marginTop: 14 }}>
          <div className="card-head">
            <h3 className="card-title">Calibrated Mainnet Profile Reference</h3>
            <span className="badge badge-dim mono">blocks #{profile.source?.block_height_min}–#{profile.source?.block_height_max}</span>
          </div>
          <div className="grid-2">
            <div>
              <div className="small" style={{ marginBottom: 6 }}>Address Type Mix</div>
              <StackedBar items={profile.address_weights} total={1} />
            </div>
            <div>
              <div className="small" style={{ marginBottom: 6 }}>Wallet Roles</div>
              <div className="row" style={{ margin: 0 }}>
                {Object.entries(profile.wallet_role_weights || {}).map(([k, v]) => (
                  <span key={k} className="badge badge-classical">{k}: {(v * 100).toFixed(0)}%</span>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
