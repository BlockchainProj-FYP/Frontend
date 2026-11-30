import { Routes, Route, NavLink, Link } from 'react-router-dom';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { subscribe, getCommands } from './commandStore';
import { subscribeNode, getSelectedNode, setSelectedNode } from './nodeStore';
import { setCached } from './cacheStore';
import { apiGet } from './api';
import Landing from './pages/Landing';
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
import Transactions from './pages/Transactions';
import Deployments from './pages/Deployments';
import Console from './pages/Console';
import History from './pages/History';

const NAV_GROUPS = [
  {
    label: 'Start Here',
    items: [
      { to: '/', label: 'Welcome & Tutorial', icon: '★', end: true },
    ],
  },
  {
    label: 'Cluster Live',
    items: [
      { to: '/cluster', label: 'Overview & Topology', icon: '◈' },
      { to: '/mesh', label: 'Mesh & Peers', icon: '☍' },
      { to: '/mempool', label: 'Live Mempool', icon: '▤' },
    ],
  },
  {
    label: 'Telemetry & Guide',
    items: [
      { to: '/analytics', label: 'Past Telemetry', icon: '◔' },
      { to: '/guide', label: 'How It Works', icon: '◎' },
      { to: '/tests', label: 'Run Experiment', icon: '▶' },
    ],
  },
  {
    label: 'Workbench',
    items: [
      { to: '/tx-studio', label: 'Create Transaction', icon: '⇄' },
      { to: '/wallets', label: 'Role Wallets', icon: '◫' },
      { to: '/mining', label: 'Mine Blocks', icon: '⛏' },
    ],
  },
  {
    label: 'Node & Chain',
    items: [
      { to: '/blocks', label: 'Blocks & Parity', icon: '▦' },
      { to: '/addresses', label: 'Node RPC', icon: '⌘' },
    ],
  },
];

export default function App() {
  const commands = useSyncExternalStore(subscribe, getCommands);
  const selectedNode = useSyncExternalStore(subscribeNode, getSelectedNode);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [pulse, setPulse] = useState(null);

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

  return (
    <div className="shell">
      <nav className="sidenav">
        <Link to="/" className="brand-wrap" style={{ display: 'block' }}>
          <div className="brand">
            <span className="brand-dot" />
            <span>BTQ Testbed</span>
          </div>
          <div className="brand-sub">6-VM Geo-Distributed Mesh</div>
        </Link>

        {NAV_GROUPS.map(group => (
          <div key={group.label} className="nav-group">
            <div className="nav-group-label">{group.label}</div>
            {group.items.map(item => (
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
        ))}

        <div className="nav-footer">
          <label>Target RPC Node</label>
          <select value={selectedNode} onChange={e => setSelectedNode(e.target.value)}>
            <option value="node1">node1 · VM 145 (Hussain)</option>
            <option value="node2">node2 · VM 84 (Hussain)</option>
            <option value="node3">node3 · VM 130 (Abyaan)</option>
            <option value="node4">node4 · VM 132 (Abyaan)</option>
            <option value="node5">node5 · DRP-1 (Dubai)</option>
            <option value="node6">node6 · DRP-2 (Dubai)</option>
          </select>
        </div>
      </nav>

      <div className="main-col">
        <header className="topbar">
          <div className="topbar-left">
            <span className="pill">
              <span className={`dot ${meshPass === true ? 'green' : meshPass === false ? 'red' : 'amber'}`} />
              <span>Mesh</span>
              <strong>{meshPass === true ? `${pulse?.nodes?.length || 6}/${pulse?.nodes?.length || 6} PASS` : meshPass === false ? 'ISSUE' : 'Checking…'}</strong>
            </span>
            <span className="pill">
              <span>Tip</span>
              <strong className="mono">{tipHeight != null ? `#${tipHeight}` : '…'}</strong>
            </span>
            <span className="pill">
              <span>Target</span>
              <strong className="mono">{selectedNode}</strong>
            </span>
          </div>

          <div className="topbar-right">
            <button onClick={() => setDrawerOpen(true)}>
              Activity Log ({commands.length})
            </button>
          </div>
        </header>

        <main className="content">
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/cluster" element={<Overview />} />
            <Route path="/overview" element={<Overview />} />
            <Route path="/mesh" element={<MeshPeers />} />
            <Route path="/blocks" element={<Blocks />} />
            <Route path="/wallets" element={<Wallets />} />
            <Route path="/tx-studio" element={<TxStudio />} />
            <Route path="/mining" element={<Mining />} />
            <Route path="/mempool" element={<Mempool />} />
            <Route path="/tests" element={<TestRunner />} />
            <Route path="/analytics" element={<Analytics />} />
            <Route path="/guide" element={<HowItWorks />} />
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
              <h3 className="card-title">Recent RPC & CLI Activity</h3>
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
