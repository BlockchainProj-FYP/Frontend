import { useEffect, useState } from 'react';
import { rpc } from '../api';
import { useSelectedNode } from '../nodeStore';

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
      <h1>Addresses <span className="badge badge-classical">{selectedNode}</span></h1>
      <div className="row">
        <select value={wallet} onChange={e => setWallet(e.target.value)}>
          {wallets.map(w => <option key={w} value={w}>{w}</option>)}
        </select>
        {TYPES.map(t => <button key={t} onClick={() => generate(t)}>+ {t}</button>)}
      </div>
      <table className="table">
        <thead><tr><th>type</th><th>address</th><th></th></tr></thead>
        <tbody>
          {list.map((a, i) => (
            <tr key={i} className={a.type === 'p2mr' ? 'row-pqc' : ''}>
              <td><span className={`badge ${a.type === 'p2mr' ? 'badge-pqc' : 'badge-classical'}`}>{a.type}</span></td>
              <td className="mono">{a.addr}</td>
              <td><button onClick={() => copy(a.addr)}>copy</button> <button onClick={() => inspect(a.addr)}>info</button></td>
            </tr>
          ))}
        </tbody>
      </table>
      {detail && (
        <div className="panel">
          <h3>Address info</h3>
          <pre className="mono">{JSON.stringify(detail, null, 2)}</pre>
          <button onClick={() => setDetail(null)}>close</button>
        </div>
      )}
    </div>
  );
}