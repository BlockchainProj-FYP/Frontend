import { Routes, Route, NavLink, Link, useLocation } from 'react-router-dom';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { subscribe, getCommands } from './commandStore';
import { subscribeNode, getSelectedNode, setSelectedNode } from './nodeStore';
import { setCached } from './cacheStore';
import { apiGet } from './api';
import Overview from './pages/Overview';
import MeshPeers from './pages/MeshPeers';
import Blocks from './pages/Blocks';
import Wallets from './pages/Wallets';
import TxStudio from './pages/TxStudio';
import Mining from './pages/Mining';
import Mempool from './pages/Mempool';
import TestRunner from './pages/TestRunner';
import Analytics from './pages/Analytics';
import HowItWorks from './pages/HowItWorks';
import Addresses from './pages/Addresses';
import Console from './pages/Console';
import Transactions from './pages/Transactions';
import Deployments from './pages/Deployments';
import History from './pages/History';

const PRIMARY_NAV = [
  { to: '/', label: 'Network', icon: '◈', end: true },
  { to: '/analytics', label: 'Results', icon: '◔' },
  { to: '/tests', label: 'Run Test', icon: '▶' },
];

const TOOL_ITEMS = [
  { to: '/mempool', label: 'Live Mempool', icon: '▤' },
  { to: '/mesh', label: 'Mesh Matrix', icon: '☍' },
  { to: '/tx-studio', label: 'Create Tx', icon: '⇄' },
  { to: '/wallets', label: 'Role Wallets', icon: '◫' },
  { to: '/mining', label: 'Mine Blocks', icon: '⛏' },
  { to: '/blocks', label: 'Blocks & Parity', icon: '▦' },
  { to: '/console', label: 'RPC Console', icon: '⌘' },
  { to: '/addresses', label: 'Addresses', icon: '⌖' },
];

const TOOL_PATHS = new Set([
  ...TOOL_ITEMS.map(t => t.to),
  '/transactions',
  '/deployments',
  '/history',
]);

export default function App() {
  const location = useLocation();
  const commands = useSyncExternalStore(subscribe, getCommands);
  const selectedNode = useSyncExternalStore(subscribeNode, getSelectedNode);
  const isToolRoute = TOOL_PATHS.has(location.pathname);
  const [toolsOpen, setToolsOpen] = useState(() => TOOL_PATHS.has(location.pathname));
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [pulse, setPulse] = useState(null);

  useEffect(() => {
    if (isToolRoute) setToolsOpen(true);
  }, [isToolRoute]);

  useEffect(() => {
    let active = true;
    const poll = () => {
      apiGet('/api/cluster/status')
        .then(d => {
          setCached('cluster', d);
          if (active) setPulse(d);
        })
        .catch(() => {});
    };
    poll();
    const id = setInterval(poll, 20000);
    return () => { active = false; clearInterval(id); };
  }, []);

  const tipHeight = pulse?.nodes?.[0]?.mesh?.height;
  const meshPass = pulse?.pass;
  const nodeCount = pulse?.nodes?.length || 6;

  return (
    <div className="shell">
      <nav className="sidenav">
        <Link to="/" className="brand-wrap" style={{ display: 'block' }}>
          <div className="brand">
            <span className="brand-dot" />
            <span>BTQ Testbed</span>
          </div>
          <div className="brand-sub">6-Node · BIP-361 Research</div>
        </Link>

        <div className="nav-group">
          <div className="nav-group-label">Observatory</div>
          {PRIMARY_NAV.map(item => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => (isActive ? 'navlink active' : 'navlink')}
            >
              <span className="nav-icon">{item.icon}</span>
              <span>{item.label}</span>
            </NavLink>
          ))}
        </div>

        <div className="nav-group" style={{ marginTop: 6 }}>
          <button
            type="button"
            className="tools-toggle"
            onClick={() => setToolsOpen(o => !o)}
          >
            <span>Dev Tools ({TOOL_ITEMS.length})</span>
            <span>{toolsOpen ? '▾' : '▸'}</span>
          </button>
          {toolsOpen && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2, marginTop: 4 }}>
              {TOOL_ITEMS.map(item => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) => (isActive ? 'navlink active' : 'navlink')}
                >
                  <span className="nav-icon">{item.icon}</span>
                  <span>{item.label}</span>
                </NavLink>
              ))}
            </div>
          )}
        </div>

        {isToolRoute && (
          <div className="nav-footer">
            <label>Target RPC Node</label>
            <select value={selectedNode} onChange={e => setSelectedNode(e.target.value)}>
              <option value="node1">node1 · Dubai-A</option>
              <option value="node2">node2 · Dubai-A</option>
              <option value="node5">node5 · Dubai-B</option>
              <option value="node6">node6 · Dubai-B</option>
              <option value="node3">node3 · Mumbai</option>
              <option value="node4">node4 · Mumbai</option>
            </select>
          </div>
        )}
      </nav>

      <div className="main-col">
        <header className="topbar">
          <div className="topbar-left">
            <span className="pill">
              <span className={`dot ${meshPass === true ? 'green' : meshPass === false ? 'red' : 'amber'}`} />
              <span>Mesh</span>
              <strong>{meshPass === true ? `${nodeCount}/${nodeCount} PASS` : meshPass === false ? 'ISSUE' : 'Checking…'}</strong>
            </span>
            <span className="pill">
              <span>Tip</span>
              <strong className="mono">{tipHeight != null ? `#${tipHeight}` : '…'}</strong>
            </span>
            <span className="pill">
              <span>Cap</span>
              <strong className="mono">3.996M WU</strong>
            </span>
            {isToolRoute && (
              <span className="pill">
                <span>RPC</span>
                <strong className="mono">{selectedNode}</strong>
              </span>
            )}
          </div>

          <div className="topbar-right">
            <Link to="/guide"><button>? Guide</button></Link>
            <button onClick={() => setDrawerOpen(true)}>
              Activity ({commands.length})
            </button>
          </div>
        </header>

        <main className="content">
          <Routes>
            <Route path="/" element={<Overview />} />
            <Route path="/cluster" element={<Overview />} />
            <Route path="/overview" element={<Overview />} />
            <Route path="/analytics" element={<Analytics />} />
            <Route path="/tests" element={<TestRunner />} />
            <Route path="/guide" element={<HowItWorks />} />
            <Route path="/mesh" element={<MeshPeers />} />
            <Route path="/blocks" element={<Blocks />} />
            <Route path="/wallets" element={<Wallets />} />
            <Route path="/tx-studio" element={<TxStudio />} />
            <Route path="/mining" element={<Mining />} />
            <Route path="/mempool" element={<Mempool />} />
            <Route path="/addresses" element={<Addresses />} />
            <Route path="/transactions" element={<Transactions />} />
            <Route path="/deployments" element={<Deployments />} />
            <Route path="/console" element={<Console />} />
            <Route path="/history" element={<History />} />
          </Routes>
        </main>
      </div>

      {drawerOpen && (
        <div className="drawer-overlay" onClick={() => setDrawerOpen(false)}>
          <aside className="drawer" onClick={e => e.stopPropagation()}>
            <div className="card-head" style={{ marginBottom: 0 }}>
              <h3 className="card-title">Recent RPC &amp; CLI Activity</h3>
              <button onClick={() => setDrawerOpen(false)}>Close</button>
            </div>
            <div className="drawer-body">
              {commands.length === 0 && (
                <div className="small">No actions triggered in this session yet.</div>
              )}
              {commands.slice(0, 30).map(c => <CommandRow key={c.id} c={c} />)}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}

function CommandRow({ c }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={`cmdrow ${c.status}`} onClick={() => setOpen(o => !o)}>
      <div className="cmdrow-cli">{c.cliString}</div>
      <div className="cmdrow-meta">{c.durationMs}ms · {c.status}</div>
      {open && <pre className="cmdrow-result">{JSON.stringify(c.result, null, 2)?.slice(0, 1000)}</pre>}
    </div>
  );
}
