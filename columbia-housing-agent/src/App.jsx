import { useState, useCallback, useRef } from "react";
import listings from "./data/listings";
import ListingCard from "./components/ListingCard";
import AgentLog from "./components/AgentLog";

const ACCENT = "#52B788";
const API_KEY = process.env.REACT_APP_ANTHROPIC_KEY || "";

const GRADES = ["A", "B", "C", "D"];

function now() {
  return new Date().toLocaleTimeString("en-US", {
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export default function App() {
  const [logs, setLogs] = useState([]);
  const [isRunning, setIsRunning] = useState(false);
  const [activeFilter, setActiveFilter] = useState(null);
  const [grades, setGrades] = useState({}); // id -> grade from analysis
  const cardRefs = useRef({});

  const addLog = useCallback((entry) => {
    setLogs((prev) => [
      ...prev,
      { ...entry, time: now() },
    ]);
  }, []);

  const handleAnalyzed = useCallback((id, grade) => {
    setGrades((prev) => ({ ...prev, [id]: grade }));
  }, []);

  // Run all analyses sequentially by triggering each card's analyze
  const runAllRef = useRef({});

  async function runAll() {
    if (isRunning) return;
    setIsRunning(true);
    setLogs([]);
    addLog({ type: "info", message: "Starting Run All — 6 properties queued" });

    for (const listing of listings) {
      if (runAllRef.current[listing.id]) {
        await runAllRef.current[listing.id]();
      }
      // Small delay between requests to be polite to the API
      await new Promise((r) => setTimeout(r, 800));
    }

    addLog({ type: "success", message: "Run All complete." });
    setIsRunning(false);
  }

  const filteredListings =
    activeFilter
      ? listings.filter((l) => grades[l.id] === activeFilter)
      : listings;

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#0a0f0d",
        color: "#e2f0e8",
        fontFamily: "'DM Mono', monospace",
      }}
    >
      {/* Header */}
      <header
        style={{
          background: "#0d1610",
          borderBottom: "1px solid #1a2e1e",
          padding: "0 32px",
          position: "sticky",
          top: 0,
          zIndex: 50,
        }}
      >
        <div
          style={{
            maxWidth: "1400px",
            margin: "0 auto",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            height: "60px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <div
              style={{
                width: "8px",
                height: "8px",
                borderRadius: "50%",
                background: ACCENT,
                boxShadow: `0 0 8px ${ACCENT}`,
              }}
            />
            <span
              style={{ fontSize: "14px", letterSpacing: "0.05em", color: "#c8e6d0" }}
            >
              Columbia SC Housing Agent
            </span>
            <span
              style={{
                fontSize: "10px",
                color: "#3a6b45",
                background: "#0a1409",
                border: "1px solid #1e2d22",
                borderRadius: "3px",
                padding: "2px 6px",
              }}
            >
              USC Student Housing
            </span>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            {/* Filter buttons */}
            <div style={{ display: "flex", gap: "4px" }}>
              <button
                onClick={() => setActiveFilter(null)}
                style={{
                  background: activeFilter === null ? ACCENT : "transparent",
                  color: activeFilter === null ? "#0a0f0d" : "#4a7a55",
                  border: "1px solid",
                  borderColor: activeFilter === null ? ACCENT : "#1e2d22",
                  borderRadius: "4px",
                  padding: "4px 10px",
                  fontFamily: "'DM Mono', monospace",
                  fontSize: "10px",
                  cursor: "pointer",
                  transition: "all 0.2s",
                }}
              >
                All
              </button>
              {GRADES.map((g) => {
                const colors = {
                  A: { active: "#52B788", text: "#0a0f0d" },
                  B: { active: "#4db8c4", text: "#0a0f0d" },
                  C: { active: "#d4912a", text: "#0a0f0d" },
                  D: { active: "#d45a5a", text: "#0a0f0d" },
                };
                const c = colors[g];
                const isActive = activeFilter === g;
                return (
                  <button
                    key={g}
                    onClick={() => setActiveFilter(isActive ? null : g)}
                    style={{
                      background: isActive ? c.active : "transparent",
                      color: isActive ? c.text : "#4a7a55",
                      border: "1px solid",
                      borderColor: isActive ? c.active : "#1e2d22",
                      borderRadius: "4px",
                      padding: "4px 10px",
                      fontFamily: "'DM Mono', monospace",
                      fontSize: "10px",
                      cursor: "pointer",
                      transition: "all 0.2s",
                    }}
                  >
                    {g}
                  </button>
                );
              })}
            </div>

            {/* Run All button */}
            <button
              onClick={runAll}
              disabled={isRunning}
              style={{
                background: isRunning ? "#1a3d28" : ACCENT,
                color: isRunning ? ACCENT : "#0a0f0d",
                border: "none",
                borderRadius: "6px",
                padding: "8px 16px",
                fontFamily: "'DM Mono', monospace",
                fontSize: "11px",
                fontWeight: "500",
                cursor: isRunning ? "not-allowed" : "pointer",
                letterSpacing: "0.05em",
                transition: "all 0.2s",
                opacity: isRunning ? 0.7 : 1,
              }}
            >
              {isRunning ? "Running..." : "▶▶ Run All"}
            </button>
          </div>
        </div>
      </header>

      {/* Main */}
      <main style={{ maxWidth: "1400px", margin: "0 auto", padding: "32px" }}>
        {/* Sub-header */}
        <div style={{ marginBottom: "24px" }}>
          <h1
            style={{
              fontSize: "20px",
              fontWeight: "400",
              color: "#c8e6d0",
              margin: "0 0 4px 0",
              letterSpacing: "0.02em",
            }}
          >
            USC Campus Area Investment Properties
          </h1>
          <p style={{ fontSize: "12px", color: "#4a7a55", margin: 0 }}>
            6 listings · Five Points, Olympia, Wales Garden, Shandon, Near the
            Horseshoe · Powered by claude-sonnet-4-20250514
          </p>
        </div>

        {/* Agent Log */}
        <AgentLog logs={logs} isRunning={isRunning} />

        {/* Filter indicator */}
        {activeFilter && (
          <div
            style={{
              fontSize: "11px",
              color: "#4a7a55",
              marginBottom: "16px",
              display: "flex",
              alignItems: "center",
              gap: "8px",
            }}
          >
            <span>Showing Grade {activeFilter} only</span>
            {filteredListings.length === 0 && (
              <span style={{ color: "#6b4040" }}>
                — No analyzed listings with this grade yet
              </span>
            )}
          </div>
        )}

        {/* Grid */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(340px, 1fr))",
            gap: "20px",
          }}
        >
          {filteredListings.map((listing) => (
            <ListingCard
              key={listing.id}
              listing={listing}
              apiKey={API_KEY}
              onLog={addLog}
              onAnalyzed={(grade) => handleAnalyzed(listing.id, grade)}
              registerRunAll={(fn) => {
                runAllRef.current[listing.id] = fn;
              }}
            />
          ))}
        </div>

        {filteredListings.length === 0 && activeFilter && (
          <div
            style={{
              textAlign: "center",
              padding: "60px",
              color: "#3a6b45",
              fontSize: "12px",
            }}
          >
            Run analyses first, then filter by grade.
          </div>
        )}
      </main>

      <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.3; }
        }
      `}</style>
    </div>
  );
}
