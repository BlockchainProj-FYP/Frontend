import { useCallback, useEffect, useState } from 'react';
import { rpc } from '../api';
import { useSelectedNode } from '../nodeStore';
import NodeRpcHeader from '../components/NodeRpcHeader';

export default function Transactions() {
  const selectedNode = useSelectedNode();
  const [wallets, setWallets] = useState([]);
  const [wallet, setWallet] = useState('');
  const [txs, setTxs] = useState([]);
  const [decoded, setDecoded] = useState(null);

  const load = useCallback(async (w, node) => {
    if (!w) return;
    setTxs((await rpc('listtransactions', ['*', 30], w, node)).reverse());
  }, []);

  useEffect(() => {
    setDecoded(null);
    setTxs([]);
    rpc('listwallets', [], null, selectedNode).then(w => {
      setWallets(w);
      setWallet(w[0] || '');
    });
  }, [selectedNode]);

  useEffect(() => { if (wallet) load(wallet, selectedNode); }, [wallet, selectedNode, load]);

  const inspect = async (txid) => {
    const tx = await rpc('gettransaction', [txid], wallet, selectedNode);
    const dec = await rpc('decoderawtransaction', [tx.hex], null, selectedNode);
    setDecoded({ tx, dec });
  };

  return (
    <div>
      <NodeRpcHeader title="Node RPC Inspector" sub={`Inspect wallet transaction history on ${selectedNode}.`} />
      <div className="row">
        <select value={wallet} onChange={e => setWallet(e.target.value)}>
          {wallets.map(w => <option key={w} value={w}>{w}</option>)}
        </select>
        <button className="primary" onClick={() => load(wallet, selectedNode)}>Refresh</button>
      </div>

      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>Category</th><th>Amount</th><th>Confs</th><th>Address</th><th>Txid</th></tr></thead>
          <tbody>
            {txs.map((t, i) => (
              <tr key={i} onClick={() => inspect(t.txid)} className="clickable">
                <td><span className="badge badge-dim">{t.category}</span></td>
                <td className="mono">{t.amount}</td>
                <td className="mono">{t.confirmations}</td>
                <td className="mono truncate">{t.address || '—'}</td>
                <td className="mono truncate">{t.txid}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {decoded && (
        <div className="card" style={{ marginTop: 14 }}>
          <div className="card-head">
            <h3 className="card-title">Decoded Transaction</h3>
            <button onClick={() => setDecoded(null)}>Close</button>
          </div>
          <div className="row" style={{ marginTop: 0 }}>
            {decoded.dec.vout.map((v, i) => (
              <span key={i} className={`badge ${v.scriptPubKey.type === 'witness_v2_p2mr' ? 'badge-pqc' : 'badge-classical'}`}>
                out #{i}: {v.value} BTQ ({v.scriptPubKey.type})
              </span>
            ))}
          </div>
          <details className="disclosure">
            <summary>Raw Decoded JSON</summary>
            <pre className="mono">{JSON.stringify(decoded, null, 2)}</pre>
          </details>
        </div>
      )}
    </div>
  );
}
