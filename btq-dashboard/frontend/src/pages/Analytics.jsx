import { useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { apiGet } from '../api';
import { getCached, setCached } from '../cacheStore';
import {
  BlockTimelineSvg,
  CrossRunBarSvg,
  LatencyRangeSvg,
  MoneyFlowSvg,
  SERIES_COLORS,
  SkewVectorSvg,
  StackedBar,
  TimeSeriesSvgPanel,
} from '../components/Charts';
import TxFlowTable, { shortId } from '../components/TxFlowTable';

function fmtMs(v) {
  return v === null || v === undefined ? '—' : `${Number(v).toFixed(2)} ms`;
}

export default function Analytics() {
  const [searchParams] = useSearchParams();
  const [runs, setRuns] = useState(() => getCached('runs', []));
  const [seriesFilter, setSeriesFilter] = useState('ALL');
  const [chartMetric, setChartMetric] = useState('wan_p50');
  const [selectedRunId, setSelectedRunId] = useState(() => searchParams.get('run') || getCached('runs', [])[0]?.run_id || '');
  const [compareRunId, setCompareRunId] = useState('');
  const [subTab, setSubTab] = useState('dist');
  const [reportA, setReportA] = useState(null);
  const [reportB, setReportB] = useState(null);
  const [pairFwd, setPairFwd] = useState('E0_v2_s7_fwd');
  const [pairRev, setPairRev] = useState('E0_v2_s7_rev');
  const [pairResult, setPairResult] = useState(null);
  const [replayData, setReplayData] = useState(null);
  const [replayLoading, setReplayLoading] = useState(false);
  const [tsData, setTsData] = useState(null);
  const [tsLoading, setTsLoading] = useState(false);
  const [walletMap, setWalletMap] = useState(null);
  const [selectedBlockId, setSelectedBlockId] = useState('');
  const [blockDetail, setBlockDetail] = useState(null);
  const [blockLoading, setBlockLoading] = useState(false);
  const [error, setError] = useState(null);

  const loadRuns = async () => {
    setError(null);
    try {
      const res = await apiGet('/api/experiments/runs');
      const list = res.runs || [];
      setRuns(setCached('runs', list));
      if (!selectedRunId && list[0]) {
        setSelectedRunId(list[0].run_id);
      }
    } catch (e) {
      setError(e.message);
    }
  };

  useEffect(() => { loadRuns(); }, []);

  useEffect(() => {
    if (!selectedRunId) { setReportA(null); return; }
    apiGet(`/api/experiments/runs/${encodeURIComponent(selectedRunId)}`)
      .then(setReportA)
      .catch(e => setError(e.message));
  }, [selectedRunId]);

  useEffect(() => {
    if (!compareRunId) { setReportB(null); return; }
    apiGet(`/api/experiments/runs/${encodeURIComponent(compareRunId)}`)
      .then(setReportB)
      .catch(e => setError(e.message));
  }, [compareRunId]);

  useEffect(() => {
    if (pairFwd && pairRev) {
      apiGet(`/api/experiments/pair?fwd=${encodeURIComponent(pairFwd)}&rev=${encodeURIComponent(pairRev)}`)
        .then(setPairResult)
        .catch(() => {});
    }
  }, [pairFwd, pairRev]);

  useEffect(() => {
    setReplayData(null);
    setTsData(null);
    setSelectedBlockId('');
    setBlockDetail(null);
  }, [selectedRunId]);

  useEffect(() => {
    if (subTab !== 'timeseries' || !selectedRunId) return;
    if (!tsData || tsData.run_id !== selectedRunId) {
      setTsLoading(true);
      apiGet(`/api/experiments/runs/${encodeURIComponent(selectedRunId)}/timeseries`)
        .then(setTsData)
        .catch(e => setError(e.message))
        .finally(() => setTsLoading(false));
    }
  }, [subTab, selectedRunId]);

  useEffect(() => {
    if (subTab !== 'replay' || !selectedRunId) return;
    if (!walletMap) {
      apiGet('/api/testbed/wallet-map')
        .then(res => setWalletMap(res.addresses || {}))
        .catch(() => {});
    }
    if (!replayData || replayData.run_id !== selectedRunId) {
      setReplayLoading(true);
      apiGet(`/api/experiments/runs/${encodeURIComponent(selectedRunId)}/replay`)
        .then(data => {
          setReplayData(data);
          const firstWithTxs = (data.blocks || []).find(b => (b.tx_count || 0) > 1) || (data.blocks || [])[0];
          if (firstWithTxs) setSelectedBlockId(firstWithTxs.block_id);
        })
        .catch(e => setError(e.message))
        .finally(() => setReplayLoading(false));
    }
  }, [subTab, selectedRunId]);

  useEffect(() => {
    if (subTab !== 'replay' || !selectedBlockId) return;
    setBlockLoading(true);
    apiGet(`/api/blocks/hash/${encodeURIComponent(selectedBlockId)}`)
      .then(setBlockDetail)
      .catch(e => setError(e.message))
      .finally(() => setBlockLoading(false));
  }, [subTab, selectedBlockId]);

  const filteredRuns = runs.filter(r => seriesFilter === 'ALL' || r.series === seriesFilter);
  const txSummaryA = reportA?.tx_propagation?.summary;

  const rangeRows = reportA
    ? [
        { label: 'LAN Propagation', stats: reportA.lan, color: '#38bdf8' },
        { label: 'WAN Propagation', stats: reportA.wan, color: '#fbbf24' },
        { label: 'Network-Wide', stats: reportA.network_wide, color: '#60a5fa' },
        { label: 'Tx (hashtx)', stats: txSummaryA, color: '#a78bfa' },
        ...Object.entries(reportA.per_node || {}).map(([n, st]) => ({
          label: `Node · ${n}`,
          stats: st,
          color: n === 'node1' || n === 'node2' ? '#34d399' : '#fb923c',
        })),
      ]
    : [];

  return (
    <div>
      <div className="page-head">
        <div>
          <h1 className="page-title">Past Telemetry Explorer</h1>
          <p className="page-sub">Visual comparison across all historical experiment runs stored in SQLite.</p>
        </div>
        <div className="row" style={{ margin: 0 }}>
          <button onClick={loadRuns}>Refresh Runs</button>
          <Link to="/tests"><button className="primary">+ New Run</button></Link>
        </div>
      </div>

      {error && <div className="error-banner">{error}</div>}

      {/* Hero Multi-Run Explorer Chart */}
      <div className="chart-card">
        <div className="card-head" style={{ flexWrap: 'wrap' }}>
          <div className="tabs">
            {['ALL', 'E0', 'E1', 'E2', 'other'].map(s => (
              <button key={s} className={`tab ${seriesFilter === s ? 'active' : ''}`} onClick={() => setSeriesFilter(s)}>
                {s === 'ALL' ? `All (${runs.length})` : `${s} (${runs.filter(r => r.series === s).length})`}
              </button>
            ))}
          </div>
          <div className="row" style={{ margin: 0 }}>
            <span className="small">Chart metric:</span>
            <select value={chartMetric} onChange={e => setChartMetric(e.target.value)}>
              <option value="wan_p50">WAN Block p50 (ms)</option>
              <option value="wan_p95">WAN Block p95 (ms)</option>
              <option value="lan_p50">LAN Block p50 (ms)</option>
              <option value="tx_p50">Tx (hashtx) p50 (ms)</option>
              <option value="weight">Avg Block Weight (WU)</option>
            </select>
          </div>
        </div>

        <CrossRunBarSvg
          runs={filteredRuns}
          metric={chartMetric}
          selectedRunId={selectedRunId}
          onSelect={id => setSelectedRunId(id)}
        />

        <div className="row" style={{ margin: '6px 0 0', gap: 14 }}>
          {Object.entries(SERIES_COLORS).map(([s, col]) => (
            <span key={s} className="small" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <span style={{ width: 9, height: 9, borderRadius: 2, background: col, display: 'inline-block' }} />
              {s}
            </span>
          ))}
        </div>
      </div>

      {/* Selected Run Spotlight */}
      {reportA && (
        <>
          <div className="page-head" style={{ marginTop: 22, marginBottom: 12 }}>
            <div className="row" style={{ margin: 0 }}>
              <h2 style={{ margin: 0, fontSize: 18 }}>Run Spotlight: <span className="mono">{reportA.run_id}</span></h2>
              <span className="badge badge-classical">{reportA.series}</span>
              <span className="badge badge-dim mono">anchor: {reportA.anchor}</span>
            </div>
            <div className="tabs">
              <button className={`tab ${subTab === 'dist' ? 'active' : ''}`} onClick={() => setSubTab('dist')}>Latency Ranges</button>
              <button className={`tab ${subTab === 'timeseries' ? 'active' : ''}`} onClick={() => setSubTab('timeseries')}>Time Series</button>
              <button className={`tab ${subTab === 'timeline' ? 'active' : ''}`} onClick={() => setSubTab('timeline')}>Per-Block Timeline</button>
              <button className={`tab ${subTab === 'replay' ? 'active' : ''}`} onClick={() => setSubTab('replay')}>Run Visualizer</button>
              <button className={`tab ${subTab === 'compare' ? 'active' : ''}`} onClick={() => setSubTab('compare')}>Compare Runs</button>
              <button className={`tab ${subTab === 'skew' ? 'active' : ''}`} onClick={() => setSubTab('skew')}>Paired Skew Cancel</button>
              <button className={`tab ${subTab === 'allruns' ? 'active' : ''}`} onClick={() => setSubTab('allruns')}>All Runs Table</button>
            </div>
          </div>

          <div className="kpi-grid">
            <div className="card">
              <div className="card-label">WAN p50 / p95</div>
              <div className="card-value">{fmtMs(reportA.wan?.p50_ms)}</div>
              <div className="card-meta">p95 {fmtMs(reportA.wan?.p95_ms)} · n={reportA.wan?.n ?? 0}</div>
            </div>
            <div className="card">
              <div className="card-label">LAN p50</div>
              <div className="card-value">{fmtMs(reportA.lan?.p50_ms)}</div>
              <div className="card-meta">p95 {fmtMs(reportA.lan?.p95_ms)} · n={reportA.lan?.n ?? 0}</div>
            </div>
            <div className="card">
              <div className="card-label">Tx (hashtx) p50</div>
              <div className="card-value" style={{ color: 'var(--purple)' }}>{fmtMs(txSummaryA?.p50_ms)}</div>
              <div className="card-meta">{reportA.tx_propagation ? `${reportA.tx_propagation.unique_txs} unique txs` : 'no tx telemetry'}</div>
            </div>
            <div className="card">
              <div className="card-label">Avg Block Weight</div>
              <div className="card-value">{reportA.block_stats ? `${Math.round(reportA.block_stats.avg_weight).toLocaleString()} WU` : '—'}</div>
              <div className="card-meta">
                {reportA.block_stats ? `${reportA.block_stats.avg_tx} tx/blk · ${reportA.block_stats.avg_size} B` : `${reportA.blocks?.length ?? 0} blocks`}
              </div>
            </div>
            <div className="card">
              <div className="card-label">ZMQ &amp; Forks</div>
              <div className="card-value" style={{ color: reportA.block_gaps === 0 ? 'var(--green)' : 'var(--red)' }}>
                {reportA.forks ? `${reportA.forks.accepted}/${reportA.forks.mined_total} Acc` : (reportA.block_gaps === 0 ? '0 Gaps' : `${reportA.block_gaps} Gaps`)}
              </div>
              <div className="card-meta">
                {reportA.forks
                  ? `${reportA.forks.unaccepted} unaccepted (${reportA.forks.stale_rate_pct}% stale) · ${reportA.block_gaps} gaps`
                  : `${reportA.total_block_events} events`}
              </div>
            </div>
          </div>

          {subTab === 'dist' && (
            <div className="chart-card">
              <div className="card-head">
                <h3 className="card-title">Percentile Distribution (`min` ─ `[p50 ● ━━ p95]` ─ `max`)</h3>
                <span className="small">ms relative to mining origin</span>
              </div>
              <LatencyRangeSvg rows={rangeRows} />
              <details className="disclosure">
                <summary>Numeric Breakdown Table</summary>
                <div className="table-wrap" style={{ border: 'none', borderRadius: 0 }}>
                  <table className="table">
                    <thead><tr><th>Scope</th><th>n</th><th>mean</th><th>min</th><th>p50</th><th>p90</th><th>p95</th><th>max</th></tr></thead>
                    <tbody>
                      {rangeRows.filter(r => r.stats).map(r => (
                        <tr key={r.label}>
                          <td><strong>{r.label}</strong></td>
                          <td className="mono">{r.stats.n}</td>
                          <td className="mono">{fmtMs(r.stats.mean_ms)}</td>
                          <td className="mono">{fmtMs(r.stats.min_ms)}</td>
                          <td className="mono">{fmtMs(r.stats.p50_ms)}</td>
                          <td className="mono">{fmtMs(r.stats.p90_ms)}</td>
                          <td className="mono">{fmtMs(r.stats.p95_ms)}</td>
                          <td className="mono">{fmtMs(r.stats.max_ms)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
            </div>
          )}

          {subTab === 'timeseries' && (() => {
            const snaps = tsData?.snapshots || [];
            const tBlocks = tsData?.blocks || [];
            const peakKb = snaps.length ? Math.max(...snaps.map(s => Number(s.max_mempool_kb) || 0)) : 0;
            const peakTxs = snaps.length ? Math.max(...snaps.map(s => Number(s.max_mempool_txs) || 0)) : 0;
            const maxClk = snaps.length ? Math.max(...snaps.map(s => Number(s.max_chrony_ms) || 0)) : null;
            const minPeers = snaps.length ? Math.min(...snaps.map(s => s.min_peers ?? 99)) : null;
            const staleCnt = tBlocks.filter(b => b.status !== 'active').length;
            const signStats = tsData?.meta?.extra?.tx_summary?.sign_ms;
            const benchVerify = tsData?.meta?.extra?.bench_verify;
            return (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {tsLoading && !tsData ? (
                  <div className="chart-card small">Building time-series congestion &amp; latency telemetry...</div>
                ) : tsData ? (
                  <>
                    <div className="kpi-grid">
                      <div className="kpi-card">
                        <div className="kpi-label">Run Duration</div>
                        <div className="kpi-value">{Number(tsData.duration_s || 0).toFixed(1)} s</div>
                        <div className="kpi-sub">Schedule: {tsData.meta?.extra?.tx_schedule || 'steady'} · bucket {tsData.bucket_s}s</div>
                      </div>
                      <div className="kpi-card">
                        <div className="kpi-label">Poisson Blocks</div>
                        <div className="kpi-value">{tBlocks.length - staleCnt} won{staleCnt > 0 ? ` · ${staleCnt} stale` : ''}</div>
                        <div className="kpi-sub">Mean {tsData.meta?.mean_interval_s ?? '—'}s · compete={String(tsData.meta?.extra?.compete ?? false)}</div>
                      </div>
                      <div className="kpi-card">
                        <div className="kpi-label">Peak Mempool Backlog</div>
                        <div className="kpi-value">{snaps.length ? `${peakKb.toFixed(1)} KB` : '—'}</div>
                        <div className="kpi-sub">{snaps.length ? `${peakTxs} unconfirmed txs peak` : 'Legacy run (no snapshots)'}</div>
                      </div>
                      <div className="kpi-card">
                        <div className="kpi-label">Clock &amp; Mesh Health</div>
                        <div className="kpi-value">{maxClk != null ? `${maxClk.toFixed(3)} ms` : '—'}</div>
                        <div className="kpi-sub">{minPeers != null && minPeers < 99 ? `Min peers during run: ${minPeers}` : 'Max chrony drift across run'}</div>
                      </div>
                      {(signStats || benchVerify) && (
                        <div className="kpi-card">
                          <div className="kpi-label">Sign &amp; Verify CPU</div>
                          <div className="kpi-value">
                            {signStats ? `${signStats.p50_ms} ms` : '—'}
                            {benchVerify?.verify_p50_ms != null ? ` / ${benchVerify.verify_p50_ms} ms` : ''}
                          </div>
                          <div className="kpi-sub">
                            {signStats ? `Sign (${signStats.mode}) p95=${signStats.p95_ms}ms` : ''}
                            {signStats && benchVerify ? ' · ' : ''}
                            {benchVerify ? `Blk connect p50=${benchVerify.connect_p50_ms ?? '—'}ms (${benchVerify.verify_ms_per_txin ?? '—'}ms/in)` : ''}
                          </div>
                        </div>
                      )}
                    </div>
                    <TimeSeriesSvgPanel data={tsData} />
                  </>
                ) : null}
              </div>
            );
          })()}

          {subTab === 'timeline' && (
            <div className="chart-card">
              <div className="card-head">
                <h3 className="card-title">Block-by-Block Arrival Delay &amp; Weight</h3>
                <span className="small">{reportA.blocks?.length ?? 0} blocks (hover bars for block detail)</span>
              </div>
              <BlockTimelineSvg blocks={reportA.blocks} />
              <details className="disclosure">
                <summary>Per-Block Arrivals Table</summary>
                <div className="table-wrap" style={{ border: 'none' }}>
                  <table className="table">
                    <thead><tr><th>Height</th><th>Origin</th><th>Txs</th><th>Weight</th><th>node1</th><th>node2</th><th>node3</th><th>node4</th><th>node5</th><th>node6</th></tr></thead>
                    <tbody>
                      {(reportA.blocks || []).map((b, i) => (
                        <tr key={b.block_id}>
                          <td className="mono">#{b.height ?? i + 1}</td>
                          <td className="mono">{b.origin || '—'}</td>
                          <td className="mono">{b.tx_count ?? '—'}</td>
                          <td className="mono">{b.weight ?? '—'}</td>
                          {['node1', 'node2', 'node3', 'node4', 'node5', 'node6'].map(n => (
                            <td key={n} className="mono small">
                              {b.arrivals?.[n] != null ? `${b.arrivals[n]}ms` : '—'}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
            </div>
          )}

          {subTab === 'replay' && (() => {
            const rBlocks = replayData?.blocks || [];
            const mf = replayData?.money_flow || {};
            const meta = replayData?.meta || {};
            const extra = meta.extra || {};
            const acceptedCount = rBlocks.filter(b => b.status === 'active').length;
            const staleCount = rBlocks.filter(b => b.status !== 'active').length;
            const selectedBlock = rBlocks.find(b => b.block_id === selectedBlockId);
            const roleRows = Object.entries(mf.role_stats || {});

            return (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                {replayLoading && !replayData ? (
                  <div className="chart-card small">Reconstructing run blocks, miners, and coin flows from chain + SQLite...</div>
                ) : replayData ? (
                  <>
                    {/* Run Config & Money Summary */}
                    <div className="kpi-grid">
                      <div className="kpi-card">
                        <div className="kpi-label">BTQ Transferred</div>
                        <div className="kpi-value">{Number(mf.total_btq_moved || 0).toFixed(4)}</div>
                        <div className="kpi-sub">{mf.non_coinbase_txs ?? 0} confirmed txs · {mf.unique_tx_events_db ?? 0} P2P tx events</div>
                      </div>
                      <div className="kpi-card">
                        <div className="kpi-label">Coinbase &amp; Fees</div>
                        <div className="kpi-value">{Number(mf.total_coinbase_btq || 0).toFixed(2)} BTQ</div>
                        <div className="kpi-sub">Fees collected: {Number(mf.total_fees_btq || 0).toFixed(6)} BTQ</div>
                      </div>
                      <div className="kpi-card">
                        <div className="kpi-label">Mining Competition</div>
                        <div className="kpi-value">{acceptedCount} won{staleCount > 0 ? ` · ${staleCount} stale` : ''}</div>
                        <div className="kpi-sub">Origin: {meta.origin_node || '—'} · Seed: {meta.seed ?? '—'} · {meta.mean_interval_s ?? '—'}s</div>
                      </div>
                      <div className="kpi-card">
                        <div className="kpi-label">Workload Setup</div>
                        <div className="kpi-value" style={{ fontSize: 18 }}>
                          {extra.tx_type ? `${extra.tx_type} @ ${extra.tx_rate ?? '—'}/s` : (mf.non_coinbase_txs > 0 ? 'Reconstructed Mix' : 'Empty Blocks')}
                        </div>
                        <div className="kpi-sub">
                          {extra.compete != null ? `compete=${String(extra.compete)}` : 'Reconstructed from node1 + SQLite'}
                          {meta.git_revision ? ` · ${shortId(meta.git_revision, 7, 0)}` : ''}
                        </div>
                      </div>
                    </div>

                    {/* Money Flow Map + Role Balances & Scripts */}
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 16 }}>
                      <div className="chart-card">
                        <div className="card-head">
                          <h3 className="card-title">Node-to-Node Money Flow &amp; Miners</h3>
                          <span className="small">Value sent across node wallets</span>
                        </div>
                        <MoneyFlowSvg nodeFlows={mf.node_flows || []} minerStats={mf.miner_stats || {}} />
                      </div>

                      <div className="chart-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                        <div>
                          <div className="card-head">
                            <h3 className="card-title">Wallet Role Flows</h3>
                            <span className="small">Sent vs received by role</span>
                          </div>
                          {roleRows.length === 0 ? (
                            <div className="small">No non-coinbase transfers in this run.</div>
                          ) : (
                            <div className="table-wrap">
                              <table className="table">
                                <thead><tr><th>Role</th><th>Sent (BTQ)</th><th>Received (BTQ)</th><th>Tx Out / In</th></tr></thead>
                                <tbody>
                                  {roleRows.map(([role, st]) => (
                                    <tr key={role}>
                                      <td className="mono"><strong>{role}</strong></td>
                                      <td className="mono">{Number(st.sent_btq || 0).toFixed(4)}</td>
                                      <td className="mono">{Number(st.received_btq || 0).toFixed(4)}</td>
                                      <td className="mono small">{st.tx_out} / {st.tx_in}</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          )}
                        </div>

                        <div>
                          <div className="card-head" style={{ marginBottom: 6 }}>
                            <h3 className="card-title">Output Script Mix</h3>
                            <span className="small">All outputs in run blocks</span>
                          </div>
                          <StackedBar items={mf.script_counts || {}} />
                        </div>
                      </div>
                    </div>

                    {/* Clickable Block History Strip */}
                    <div className="chart-card">
                      <div className="card-head">
                        <h3 className="card-title">Blocks Mined in This Run ({rBlocks.length})</h3>
                        <span className="small">Click any block to inspect its coinbase winner &amp; transactions</span>
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                        {rBlocks.map(b => {
                          const active = b.block_id === selectedBlockId;
                          const isFork = b.status !== 'active';
                          return (
                            <button
                              key={b.block_id}
                              onClick={() => setSelectedBlockId(b.block_id)}
                              style={{
                                textAlign: 'left',
                                padding: '8px 10px',
                                borderRadius: 8,
                                border: active
                                  ? '1.5px solid #38bdf8'
                                  : isFork
                                    ? '1px solid rgba(251, 191, 36, 0.55)'
                                    : '1px solid rgba(255,255,255,0.12)',
                                background: active ? 'rgba(56, 189, 248, 0.12)' : '#0f1620',
                                minWidth: 112,
                              }}
                            >
                              <div className="row" style={{ margin: 0, justifyContent: 'space-between', gap: 6 }}>
                                <span className="mono" style={{ fontWeight: 700 }}>#{b.height ?? '?'}</span>
                                <span className={`badge ${isFork ? 'badge-warn' : 'badge-ok'}`} style={{ fontSize: 10 }}>
                                  {isFork ? 'STALE' : 'WON'}
                                </span>
                              </div>
                              <div className="mono small" style={{ marginTop: 4 }}>{b.origin_node || '—'} · {b.tx_count ?? 1} tx</div>
                              <div className="mono small" style={{ color: '#8b9bb0' }}>
                                +{Number(b.coinbase?.amount_btq || 0).toFixed(2)} BTQ
                              </div>
                            </button>
                          );
                        })}
                      </div>

                      <details className="disclosure" style={{ marginTop: 12 }}>
                        <summary>All {rBlocks.length} Run Blocks Table</summary>
                        <div className="table-wrap" style={{ border: 'none' }}>
                          <table className="table">
                            <thead>
                              <tr><th>Height</th><th>Hash</th><th>Miner</th><th>Status</th><th>Txs</th><th>Weight</th><th>Coinbase</th></tr>
                            </thead>
                            <tbody>
                              {rBlocks.map(b => (
                                <tr
                                  key={b.block_id}
                                  className={`clickable ${b.block_id === selectedBlockId ? 'selected' : ''}`}
                                  onClick={() => setSelectedBlockId(b.block_id)}
                                >
                                  <td className="mono">#{b.height ?? '—'}</td>
                                  <td className="mono small">{shortId(b.block_id, 8, 6)}</td>
                                  <td className="mono">{b.origin_node || '—'}</td>
                                  <td>
                                    <span className={`badge ${b.status === 'active' ? 'badge-ok' : 'badge-warn'}`}>
                                      {b.status}
                                    </span>
                                  </td>
                                  <td className="mono">{b.tx_count ?? '—'}</td>
                                  <td className="mono">{b.weight ?? '—'}</td>
                                  <td className="mono">{b.coinbase ? `${Number(b.coinbase.amount_btq).toFixed(4)} BTQ` : '—'}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </details>
                    </div>

                    {/* Selected Block Transaction Flow */}
                    {selectedBlock && (
                      <div className="chart-card">
                        <div className="card-head" style={{ flexWrap: 'wrap' }}>
                          <div className="row" style={{ margin: 0 }}>
                            <h3 className="card-title">
                              Block #{selectedBlock.height ?? '?'} Transaction Flow
                            </h3>
                            <span className={`badge ${selectedBlock.status === 'active' ? 'badge-ok' : 'badge-warn'}`}>
                              {selectedBlock.status}
                            </span>
                            <span className="badge badge-dim mono">miner: {selectedBlock.origin_node || '—'}</span>
                            <span className="badge badge-dim mono">{shortId(selectedBlock.block_id, 8, 6)}</span>
                          </div>
                          <span className="small mono">
                            {selectedBlock.tx_count ?? 0} txs · {selectedBlock.weight ?? '—'} WU
                          </span>
                        </div>
                        {blockLoading ? (
                          <div className="small">Loading block transactions...</div>
                        ) : blockDetail ? (
                          <TxFlowTable txs={blockDetail.tx || []} walletMap={walletMap || {}} />
                        ) : null}
                      </div>
                    )}
                  </>
                ) : null}
              </div>
            );
          })()}

          {subTab === 'compare' && (
            <div className="chart-card">
              <div className="card-head">
                <h3 className="card-title">Side-by-Side Comparison</h3>
                <div className="row" style={{ margin: 0 }}>
                  <span className="small">Compare against:</span>
                  <select value={compareRunId} onChange={e => setCompareRunId(e.target.value)}>
                    <option value="">-- pick Run B --</option>
                    {runs.map(r => <option key={r.run_id} value={r.run_id}>{r.run_id}</option>)}
                  </select>
                </div>
              </div>
              {!reportB ? (
                <div className="small">Select Run B above to visualize differences vs <span className="mono">{reportA.run_id}</span>.</div>
              ) : (
                <div className="table-wrap">
                  <table className="table">
                    <thead>
                      <tr><th>Metric</th><th>{reportA.run_id} p50</th><th>{reportB.run_id} p50</th><th>Δ p50</th><th>{reportA.run_id} p95</th><th>{reportB.run_id} p95</th><th>Δ p95</th></tr>
                    </thead>
                    <tbody>
                      {[
                        ['LAN Block', reportA.lan, reportB.lan],
                        ['WAN Block', reportA.wan, reportB.wan],
                        ['Network-wide', reportA.network_wide, reportB.network_wide],
                        ['Tx (hashtx)', txSummaryA, reportB.tx_propagation?.summary],
                      ].map(([label, a, b]) => {
                        const dp50 = a?.p50_ms != null && b?.p50_ms != null ? b.p50_ms - a.p50_ms : null;
                        const dp95 = a?.p95_ms != null && b?.p95_ms != null ? b.p95_ms - a.p95_ms : null;
                        return (
                          <tr key={label}>
                            <td><strong>{label}</strong></td>
                            <td className="mono">{fmtMs(a?.p50_ms)}</td>
                            <td className="mono">{fmtMs(b?.p50_ms)}</td>
                            <td className="mono">
                              {dp50 == null ? '—' : (
                                <span className={`badge ${dp50 <= 0 ? 'badge-ok' : 'badge-warn'}`}>
                                  {dp50 >= 0 ? '+' : ''}{dp50.toFixed(2)} ms
                                </span>
                              )}
                            </td>
                            <td className="mono">{fmtMs(a?.p95_ms)}</td>
                            <td className="mono">{fmtMs(b?.p95_ms)}</td>
                            <td className="mono">
                              {dp95 == null ? '—' : `${dp95 >= 0 ? '+' : ''}${dp95.toFixed(2)} ms`}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {subTab === 'skew' && (
            <div className="chart-card">
              <div className="card-head" style={{ flexWrap: 'wrap' }}>
                <h3 className="card-title">Paired Forward / Reverse Skew Cancellation</h3>
                <div className="row" style={{ margin: 0 }}>
                  <select value={pairFwd} onChange={e => setPairFwd(e.target.value)}>
                    {runs.map(r => <option key={r.run_id} value={r.run_id}>Fwd: {r.run_id}</option>)}
                  </select>
                  <select value={pairRev} onChange={e => setPairRev(e.target.value)}>
                    {runs.map(r => <option key={r.run_id} value={r.run_id}>Rev: {r.run_id}</option>)}
                  </select>
                </div>
              </div>
              {pairResult ? <SkewVectorSvg pair={pairResult} /> : <div className="small">Select two opposite-origin runs.</div>}
            </div>
          )}

          {subTab === 'allruns' && (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr><th>Run ID</th><th>Series</th><th>Origin</th><th>Blocks</th><th>Txs</th><th>WAN p50</th><th>LAN p50</th><th>Tx p50</th><th>Avg Weight</th></tr>
                </thead>
                <tbody>
                  {filteredRuns.map(r => (
                    <tr
                      key={r.run_id}
                      className={`clickable ${r.run_id === selectedRunId ? 'selected' : ''}`}
                      onClick={() => { setSelectedRunId(r.run_id); setSubTab('dist'); }}
                    >
                      <td className="mono"><strong>{r.run_id}</strong></td>
                      <td><span className="badge badge-dim">{r.series}</span></td>
                      <td className="mono small">{r.origin_node || '—'}</td>
                      <td className="mono">{r.blocks}</td>
                      <td className="mono">{r.unique_txs}</td>
                      <td className="mono">{fmtMs(r.wan?.p50_ms)}</td>
                      <td className="mono">{fmtMs(r.lan?.p50_ms)}</td>
                      <td className="mono">{fmtMs(r.tx?.p50_ms)}</td>
                      <td className="mono">{r.block_stats?.avg_weight ? `${Math.round(r.block_stats.avg_weight)} WU` : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}
