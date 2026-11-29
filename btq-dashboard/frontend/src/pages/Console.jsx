import { useState } from 'react';
import { rpc } from '../api';
import { useSelectedNode } from '../nodeStore';
import NodeRpcHeader from '../components/NodeRpcHeader';

export default function Console() {
  const selectedNode = useSelectedNode();
  const [method, setMethod] = useState('getblockchaininfo');
  const [paramsText, setParamsText] = useState('[]');
  const [wallet, setWallet] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  const run = async () => {
    setError(null); setResult(null);
    let params;
    try { params = JSON.parse(paramsText); } catch { setError('params must be valid JSON array, e.g. [] or ["addr", 1.0]'); return; }
    try { setResult(await rpc(method, params, wallet || null, selectedNode)); }
    catch (e) { setError(e.message); }
  };

  return (
    <div>
      <NodeRpcHeader title="Node RPC Inspector" sub={`Execute raw btq-cli JSON-RPC commands on ${selectedNode}.`} />
      <div className="form-grid">
        <div className="field">
          <label>RPC Method</label>
          <input placeholder="getblockchaininfo" value={method} onChange={e => setMethod(e.target.value)} className="mono" />
        </div>
        <div className="field">
          <label>Wallet (optional)</label>
          <input placeholder="e.g. retail_modern" value={wallet} onChange={e => setWallet(e.target.value)} className="mono" />
        </div>
        <div className="field">
          <label>JSON Parameters Array</label>
          <input value={paramsText} onChange={e => setParamsText(e.target.value)} className="mono" />
        </div>
        <div className="field" style={{ display: 'flex', alignItems: 'flex-end' }}>
          <button className="primary" onClick={run}>Execute RPC</button>
        </div>
      </div>

      {error && <div className="error-banner">{error}</div>}
      {result !== null && (
        <div className="card">
          <pre className="mono small" style={{ margin: 0, overflow: 'auto' }}>{JSON.stringify(result, null, 2)}</pre>
        </div>
      )}
    </div>
  );
}
