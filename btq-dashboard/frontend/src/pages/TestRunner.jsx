import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiGet, apiPost } from '../api';

const NODES = ['node1', 'node2', 'node3', 'node4', 'node5', 'node6'];
const TX_TYPES = [
  ['mixed', 'mixed (E1 Calibrated)'],
  ['p2mr', 'p2mr (E2 Dilithium5)'],
  ['bech32m', 'bech32m (P2TR)'],
  ['bech32', 'bech32 (P2WPKH)'],
  ['p2sh-segwit', 'p2sh-segwit'],
  ['legacy', 'legacy (P2PKH)'],
];

export default function TestRunner() {
  const [runId, setRunId] = useState('E1_dash_run');
  const [origin, setOrigin] = useState('all');
  const [runMode, setRunMode] = useState('duration');
  const [duration, setDuration] = useState(120);
  const [blocks, setBlocks] = useState(30);
  const [seed, setSeed] = useState(101);
  const [meanInterval, setMeanInterval] = useState(2.0);
  const [txRate, setTxRate] = useState(40);
  const [txType, setTxType] = useState('mixed');
  const [txSchedule, setTxSchedule] = useState('steady');
  const [presign, setPresign] = useState(false);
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

  return (
    <div>
      <div className="page-head">
        <div>
          <h1 className="page-title">Run Experiment</h1>
          <p className="page-sub">Launch `run_telemetry.py` across all 4 VMs with live ZMQ capture and SQLite archival.</p>
        </div>
        <div className="row" style={{ margin: 0 }}>
          <button onClick={() => { setRunMode('duration'); setDuration(120); setTxType('mixed'); setTxRate(175); setTxSchedule('wave'); setPresign(true); setMeanInterval(8.0); setOrigin('all'); setCompete(true); setRunId('E1_k6_sat_wave_120s'); }}>
            Preset: E1 Saturated Wave (120s)
          </button>
          <button onClick={() => { setRunMode('duration'); setDuration(120); setTxType('mixed'); setTxRate(40); setTxSchedule('wave'); setPresign(false); setMeanInterval(2.0); setOrigin('all'); setCompete(true); setRunId('E1_wave_120s'); }}>
            Preset: E1 Wave (120s)
          </button>
          <button onClick={() => { setRunMode('duration'); setDuration(120); setTxType('mixed'); setTxRate(40); setTxSchedule('steady'); setPresign(false); setMeanInterval(2.0); setOrigin('all'); setCompete(true); setRunId('E1_steady_120s'); }}>
            Preset: E1 Steady (120s)
          </button>
          <button onClick={() => { setRunMode('duration'); setDuration(120); setTxType('p2mr'); setTxRate(25); setTxSchedule('wave'); setPresign(false); setMeanInterval(2.0); setOrigin('all'); setCompete(true); setRunId('E2_p2mr_120s'); }}>
            Preset: E2 P2MR (120s)
          </button>
          <button onClick={checkPreflight}>Recheck Preflight</button>
        </div>
      </div>

      {/* Visual Preflight Strip */}
      <div className="row" style={{ marginBottom: 14 }}>
        <span className={`badge ${preflight?.pass ? 'badge-ok' : 'badge-warn'}`}>
          Mesh Gate: {preflight ? (preflight.pass ? 'PASS (4/4)' : 'ISSUE') : 'Checking…'}
        </span>
        <span className={`badge ${maxClk <= Number(clockGateMs) ? 'badge-ok' : 'badge-fail'}`}>
          Chrony RMS Max: {maxClk.toFixed(3)} ms (gate {clockGateMs} ms)
        </span>
        {job && (
          <span className={`badge ${job.status === 'completed' || job.status === 'ok' ? 'badge-ok' : job.status === 'running' ? 'badge-warn' : 'badge-fail'}`}>
            Job {job.id}: {job.status}
          </span>
        )}
      </div>

      <div className="form-grid">
        <div className="field">
          <label>Run ID</label>
          <input value={runId} onChange={e => setRunId(e.target.value)} className="mono" />
        </div>
        <div className="field">
          <label>Miner Origin</label>
          <select value={origin} onChange={e => setOrigin(e.target.value)}>
            <option value="all">all / multi-miner</option>
            {NODES.map(n => <option key={n} value={n}>{n}</option>)}
          </select>
        </div>
        <div className="field">
          <label>Run Stop Condition</label>
          <select value={runMode} onChange={e => setRunMode(e.target.value)}>
            <option value="duration">Fixed Duration (seconds)</option>
            <option value="blocks">Fixed Block Count</option>
          </select>
        </div>
        {runMode === 'duration' ? (
          <div className="field">
            <label>Duration (seconds)</label>
            <input type="number" min={15} max={3600} step={15} value={duration} onChange={e => setDuration(e.target.value)} />
          </div>
        ) : (
          <div className="field">
            <label>Blocks</label>
            <input type="number" min={1} max={500} value={blocks} onChange={e => setBlocks(e.target.value)} />
          </div>
        )}
        <div className="field">
          <label>Seed</label>
          <input type="number" value={seed} onChange={e => setSeed(e.target.value)} />
        </div>
        <div className="field">
          <label>Poisson Block Mean (s)</label>
          <input type="number" step="0.1" min={0.2} value={meanInterval} onChange={e => setMeanInterval(e.target.value)} />
        </div>
        <div className="field">
          <label>Tx Rate (tx/s)</label>
          <input type="number" step="0.5" min={0} value={txRate} onChange={e => setTxRate(e.target.value)} />
        </div>
        <div className="field">
          <label>Tx Load Schedule</label>
          <select value={txSchedule} onChange={e => setTxSchedule(e.target.value)}>
            <option value="steady">Steady Poisson Rate</option>
            <option value="wave">3-Phase Wave (Warmup → Burst → Drain)</option>
          </select>
        </div>
        <div className="field">
          <label>Workload Profile</label>
          <select value={txType} onChange={e => setTxType(e.target.value)}>
            {TX_TYPES.map(([val, lbl]) => <option key={val} value={val}>{lbl}</option>)}
          </select>
        </div>
        <div className="field">
          <label>Clock Gate (ms)</label>
          <input type="number" step="1" min={1} value={clockGateMs} onChange={e => setClockGateMs(e.target.value)} />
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
            {compete ? '4-Node Compete (Forks ON)' : 'Sequential Scheduler'}
          </button>
        </div>
      </div>

      <div className="row" style={{ marginBottom: 14 }}>
        <button className="primary" onClick={startRun} disabled={isRunning || !runId.trim()}>
          {isRunning ? 'Running Experiment…' : 'Start Telemetry Run'}
        </button>
        {isRunning && <button className="danger" onClick={abortRun}>Abort Job</button>}
        {job && job.status !== 'running' && activeRunId && (
          <Link to={`/analytics?run=${encodeURIComponent(activeRunId)}`}>
            <button>View {activeRunId} Charts →</button>
          </Link>
        )}
      </div>

      {error && <div className="error-banner">{error}</div>}

      <div className="card-head"><h3 className="card-title">Live Output Stream</h3></div>
      <div className="logbox">
        {logs.length === 0 ? 'Ready. Choose a preset above or configure parameters, then click Start Telemetry Run.' : (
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
