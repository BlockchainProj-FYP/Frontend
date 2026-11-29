import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { apiGet } from '../api';

function fmtMs(v) {
  return v === null || v === undefined ? '—' : `${Number(v).toFixed(2)} ms`;
}

function StatsRow({ label, stats, maxBar = 50 }) {
  if (!stats) {
    return (
      <tr>
        <td>{label}</td>
        <td colSpan={7} className="small">no samples</td>
      </tr>
    );
  }
  const pct = Math.min(100, Math.max(2, ((stats.p50_ms || 0) / maxBar) * 100));
  return (
    <tr>
      <td><strong>{label}</strong></td>
      <td className="mono">{stats.n}</td>
      <td className="mono">{fmtMs(stats.mean_ms)}</td>
      <td className="mono">{fmtMs(stats.p50_ms)}</td>
      <td className="mono">{fmtMs(stats.p90_ms)}</td>
      <td className="mono">{fmtMs(stats.p95_ms)}</td>
      <td className="mono">{fmtMs(stats.max_ms)}</td>
      <td>
        <div className="bar-wrap"><div className="bar-fill" style={{ width: `${pct}%` }} /></div>
      </td>
    </tr>
  );
}

export default function Analytics() {
  const [searchParams] = useSearchParams();
  const [runs, setRuns] = useState([]);
  const [selectedRunId, setSelectedRunId] = useState(searchParams.get('run') || '');
  const [compareRunId, setCompareRunId] = useState('');
  const [reportA, setReportA] = useState(null);
  const [reportB, setReportB] = useState(null);
  const [pairFwd, setPairFwd] = useState('');
  const [pairRev, setPairRev] = useState('');
  const [pairResult, setPairResult] = useState(null);
  const [error, setError] = useState(null);

  const loadRuns = async () => {
    setError(null);
    try {
      const res = await apiGet('/api/experiments/runs');
      const list = res.runs || [];
      setRuns(list);
      if (!selectedRunId && list[0]) {
        setSelectedRunId(list[0].run_id);
      }
      if (list.length >= 2 && !pairFwd && !pairRev) {
        setPairFwd(list[0].run_id);
        setPairRev(list[1].run_id);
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

  const computePair = async () => {
    if (!pairFwd || !pairRev) return;
    setError(null);
    try {
      const res = await apiGet(`/api/experiments/pair?fwd=${encodeURIComponent(pairFwd)}&rev=${encodeURIComponent(pairRev)}`);
      setPairResult(res);
    } catch (e) {
      setError(e.message);
    }
  };

  const maxPerNodeP50 = Math.max(
    10,
    ...Object.values(reportA?.per_node || {}).map(s => s?.p50_ms || 0)
  );

  return (
    <div>
      <h1>Experiment Analytics</h1>
      <p className="small">
        Telemetry latency analysis from <code>metrics.sqlite</code> via <code>deploy/analyze_baseline.py</code>:
        LAN vs WAN propagation, per-node breakdown, tx propagation (`hashtx`), side-by-side run comparison, and paired skew cancellation.
      </p>

      <div className="row">
        <button onClick={loadRuns}>Refresh Runs</button>
        <label className="small">Run A:</label>
        <select value={selectedRunId} onChange={e => setSelectedRunId(e.target.value)}>
          <option value="">-- select run --</option>
          {runs.map(r => <option key={r.run_id} value={r.run_id}>{r.run_id}</option>)}
        </select>
        <label className="small">Compare Run B:</label>
        <select value={compareRunId} onChange={e => setCompareRunId(e.target.value)}>
          <option value="">-- none --</option>
          {runs.map(r => <option key={r.run_id} value={r.run_id}>{r.run_id}</option>)}
        </select>
      </div>

      {error && <div className="error">{error}</div>}

      <h2>Recorded Runs ({runs.length})</h2>
      <table className="table">
        <thead>
          <tr>
            <th>run_id</th>
            <th>origin</th>
            <th>blocks</th>
            <th>events</th>
            <th>gaps</th>
            <th>txs</th>
            <th>mean (ms)</th>
            <th>p50 (ms)</th>
            <th>p95 (ms)</th>
            <th>seed</th>
          </tr>
        </thead>
        <tbody>
          {runs.map(r => (
            <tr
              key={r.run_id}
              className="clickable"
              style={r.run_id === selectedRunId ? { background: '#192a35' } : undefined}
              onClick={() => setSelectedRunId(r.run_id)}
            >
              <td className="mono">{r.run_id}</td>
              <td>{r.origin_node || '—'}</td>
              <td className="mono">{r.blocks}</td>
              <td className="mono">{r.block_events}</td>
              <td>
                <span className={`badge ${r.block_gaps > 0 ? 'badge-fail' : 'badge-ok'}`}>
                  {r.block_gaps}
                </span>
              </td>
              <td className="mono">{r.unique_txs}</td>
              <td className="mono">{r.block_stats?.mean_ms?.toFixed(2) ?? '—'}</td>
              <td className="mono">{r.block_stats?.p50_ms?.toFixed(2) ?? '—'}</td>
              <td className="mono">{r.block_stats?.p95_ms?.toFixed(2) ?? '—'}</td>
              <td className="mono">{r.seed ?? '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {reportA && (
        <>
          <h2>Run Report: <span className="mono">{reportA.run_id}</span></h2>
          <div className="stat-grid">
            <div className="card">
              <div className="card-label">Anchor Node</div>
              <div className="card-value">{reportA.anchor || '—'}</div>
              <div className="small">git: <span className="mono">{reportA.meta?.git_revision?.slice(0, 9) || '—'}</span></div>
            </div>
            <div className="card">
              <div className="card-label">LAN p50 / p95</div>
              <div className="card-value">{fmtMs(reportA.lan?.p50_ms)}</div>
              <div className="small">p95: {fmtMs(reportA.lan?.p95_ms)} (n={reportA.lan?.n ?? 0})</div>
            </div>
            <div className="card">
              <div className="card-label">WAN p50 / p95</div>
              <div className="card-value">{fmtMs(reportA.wan?.p50_ms)}</div>
              <div className="small">p95: {fmtMs(reportA.wan?.p95_ms)} (n={reportA.wan?.n ?? 0})</div>
            </div>
            <div className="card">
              <div className="card-label">Tx Propagation (hashtx)</div>
              <div className="card-value">{fmtMs(reportA.tx_propagation?.p50_ms)}</div>
              <div className="small">p95: {fmtMs(reportA.tx_propagation?.p95_ms)} (n={reportA.tx_propagation?.n ?? 0})</div>
            </div>
            <div className="card">
              <div className="card-label">Block Events / Gaps</div>
              <div className="card-value">{reportA.total_block_events}</div>
              <div className="small">gaps: {reportA.block_gaps}</div>
            </div>
          </div>

          <h3>Latency Breakdown</h3>
          <table className="table">
            <thead>
              <tr><th>Scope</th><th>n</th><th>mean</th><th>p50</th><th>p90</th><th>p95</th><th>max</th><th>bar (p50)</th></tr>
            </thead>
            <tbody>
              <StatsRow label="LAN" stats={reportA.lan} maxBar={Math.max(10, reportA.wan?.p50_ms || 30)} />
              <StatsRow label="WAN" stats={reportA.wan} maxBar={Math.max(10, reportA.wan?.p50_ms || 30)} />
              <StatsRow label="Network-wide" stats={reportA.network_wide} maxBar={Math.max(10, reportA.wan?.p50_ms || 30)} />
              <StatsRow label="Tx (hashtx)" stats={reportA.tx_propagation} maxBar={Math.max(10, reportA.tx_propagation?.p50_ms || 30)} />
            </tbody>
          </table>

          <h3>Per-Node Block Arrival Delta (relative to {reportA.anchor || 'anchor'})</h3>
          <table className="table">
            <thead>
              <tr><th>Node</th><th>n</th><th>mean</th><th>p50</th><th>p90</th><th>p95</th><th>max</th><th>bar (p50)</th></tr>
            </thead>
            <tbody>
              {Object.entries(reportA.per_node || {}).map(([n, st]) => (
                <StatsRow key={n} label={n} stats={st} maxBar={maxPerNodeP50} />
              ))}
            </tbody>
          </table>

          {reportB && (
            <>
              <h2>Side-by-Side Comparison: {reportA.run_id} vs {reportB.run_id}</h2>
              <table className="table">
                <thead>
                  <tr>
                    <th>Metric</th>
                    <th>{reportA.run_id} p50</th>
                    <th>{reportB.run_id} p50</th>
                    <th>Δ p50 (B - A)</th>
                    <th>{reportA.run_id} p95</th>
                    <th>{reportB.run_id} p95</th>
                    <th>Δ p95 (B - A)</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    ['LAN', reportA.lan, reportB.lan],
                    ['WAN', reportA.wan, reportB.wan],
                    ['Network-wide', reportA.network_wide, reportB.network_wide],
                    ['Tx (hashtx)', reportA.tx_propagation, reportB.tx_propagation],
                  ].map(([label, a, b]) => {
                    const dp50 = a?.p50_ms != null && b?.p50_ms != null ? b.p50_ms - a.p50_ms : null;
                    const dp95 = a?.p95_ms != null && b?.p95_ms != null ? b.p95_ms - a.p95_ms : null;
                    return (
                      <tr key={label}>
                        <td><strong>{label}</strong></td>
                        <td className="mono">{fmtMs(a?.p50_ms)}</td>
                        <td className="mono">{fmtMs(b?.p50_ms)}</td>
                        <td className="mono">{dp50 == null ? '—' : `${dp50 >= 0 ? '+' : ''}${dp50.toFixed(2)} ms`}</td>
                        <td className="mono">{fmtMs(a?.p95_ms)}</td>
                        <td className="mono">{fmtMs(b?.p95_ms)}</td>
                        <td className="mono">{dp95 == null ? '—' : `${dp95 >= 0 ? '+' : ''}${dp95.toFixed(2)} ms`}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </>
          )}
        </>
      )}

      <h2>Paired Skew-Cancelled WAN One-Way Latency</h2>
      <div className="form-grid">
        <div className="field">
          <label>Forward Run (Origin A -&gt; B)</label>
          <select value={pairFwd} onChange={e => setPairFwd(e.target.value)}>
            <option value="">-- select run --</option>
            {runs.map(r => <option key={r.run_id} value={r.run_id}>{r.run_id} ({r.origin_node || '?'})</option>)}
          </select>
        </div>
        <div className="field">
          <label>Reverse Run (Origin B -&gt; A)</label>
          <select value={pairRev} onChange={e => setPairRev(e.target.value)}>
            <option value="">-- select run --</option>
            {runs.map(r => <option key={r.run_id} value={r.run_id}>{r.run_id} ({r.origin_node || '?'})</option>)}
          </select>
        </div>
      </div>
      <button onClick={computePair} disabled={!pairFwd || !pairRev}>Compute Paired One-Way Latency</button>

      {pairResult && (
        <div className="stat-grid" style={{ marginTop: 12 }}>
          <div className="card">
            <div className="card-label">True One-Way p50</div>
            <div className="card-value">{fmtMs(pairResult.true_one_way_p50_ms)}</div>
            <div className="small">mean: {fmtMs(pairResult.true_one_way_mean_ms)}</div>
          </div>
          <div className="card">
            <div className="card-label">Forward ({pairResult.origin_a} -&gt; {pairResult.origin_b})</div>
            <div className="card-value">{fmtMs(pairResult.fwd_p50_ms)}</div>
            <div className="small">mean: {fmtMs(pairResult.fwd_mean_ms)} (n={pairResult.forward_n})</div>
          </div>
          <div className="card">
            <div className="card-label">Reverse ({pairResult.origin_b} -&gt; {pairResult.origin_a})</div>
            <div className="card-value">{fmtMs(pairResult.rev_p50_ms)}</div>
            <div className="small">mean: {fmtMs(pairResult.rev_mean_ms)} (n={pairResult.reverse_n})</div>
          </div>
          <div className="card">
            <div className="card-label">Estimated Clock Skew</div>
            <div className="card-value">{fmtMs(pairResult.est_skew_ms)}</div>
            <div className="small">skew-cancelled `(fwd + rev) / 2`</div>
          </div>
        </div>
      )}
    </div>
  );
}
