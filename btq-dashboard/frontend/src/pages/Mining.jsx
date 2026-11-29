import { useEffect, useState } from 'react';
import { apiGet, apiPost } from '../api';

const NODES = ['node1', 'node2', 'node3', 'node4'];

export default function Mining() {
  const [node, setNode] = useState('node1');
  const [blocksCount, setBlocksCount] = useState(1);
  const [seed, setSeed] = useState(7);
  const [address, setAddress] = useState('');
  const [chain, setChain] = useState({ tip: null, blocks: [] });
  const [mining, setMining] = useState(false);
  const [lastMined, setLastMined] = useState(null);
  const [error, setError] = useState(null);

  const loadBlocks = async () => {
    try {
      const data = await apiGet('/api/blocks?limit=15');
      setChain(data);
    } catch (e) {
      setError(e.message);
    }
  };

  useEffect(() => { loadBlocks(); }, []);

  const mine = async () => {
    setError(null);
    setMining(true);
    try {
      const res = await apiPost('/api/testbed/mine', {
        node,
        blocks: Number(blocksCount) || 1,
        seed: Number(seed) || 7,
        address: address.trim(),
      });
      setLastMined(res);
      await loadBlocks();
    } catch (e) {
      setError(e.message);
    } finally {
      setMining(false);
    }
  };

  return (
    <div>
      <h1>Mining Control</h1>
      <p className="small">
        Generate regtest blocks on any cluster node (`generatetoaddress`) or supply a custom payout address.
      </p>

      <div className="stat-grid">
        <div className="card">
          <div className="card-label">Current Chain Tip</div>
          <div className="card-value">{chain.tip ? chain.tip.blocks : '—'}</div>
          <div className="small mono truncate">{chain.tip ? chain.tip.bestblockhash : ''}</div>
        </div>
        <div className="card">
          <div className="card-label">Difficulty</div>
          <div className="card-value">{chain.tip ? chain.tip.difficulty : '—'}</div>
          <div className="small">{chain.tip ? chain.tip.chain : ''}</div>
        </div>
      </div>

      <div className="form-grid">
        <div className="field">
          <label>Target Node / Mode</label>
          <select value={node} onChange={e => setNode(e.target.value)}>
            {NODES.map(n => <option key={n} value={n}>{n}</option>)}
            <option value="random">random (PRNG across nodes)</option>
          </select>
        </div>
        <div className="field">
          <label>Blocks to Mine</label>
          <input type="number" min={1} max={200} value={blocksCount} onChange={e => setBlocksCount(e.target.value)} />
        </div>
        <div className="field">
          <label>PRNG Seed (for random mode)</label>
          <input type="number" value={seed} onChange={e => setSeed(e.target.value)} disabled={node !== 'random'} />
        </div>
        <div className="field">
          <label>Override Payout Address (optional)</label>
          <input
            placeholder="defaults to miner wallet"
            value={address}
            onChange={e => setAddress(e.target.value)}
            className="mono"
          />
        </div>
      </div>

      <div className="row">
        <button onClick={mine} disabled={mining}>
          {mining ? 'Mining…' : `Mine ${blocksCount || 1} Block(s)`}
        </button>
        <button onClick={loadBlocks} disabled={mining}>Refresh Chain</button>
      </div>

      {error && <div className="error">{error}</div>}

      {lastMined && (
        <div className="panel">
          <h3>Mined {lastMined.count} block(s)</h3>
          <table className="table">
            <thead><tr><th>#</th><th>Miner Node</th><th>Block Hash</th></tr></thead>
            <tbody>
              {(lastMined.blocks || []).map((b, i) => (
                <tr key={i}>
                  <td>{i + 1}</td>
                  <td><span className="badge badge-ok">{b.miner}</span></td>
                  <td className="mono small">{b.hash}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <h2>Recent Blocks (node1 view)</h2>
      <div className="chain-scroll">
        {(chain.blocks || []).map((b, i) => (
          <div key={b.hash} className="chain-block">
            {i < (chain.blocks || []).length - 1 && <div className="chain-link" />}
            <div className="chain-block-height">#{b.height}</div>
            <div className="small mono truncate">{b.hash}</div>
            <div className="small">{b.nTx ?? b.tx?.length ?? '?'} txs · {b.size} B</div>
            <div className="small">{new Date(b.time * 1000).toLocaleTimeString()}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
