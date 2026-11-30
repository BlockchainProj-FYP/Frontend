import { NavLink } from 'react-router-dom';
import { useSelectedNode, setSelectedNode } from '../nodeStore';

const RPC_TABS = [
  ['/addresses', 'Addresses'],
  ['/transactions', 'Wallet Txs'],
  ['/deployments', 'Deployments'],
  ['/console', 'Raw Console'],
  ['/history', 'RPC History'],
];

export default function NodeRpcHeader({ title, sub }) {
  const selectedNode = useSelectedNode();

  return (
    <div>
      <div className="page-head">
        <div>
          <h1 className="page-title">{title}</h1>
          <p className="page-sub">{sub}</p>
        </div>
        <div className="row" style={{ margin: 0 }}>
          <div className="tabs">
            {['node1', 'node2', 'node3', 'node4', 'node5', 'node6'].map(n => (
              <button key={n} className={`tab ${selectedNode === n ? 'active' : ''}`} onClick={() => setSelectedNode(n)}>
                {n}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="tabs" style={{ marginBottom: 16 }}>
        {RPC_TABS.map(([to, label]) => (
          <NavLink key={to} to={to} className={({ isActive }) => (isActive ? 'tab active' : 'tab')}>
            {label}
          </NavLink>
        ))}
      </div>
    </div>
  );
}
