import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { apiGet } from '../api';
import { getCached, setCached } from '../cacheStore';
import { StackedBar } from '../components/Charts';
import TxFlowTable, { shortId } from '../components/TxFlowTable';

export default function Blocks() {
  const [searchParams] = useSearchParams();
  const initialHeight = searchParams.get('height');
  const [tip, setTip] = useState(() => getCached('blocks_tip'));
  const [blocks, setBlocks] = useState(() => getCached('blocks_slim', []));
  const [walletMap, setWalletMap] = useState(() => getCached('wallet_map', {}));
  const [target, setTarget] = useState(initialHeight || '');
  const [check, setCheck] = useState(() => getCached('block_check'));
  const [selected, setSelected] = useState(null);
  const [loadingBlock, setLoadingBlock] = useState(false);
  const [err, setErr] = useState(null);
  const [checking, setChecking] = useState(false);

  const selectBlockByHeightOrHash = async (val) => {
    if (!val && val !== 0) return;
    setLoadingBlock(true);
    try {
      const s = String(val).trim();
      const url = /^\d+$/.test(s) ? `/api/blocks/height/${s}` : `/api/blocks/hash/${encodeURIComponent(s)}`;
      const blk = await apiGet(url);
      setSelected(blk);
    } catch (e) {
      setErr(e.message);
    } finally {
      setLoadingBlock(false);
    }
  };

  const runBlockCheck = async (val = '') => {
    setChecking(true);
    try {
      const q = val ? `?target=${encodeURIComponent(val)}` : '';
      const data = await apiGet(`/api/cluster/block-check${q}`, `block-check ${val || 'tip'}`);
      setCheck(setCached('block_check', data));
      setErr(null);
    } catch (e) {
      setErr(e.message);
    } finally {
      setChecking(false);
    }
  };

  const loadAll = async () => {
    try {
      const [chainData, wmap] = await Promise.all([
        apiGet('/api/blocks?limit=20&slim=1'),
        apiGet('/api/testbed/wallet-map').catch(() => ({ addresses: {} })),
      ]);
      setTip(setCached('blocks_tip', chainData.tip));
      setBlocks(setCached('blocks_slim', chainData.blocks || []));
      if (wmap?.addresses) setWalletMap(setCached('wallet_map', wmap.addresses));
      const pick = initialHeight || chainData.blocks?.[0]?.height;
      if (pick != null && !selected) {
        selectBlockByHeightOrHash(pick);
      }
    } catch (e) {
      setErr(e.message);
    }
  };

  useEffect(() => {
    loadAll();
    runBlockCheck(initialHeight || '');
  }, []);

  const handleInspect = (val) => {
    const clean = String(val || '').trim();
    selectBlockByHeightOrHash(clean || tip);
    runBlockCheck(clean);
  };

  return (
    <div>
      <div className="page-head">
        <div>
          <h1 className="page-title">Blocks &amp; 4-Node Parity</h1>
          <p className="page-sub">Click any block to inspect transactions (node, wallet, amount) and verify cross-node hash parity.</p>
        </div>
        <div className="row" style={{ margin: 0 }}>
          <input
            placeholder="Height or block hash (blank = tip)"
            value={target}
            onChange={e => setTarget(e.target.value)}
            className="mono"
            style={{ width: 250 }}
          />
          <button className="primary" onClick={() => handleInspect(target)} disabled={checking}>
            {checking ? 'Checking…' : 'Inspect & Verify'}
          </button>
          {check && (
            <span className={`badge ${check.consistent ? 'badge-ok' : 'badge-fail'}`}>
              {check.consistent ? 'PARITY PASS' : 'MISMATCH'}
            </span>
          )}
        </div>
      </div>

      {err && <div className="error-banner">{err}</div>}

      {/* Chain Strip */}
      <div className="chain-scroll" style={{ marginBottom: 14 }}>
        {blocks.map(b => (
          <div
            key={b.hash}
            className={`chain-block ${selected?.height === b.height ? 'active' : ''}`}
            onClick={() => { setTarget(String(b.height)); handleInspect(String(b.height)); }}
          >
            <div className="row" style={{ margin: '0 0 4px', justifyContent: 'space-between' }}>
              <span className="chain-block-height">#{b.height}</span>
              <span className="badge badge-dim">{b.nTx ?? 0} tx</span>
            </div>
            <div className="mono small" title={b.hash}>{shortId(b.hash, 6, 5)}</div>
            <div className="small" style={{ marginTop: 4 }}>{(b.weight || 0).toLocaleString()} WU · {b.size} B</div>
          </div>
        ))}
      </div>

      {/* Selected Block Transactions IMMEDIATELY visible below chain strip */}
      <div className="chart-card">
        <div className="card-head">
          <div className="row" style={{ margin: 0 }}>
            <h3 className="card-title">
              {selected ? `Block #${selected.height} Transactions (${selected.tx?.length ?? 0})` : 'Select a Block Above'}
            </h3>
            {selected && (
              <span className="mono small" title={selected.hash}>{shortId(selected.hash, 8, 6)}</span>
            )}
          </div>
          {loadingBlock && <span className="small">Loading transactions…</span>}
        </div>
        {selected ? (
          <TxFlowTable txs={selected.tx || []} walletMap={walletMap} />
        ) : (
          <div className="small">Click any block card above to view sender/recipient wallets and amounts.</div>
        )}
      </div>

      {check && (
        <div className="grid-2">
          <div className="card">
            <div className="card-head">
              <h3 className="card-title">4-Node Parity Check {tip != null && `(tip #${tip})`}</h3>
              <span className={`badge ${check.consistent ? 'badge-ok' : 'badge-fail'}`}>
                {check.consistent ? 'All hashes match' : 'Divergence'}
              </span>
            </div>
            <div className="table-wrap">
              <table className="table" style={{ fontSize: 12 }}>
                <thead><tr><th>Node</th><th>Height</th><th>Block Hash</th><th>nTx</th><th>Weight</th></tr></thead>
                <tbody>
                  {Object.entries(check.nodes || {}).map(([n, info]) => (
                    <tr key={n}>
                      <td className="mono"><strong>{n}</strong></td>
                      <td className="mono">{info.height ?? '—'}</td>
                      <td className="mono small" title={info.hash}>{info.error || shortId(info.hash, 6, 5)}</td>
                      <td className="mono">{info.nTx ?? '—'}</td>
                      <td className="mono">{info.weight ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card">
            <div className="card-head">
              <h3 className="card-title">Script Output Mix &amp; ZMQ Arrivals</h3>
            </div>
            {Object.keys(check.script_counts || {}).length > 0 ? (
              <div style={{ marginBottom: 14 }}>
                <StackedBar items={check.script_counts} />
              </div>
            ) : (
              <div className="small" style={{ marginBottom: 12 }}>No output scripts returned.</div>
            )}

            {check.telemetry?.length > 0 ? (
              <div className="table-wrap">
                <table className="table" style={{ fontSize: 12 }}>
                  <thead><tr><th>Run ID</th><th>Node</th><th>ZMQ Seq</th><th>Gap</th></tr></thead>
                  <tbody>
                    {check.telemetry.map((t, i) => (
                      <tr key={i}>
                        <td className="mono">{t.run_id}</td>
                        <td className="mono">{t.node_id}</td>
                        <td className="mono">{t.seq}</td>
                        <td><span className={`badge ${t.gap ? 'badge-fail' : 'badge-ok'}`}>{t.gap}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="small">No recorded telemetry arrival rows match this block hash.</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
