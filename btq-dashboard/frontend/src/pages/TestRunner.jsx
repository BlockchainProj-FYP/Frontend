import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiGet, apiPost } from '../api';

const NODES = ['node1', 'node2', 'node3', 'node4'];
const TX_TYPES = ['calibrated', 'mixed', 'bech32m', 'bech32', 'p2pkh', 'p2sh', 'p2mr'];

export default function TestRunner() {
  const [runId, setRunId] = useState('E1_dash_1');
  const [origin, setOrigin] = useState('node1');
  const [blocks, setBlocks] = useState(10);
  const [seed, setSeed] = useState(101);
  const [meanInterval, setMeanInterval] = useState(5);
  const [txRate, setTxRate] = useState(1.0);
  const [txType, setTxType] = useState('calibrated');
  const [clockGateMs, setClockGateMs] = useState(15.0);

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

  useEffect(() => {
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
      const res = await apiPost('/api/experiments/run', {
        runId: runId.trim(),
        origin,
        blocks: Number(blocks),
        seed: Number(seed),
        meanInterval: Number(meanInterval),
        txRate: Number(txRate),
        txType,
        clockGateMs: Number(clockGateMs),
      });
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
  const activeRunId = job?.args?.runId || runId;

  return (
    <div>
      <h1>Telemetry Test Runner</h1>
      <p className="small">
        Executes <code>deploy/run_telemetry.py</code> on the cluster, streaming ZMQ collector setup, workload generation,
        block mining, and PostgreSQL/SQLite archiving live over SSE.
      </p>

      <div className="form-grid">
        <div className="field">
          <label>Run ID</label>
          <input value={runId} onChange={e => setRunId(e.target.value)} className="mono" />
        </div>
        <div className="field">
          <label>Origin Node</label>
          <select value={origin} onChange={e => setOrigin(e.target.value)}>
            {NODES.map(n => <option key={n} value={n}>{n}</option>)}
            <option value="mixed">mixed</option>
          </select>
        </div>
        <div className="field">
          <label>Blocks</label>
          <input type="number" min={1} max={500} value={blocks} onChange={e => setBlocks(e.target.value)} />
        </div>
        <div className="field">
          <label>PRNG Seed</label>
          <input type="number" value={seed} onChange={e => setSeed(e.target.value)} />
        </div>
        <div className="field">
          <label>Mean Block Interval (s)</label>
          <input type="number" step="0.5" min={1} value={meanInterval} onChange={e => setMeanInterval(e.target.value)} />
        </div>
        <div className="field">
          <label>Tx Rate (tx/s)</label>
          <input type="number" step="0.1" min={0} value={txRate} onChange={e => setTxRate(e.target.value)} />
        </div>
        <div className="field">
          <label>Workload Tx Type</label>
          <select value={txType} onChange={e => setTxType(e.target.value)}>
            {TX_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
          </select>
        </div>
        <div className="field">
          <label>Clock Gate (ms)</label>
          <input type="number" step="1" min={1} value={clockGateMs} onChange={e => setClockGateMs(e.target.value)} />
        </div>
      </div>

      <div className="row">
        <button onClick={startRun} disabled={isRunning || !runId.trim()}>
          {isRunning ? 'Job Running…' : 'Start Telemetry Run'}
        </button>
        {isRunning && (
          <button className="danger" onClick={abortRun}>Abort Running Job</button>
        )}
        {job && job.status !== 'running' && activeRunId && (
          <Link to={`/analytics?run=${encodeURIComponent(activeRunId)}`}>
            <button>Inspect {activeRunId} in Analytics</button>
          </Link>
        )}
      </div>

      {error && <div className="error">{error}</div>}

      {job && (
        <div className="card" style={{ marginBottom: 12 }}>
          <div className="row" style={{ margin: 0, justifyContent: 'space-between' }}>
            <div>
              <strong>Active / Last Job:</strong> <span className="mono">{job.id}</span> ({job.kind})
            </div>
            <span className={`badge ${job.status === 'ok' ? 'badge-ok' : job.status === 'running' ? 'badge-warn' : 'badge-fail'}`}>
              {job.status} {job.exitCode !== null && job.exitCode !== undefined ? `(exit ${job.exitCode})` : ''}
            </span>
          </div>
        </div>
      )}

      <h2>Live Output Stream</h2>
      <div className="logbox">
        {logs.length === 0 ? 'No job output yet. Start a telemetry run or UTXO setup to view live logs.' : (
          logs.map((l, i) => (
            <div key={i}>
              <span style={{ color: '#666' }}>[{new Date(l.ts).toLocaleTimeString()}]</span> {l.line}
            </div>
          ))
        )}
        <div ref={logEndRef} />
      </div>
    </div>
  );
}
