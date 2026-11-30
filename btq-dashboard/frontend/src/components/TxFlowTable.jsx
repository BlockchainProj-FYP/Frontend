import { useState } from 'react';

export function shortId(val, head = 6, tail = 5) {
  if (!val || typeof val !== 'string') return '—';
  if (val.length <= head + tail + 3) return val;
  return `${val.slice(0, head)}…${val.slice(-tail)}`;
}

function OwnerPill({ owner }) {
  if (!owner) return <span className="badge badge-dim">external</span>;
  return (
    <span className="badge badge-classical mono" style={{ fontSize: 10 }}>
      {owner.node}/{owner.wallet}
    </span>
  );
}

function summarizeFlow(tx, walletMap = {}) {
  const isCoinbase = Boolean(tx.vin?.[0]?.coinbase);
  const inputs = (tx.vin || []).map((v, i) => {
    const addr = v.prevout?.scriptPubKey?.address || null;
    const value = v.prevout?.value ?? null;
    const owner = addr ? walletMap[addr] : null;
    return { idx: i, addr, value, owner, coinbase: Boolean(v.coinbase) };
  });

  const outputs = (tx.vout || []).map((v, i) => {
    const addr = v.scriptPubKey?.address || v.scriptPubKey?.addresses?.[0] || null;
    const type = v.scriptPubKey?.type || 'unknown';
    const owner = addr ? walletMap[addr] : null;
    return { idx: i, addr, value: v.value ?? 0, type, owner };
  }).filter(o => o.type !== 'nulldata');

  const senderKeys = new Set(inputs.map(i => (i.owner ? `${i.owner.node}/${i.owner.wallet}` : i.addr)).filter(Boolean));
  const primaryOuts = outputs.filter(o => {
    if (isCoinbase) return true;
    const k = o.owner ? `${o.owner.node}/${o.owner.wallet}` : o.addr;
    return !senderKeys.has(k);
  });
  const displayOuts = primaryOuts.length > 0 ? primaryOuts : outputs;
  const totalOut = displayOuts.reduce((s, o) => s + (Number(o.value) || 0), 0);
  const totalIn = inputs.reduce((s, i) => s + (Number(i.value) || 0), 0);
  const allOutVal = outputs.reduce((s, o) => s + (Number(o.value) || 0), 0);
  const fee = !isCoinbase && totalIn > 0 ? Math.max(0, totalIn - allOutVal) : null;

  const fromOwner = inputs.find(i => i.owner)?.owner || null;
  const fromAddr = inputs.find(i => i.addr)?.addr || null;
  const toOwner = displayOuts.find(o => o.owner)?.owner || null;
  const toAddr = displayOuts.find(o => o.addr)?.addr || null;
  const scriptTypes = [...new Set(outputs.map(o => o.type))];

  return { isCoinbase, inputs, outputs, displayOuts, totalOut, fee, fromOwner, fromAddr, toOwner, toAddr, scriptTypes };
}

export default function TxFlowTable({ txs = [], walletMap = {} }) {
  const [openTxid, setOpenTxid] = useState(null);

  if (!txs.length) {
    return <div className="small">No transactions in this block.</div>;
  }

  const openTx = txs.find(t => t.txid === openTxid) || null;
  const openFlow = openTx ? summarizeFlow(openTx, walletMap) : null;

  return (
    <div>
      <div className="table-wrap">
        <table className="table" style={{ fontSize: 11.5 }}>
          <thead>
            <tr>
              <th>TxID</th>
              <th>From (Node / Wallet · Addr)</th>
              <th>To (Node / Wallet · Addr)</th>
              <th>Amount</th>
              <th>Type</th>
              <th style={{ textAlign: 'right' }}>Size</th>
            </tr>
          </thead>
          <tbody>
            {txs.map(tx => {
              const f = summarizeFlow(tx, walletMap);
              const isOpen = openTxid === tx.txid;
              return (
                <tr
                  key={tx.txid}
                  className={`clickable ${isOpen ? 'selected' : ''}`}
                  onClick={() => setOpenTxid(isOpen ? null : tx.txid)}
                >
                  <td className="mono" title={tx.txid}>{shortId(tx.txid, 6, 5)}</td>
                  <td>
                    {f.isCoinbase ? (
                      <span className="badge badge-ok" style={{ fontSize: 10 }}>Coinbase Reward</span>
                    ) : (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
                        <OwnerPill owner={f.fromOwner} />
                        <span className="mono small" title={f.fromAddr || ''}>{shortId(f.fromAddr, 6, 4)}</span>
                        {f.inputs.length > 1 && <span className="small">({f.inputs.length} in)</span>}
                      </div>
                    )}
                  </td>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
                      <OwnerPill owner={f.toOwner} />
                      <span className="mono small" title={f.toAddr || ''}>{shortId(f.toAddr, 6, 4)}</span>
                      {f.displayOuts.length > 1 && <span className="small">(+{f.displayOuts.length - 1})</span>}
                    </div>
                  </td>
                  <td className="mono" style={{ whiteSpace: 'nowrap' }}>
                    <strong>{f.totalOut.toFixed(4)}</strong> <span className="small">BTQ</span>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                      {f.scriptTypes.map(tp => (
                        <span
                          key={tp}
                          className={`badge ${tp.includes('p2mr') ? 'badge-pqc' : 'badge-dim'}`}
                          style={{ fontSize: 10 }}
                        >
                          {tp.replace('witness_v0_', '').replace('witness_v1_', '').replace('witness_v2_', '')}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="mono" style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                    {tx.size != null ? `${tx.size} B` : '—'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {openTx && openFlow && (
        <div className="card" style={{ marginTop: 10, background: 'var(--surface-2)', fontSize: 12 }}>
          <div className="card-head" style={{ marginBottom: 8 }}>
            <div className="row" style={{ margin: 0 }}>
              <strong className="mono" title={openTx.txid}>Tx {shortId(openTx.txid, 8, 6)}</strong>
              <button style={{ padding: '2px 8px', fontSize: 11 }} onClick={() => navigator.clipboard.writeText(openTx.txid)}>
                Copy TxID
              </button>
              <span className="badge badge-dim mono">{openTx.size} B · {openTx.weight} WU</span>
              {openFlow.fee !== null && (
                <span className="badge badge-warn mono">fee {openFlow.fee.toFixed(6)} BTQ</span>
              )}
            </div>
            <button style={{ padding: '3px 9px' }} onClick={() => setOpenTxid(null)}>Close</button>
          </div>

          <div className="grid-2" style={{ gap: 10 }}>
            <div style={{ background: 'var(--surface)', padding: 10, borderRadius: 8, border: '1px solid var(--border)' }}>
              <div className="card-label" style={{ marginBottom: 6 }}>Inputs ({openFlow.inputs.length})</div>
              {openFlow.inputs.map(inp => (
                <div key={inp.idx} className="row" style={{ margin: '4px 0', justifyContent: 'space-between' }}>
                  {inp.coinbase ? (
                    <span className="badge badge-ok">Newly Minted Coins</span>
                  ) : (
                    <>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                        <OwnerPill owner={inp.owner} />
                        <span className="mono small" title={inp.addr || ''}>{shortId(inp.addr, 7, 5)}</span>
                      </div>
                      <span className="mono small">{inp.value != null ? `${Number(inp.value).toFixed(4)} BTQ` : '—'}</span>
                    </>
                  )}
                </div>
              ))}
            </div>

            <div style={{ background: 'var(--surface)', padding: 10, borderRadius: 8, border: '1px solid var(--border)' }}>
              <div className="card-label" style={{ marginBottom: 6 }}>Outputs ({openFlow.outputs.length})</div>
              {openFlow.outputs.map(out => (
                <div key={out.idx} className="row" style={{ margin: '4px 0', justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                    <OwnerPill owner={out.owner} />
                    <span className="mono small" title={out.addr || ''}>{shortId(out.addr, 7, 5)}</span>
                    {out.addr && (
                      <button
                        style={{ padding: '1px 5px', fontSize: 10 }}
                        onClick={() => navigator.clipboard.writeText(out.addr)}
                      >
                        cp
                      </button>
                    )}
                  </div>
                  <span className="mono">
                    <strong>{Number(out.value).toFixed(4)}</strong> <span className="small">BTQ</span>
                  </span>
                </div>
              ))}
            </div>
          </div>

          <details className="disclosure" style={{ marginTop: 10 }}>
            <summary>Raw Transaction JSON</summary>
            <pre className="mono">{JSON.stringify(openTx, null, 2)}</pre>
          </details>
        </div>
      )}
    </div>
  );
}
