import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiGet, apiPost } from '../api';

const NODES = ['node1', 'node2', 'node3', 'node4', 'node5', 'node6'];
const TX_TYPES = [
  ['mixed', 'Classical Mixed (E1 Mainnet-Calibrated)'],
  ['p2mr', 'Post-Quantum P2MR (E2 Dilithium5)'],
  ['bech32m', 'bech32m (P2TR)'],
  ['bech32', 'bech32 (P2WPKH)'],
  ['p2sh-segwit', 'p2sh-segwit'],
  ['legacy', 'legacy (P2PKH)'],
];

export default function TestRunner() {
  const [runId, setRunId] = useState('E1_k6_wave_test');
  const [origin, setOrigin] = useState('all');
  const [runMode, setRunMode] = useState('duration');
  const [duration, setDuration] = useState(120);
  const [blocks, setBlocks] = useState(25);
  const [seed, setSeed] = useState(101);
  const [meanInterval, setMeanInterval] = useState(8.0);
  const [txRate, setTxRate] = useState(65);
  const [txType, setTxType] = useState('mixed');
  const [txSchedule, setTxSchedule] = useState('wave');
  const [presign, setPresign] = useState(true);
  const [clockGateMs, setClockGateMs] = useState(2.5);
  const [compete, setCompete] = useState(true);

  const [preflight, setPreflight] = useState(null);
  const [job, setJob] = useState(null);
  const [logs, setLogs] = useState([]);
  const [error, setError] = useState(null);
  const esRef = useRef(null);
  const logEndRef = useRef(null);

  const attachStream = (jobId) => {
    if (esRef.current) {
      esRef.current.close();
      esRef.current = null;
    }
    const es = new EventSource(`/api/jobs/${encodeURIComponent(jobId)}/stream`);
    esRef.current = es;
    es.addEventListener('log', (e) => {
      try {
        const entry = JSON.parse(e.data);
        setLogs(prev => [...prev, entry]);
      } catch {
        setLogs(prev => [...prev, { ts: Date.now(), line: e.data }]);
      }
    });
    es.addEventListener('done', (e) => {
      try {
        const info = JSON.parse(e.data);
        setJob(prev => (prev ? { ...prev, status: info.status, exitCode: info.exitCode } : prev));
      } catch {
        setJob(prev => (prev ? { ...prev, status: 'done' } : prev));
      }
      es.close();
      esRef.current = null;
    });
    es.onerror = () => {
      es.close();
      esRef.current = null;
    };
  };

  const checkPreflight = () => {
    apiGet('/api/cluster/status').then(setPreflight).catch(() => {});
  };

  useEffect(() => {
    checkPreflight();
    apiGet('/api/jobs/current')
      .then((res) => {
        if (res.job) {
          setJob(res.job);
          setLogs(res.job.logs || []);
          if (res.job.status === 'running') {
            attachStream(res.job.id);
          }
        }
      })
      .catch(e => setError(e.message));
    return () => {
      if (esRef.current) esRef.current.close();
    };
  }, []);

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  const onRateChange = (val) => {
    setTxRate(val);
    const n = Number(val);
    if (n > 60) setPresign(true);
    else if (n === 0) setPresign(false);
  };

  const applyPreset = (cfg) => {
    setRunId(cfg.runId);
    setOrigin(cfg.origin);
    setRunMode(cfg.runMode);
    if (cfg.duration != null) setDuration(cfg.duration);
    if (cfg.blocks != null) setBlocks(cfg.blocks);
    setMeanInterval(cfg.meanInterval);
    setTxRate(cfg.txRate);
    setTxType(cfg.txType);
    setTxSchedule(cfg.txSchedule);
    setPresign(cfg.presign);
    setCompete(cfg.compete);
  };

  const startRun = async () => {
    setError(null);
    setLogs([]);
    try {
      const durVal = runMode === 'duration' ? Number(duration) : 0;
      const res = await apiPost('/api/experiments/run', {
        runId: runId.trim(),
        origin,
        blocks: Number(blocks),
        duration: durVal,
        seed: Number(seed),
        meanInterval: Number(meanInterval),
        txRate: Number(txRate),
        txType,
        txSchedule,
        presign,
        clockGateMs: Number(clockGateMs),
        compete,
      }, `run_telemetry.py ${runId.trim()}${durVal > 0 ? ` --duration ${durVal}s` : ''}${presign ? ' --presign' : ''}${compete ? ' --compete' : ''}`);
      setJob({ id: res.jobId, kind: 'telemetry', status: 'running', args: { runId: runId.trim() } });
      attachStream(res.jobId);
    } catch (e) {
      setError(e.message);
    }
  };

  const abortRun = async () => {
    setError(null);
    try {
      await apiPost('/api/jobs/abort', {});
    } catch (e) {
      setError(e.message);
    }
  };

  const isRunning = job?.status === 'running';
  const activeRunId = (Array.isArray(job?.args) ? job.args[0] : job?.args?.runId) || runId;
  const maxClk = Math.max(0, ...(preflight?.nodes || []).map(n => n.clock?.rms_ms || 0));
  const nodeCount = preflight?.nodes?.length || 6;

  return (
    <div>
      <div className="page-head">
        <div>
          <h1 className="page-title">Run Experiment</h1>
          <p className="page-sub">Launch seeded telemetry across all {nodeCount} VMs with live ZMQ capture, chrony gating, and SQLite archival.</p>
        </div>
        <button onClick={checkPreflight}>Recheck Cluster Gate</button>
      </div>

      {/* Visual Preflight Strip */}
      <div className="row" style={{ marginBottom: 14 }}>
        <span className={`badge ${preflight?.pass ? 'badge-ok' : 'badge-warn'}`}>
          Mesh Gate: {preflight ? (preflight.pass ? `PASS (${nodeCount}/${nodeCount})` : 'ISSUE') : 'Checking…'}
        </span>
        <span className={`badge ${maxClk <= Number(clockGateMs) ? 'badge-ok' : 'badge-fail'}`}>
          Chrony Max: {maxClk.toFixed(3)} ms (gate {clockGateMs} ms)
        </span>
        <span className="badge badge-dim mono">blockmaxweight = 3,996,000 WU</span>
        {job && (
          <span className={`badge ${job.status === 'completed' || job.status === 'ok' ? 'badge-ok' : job.status === 'running' ? 'badge-warn' : 'badge-fail'}`}>
            Job {job.id}: {job.status}
          </span>
        )}
      </div>

      {/* Quick Scenarios */}
      <div className="baseline-strip" style={{ marginBottom: 14 }}>
        <button
          type="button"
          className="baseline-card"
          onClick={() => applyPreset({ runId: 'E0_k6_empty_base', origin: 'node1', runMode: 'blocks', blocks: 25, meanInterval: 1.5, txRate: 0, txType: 'mixed', txSchedule: 'steady', presign: false, compete: false })}
        >
          <span className="badge badge-dim">E0 Empty Baseline</span>
          <strong style={{ fontSize: 13, color: 'var(--text)' }}>25 Empty Blocks</strong>
          <span className="small">Pure fiber RTT &amp; clock check</span>
        </button>

        <button
          type="button"
          className="baseline-card"
          onClick={() => applyPreset({ runId: 'E1_k6_wave_60s', origin: 'all', runMode: 'duration', duration: 60, meanInterval: 2.5, txRate: 45, txType: 'mixed', txSchedule: 'wave', presign: false, compete: true })}
        >
          <span className="badge badge-classical">E1 Quick Wave (60s)</span>
          <strong style={{ fontSize: 13, color: 'var(--text)' }}>45 tx/s · Live Sign</strong>
          <span className="small">Fast sawtooth &amp; P2P trickle</span>
        </button>

        <button
          type="button"
          className="baseline-card"
          onClick={() => applyPreset({ runId: 'E1_k6_sat_wave_300s_v2', origin: 'all', runMode: 'duration', duration: 300, meanInterval: 18.0, txRate: 68, txType: 'mixed', txSchedule: 'wave', presign: true, compete: true })}
        >
          <span className="badge badge-classical">E1 Saturated Wave (5m)</span>
          <strong style={{ fontSize: 13, color: 'var(--text)' }}>68 tx/s · 18s Blocks</strong>
          <span className="small">Full 3.996M WU queue &amp; drain</span>
        </button>

        <button
          type="button"
          className="baseline-card"
          onClick={() => applyPreset({ runId: 'E2_k6_p2mr_120s', origin: 'all', runMode: 'duration', duration: 120, meanInterval: 6.0, txRate: 25, txType: 'p2mr', txSchedule: 'wave', presign: false, compete: true })}
        >
          <span className="badge badge-pqc">E2 Post-Quantum</span>
          <strong style={{ fontSize: 13, color: 'var(--text)' }}>P2MR (Dilithium5)</strong>
          <span className="small">Requires p2mr UTXO setup</span>
        </button>
      </div>

      {/* 4 Primary Inputs */}
      <div className="form-grid">
        <div className="field">
          <label>Run Name (Run ID)</label>
          <input value={runId} onChange={e => setRunId(e.target.value)} className="mono" />
        </div>
        {runMode === 'duration' ? (
          <div className="field">
            <label>Duration (seconds)</label>
            <input type="number" min={15} max={3600} step={15} value={duration} onChange={e => setDuration(e.target.value)} />
          </div>
        ) : (
          <div className="field">
            <label>Blocks to Mine</label>
            <input type="number" min={1} max={500} value={blocks} onChange={e => setBlocks(e.target.value)} />
          </div>
        )}
        <div className="field">
          <label>Tx Rate (tx/s · {txSchedule})</label>
          <div style={{ display: 'flex', gap: 6 }}>
            <input type="number" step="1" min={0} value={txRate} onChange={e => onRateChange(e.target.value)} />
            <select value={txSchedule} onChange={e => setTxSchedule(e.target.value)} style={{ width: 'auto' }}>
              <option value="wave">Wave</option>
              <option value="steady">Steady</option>
            </select>
          </div>
        </div>
        <div className="field">
          <label>Poisson Block Mean (seconds)</label>
          <input type="number" step="0.5" min={0.2} value={meanInterval} onChange={e => setMeanInterval(e.target.value)} />
        </div>
      </div>

      {/* Collapsible Advanced Options */}
      <details className="disclosure" style={{ marginBottom: 14 }}>
        <summary>
          Advanced Options · Workload={txType} · Signing={presign ? '--presign' : 'live'} · Race={compete ? 'compete' : origin} · Seed={seed}
        </summary>
        <div className="form-grid" style={{ margin: 0, border: 'none', borderTop: '1px solid var(--border)', borderRadius: 0 }}>
          <div className="field">
            <label>Stop Mode</label>
            <select value={runMode} onChange={e => setRunMode(e.target.value)}>
              <option value="duration">Fixed Duration (seconds)</option>
              <option value="blocks">Fixed Block Count</option>
            </select>
          </div>
          <div className="field">
            <label>Workload Profile</label>
            <select value={txType} onChange={e => setTxType(e.target.value)}>
              {TX_TYPES.map(([val, lbl]) => <option key={val} value={val}>{lbl}</option>)}
            </select>
          </div>
          <div className="field">
            <label>Miner Origin</label>
            <select value={origin} onChange={e => setOrigin(e.target.value)}>
              <option value="all">all (6-node competing)</option>
              {NODES.map(n => <option key={n} value={n}>{n}</option>)}
            </select>
          </div>
          <div className="field">
            <label>Seed</label>
            <input type="number" value={seed} onChange={e => setSeed(e.target.value)} />
          </div>
          <div className="field">
            <label>Clock Gate (ms)</label>
            <input type="number" step="0.5" min={0.5} value={clockGateMs} onChange={e => setClockGateMs(e.target.value)} />
          </div>
          <div className="field">
            <label>Tx Signing Mode</label>
            <button
              type="button"
              className={presign ? 'primary' : ''}
              style={{ width: '100%', justifyContent: 'center' }}
              onClick={() => setPresign(p => !p)}
            >
              {presign ? 'Pre-Signed Burst (--presign)' : 'Live Wallet Sign'}
            </button>
          </div>
          <div className="field">
            <label>Mining Race Mode</label>
            <button
              type="button"
              className={compete ? 'primary' : ''}
              style={{ width: '100%', justifyContent: 'center' }}
              onClick={() => setCompete(c => !c)}
            >
              {compete ? '6-Node Compete (Forks ON)' : 'Sequential Scheduler'}
            </button>
          </div>
        </div>
      </details>

      <div className="row" style={{ marginBottom: 14 }}>
        <button className="primary" onClick={startRun} disabled={isRunning || !runId.trim()}>
          {isRunning ? 'Running Experiment…' : 'Start Telemetry Run'}
        </button>
        {isRunning && <button className="danger" onClick={abortRun}>Abort Job</button>}
        {job && job.status !== 'running' && activeRunId && (
          <Link to={`/analytics?run=${encodeURIComponent(activeRunId)}`}>
            <button>View {activeRunId} Results →</button>
          </Link>
        )}
      </div>

      {error && <div className="error-banner">{error}</div>}

      <div className="card-head"><h3 className="card-title">Live Telemetry Output</h3></div>
      <div className="logbox">
        {logs.length === 0 ? 'Ready. Choose a scenario card or adjust parameters above, then click Start Telemetry Run.' : (
          logs.map((l, i) => (
            <div key={i}>
              <span style={{ color: '#5c6c80' }}>[{new Date(l.ts).toLocaleTimeString()}]</span> {l.line}
            </div>
          ))
        )}
        <div ref={logEndRef} />
      </div>
    </div>
  );
}
