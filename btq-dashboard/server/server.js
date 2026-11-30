import express from 'express';
import path from 'path';
import fs from 'fs';
import { execFile, spawn } from 'child_process';
import { promisify } from 'util';
import { fileURLToPath } from 'url';

const execFileAsync = promisify(execFile);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
app.use(express.json());

const RPC_URL = process.env.RPC_URL || 'http://127.0.0.1:18443';
const RPC_USER = process.env.RPC_USER;
const RPC_PASS = process.env.RPC_PASS;
if (!RPC_USER || !RPC_PASS) throw new Error('RPC_USER and RPC_PASS must be set');

const BTQ_CORE_DIR = process.env.BTQ_CORE_DIR || '/home/ubuntu/btq-core';
const BTQ_PYTHON = process.env.BTQ_PYTHON || `${BTQ_CORE_DIR}/.venv/bin/python`;
const HISTORY_FILE = path.join(__dirname, 'rpc-history.jsonl');
const CACHE_DEPTH = 120;

const REMOTE_SSH = {
  node2: 'ubuntu@84.235.244.35',
  node3: 'ubuntu@130.210.56.76',
  node4: 'ubuntu@132.226.188.199',
  node5: 'ubuntu@139.185.54.59',
  node6: 'ubuntu@139.185.60.229',
};

const VALID_NODES = new Set(['node1', 'node2', 'node3', 'node4', 'node5', 'node6']);
const VALID_ID = /^[A-Za-z0-9._-]+$/;
const VALID_ADDR_TYPES = new Set(['mixed', 'bech32', 'bech32m', 'p2sh-segwit', 'legacy', 'p2mr']);

async function rpcCall(method, params = [], wallet = null, node = 'node1') {
  if (!VALID_NODES.has(node)) throw new Error(`Invalid node: ${node}`);
  if (node === 'node1') {
    const url = wallet ? `${RPC_URL}/wallet/${encodeURIComponent(wallet)}` : RPC_URL;
    const auth = Buffer.from(`${RPC_USER}:${RPC_PASS}`).toString('base64');
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Basic ${auth}` },
      body: JSON.stringify({ jsonrpc: '1.0', id: 'dash', method, params }),
    });
    const data = await res.json();
    if (data.error) throw new Error(data.error.message || JSON.stringify(data.error));
    return data.result;
  }

  if (!/^[a-z0-9_]+$/.test(method)) throw new Error(`Invalid RPC method: ${method}`);
  const cliArgs = ['/home/ubuntu/btq-core/src/btq-cli', '-regtest'];
  if (wallet) cliArgs.push(`-rpcwallet=${wallet}`);
  cliArgs.push(method);
  for (const p of params) {
    if (typeof p === 'boolean' || typeof p === 'number') cliArgs.push(String(p));
    else if (typeof p === 'object' && p !== null) cliArgs.push(JSON.stringify(p));
    else cliArgs.push(String(p));
  }
  const escaped = cliArgs.map(a => `'${a.replace(/'/g, "'\\''")}'`).join(' ');
  const { stdout } = await execFileAsync(
    'ssh',
    ['-o', 'BatchMode=yes', '-o', 'ConnectTimeout=8', REMOTE_SSH[node], escaped],
    { timeout: 25000, maxBuffer: 10 * 1024 * 1024 }
  );
  const trimmed = stdout.trim();
  if (!trimmed) return null;
  try {
    return JSON.parse(trimmed);
  } catch {
    return trimmed;
  }
}

async function runPyJson(scriptRel, args = [], timeout = 90000) {
  const scriptPath = path.join(BTQ_CORE_DIR, scriptRel);
  const { stdout } = await execFileAsync(BTQ_PYTHON, [scriptPath, ...args], {
    cwd: BTQ_CORE_DIR,
    timeout,
    maxBuffer: 20 * 1024 * 1024,
  });
  return JSON.parse(stdout);
}

function logHistory(entry) {
  try { fs.appendFileSync(HISTORY_FILE, JSON.stringify(entry) + '\n'); }
  catch (e) { console.error('history write failed', e); }
}

// ---------------- Block cache (node1) ----------------
const blockCache = new Map();
let cachedTip = -1;

async function refreshBlockCache() {
  try {
    const info = await rpcCall('getblockchaininfo');
    const tip = info.blocks;
    if (tip === cachedTip) return;
    const from = cachedTip === -1 ? Math.max(0, tip - CACHE_DEPTH) : cachedTip + 1;
    for (let h = from; h <= tip; h++) {
      const hash = await rpcCall('getblockhash', [h]);
      const block = await rpcCall('getblock', [hash, 3]);
      blockCache.set(h, block);
    }
    cachedTip = tip;
    for (const h of blockCache.keys()) {
      if (h < tip - CACHE_DEPTH) blockCache.delete(h);
    }
  } catch (e) {
    console.error('block cache refresh failed:', e.message);
  }
}

refreshBlockCache();
setInterval(refreshBlockCache, 2500);

app.get('/api/blocks', (req, res) => {
  const limit = Number(req.query.limit) || 20;
  const slim = req.query.slim === '1';
  const heights = [...blockCache.keys()].sort((a, b) => b - a).slice(0, limit);
  const blocks = heights.map(h => {
    const b = blockCache.get(h);
    if (!slim || !b) return b;
    return {
      hash: b.hash,
      height: b.height,
      time: b.time,
      nTx: b.nTx ?? b.tx?.length ?? 0,
      size: b.size,
      weight: b.weight,
      difficulty: b.difficulty,
    };
  });
  res.json({ tip: cachedTip, blocks });
});

app.get('/api/blocks/hash/:hash', async (req, res) => {
  try {
    let block = [...blockCache.values()].find(b => b.hash === req.params.hash);
    if (!block) {
      if (!/^[a-fA-F0-9]{64}$/.test(req.params.hash)) return res.status(400).json({ error: 'Invalid block hash' });
      block = await rpcCall('getblock', [req.params.hash, 3]);
    }
    res.json(block);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/blocks/height/:height', async (req, res) => {
  try {
    const h = Number(req.params.height);
    if (!Number.isInteger(h) || h < 0) return res.status(400).json({ error: 'Invalid height' });
    let block = blockCache.get(h);
    if (!block) {
      const hash = await rpcCall('getblockhash', [h]);
      block = await rpcCall('getblock', [hash, 3]);
    }
    res.json(block);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ---------------- RPC proxy ----------------
app.post('/api/rpc', async (req, res) => {
  const { method, params = [], wallet = null, node = 'node1' } = req.body;
  const start = Date.now();
  try {
    const result = await rpcCall(method, params, wallet, node);
    logHistory({ timestamp: new Date().toISOString(), node, method, params, wallet, status: 'ok', durationMs: Date.now() - start, result });
    res.json({ result });
    if (method === 'generatetoaddress' || method === 'invalidateblock' || method === 'reconsiderblock') {
      refreshBlockCache();
    }
  } catch (e) {
    logHistory({ timestamp: new Date().toISOString(), node, method, params, wallet, status: 'error', durationMs: Date.now() - start, error: e.message });
    res.status(500).json({ error: e.message });
  }
});

app.get('/api/history', (req, res) => {
  try {
    const lines = fs.existsSync(HISTORY_FILE)
      ? fs.readFileSync(HISTORY_FILE, 'utf-8').trim().split('\n').filter(Boolean)
      : [];
    const entries = lines.slice(-500).reverse().map(l => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
    res.json(entries);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ---------------- Testbed cluster & workload endpoints ----------------
const responseCache = new Map();
const inflightCalls = new Map();

async function cachedCall(key, ttlMs, fresh, fn) {
  const now = Date.now();
  const cached = responseCache.get(key);
  if (!fresh && cached && now - cached.ts < ttlMs) {
    return cached.data;
  }
  if (inflightCalls.has(key)) {
    return inflightCalls.get(key);
  }
  const p = (async () => {
    try {
      const data = await fn();
      responseCache.set(key, { ts: Date.now(), data });
      return data;
    } finally {
      inflightCalls.delete(key);
    }
  })();
  inflightCalls.set(key, p);
  return p;
}

app.get('/api/cluster/status', async (req, res) => {
  try {
    const fresh = req.query.fresh === '1';
    res.json(await cachedCall('status', 8000, fresh, () => runPyJson('deploy/cluster_inspect.py', ['status'])));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/cluster/peers', async (req, res) => {
  try {
    const fresh = req.query.fresh === '1';
    res.json(await cachedCall('peers', 8000, fresh, () => runPyJson('deploy/cluster_inspect.py', ['peers'])));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/cluster/block-check', async (req, res) => {
  try {
    const target = String(req.query.target || '').trim();
    if (target && !/^[A-Za-z0-9]+$/.test(target)) throw new Error('Invalid block height or hash');
    const args = ['block-check'];
    if (target) args.push('--target', target);
    res.json(await runPyJson('deploy/cluster_inspect.py', args));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/cluster/mempool', async (req, res) => {
  try {
    const fresh = req.query.fresh === '1';
    res.json(await cachedCall('mempool', 4000, fresh, () => runPyJson('deploy/cluster_inspect.py', ['mempool'])));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/testbed/wallets', async (req, res) => {
  try {
    const fresh = req.query.fresh === '1';
    res.json(await cachedCall('wallets', 8000, fresh, () => runPyJson('deploy/tx_workload.py', ['status', '--json'])));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/testbed/wallet-map', async (req, res) => {
  try {
    const fresh = req.query.fresh === '1';
    res.json(await cachedCall('wallet_map', 30000, fresh, () => runPyJson('deploy/cluster_inspect.py', ['wallet-map'])));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/testbed/profile', async (req, res) => {
  try {
    const { stdout } = await execFileAsync(
      BTQ_PYTHON,
      ['-c', 'import json, yaml; print(json.dumps(yaml.safe_load(open("deploy/workload_profile.yaml"))))'],
      { cwd: BTQ_CORE_DIR, timeout: 10000 }
    );
    res.json(JSON.parse(stdout));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/testbed/tx/create', async (req, res) => {
  const start = Date.now();
  try {
    const {
      fromNode = 'node1',
      fromWallet = 'retail_modern',
      toNode = 'node3',
      toWallet = 'retail_modern',
      toAddress = '',
      addrType = 'bech32',
      nIn = 1,
      nOut = 2,
      dryRun = false,
    } = req.body;
    if (!VALID_NODES.has(fromNode)) throw new Error('Invalid fromNode');
    if (!VALID_NODES.has(toNode)) throw new Error('Invalid toNode');
    if (!VALID_ID.test(fromWallet) || !VALID_ID.test(toWallet)) throw new Error('Invalid wallet name');
    if (!VALID_ADDR_TYPES.has(addrType)) throw new Error('Invalid addrType');
    const cleanToAddress = String(toAddress || '').trim();
    if (cleanToAddress && !/^[A-Za-z0-9]+$/.test(cleanToAddress)) throw new Error('Invalid toAddress');

    const args = [
      'send-custom',
      '--from-node', fromNode,
      '--from-wallet', fromWallet,
      '--to-node', toNode,
      '--to-wallet', toWallet,
      '--addr-type', addrType,
      '--n-in', String(Math.max(1, Math.min(10, Number(nIn) || 1))),
      '--n-out', String(Math.max(1, Math.min(10, Number(nOut) || 2))),
    ];
    if (cleanToAddress) args.push('--to-address', cleanToAddress);
    if (dryRun) args.push('--dry-run');

    const result = await runPyJson('deploy/tx_workload.py', args);
    logHistory({ timestamp: new Date().toISOString(), node: fromNode, method: dryRun ? 'tx_preview' : 'tx_broadcast', params: args, wallet: fromWallet, status: 'ok', durationMs: Date.now() - start, result: { txid: result.txid, weight: result.weight } });
    res.json(result);
  } catch (e) {
    logHistory({ timestamp: new Date().toISOString(), node: 'node1', method: 'tx_broadcast', params: req.body, wallet: null, status: 'error', durationMs: Date.now() - start, error: e.message });
    res.status(500).json({ error: e.message });
  }
});

app.post('/api/testbed/mine', async (req, res) => {
  const start = Date.now();
  try {
    const { node = 'node1', blocks = 1, seed = 7, address = '' } = req.body;
    if (node !== 'all' && !VALID_NODES.has(node)) throw new Error('Invalid miner node');
    if (address && !/^[A-Za-z0-9]+$/.test(address)) throw new Error('Invalid mining address');
    const count = Math.max(1, Math.min(100, Number(blocks) || 1));
    const args = ['mine', '--node', node, '--blocks', String(count), '--seed', String(Number(seed) || 7)];
    if (address) args.push('--address', address);
    const result = await runPyJson('deploy/cluster_inspect.py', args, 120000);
    await refreshBlockCache();
    logHistory({ timestamp: new Date().toISOString(), node, method: 'mine_blocks', params: { count, seed }, wallet: 'miner', status: 'ok', durationMs: Date.now() - start, result });
    res.json(result);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ---------------- Experiment analytics endpoints ----------------
app.get('/api/experiments/runs', async (req, res) => {
  try { res.json(await runPyJson('deploy/analyze_baseline.py', ['--list-runs', '--json'])); }
  catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/experiments/runs/:runId', async (req, res) => {
  try {
    const { runId } = req.params;
    if (!VALID_ID.test(runId)) throw new Error('Invalid runId');
    const args = [runId, '--json'];
    if (req.query.origin) {
      if (!VALID_NODES.has(req.query.origin)) throw new Error('Invalid origin');
      args.push('--origin', req.query.origin);
    }
    res.json(await runPyJson('deploy/analyze_baseline.py', args));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/experiments/runs/:runId/replay', async (req, res) => {
  try {
    const { runId } = req.params;
    if (!VALID_ID.test(runId)) throw new Error('Invalid runId');
    const fresh = req.query.fresh === '1';
    res.json(await cachedCall(`replay_${runId}`, 60000, fresh, () => runPyJson('deploy/cluster_inspect.py', ['run-replay', runId])));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/experiments/runs/:runId/timeseries', async (req, res) => {
  try {
    const { runId } = req.params;
    if (!VALID_ID.test(runId)) throw new Error('Invalid runId');
    const fresh = req.query.fresh === '1';
    res.json(await cachedCall(`ts_${runId}`, 60000, fresh, () => runPyJson('deploy/cluster_inspect.py', ['run-timeseries', runId])));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/experiments/pair', async (req, res) => {
  try {
    const fwd = String(req.query.fwd || '');
    const rev = String(req.query.rev || '');
    if (!VALID_ID.test(fwd) || !VALID_ID.test(rev)) throw new Error('Invalid runId');
    res.json(await runPyJson('deploy/analyze_baseline.py', ['--pair', fwd, rev, '--json']));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ---------------- Managed background jobs + SSE ----------------
let activeJob = null;
let lastJob = null;

function startJob(kind, scriptRel, args) {
  if (activeJob) throw new Error(`Another job (${activeJob.kind}: ${activeJob.id}) is currently running`);
  const id = `${kind}_${Date.now()}`;
  const proc = spawn(BTQ_PYTHON, [path.join(BTQ_CORE_DIR, scriptRel), ...args], { cwd: BTQ_CORE_DIR });
  const job = {
    id,
    kind,
    args,
    status: 'running',
    startedAt: new Date().toISOString(),
    finishedAt: null,
    exitCode: null,
    logs: [],
    listeners: new Set(),
    proc,
  };
  activeJob = job;
  lastJob = job;

  const pushChunk = (chunk, isErr = false) => {
    const lines = chunk.toString().split('\n');
    for (const line of lines) {
      if (!line) continue;
      const entry = { ts: new Date().toISOString(), line: isErr ? `[stderr] ${line}` : line };
      job.logs.push(entry);
      if (job.logs.length > 2000) job.logs.shift();
      for (const listener of job.listeners) {
        listener.write(`event: log\ndata: ${JSON.stringify(entry)}\n\n`);
      }
    }
  };

  proc.stdout.on('data', d => pushChunk(d, false));
  proc.stderr.on('data', d => pushChunk(d, true));
  proc.on('close', code => {
    job.status = code === 0 ? 'completed' : 'failed';
    job.exitCode = code;
    job.finishedAt = new Date().toISOString();
    activeJob = null;
    refreshBlockCache();
    for (const listener of job.listeners) {
      listener.write(`event: done\ndata: ${JSON.stringify({ status: job.status, exitCode: code })}\n\n`);
      listener.end();
    }
    job.listeners.clear();
  });
  return job;
}

app.get('/api/jobs/current', (req, res) => {
  const j = activeJob || lastJob;
  if (!j) return res.json({ job: null });
  res.json({
    job: {
      id: j.id,
      kind: j.kind,
      args: j.args,
      status: j.status,
      startedAt: j.startedAt,
      finishedAt: j.finishedAt,
      exitCode: j.exitCode,
      logs: j.logs,
    },
  });
});

app.get('/api/jobs/:jobId/stream', (req, res) => {
  const j = (activeJob && activeJob.id === req.params.jobId)
    ? activeJob
    : (lastJob && lastJob.id === req.params.jobId ? lastJob : null);
  if (!j) return res.status(404).json({ error: 'Job not found' });

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  for (const entry of j.logs) {
    res.write(`event: log\ndata: ${JSON.stringify(entry)}\n\n`);
  }
  if (j.status !== 'running') {
    res.write(`event: done\ndata: ${JSON.stringify({ status: j.status, exitCode: j.exitCode })}\n\n`);
    res.end();
    return;
  }
  j.listeners.add(res);
  req.on('close', () => j.listeners.delete(res));
});

app.post('/api/jobs/abort', (req, res) => {
  if (!activeJob) return res.json({ aborted: false });
  activeJob.proc.kill('SIGTERM');
  res.json({ aborted: true, id: activeJob.id });
});

app.post('/api/testbed/wallets/setup', (req, res) => {
  try {
    const { addrType = 'mixed', scale = 1.0, seed = 7 } = req.body;
    if (!VALID_ADDR_TYPES.has(addrType)) throw new Error('Invalid addrType');
    const s = Math.max(0.1, Math.min(5.0, Number(scale) || 1.0));
    const job = startJob('wallet_setup', 'deploy/tx_workload.py', [
      'setup', '--addr-type', addrType, '--scale', String(s), '--seed', String(Number(seed) || 7),
    ]);
    res.json({ jobId: job.id });
  } catch (e) { res.status(409).json({ error: e.message }); }
});

app.post('/api/experiments/run', (req, res) => {
  try {
    const {
      runId,
      origin = 'all',
      blocks = 15,
      duration = 0,
      seed = 7,
      meanInterval = 2.0,
      txRate = 4.0,
      txType = 'mixed',
      txSchedule = 'steady',
      presign = false,
      clockGateMs = 2.5,
      compete = false,
    } = req.body;
    if (!runId || !VALID_ID.test(runId)) throw new Error('Valid runId is required (alphanumeric, _, -, .)');
    if (origin !== 'all' && !VALID_NODES.has(origin)) throw new Error('Invalid origin');
    if (!VALID_ADDR_TYPES.has(txType)) throw new Error('Invalid txType');
    if (txSchedule !== 'steady' && txSchedule !== 'wave') throw new Error('Invalid txSchedule');

    const durSec = Number(duration) > 0 ? Math.max(15, Math.min(3600, Number(duration))) : 0;
    const args = [
      runId,
      '--origin', origin,
      '--blocks', String(Math.max(1, Math.min(500, Number(blocks) || 15))),
      '--seed', String(Number(seed) || 7),
      '--mean-interval', String(Math.max(0.15, Number(meanInterval) || 2.0)),
      '--tx-rate', String(Math.max(0, Number(txRate) || 0)),
      '--tx-type', txType,
      '--tx-schedule', txSchedule,
      '--clock-gate-ms', String(Math.max(0.5, Number(clockGateMs) || 2.5)),
    ];
    if (durSec > 0) args.push('--duration', String(durSec));
    if (presign) args.push('--presign');
    if (compete) args.push('--compete');
    const job = startJob('telemetry_run', 'deploy/run_telemetry.py', args);
    res.json({ jobId: job.id });
  } catch (e) { res.status(409).json({ error: e.message }); }
});

app.use(express.static(path.join(__dirname, '../frontend/dist')));
app.get('/*splat', (req, res) => res.sendFile(path.join(__dirname, '../frontend/dist/index.html')));

app.listen(Number(process.env.PORT || 4000), process.env.HOST || '127.0.0.1', () => {
  console.log('BTQ admin & testbed dashboard listening locally');
});
