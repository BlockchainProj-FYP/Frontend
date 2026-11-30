import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiGet } from '../api';
import { getCached, setCached } from '../cacheStore';
import TutorialDeck from '../components/TutorialDeck';

export default function Landing() {
  const [cluster, setCluster] = useState(() => getCached('cluster'));
  const [runs, setRuns] = useState(() => getCached('runs', []));

  useEffect(() => {
    apiGet('/api/cluster/status').then(d => setCluster(setCached('cluster', d))).catch(() => {});
    apiGet('/api/experiments/runs').then(d => setRuns(setCached('runs', d.runs || []))).catch(() => {});
  }, []);

  const tipHeight = cluster?.nodes?.[0]?.mesh?.height;

  const scrollToTour = () => {
    document.getElementById('tutorial')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 26 }}>
      {/* HERO SECTION */}
      <section className="hero-card">
        <div className="hero-text">
          <div className="row" style={{ margin: '0 0 10px' }}>
            <span className="badge badge-pqc">BTQ Core v0.6.0 · BIP-360 Dilithium5 (ML-DSA-87)</span>
            <span className={`badge ${cluster?.pass ? 'badge-ok' : 'badge-dim'}`}>
              {cluster ? (cluster.pass ? '4/4 VMs Online' : 'Cluster Issue') : 'Connecting…'}
            </span>
          </div>

          <h1 className="hero-title">
            Measure Real-World Post-Quantum Overhead on a Geo-Distributed Blockchain Mesh
          </h1>
          <p className="hero-sub">
            This testbed benchmarks how quantum-resistant <strong>Pay-to-Merkle-Root (P2MR / Dilithium5)</strong> signatures
            affect block propagation, mempool relay, and tx weights compared to classical Bitcoin transactions across
            four synced cloud VMs (<span className="mono">Hussain LAN ↔ Abyaan WAN</span>).
          </p>

          <div className="row" style={{ marginTop: 16 }}>
            <button className="primary" onClick={scrollToTour}>Start Interactive Tutorial ↓</button>
            <Link to="/cluster"><button>Open Live Cluster →</button></Link>
            <Link to="/analytics"><button>Explore {runs.length || '22+'} Telemetry Runs</button></Link>
            <Link to="/tests"><button>Launch Experiment</button></Link>
          </div>

          <div className="hero-metrics">
            <div>
              <span className="card-label">Live Nodes</span>
              <strong className="mono">4 VMs (K4 Mesh)</strong>
            </div>
            <div>
              <span className="card-label">Chain Tip</span>
              <strong className="mono">{tipHeight != null ? `#${tipHeight}` : 'Regtest'}</strong>
            </div>
            <div>
              <span className="card-label">Clock Sync</span>
              <strong className="mono">OCI NTP (~0.003ms)</strong>
            </div>
            <div>
              <span className="card-label">Saved Runs</span>
              <strong className="mono">{runs.length || 22} Datasets</strong>
            </div>
          </div>
        </div>

        <div className="hero-media">
          <img
            src="/images/hero-mesh.jpg"
            alt="4-node geo-distributed K4 BTQ testbed topology"
            className="hero-img"
          />
          <div className="hero-img-caption">
            <span className="badge badge-classical">node1 + node2 (Hussain LAN)</span>
            <span className="badge badge-warn">node3 + node4 (Abyaan LAN)</span>
            <span className="badge badge-pqc">node5 + node6 (DRP LAN)</span>
            <span className="badge badge-ok">K6 Full Mesh</span>
          </div>
        </div>
      </section>

      {/* IDEA & RESEARCH GOAL SECTION */}
      <section>
        <div className="page-head" style={{ marginBottom: 14 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 19 }}>The Idea &amp; Experiment Design</h2>
            <p className="page-sub">Why replacing ECDSA with Dilithium5 changes network physics — and how our 3 test conditions isolate it.</p>
          </div>
          <Link to="/guide"><button>Technical Diagrams →</button></Link>
        </div>

        <div className="concept-grid">
          <div className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 12 }}>
            <div>
              <div className="card-head">
                <h3 className="card-title">Why Witness Expansion Matters</h3>
                <span className="badge badge-pqc">64 B → ~4,627 B sig</span>
              </div>
              <p className="small" style={{ margin: 0 }}>
                A classical ECDSA witness takes ~64 bytes. Post-quantum ML-DSA-87 (Dilithium5) inside BIP-360 P2MR requires
                kilobyte-scale witnesses per input, pushing single transactions to multi-KB sizes and stressing relay validation,
                compact block reconstruction, and WAN serialization.
              </p>
            </div>
            <img
              src="/images/p2mr-concept.jpg"
              alt="Visual size comparison between compact ECDSA packet and larger Dilithium5 Merkle witness packet"
              style={{ width: '100%', borderRadius: 8, border: '1px solid var(--border)', display: 'block' }}
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="card">
              <div className="card-head" style={{ marginBottom: 4 }}>
                <strong style={{ color: '#60a5fa' }}>Condition E0 · Empty Network Baseline</strong>
                <span className="badge badge-dim">Calibration</span>
              </div>
              <div className="small">
                Zero mempool workload. Measures pure protocol + WAN floor across opposite-origin pairs to cancel NTP clock skew
                (`(Fwd + Rev) / 2` gives true 1-way delay `~16.6 ms`).
              </div>
            </div>

            <div className="card">
              <div className="card-head" style={{ marginBottom: 4 }}>
                <strong style={{ color: '#38bdf8' }}>Condition E1 · Mainnet-Calibrated Classical</strong>
                <span className="badge badge-classical">ECDSA Control</span>
              </div>
              <div className="small">
                Generates realistic transaction mixes sampled from Bitcoin mainnet blocks (`Retail 72%`, `Exchange 20%`, `Legacy 8%`)
                across `bech32`, `bech32m`, `p2sh`, and `legacy` UTXOs.
              </div>
            </div>

            <div className="card">
              <div className="card-head" style={{ marginBottom: 4 }}>
                <strong style={{ color: '#a78bfa' }}>Condition E2 · Post-Quantum Dilithium5 (P2MR)</strong>
                <span className="badge badge-pqc">PQC Treatment</span>
              </div>
              <div className="small">
                Replays the exact same role-wallet transaction cadence and Poisson block intervals using `witness_v2_p2mr`
                outputs so propagation shifts are directly attributable to P2MR overhead.
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* INTERACTIVE SWIPABLE PAGE-IN-PAGE TUTORIAL */}
      <section id="tutorial">
        <div className="page-head" style={{ marginBottom: 14 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 19 }}>Interactive Walkthrough (Swipe Page-by-Page)</h2>
            <p className="page-sub">
              Explore every tool in the dashboard with highlighted callouts, arrows, and direct buttons to jump into the live screen.
            </p>
          </div>
        </div>

        <TutorialDeck />
      </section>

      {/* QUICK TASK LAUNCHER */}
      <section>
        <div className="page-head" style={{ marginBottom: 12 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 19 }}>Where Should I Start?</h2>
            <p className="page-sub">Pick a goal below to jump directly to the live dashboard tool.</p>
          </div>
        </div>

        <div className="grid-4">
          <Link to="/cluster" className="card card-hover">
            <div className="card-label" style={{ color: 'var(--green)' }}>Health &amp; Pings</div>
            <div style={{ fontWeight: 700, fontSize: 15, margin: '6px 0 4px' }}>Monitor Live Topology</div>
            <div className="small">Check 4/4 peer links, Chrony offsets, and active node block heights.</div>
          </Link>

          <Link to="/tx-studio" className="card card-hover">
            <div className="card-label" style={{ color: 'var(--purple)' }}>Sandboxed Craft</div>
            <div style={{ fontWeight: 700, fontSize: 15, margin: '6px 0 4px' }}>Compare Classical vs P2MR</div>
            <div className="small">Build 1in/2out or 4in/1out txs and preview exact vB &amp; WU size differences.</div>
          </Link>

          <Link to="/tests" className="card card-hover">
            <div className="card-label" style={{ color: 'var(--accent)' }}>Benchmarking</div>
            <div style={{ fontWeight: 700, fontSize: 15, margin: '6px 0 4px' }}>Run a Telemetry Test</div>
            <div className="small">Kick off an E1 or E2 run with automatic preflight checks and live SSE logs.</div>
          </Link>

          <Link to="/analytics" className="card card-hover">
            <div className="card-label" style={{ color: 'var(--amber)' }}>Data &amp; Charts</div>
            <div style={{ fontWeight: 700, fontSize: 15, margin: '6px 0 4px' }}>Explore Past Runs</div>
            <div className="small">Compare all {runs.length || 22} runs with percentile whiskers, block timelines, and skew math.</div>
          </Link>
        </div>
      </section>
    </div>
  );
}
