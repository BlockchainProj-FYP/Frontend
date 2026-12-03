import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiGet } from '../api';
import { NetworkTopologySvg, StackedBar } from '../components/Charts';
import TutorialDeck from '../components/TutorialDeck';

const STAGES = [
  { n: 1, title: 'Preflight Gate', badge: 'chronyc <= 2.5ms', detail: 'Verifies 6-node mesh parity and OCI NTP clock lock.' },
  { n: 2, title: 'Role UTXO Pool', badge: '26k+ UTXOs', detail: 'Pre-splits heavy-tailed coins across retail, exchange, legacy wallets.' },
  { n: 3, title: 'Poisson Workload', badge: 'wave + --presign', detail: 'Emits multi-shape txs & competing blocks across all 6 VMs.' },
  { n: 4, title: 'ZMQ Capture', badge: 'hashblock + hashtx', detail: 'Timestamps nanosecond arrivals per node with split ZMQ threads.' },
  { n: 5, title: 'Skew & Verification', badge: 'MIN(t_ns) + [bench]', detail: 'Tracks propagation spread, stale forks, signing & verify CPU.' },
];

export default function HowItWorks() {
  const [cluster, setCluster] = useState(null);
  const [peers, setPeers] = useState([]);
  const [profile, setProfile] = useState(null);
  const [txIn, setTxIn] = useState(1);

  useEffect(() => {
    apiGet('/api/cluster/status').then(setCluster).catch(() => {});
    apiGet('/api/cluster/peers').then(p => setPeers(p.matrix || [])).catch(() => {});
    apiGet('/api/testbed/profile').then(setProfile).catch(() => {});
  }, []);

  // Approximate wire & witness scaling per input
  const classicalSize = 60 + txIn * 148;
  const p2wpkhVsize = 42 + txIn * 68;
  const p2mrWireSize = 60 + txIn * (4627 + 80); // ~4.6KB Dilithium5 sig + pubkey per witness input
  const p2mrVsize = Math.round((60 * 4 + txIn * (41 * 4 + 4660)) / 4);
  const maxBytes = p2mrWireSize;

  return (
    <div>
      <div className="page-head">
        <div>
          <h1 className="page-title">How the BTQ Testbed Works</h1>
          <p className="page-sub">Visual architecture of the 6-VM K6 regtest mesh, role workloads, and post-quantum P2MR benchmarking.</p>
        </div>
        <div className="row" style={{ margin: 0 }}>
          <Link to="/analytics"><button className="primary">Explore Past Telemetry</button></Link>
          <Link to="/tests"><button>Run Experiment</button></Link>
        </div>
      </div>

      {/* 5-Stage Experiment Pipeline */}
      <div className="chart-card">
        <div className="card-head">
          <h3 className="card-title">Experiment Telemetry Pipeline</h3>
          <span className="badge badge-classical">E0 Baseline → E1 Classical → E2 P2MR</span>
        </div>
        <div className="flow-grid">
          {STAGES.map(s => (
            <div key={s.n} className="flow-step">
              <div className="flow-num">{s.n}</div>
              <div style={{ fontWeight: 600, fontSize: 13 }}>{s.title}</div>
              <div style={{ margin: '4px 0 6px' }}><span className="badge badge-dim mono">{s.badge}</span></div>
              <div className="small">{s.detail}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Topology + Calibrated Profile */}
      <div className="grid-2-wide">
        <div className="chart-card" style={{ marginBottom: 0 }}>
          <div className="card-head">
            <h3 className="card-title">Geo-Distributed K6 Cluster</h3>
            <span className="badge badge-ok">Live Telemetry Topology</span>
          </div>
          <NetworkTopologySvg cluster={cluster} peersMatrix={peers} />
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="card">
            <div className="card-head">
              <h3 className="card-title">Mainnet Workload Calibration</h3>
              <span className="badge badge-dim mono">
                {profile?.source ? `#${profile.source.block_height_min}–${profile.source.block_height_max}` : 'mempool.space'}
              </span>
            </div>
            <div className="small" style={{ marginBottom: 8 }}>Script Type Weights (Condition E1)</div>
            <StackedBar items={profile?.address_weights || { bech32: 0.48, bech32m: 0.24, 'p2sh-segwit': 0.16, legacy: 0.12 }} total={1} />
            <div className="small" style={{ margin: '12px 0 6px' }}>Wallet Role Distribution</div>
            <div className="row" style={{ margin: 0 }}>
              {Object.entries(profile?.wallet_role_weights || { retail_modern: 0.72, exchange_hot: 0.2, legacy_svc: 0.08 }).map(([k, v]) => (
                <span key={k} className="badge badge-classical">{k}: {(v * 100).toFixed(0)}%</span>
              ))}
            </div>
          </div>

          <div className="card">
            <div className="card-head">
              <h3 className="card-title">Classical vs. Dilithium5 (P2MR) Scaling</h3>
              <div className="row" style={{ margin: 0 }}>
                <span className="small">Inputs:</span>
                {[1, 2, 4].map(n => (
                  <button key={n} className={txIn === n ? 'primary' : ''} style={{ padding: '3px 8px' }} onClick={() => setTxIn(n)}>
                    {n} in
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div>
                <div className="row" style={{ margin: '0 0 4px', justifyContent: 'space-between' }}>
                  <span className="small"><strong>Classical P2WPKH</strong> (ECDSA 64B)</span>
                  <span className="mono small">{classicalSize} B · {p2wpkhVsize} vB</span>
                </div>
                <div className="stack-bar">
                  <div className="stack-seg" style={{ width: `${Math.max(3, (classicalSize / maxBytes) * 100)}%`, background: '#38bdf8' }} />
                </div>
              </div>

              <div>
                <div className="row" style={{ margin: '0 0 4px', justifyContent: 'space-between' }}>
                  <span className="small"><strong>Post-Quantum P2MR</strong> (ML-DSA-87 ~4.6KB)</span>
                  <span className="mono small" style={{ color: 'var(--purple)' }}>~{p2mrWireSize.toLocaleString()} B · ~{p2mrVsize.toLocaleString()} vB</span>
                </div>
                <div className="stack-bar">
                  <div className="stack-seg" style={{ width: '100%', background: '#a78bfa' }} />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div style={{ marginTop: 22 }}>
        <TutorialDeck />
      </div>
    </div>
  );
}
