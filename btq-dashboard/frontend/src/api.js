import { pushCommand } from './commandStore';
import { getSelectedNode } from './nodeStore';

function formatParam(p) {
  if (typeof p === 'string') return `"${p}"`;
  if (typeof p === 'object') return `'${JSON.stringify(p)}'`;
  return String(p);
}

export async function rpc(method, params = [], wallet = null, node = null) {
  const targetNode = node || getSelectedNode();
  const prefix = `[${targetNode}] ` + (wallet ? `btq-cli -rpcwallet=${wallet} ` : 'btq-cli ');
  const cliString = prefix + method + ' ' + params.map(formatParam).join(' ');
  const start = performance.now();
  const res = await fetch('/api/rpc', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ method, params, wallet, node: targetNode }),
  });
  const data = await res.json();
  const durationMs = Math.round(performance.now() - start);
  const base = { method, params, wallet, node: targetNode, cliString: cliString.trim(), durationMs, timestamp: new Date().toISOString() };
  if (!res.ok) {
    pushCommand({ ...base, status: 'error', result: data.error });
    throw new Error(data.error);
  }
  pushCommand({ ...base, status: 'ok', result: data.result });
  return data.result;
}

export async function apiGet(path, label = null) {
  const start = performance.now();
  const res = await fetch(path);
  const data = await res.json();
  const durationMs = Math.round(performance.now() - start);
  if (label) {
    pushCommand({
      cliString: label,
      durationMs,
      timestamp: new Date().toISOString(),
      status: res.ok ? 'ok' : 'error',
      result: res.ok ? data : data.error,
    });
  }
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

export async function apiPost(path, body = {}, label = null) {
  const start = performance.now();
  const res = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  const durationMs = Math.round(performance.now() - start);
  if (label) {
    pushCommand({
      cliString: label,
      durationMs,
      timestamp: new Date().toISOString(),
      status: res.ok ? 'ok' : 'error',
      result: res.ok ? data : data.error,
    });
  }
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}
