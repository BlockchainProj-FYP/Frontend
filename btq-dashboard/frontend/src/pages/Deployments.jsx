import { useCallback, useEffect, useState } from 'react';
import { rpc } from '../api';
import { useSelectedNode } from '../nodeStore';
import NodeRpcHeader from '../components/NodeRpcHeader';

export default function Deployments() {
  const selectedNode = useSelectedNode();
  const [info, setInfo] = useState(null);
  const [err, setErr] = useState(null);
  const [mockDays, setMockDays] = useState(0);

  const load = useCallback(async () => {
    try { setInfo(await rpc('getdeploymentinfo', [], null, selectedNode)); setErr(null); }
    catch {
      try {
        setInfo(await rpc('getblockchaininfo', [], null, selectedNode));
        setErr('getdeploymentinfo not available — showing getblockchaininfo instead');
      } catch (e2) { setErr(e2.message); }
    }
  }, [selectedNode]);

  useEffect(() => { load(); }, [load]);

  const advanceTime = async () => {
    const seconds = Math.floor(Date.now() / 1000) + mockDays * 86400;
    await rpc('setmocktime', [seconds], null, selectedNode);
    const wallets = await rpc('listwallets', [], null, selectedNode);
    const addr = await rpc('getnewaddress', ['', 'bech32m'], wallets[0], selectedNode);
    await rpc('generatetoaddress', [1, addr], wallets[0], selectedNode);
    load();
  };

  const resetTime = async () => { await rpc('setmocktime', [0], null, selectedNode); load(); };

  return (
    <div>
      <NodeRpcHeader title="Node RPC Inspector" sub={`Softfork deployments & mocktime controls on ${selectedNode}.`} />
      {err && <div className="error-banner">{err}</div>}
      <div className="row">
        <input type="number" value={mockDays} onChange={e => setMockDays(Number(e.target.value))} style={{ width: 90 }} />
        <span className="small">days forward</span>
        <button onClick={advanceTime}>Advance Mocktime + Mine 1</button>
        <button onClick={resetTime}>Reset Mocktime</button>
        <button className="primary" onClick={load}>Refresh</button>
      </div>
      <div className="card">
        <pre className="mono small" style={{ margin: 0 }}>{JSON.stringify(info, null, 2)}</pre>
      </div>
    </div>
  );
}
