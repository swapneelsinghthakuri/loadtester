import { useState, useRef } from "react";

const STATUS = { IDLE: "idle", RUNNING: "running", DONE: "done" };

const S = {
  wrap: { minHeight: "100vh", padding: "2rem 1rem", maxWidth: 780, margin: "0 auto" },
  header: { marginBottom: "2rem" },
  title: { fontSize: 26, fontWeight: 700, color: "#fff", letterSpacing: "-0.5px", marginBottom: 4 },
  subtitle: { fontSize: 14, color: "#64748b" },

  card: {
    background: "#151824",
    border: "1px solid #1e2235",
    borderRadius: 12,
    padding: "1.5rem",
    marginBottom: "1rem",
  },
  label: { fontSize: 12, fontWeight: 600, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.07em", display: "block", marginBottom: 8 },
  grid2: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 },

  btnPrimary: { background: "#4f6ef7", color: "#fff", padding: "11px 28px", fontSize: 14, fontWeight: 600, borderRadius: 8, display: "flex", alignItems: "center", gap: 8 },
  btnDanger: { background: "#ef4444", color: "#fff", padding: "11px 28px", fontSize: 14, fontWeight: 600, borderRadius: 8, display: "flex", alignItems: "center", gap: 8 },
  btnGhost: { background: "#1e2235", color: "#94a3b8", padding: "11px 20px", fontSize: 14, borderRadius: 8, display: "flex", alignItems: "center", gap: 8, border: "1px solid #2d3148" },

  statGrid: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(110px, 1fr))", gap: 10, marginBottom: "1.25rem" },
  statCard: { background: "#1a1d2e", border: "1px solid #1e2235", borderRadius: 10, padding: "0.9rem 1rem" },
  statLabel: { fontSize: 11, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.07em", marginBottom: 4 },
  statVal: { fontSize: 22, fontWeight: 700, color: "#e2e8f0", fontFamily: "monospace" },

  progressBar: { height: 6, background: "#1e2235", borderRadius: 3, overflow: "hidden", marginTop: 8 },
  progressFill: (pct) => ({ height: "100%", width: `${pct}%`, background: "#4f6ef7", borderRadius: 3, transition: "width 0.15s" }),

  log: { fontFamily: "monospace", fontSize: 12, maxHeight: 260, overflowY: "auto", background: "#0f1117", border: "1px solid #1e2235", borderRadius: 8, padding: "10px 14px", display: "flex", flexDirection: "column", gap: 3 },
  logRow: (ok) => ({ display: "flex", gap: 14, color: ok ? "#94a3b8" : "#f87171" }),
  logNum: { color: "#4f6ef7", minWidth: 44 },
  logStatus: { minWidth: 36 },

  histWrap: { marginBottom: "1.25rem" },
  histBars: { display: "flex", alignItems: "flex-end", gap: 2, height: 72 },
  histBar: (pct) => ({ flex: 1, height: `${pct}%`, minHeight: pct > 0 ? 2 : 0, background: "#4f6ef7", opacity: 0.75, borderRadius: "2px 2px 0 0" }),
  histAxis: { display: "flex", justifyContent: "space-between", fontSize: 11, color: "#475569", marginTop: 4 },

  idle: { textAlign: "center", padding: "3.5rem 0", color: "#475569" },
  idleIcon: { fontSize: 40, marginBottom: 12, opacity: 0.4, display: "block" },
  idleText: { fontSize: 14 },

  sectionLabel: { fontSize: 12, color: "#64748b", marginBottom: 8, display: "flex", justifyContent: "space-between" },
};

function StatCard({ label, value, color }) {
  return (
    <div style={S.statCard}>
      <div style={S.statLabel}>{label}</div>
      <div style={{ ...S.statVal, color: color || "#e2e8f0" }}>{value}</div>
    </div>
  );
}

export default function App() {
  const [url, setUrl] = useState("");
  const [totalReqs, setTotalReqs] = useState(100);
  const [concurrency, setConcurrency] = useState(10);
  const [status, setStatus] = useState(STATUS.IDLE);
  const [results, setResults] = useState([]);
  const [progress, setProgress] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const abortRef = useRef(false);
  const timerRef = useRef(null);
  const allResultsRef = useRef([]);

  const isRunning = status === STATUS.RUNNING;

  async function runTest() {
    const trimmed = url.trim();
    if (!trimmed) return alert("URL or IP address haalnuhos.");
    if (!/^https?:\/\/.+/.test(trimmed)) return alert("URL http:// ya https:// bata suru hunuparcha.\nExample: http://192.168.1.1 ya https://example.com");
    if (!totalReqs || totalReqs < 1) return alert("Total Requests kam se kam 1 hunuparcha.");
    if (!concurrency || concurrency < 1) return alert("Concurrent Users kam se kam 1 hunuparcha.");

    abortRef.current = false;
    allResultsRef.current = [];
    setStatus(STATUS.RUNNING);
    setResults([]);
    setProgress(0);

    const startTime = Date.now();
    timerRef.current = setInterval(() => {
      setElapsed(((Date.now() - startTime) / 1000).toFixed(1));
    }, 100);

    let completed = 0;

    async function fetchOne(i) {
      const t0 = performance.now();
      try {
        await fetch(trimmed, { mode: "no-cors", cache: "no-store" });
        const ms = Math.round(performance.now() - t0);
        return { no: i, status: "OK", ms, ok: true };
      } catch (e) {
        const ms = Math.round(performance.now() - t0);
        return { no: i, status: "ERR", ms, ok: false, err: e.message };
      }
    }

    const queue = Array.from({ length: totalReqs }, (_, i) => i + 1);

    async function worker() {
      while (queue.length > 0 && !abortRef.current) {
        const i = queue.shift();
        if (i === undefined) break;
        const r = await fetchOne(i);
        allResultsRef.current.push(r);
        completed++;
        const pct = Math.round((completed / totalReqs) * 100);
        setProgress(pct);
        setResults([...allResultsRef.current]);
      }
    }

    const workers = [];
    for (let w = 0; w < Math.min(concurrency, totalReqs); w++) {
      workers.push(worker());
    }
    await Promise.all(workers);

    clearInterval(timerRef.current);
    setElapsed(((Date.now() - startTime) / 1000).toFixed(1));
    setStatus(STATUS.DONE);
  }

  function stopTest() {
    abortRef.current = true;
    clearInterval(timerRef.current);
    setElapsed(((Date.now() - Date.now()) / 1000).toFixed(1));
    setStatus(STATUS.DONE);
  }

  function reset() {
    abortRef.current = true;
    clearInterval(timerRef.current);
    allResultsRef.current = [];
    setResults([]);
    setProgress(0);
    setElapsed(0);
    setStatus(STATUS.IDLE);
  }

  function downloadReport() {
    const successful = results.filter(r => r.ok);
    const failed = results.filter(r => !r.ok);
    const times = successful.map(r => r.ms);
    const avg = times.length ? Math.round(times.reduce((a, b) => a + b, 0) / times.length) : 0;

    const lines = [
      "========================================",
      "           LOAD TEST REPORT             ",
      "========================================",
      `Date        : ${new Date().toLocaleString()}`,
      `Target URL  : ${url.trim()}`,
      `Total Req   : ${totalReqs}`,
      `Concurrency : ${concurrency}`,
      `Elapsed     : ${elapsed}s`,
      "----------------------------------------",
      `Successful  : ${successful.length}`,
      `Failed      : ${failed.length}`,
      `Avg Time    : ${avg} ms`,
      `Min Time    : ${times.length ? Math.min(...times) : 0} ms`,
      `Max Time    : ${times.length ? Math.max(...times) : 0} ms`,
      "----------------------------------------",
      "",
      "DETAILED RESULTS:",
      ...results.map(r => `[#${String(r.no).padStart(5, '0')}] ${r.status.padEnd(4)} ${String(r.ms).padStart(6)}ms${r.err ? '  ' + r.err : ''}`)
    ];

    const blob = new Blob([lines.join("\n")], { type: "text/plain" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `loadtest_${Date.now()}.txt`;
    a.click();
  }

  const successful = results.filter(r => r.ok);
  const failed = results.filter(r => !r.ok);
  const times = successful.map(r => r.ms);
  const avg = times.length ? Math.round(times.reduce((a, b) => a + b, 0) / times.length) : 0;
  const minT = times.length ? Math.min(...times) : 0;
  const maxT = times.length ? Math.max(...times) : 0;

  const BUCKETS = 24;
  const bucketSize = Math.max(1, Math.ceil((maxT || 1) / BUCKETS));
  const hist = Array(BUCKETS).fill(0);
  times.forEach(t => { hist[Math.min(Math.floor(t / bucketSize), BUCKETS - 1)]++; });
  const histMax = Math.max(...hist, 1);

  return (
    <div style={S.wrap}>
      <div style={S.header}>
        <div style={S.title}>⚡ Load Tester</div>
        <div style={S.subtitle}>HTTP request load testing tool — URL ra IP address duwai support garcha</div>
      </div>

      {/* Config card */}
      <div style={S.card}>
        <div style={{ marginBottom: 16 }}>
          <label style={S.label}>Target URL / IP Address</label>
          <input
            type="text"
            value={url}
            onChange={e => setUrl(e.target.value)}
            onKeyDown={e => e.key === "Enter" && !isRunning && runTest()}
            placeholder="https://example.com  /  http://192.168.1.1:8080"
            disabled={isRunning}
          />
        </div>

        <div style={S.grid2}>
          <div>
            <label style={S.label}>Total Requests</label>
            <input
              type="number"
              value={totalReqs}
              onChange={e => setTotalReqs(parseInt(e.target.value) || "")}
              placeholder="e.g. 500"
              disabled={isRunning}
            />
          </div>
          <div>
            <label style={S.label}>Concurrent Users</label>
            <input
              type="number"
              value={concurrency}
              onChange={e => setConcurrency(parseInt(e.target.value) || "")}
              placeholder="e.g. 50"
              disabled={isRunning}
            />
          </div>
        </div>
      </div>

      {/* Action buttons */}
      <div style={{ display: "flex", gap: 10, marginBottom: "1.5rem", flexWrap: "wrap" }}>
        {!isRunning ? (
          <button style={S.btnPrimary} onClick={runTest}>
            <i className="ti ti-player-play" aria-hidden="true"></i>
            Send Requests
          </button>
        ) : (
          <button style={S.btnDanger} onClick={stopTest}>
            <i className="ti ti-player-stop" aria-hidden="true"></i>
            Stop
          </button>
        )}
        {status === STATUS.DONE && results.length > 0 && (
          <>
            <button style={S.btnGhost} onClick={downloadReport}>
              <i className="ti ti-download" aria-hidden="true"></i>
              Download Report
            </button>
            <button style={S.btnGhost} onClick={reset}>
              <i className="ti ti-refresh" aria-hidden="true"></i>
              Reset
            </button>
          </>
        )}
      </div>

      {/* Progress */}
      {isRunning && (
        <div style={{ ...S.card, marginBottom: "1rem" }}>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, color: "#94a3b8", marginBottom: 6 }}>
            <span>{results.length} / {totalReqs} requests ({progress}%)</span>
            <span>{elapsed}s elapsed</span>
          </div>
          <div style={S.progressBar}>
            <div style={S.progressFill(progress)} />
          </div>
        </div>
      )}

      {/* Results */}
      {results.length > 0 && (
        <div style={S.card}>
          {status === STATUS.DONE && (
            <div style={{ fontSize: 12, color: "#475569", marginBottom: "1rem" }}>
              Test complete — {elapsed}s total
            </div>
          )}

          <div style={S.statGrid}>
            <StatCard label="Sent" value={results.length} />
            <StatCard label="Success" value={successful.length} color="#34d399" />
            <StatCard label="Failed" value={failed.length} color={failed.length > 0 ? "#f87171" : "#e2e8f0"} />
            <StatCard label="Avg" value={`${avg}ms`} />
            <StatCard label="Min" value={`${minT}ms`} color="#34d399" />
            <StatCard label="Max" value={`${maxT}ms`} color={maxT > 2000 ? "#f87171" : "#e2e8f0"} />
          </div>

          {times.length > 1 && (
            <div style={S.histWrap}>
              <div style={{ fontSize: 12, color: "#64748b", marginBottom: 8 }}>Response time distribution</div>
              <div style={S.histBars}>
                {hist.map((count, i) => (
                  <div
                    key={i}
                    title={`${i * bucketSize}–${(i + 1) * bucketSize}ms: ${count} req`}
                    style={S.histBar(Math.round((count / histMax) * 100))}
                  />
                ))}
              </div>
              <div style={S.histAxis}>
                <span>0ms</span>
                <span>{maxT}ms</span>
              </div>
            </div>
          )}

          <div style={S.sectionLabel}>
            <span>Live log</span>
            <span>{results.length} entries (latest first)</span>
          </div>
          <div style={S.log}>
            {[...results].reverse().map(r => (
              <div key={r.no} style={S.logRow(r.ok)}>
                <span style={S.logNum}>#{r.no}</span>
                <span style={S.logStatus}>{r.status}</span>
                <span>{r.ms}ms</span>
                {r.err && <span style={{ opacity: 0.6 }}>{r.err.slice(0, 70)}</span>}
              </div>
            ))}
          </div>
        </div>
      )}

      {status === STATUS.IDLE && (
        <div style={S.idle}>
          <i className="ti ti-radar" aria-hidden="true" style={S.idleIcon}></i>
          <div style={S.idleText}>URL haalnus ani Send Requests click garernu load test suru huncha</div>
        </div>
      )}
    </div>
  );
}
