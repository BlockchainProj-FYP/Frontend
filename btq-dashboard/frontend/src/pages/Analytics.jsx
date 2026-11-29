import { useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { apiGet } from '../api';
import { getCached, setCached } from '../cacheStore';
import {
  BlockTimelineSvg,
  CrossRunBarSvg,
  LatencyRangeSvg,
  SERIES_COLORS,
  SkewVectorSvg,
} from '../components/Charts';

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
              <button className={`tab ${subTab === 'timeline' ? 'active' : ''}`} onClick={() => setSubTab('timeline')}>Per-Block Timeline</button>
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
                    <thead><tr><th>Height</th><th>Origin</th><th>Txs</th><th>Weight</th><th>node1</th><th>node2</th><th>node3</th><th>node4</th></tr></thead>
                    <tbody>
                      {(reportA.blocks || []).map((b, i) => (
                        <tr key={b.block_id}>
                          <td className="mono">#{b.height ?? i + 1}</td>
                          <td className="mono">{b.origin || '—'}</td>
                          <td className="mono">{b.tx_count ?? '—'}</td>
                          <td className="mono">{b.weight ?? '—'}</td>
                          {['node1', 'node2', 'node3', 'node4'].map(n => (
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
