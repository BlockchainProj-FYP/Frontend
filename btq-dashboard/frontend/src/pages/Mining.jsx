import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiGet, apiPost } from '../api';
import { getCached, setCached } from '../cacheStore';
import TxFlowTable, { shortId } from '../components/TxFlowTable';

const NODES = ['node1', 'node2', 'node3', 'node4', 'node5', 'node6'];

export default function Mining() {
  const [node, setNode] = useState('node1');
  const [blocksCount, setBlocksCount] = useState(1);
  const [seed, setSeed] = useState(7);
  const [address, setAddress] = useState('');
  const [chain, setChain] = useState(() => getCached('mining_chain', { tip: null, blocks: [] }));
  const [walletMap, setWalletMap] = useState(() => getCached('wallet_map', {}));
  const [selectedBlk, setSelectedBlk] = useState(null);
  const [loadingBlk, setLoadingBlk] = useState(false);
  const [loading, setLoading] = useState(false);
  const [mining, setMining] = useState(false);
  const [lastMined, setLastMined] = useState(null);
  const [error, setError] = useState(null);

  const loadBlocks = async () => {
    setLoading(true);
    try {
      const [data, wmap] = await Promise.all([
        apiGet('/api/blocks?limit=15&slim=1'),
        apiGet('/api/testbed/wallet-map').catch(() => ({ addresses: {} })),
      ]);
      setChain(setCached('mining_chain', data));
      if (wmap?.addresses) setWalletMap(setCached('wallet_map', wmap.addresses));
      setError(null);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadBlocks(); }, []);

  const openBlock = async (val) => {
    setLoadingBlk(true);
    try {
      const url = typeof val === 'number' || /^\d+$/.test(String(val))
        ? `/api/blocks/height/${val}`
        : `/api/blocks/hash/${encodeURIComponent(val)}`;
      setSelectedBlk(await apiGet(url));
    } catch (e) {
      setError(e.message);
    } finally {
      setLoadingBlk(false);
    }
  };

  const mine = async () => {
    setError(null);
    setMining(true);
    try {
      const res = await apiPost('/api/testbed/mine', {
        node,
        blocks: Number(blocksCount) || 1,
        seed: Number(seed) || 7,
        address: address.trim(),
      }, `mine ${blocksCount} blk(s) on ${node}`);
      setLastMined(res);
      await loadBlocks();
      if (res.blocks?.[0]?.hash) {
        openBlock(res.blocks[0].hash);
      }
    } catch (e) {
      setError(e.message);
    } finally {
      setMining(false);
    }
  };

  const head = chain.blocks?.[0];
  const tipHeight = head?.height ?? (typeof chain.tip === 'number' && chain.tip >= 0 ? chain.tip : '—');

  return (
    <div>
      <div className="page-head">
        <div>
          <h1 className="page-title">Mining Control</h1>
          <p className="page-sub">Generate regtest blocks from any node or click any recent block to inspect its transactions.</p>
        </div>
        <button onClick={loadBlocks} disabled={mining || loading}>
          {loading ? 'Refreshing…' : 'Refresh Chain'}
        </button>
      </div>

      <div className="kpi-grid">
        <div className="card">
          <div className="card-label">Chain Height</div>
          <div className="card-value mono">#{tipHeight}</div>
          <div className="card-meta mono" title={head?.hash}>{head ? shortId(head.hash, 8, 6) : 'Loading tip…'}</div>
        </div>
        <div className="card">
          <div className="card-label">Latest Block</div>
          <div className="card-value">{head ? `${head.nTx ?? 0} txs · ${head.size ?? 0} B` : '—'}</div>
          <div className="card-meta mono">regtest · diff {head?.difficulty ?? '—'}</div>
        </div>
      </div>

      <div className="chart-card">
        <div className="card-head">
          <h3 className="card-title">Miner Node Selection</h3>
          <div className="tabs">
            {[...NODES, 'all'].map(n => (
              <button key={n} className={`tab ${node === n ? 'active' : ''}`} onClick={() => setNode(n)}>
                {n === 'all' ? 'Random PRNG' : n}
              </button>
            ))}
          </div>
        </div>

        <div className="form-grid" style={{ border: 'none', padding: 0, marginBottom: 12 }}>
          <div className="field">
            <label>Blocks to Mine</label>
            <input type="number" min={1} max={100} value={blocksCount} onChange={e => setBlocksCount(e.target.value)} />
          </div>
          <div className="field">
            <label>PRNG Seed (Random mode)</label>
            <input type="number" value={seed} onChange={e => setSeed(e.target.value)} disabled={node !== 'all'} />
          </div>
          <div className="field">
            <label>Override Address (optional)</label>
            <input placeholder="defaults to miner wallet" value={address} onChange={e => setAddress(e.target.value)} className="mono" />
          </div>
        </div>

        <div className="row" style={{ margin: 0 }}>
          <button className="primary" onClick={mine} disabled={mining}>
            {mining ? `Mining ${blocksCount || 1} block(s)…` : `Mine ${blocksCount || 1} Block(s) on ${node}`}
          </button>
          {[1, 5, 10].map(n => (
            <button key={n} onClick={() => setBlocksCount(n)} disabled={mining}>+{n}</button>
          ))}
        </div>
      </div>

      {error && <div className="error-banner">{error}</div>}

      {lastMined && (
        <div className="card" style={{ marginBottom: 16 }}>
          <div className="card-head">
            <h3 className="card-title">Mined {lastMined.count} Block(s)</h3>
          </div>
          <div className="table-wrap">
            <table className="table" style={{ fontSize: 12 }}>
              <thead><tr><th>#</th><th>Miner</th><th>Block Hash (click to inspect)</th></tr></thead>
              <tbody>
                {(lastMined.blocks || []).map((b, i) => (
                  <tr key={i} className="clickable" onClick={() => openBlock(b.hash)}>
                    <td className="mono">{i + 1}</td>
                    <td><span className="badge badge-ok">{b.miner}</span></td>
                    <td className="mono small" title={b.hash}>{shortId(b.hash, 10, 8)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="card-head"><h3 className="card-title">Recent Blocks (Click to View Txs)</h3></div>
      <div className="chain-scroll" style={{ marginBottom: 16 }}>
        {(chain.blocks || []).map(b => (
          <div
            key={b.hash}
            className={`chain-block ${selectedBlk?.hash === b.hash ? 'active' : ''}`}
            onClick={() => openBlock(b.height)}
          >
            <div className="row" style={{ margin: '0 0 4px', justifyContent: 'space-between' }}>
              <span className="chain-block-height">#{b.height}</span>
              <span className="badge badge-dim">{b.nTx ?? 0} tx</span>
            </div>
            <div className="small mono" title={b.hash}>{shortId(b.hash, 6, 5)}</div>
            <div className="small" style={{ marginTop: 4 }}>{b.size} B · {new Date(b.time * 1000).toLocaleTimeString()}</div>
          </div>
        ))}
      </div>

      {(selectedBlk || loadingBlk) && (
        <div className="chart-card">
          <div className="card-head">
            <div className="row" style={{ margin: 0 }}>
              <h3 className="card-title">
                {selectedBlk ? `Block #${selectedBlk.height} Transactions (${selectedBlk.tx?.length ?? 0})` : 'Loading block…'}
              </h3>
              {selectedBlk && <span className="mono small" title={selectedBlk.hash}>{shortId(selectedBlk.hash, 8, 6)}</span>}
            </div>
            <div className="row" style={{ margin: 0 }}>
              {selectedBlk && (
                <Link to={`/blocks?height=${selectedBlk.height}`}><button>Parity Check →</button></Link>
              )}
              <button onClick={() => setSelectedBlk(null)}>Close</button>
            </div>
          </div>
          {selectedBlk && <TxFlowTable txs={selectedBlk.tx || []} walletMap={walletMap} />}
        </div>
      )}
    </div>
  );
}
