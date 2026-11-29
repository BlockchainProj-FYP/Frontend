import { Routes, Route, NavLink } from 'react-router-dom';
import { useSyncExternalStore, useState } from 'react';
import { subscribe, getCommands } from './commandStore';
import { subscribeNode, getSelectedNode, setSelectedNode } from './nodeStore';
import Overview from './pages/Overview';
import MeshPeers from './pages/MeshPeers';
import Blocks from './pages/Blocks';
import Wallets from './pages/Wallets';
import TxStudio from './pages/TxStudio';
import Mining from './pages/Mining';
import Mempool from './pages/Mempool';
import TestRunner from './pages/TestRunner';
import Analytics from './pages/Analytics';
import Addresses from './pages/Addresses';
import Transactions from './pages/Transactions';
import Deployments from './pages/Deployments';
import Console from './pages/Console';
import History from './pages/History';

const TESTBED_NAV = [
  ['/', 'Cluster Overview'],
  ['/mesh', 'Mesh & Peers'],
  ['/blocks', 'Blocks & Checker'],
  ['/wallets', 'Wallets & UTXOs'],
  ['/tx-studio', 'Tx Creation'],
  ['/mining', 'Mining'],
  ['/mempool', 'Mempool'],
  ['/tests', 'Test Runner'],
  ['/analytics', 'Experiments'],
];

const NODE_NAV = [
  ['/addresses', 'Addresses'],
  ['/transactions', 'Wallet Txs'],
  ['/deployments', 'Deployments'],
  ['/console', 'Console'],
  ['/history', 'History'],
];

export default function App() {
  const commands = useSyncExternalStore(subscribe, getCommands);
  const selectedNode = useSyncExternalStore(subscribeNode, getSelectedNode);

  return (
    <div className="layout">
      <nav className="sidenav">
        <div className="brand">BTQ Testbed</div>
        <div className="nav-section">4-Node Mesh</div>
        {TESTBED_NAV.map(([to, label]) => (
          <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => isActive ? 'navlink active' : 'navlink'}>
            {label}
          </NavLink>
        ))}

        <div className="nav-section">Single-Node RPC</div>
        {NODE_NAV.map(([to, label]) => (
          <NavLink key={to} to={to} className={({ isActive }) => isActive ? 'navlink active' : 'navlink'}>
            {label}
          </NavLink>
        ))}

        <div className="node-picker">
          <label>RPC Target Node</label>
          <select value={selectedNode} onChange={e => setSelectedNode(e.target.value)}>
            <option value="node1">node1 (VM 145)</option>
            <option value="node2">node2 (VM 84)</option>
            <option value="node3">node3 (VM 130)</option>
            <option value="node4">node4 (VM 132)</option>
          </select>
        </div>
      </nav>
      <main className="content">
        <Routes>
          <Route path="/" element={<Overview />} />
          <Route path="/mesh" element={<MeshPeers />} />
          <Route path="/blocks" element={<Blocks />} />
          <Route path="/wallets" element={<Wallets />} />
          <Route path="/tx-studio" element={<TxStudio />} />
          <Route path="/mining" element={<Mining />} />
          <Route path="/mempool" element={<Mempool />} />
          <Route path="/tests" element={<TestRunner />} />
          <Route path="/analytics" element={<Analytics />} />
          <Route path="/addresses" element={<Addresses />} />
          <Route path="/transactions" element={<Transactions />} />
          <Route path="/deployments" element={<Deployments />} />
          <Route path="/console" element={<Console />} />
          <Route path="/history" element={<History />} />
        </Routes>
      </main>
      <aside className="cmdbar">
        <div className="cmdbar-title">Recent commands</div>
        {commands.slice(0, 14).map(c => <CommandRow key={c.id} c={c} />)}
        {commands.length === 0 && <div className="cmdbar-empty">Nothing run yet.</div>}
      </aside>
    </div>
  );
}

function CommandRow({ c }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={`cmdrow ${c.status}`} onClick={() => setOpen(o => !o)}>
      <div className="cmdrow-cli">{c.cliString}</div>
      <div className="cmdrow-meta">{c.durationMs}ms · {c.status}</div>
      {open && <pre className="cmdrow-result">{JSON.stringify(c.result, null, 2)?.slice(0, 800)}</pre>}
    </div>
  );
}
