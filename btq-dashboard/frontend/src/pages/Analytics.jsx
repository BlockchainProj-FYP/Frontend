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
  const [subTab, setSubTab] = useState('timeseries');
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
    if (subTab === 'compare' && pairFwd && pairRev) {
      apiGet(`/api/experiments/pair?fwd=${encodeURIComponent(pairFwd)}&rev=${encodeURIComponent(pairRev)}`)
        .then(setPairResult)
        .catch(() => {});
    }
  }, [subTab, pairFwd, pairRev]);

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
    if (subTab !== 'inspect' || !selectedRunId) return;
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
    if (subTab !== 'inspect' || !selectedBlockId) return;
    setBlockLoading(true);
    apiGet(`/api/blocks/hash/${encodeURIComponent(selectedBlockId)}`)
      .then(setBlockDetail)
      .catch(e => setError(e.message))
      .finally(() => setBlockLoading(false));
  }, [subTab, selectedBlockId]);

  const e0Runs = runs.filter(r => r.series === 'E0');
  const e1Runs = runs.filter(r => r.series === 'E1');
  const e2Runs = runs.filter(r => r.series === 'E2');
  const filteredRuns = runs.filter(r => seriesFilter === 'ALL' || r.series === seriesFilter);
  const txSummaryA = reportA?.tx_propagation?.summary;

  const chooseFilter = (series) => {
    setSeriesFilter(series);
    const match = series === 'ALL' ? runs[0] : runs.find(r => r.series === series);
    if (match) setSelectedRunId(match.run_id);
  };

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
          <h1 className="page-title">Telemetry Results</h1>
          <p className="page-sub">Every recorded telemetry test in SQLite ordered latest-first, with quick baseline filters above.</p>
        </div>
        <div className="row" style={{ margin: 0 }}>
          <button onClick={loadRuns}>Refresh Runs</button>
          <Link to="/tests"><button className="primary">+ Run Test</button></Link>
        </div>
      </div>

      {error && <div className="error-banner">{error}</div>}

      {/* Two Baseline Quick-Options + Complete Run Feed */}
      <div className="baseline-strip">
        <button
          type="button"
          className={`baseline-card ${seriesFilter === 'E0' ? 'active' : ''}`}
          onClick={() => chooseFilter(seriesFilter === 'E0' ? 'ALL' : 'E0')}
        >
          <div className="row" style={{ margin: 0, width: '100%', justifyContent: 'space-between' }}>
            <span className="badge badge-dim">Baseline 1 · E0</span>
            <span className="mono small">{e0Runs.length} runs</span>
          </div>
          <strong style={{ fontSize: 13.5, color: 'var(--text)' }}>Empty-Block Network Baseline</strong>
          <span className="small">Pure fiber RTT &amp; clock sync (ready for fresh K6 re-runs)</span>
        </button>

        <button
          type="button"
          className={`baseline-card ${seriesFilter === 'E1' ? 'active' : ''}`}
          onClick={() => chooseFilter(seriesFilter === 'E1' ? 'ALL' : 'E1')}
        >
          <div className="row" style={{ margin: 0, width: '100%', justifyContent: 'space-between' }}>
            <span className="badge badge-classical">Baseline 2 · E1</span>
            <span className="mono small">{e1Runs.length} runs</span>
          </div>
          <strong style={{ fontSize: 13.5, color: 'var(--text)' }}>Classical Traffic Baseline</strong>
          <span className="small">Mainnet-calibrated traffic under 3,996k WU cap</span>
        </button>

        <button
          type="button"
          className={`baseline-card ${seriesFilter === 'ALL' ? 'active' : ''}`}
          onClick={() => chooseFilter('ALL')}
        >
          <div className="row" style={{ margin: 0, width: '100%', justifyContent: 'space-between' }}>
            <span className="badge badge-ok">All Tests · Latest First</span>
            <span className="mono small">{runs.length} total</span>
          </div>
          <strong style={{ fontSize: 13.5, color: 'var(--text)' }}>Every Recorded Telemetry Run</strong>
          <span className="small">
            Newest on left{e2Runs.length > 0 ? ` · includes ${e2Runs.length} E2 P2MR runs` : ' · unfiltered chronological view'}
          </span>
        </button>
      </div>

      {/* Multi-Run Explorer Bar Chart */}
      <div className="chart-card">
        <div className="card-head" style={{ flexWrap: 'wrap' }}>
          <div className="row" style={{ margin: 0 }}>
            <strong className="card-title">
              {seriesFilter === 'ALL' ? `All ${filteredRuns.length} Runs (Latest First)` : `${seriesFilter} Baseline Runs (${filteredRuns.length}, Latest First)`}
            </strong>
            <select value={selectedRunId} onChange={e => setSelectedRunId(e.target.value)} style={{ maxWidth: 230 }}>
              {filteredRuns.map(r => (
                <option key={r.run_id} value={r.run_id}>
                  {r.run_id} ({r.series} · {r.blocks} blks)
                </option>
              ))}
            </select>
          </div>
          <div className="row" style={{ margin: 0 }}>
            <span className="small">Bar metric:</span>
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
          <div className="page-head" style={{ marginTop: 20, marginBottom: 12 }}>
            <div className="row" style={{ margin: 0 }}>
              <h2 style={{ margin: 0, fontSize: 18 }}>Run Spotlight: <span className="mono">{reportA.run_id}</span></h2>
              <span className={`badge ${reportA.series === 'E2' ? 'badge-pqc' : reportA.series === 'E1' ? 'badge-classical' : 'badge-dim'}`}>
                {reportA.series}
              </span>
              <span className="badge badge-dim mono">anchor: {reportA.anchor}</span>
            </div>
            <div className="tabs">
              <button className={`tab ${subTab === 'timeseries' ? 'active' : ''}`} onClick={() => setSubTab('timeseries')}>Time Series</button>
              <button className={`tab ${subTab === 'compare' ? 'active' : ''}`} onClick={() => setSubTab('compare')}>Compare Runs</button>
              <button className={`tab ${subTab === 'inspect' ? 'active' : ''}`} onClick={() => setSubTab('inspect')}>Inspect &amp; Raw Data</button>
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
              <div className="card-label">Tx Gossip (hashtx) p50</div>
              <div className="card-value" style={{ color: 'var(--purple)' }}>{fmtMs(txSummaryA?.p50_ms)}</div>
              <div className="card-meta">{reportA.tx_propagation ? `${reportA.tx_propagation.unique_txs.toLocaleString()} unique txs` : 'no tx telemetry'}</div>
            </div>
            <div className="card">
              <div className="card-label">Avg Block Weight</div>
              <div className="card-value">{reportA.block_stats ? `${Math.round(reportA.block_stats.avg_weight).toLocaleString()} WU` : '—'}</div>
              <div className="card-meta">
                {reportA.block_stats ? `${reportA.block_stats.avg_tx} tx/blk · ${(reportA.block_stats.avg_size / 1000).toFixed(1)} KB` : `${reportA.blocks?.length ?? 0} blocks`}
              </div>
            </div>
            <div className="card">
              <div className="card-label">ZMQ &amp; Forks</div>
              <div className="card-value" style={{ color: reportA.block_gaps === 0 ? 'var(--green)' : 'var(--red)' }}>
                {reportA.forks ? `${reportA.forks.accepted}/${reportA.forks.mined_total} Won` : (reportA.block_gaps === 0 ? '0 Gaps' : `${reportA.block_gaps} Gaps`)}
              </div>
              <div className="card-meta">
                {reportA.forks
                  ? `${reportA.forks.unaccepted} stale (${reportA.forks.stale_rate_pct}%) · ${reportA.block_gaps} blk gaps`
                  : `${reportA.total_block_events} events`}
              </div>
            </div>
          </div>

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
                        <div className="kpi-label">Window &amp; Schedule</div>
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
                        <div className="kpi-sub">{snaps.length ? `${peakTxs.toLocaleString()} unconfirmed txs peak` : 'Legacy run (no snapshots)'}</div>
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

          {subTab === 'compare' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div className="chart-card" style={{ marginBottom: 0 }}>
                <div className="card-head" style={{ flexWrap: 'wrap' }}>
                  <h3 className="card-title">Side-by-Side Comparison vs. {reportA.run_id}</h3>
                  <div className="row" style={{ margin: 0 }}>
                    <span className="small">Compare against Run B:</span>
                    <select value={compareRunId} onChange={e => setCompareRunId(e.target.value)}>
                      <option value="">-- pick Run B --</option>
                      {runs.map(r => <option key={r.run_id} value={r.run_id}>{r.run_id} ({r.series})</option>)}
                    </select>
                  </div>
                </div>
                {!reportB ? (
                  <div className="small">Pick any Run B above (for example an E0 baseline or earlier E1 run) to compare deltas against <span className="mono">{reportA.run_id}</span>.</div>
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

              <div className="chart-card" style={{ marginBottom: 0 }}>
                <div className="card-head" style={{ flexWrap: 'wrap' }}>
                  <div>
                    <h3 className="card-title">Paired Forward / Reverse Clock-Skew Cancellation (E0)</h3>
                    <div className="small">Cancels residual NTP offset from opposite-origin E0 runs via (Fwd + Rev) / 2</div>
                  </div>
                  <div className="row" style={{ margin: 0 }}>
                    <select value={pairFwd} onChange={e => setPairFwd(e.target.value)}>
                      {runs.map(r => <option key={r.run_id} value={r.run_id}>Fwd: {r.run_id}</option>)}
                    </select>
                    <select value={pairRev} onChange={e => setPairRev(e.target.value)}>
                      {runs.map(r => <option key={r.run_id} value={r.run_id}>Rev: {r.run_id}</option>)}
                    </select>
                  </div>
                </div>
                {pairResult ? <SkewVectorSvg pair={pairResult} /> : <div className="small">Select two opposite-origin single-miner runs.</div>}
              </div>
            </div>
          )}

          {subTab === 'inspect' && (() => {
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
                {/* Distribution + Timeline */}
                <div className="grid-2">
                  <div className="chart-card" style={{ marginBottom: 0 }}>
                    <div className="card-head">
                      <h3 className="card-title">Latency Percentile Ranges</h3>
                      <span className="small">min ─ [p50 ● ━━ p95] ─ max</span>
                    </div>
                    <LatencyRangeSvg rows={rangeRows} />
                  </div>
                  <div className="chart-card" style={{ marginBottom: 0 }}>
                    <div className="card-head">
                      <h3 className="card-title">Block-by-Block Arrival &amp; Weight</h3>
                      <span className="small">{reportA.blocks?.length ?? 0} blocks</span>
                    </div>
                    <BlockTimelineSvg blocks={reportA.blocks} />
                  </div>
                </div>

                {/* Replay & Money Flow */}
                {replayLoading && !replayData ? (
                  <div className="chart-card small">Reconstructing run blocks, miners, and coin flows from chain + SQLite...</div>
                ) : replayData ? (
                  <>
                    <div className="kpi-grid" style={{ marginBottom: 0 }}>
                      <div className="kpi-card">
                        <div className="kpi-label">BTQ Transferred</div>
                        <div className="kpi-value">{Number(mf.total_btq_moved || 0).toFixed(4)}</div>
                        <div className="kpi-sub">{mf.non_coinbase_txs ?? 0} confirmed txs · {mf.unique_tx_events_db ?? 0} P2P events</div>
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
                        <div className="kpi-label">Workload Profile</div>
                        <div className="kpi-value" style={{ fontSize: 18 }}>
                          {extra.tx_type ? `${extra.tx_type} @ ${extra.tx_rate ?? '—'}/s` : (mf.non_coinbase_txs > 0 ? 'Reconstructed Mix' : 'Empty Blocks')}
                        </div>
                        <div className="kpi-sub">
                          {extra.presigned ? 'presign ON' : `compete=${String(extra.compete ?? false)}`}
                          {meta.git_revision ? ` · ${shortId(meta.git_revision, 7, 0)}` : ''}
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 16 }}>
                      <div className="chart-card" style={{ marginBottom: 0 }}>
                        <div className="card-head">
                          <h3 className="card-title">Node-to-Node Money Flow &amp; Miners</h3>
                          <span className="small">Value sent across node wallets</span>
                        </div>
                        <MoneyFlowSvg nodeFlows={mf.node_flows || []} minerStats={mf.miner_stats || {}} />
                      </div>

                      <div className="chart-card" style={{ marginBottom: 0, display: 'flex', flexDirection: 'column', gap: 14 }}>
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

                    <div className="chart-card" style={{ marginBottom: 0 }}>
                      <div className="card-head">
                        <h3 className="card-title">Blocks Mined in Run ({rBlocks.length})</h3>
                        <span className="small">Click any block to inspect coinbase &amp; transactions</span>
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
                    </div>

                    {selectedBlock && (
                      <div className="chart-card" style={{ marginBottom: 0 }}>
                        <div className="card-head" style={{ flexWrap: 'wrap' }}>
                          <div className="row" style={{ margin: 0 }}>
                            <h3 className="card-title">Block #{selectedBlock.height ?? '?'} Transaction Flow</h3>
                            <span className={`badge ${selectedBlock.status === 'active' ? 'badge-ok' : 'badge-warn'}`}>{selectedBlock.status}</span>
                            <span className="badge badge-dim mono">miner: {selectedBlock.origin_node || '—'}</span>
                            <span className="badge badge-dim mono">{shortId(selectedBlock.block_id, 8, 6)}</span>
                          </div>
                          <span className="small mono">{selectedBlock.tx_count ?? 0} txs · {selectedBlock.weight ?? '—'} WU</span>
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

                {/* Collapsed Raw Data Tables */}
                <details className="disclosure">
                  <summary>Raw Data: Latency Breakdown &amp; Per-Block Node Delays ({reportA.blocks?.length ?? 0} blocks)</summary>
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
                  <div className="table-wrap" style={{ border: 'none', borderTop: '1px solid var(--border)', borderRadius: 0 }}>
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
                              <td key={n} className="mono small">{b.arrivals?.[n] != null ? `${b.arrivals[n]}ms` : '—'}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </details>

                <details className="disclosure">
                  <summary>Raw Data: Full History Table (All {filteredRuns.length} Runs Latest-First)</summary>
                  <div className="table-wrap" style={{ border: 'none', borderRadius: 0 }}>
                    <table className="table">
                      <thead>
                        <tr><th>Run ID</th><th>Series</th><th>Origin</th><th>Blocks</th><th>Txs</th><th>WAN p50</th><th>LAN p50</th><th>Tx p50</th><th>Avg Weight</th></tr>
                      </thead>
                      <tbody>
                        {filteredRuns.map(r => (
                          <tr
                            key={r.run_id}
                            className={`clickable ${r.run_id === selectedRunId ? 'selected' : ''}`}
                            onClick={() => { setSelectedRunId(r.run_id); setSubTab('timeseries'); }}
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
                </details>
              </div>
            );
          })()}
        </>
      )}
    </div>
  );
}
