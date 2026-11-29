import { useEffect, useState } from 'react';
import { rpc } from '../api';
import { useSelectedNode } from '../nodeStore';
import NodeRpcHeader from '../components/NodeRpcHeader';

const TYPES = ['legacy', 'p2sh-segwit', 'bech32', 'bech32m', 'p2mr'];
const STORAGE_KEY = 'btq_generated_addresses';

export default function Addresses() {
  const selectedNode = useSelectedNode();
  const [wallets, setWallets] = useState([]);
  const [wallet, setWallet] = useState('');
  const [addrs, setAddrs] = useState(() => JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}'));
  const [detail, setDetail] = useState(null);

  useEffect(() => {
    setDetail(null);
    rpc('listwallets', [], null, selectedNode).then(w => {
      setWallets(w);
      setWallet(w[0] || '');
    });
  }, [selectedNode]);

  const addrKey = `${selectedNode}:${wallet}`;
  const persist = (next) => { setAddrs(next); localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); };

  const generate = async (type) => {
    if (!wallet) return;
    const addr = await rpc('getnewaddress', ['', type], wallet, selectedNode);
    persist({ ...addrs, [addrKey]: [...(addrs[addrKey] || []), { addr, type }] });
  };

  const inspect = async (addr) => setDetail(await rpc('getaddressinfo', [addr], wallet, selectedNode));
  const copy = (addr) => navigator.clipboard.writeText(addr);
  const list = addrs[addrKey] || (selectedNode === 'node1' ? addrs[wallet] : null) || [];

  return (
    <div>
      <NodeRpcHeader title="Node RPC Inspector" sub={`Generate and inspect wallet addresses on ${selectedNode}.`} />
      <div className="row">
        <select value={wallet} onChange={e => setWallet(e.target.value)}>
          {wallets.map(w => <option key={w} value={w}>{w}</option>)}
        </select>
        {TYPES.map(t => (
          <button key={t} className={t === 'p2mr' ? 'primary' : ''} onClick={() => generate(t)}>+ {t}</button>
        ))}
      </div>

      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>Type</th><th>Address</th><th>Actions</th></tr></thead>
          <tbody>
            {list.length === 0 && <tr><td colSpan={3} className="small">No addresses generated in this browser session yet.</td></tr>}
            {list.map((a, i) => (
              <tr key={i}>
                <td><span className={`badge ${a.type === 'p2mr' ? 'badge-pqc' : 'badge-classical'}`}>{a.type}</span></td>
                <td className="mono">{a.addr}</td>
                <td>
                  <button onClick={() => copy(a.addr)}>Copy</button>{' '}
                  <button onClick={() => inspect(a.addr)}>Info</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {detail && (
        <div className="card" style={{ marginTop: 14 }}>
          <div className="card-head">
            <h3 className="card-title">Address Info</h3>
            <button onClick={() => setDetail(null)}>Close</button>
          </div>
          <pre className="mono small" style={{ margin: 0 }}>{JSON.stringify(detail, null, 2)}</pre>
        </div>
      )}
    </div>
  );
}
