import { useState, useEffect, useCallback } from "react";

const ACCENT = "#52B788";

function calcCapRate(listing) {
  const { beds, price } = listing;
  return (((beds * 750 * 12 * 0.55) / price) * 100).toFixed(1);
}

function GradeColors(grade) {
  switch (grade) {
    case "A":
      return { bg: "#1a3d28", text: "#52B788", border: "#2d6a4f" };
    case "B":
      return { bg: "#1a3038", text: "#4db8c4", border: "#2d6a70" };
    case "C":
      return { bg: "#3d2e1a", text: "#d4912a", border: "#6a4a2d" };
    case "D":
      return { bg: "#3d1a1a", text: "#d45a5a", border: "#6a2d2d" };
    default:
      return { bg: "#1a1a1a", text: "#888", border: "#333" };
  }
}

function ScoreBar({ label, score, max = 10 }) {
  const pct = (score / max) * 100;
  const color =
    pct >= 70 ? ACCENT : pct >= 40 ? "#d4912a" : "#d45a5a";
  return (
    <div style={{ marginBottom: "8px" }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          fontSize: "11px",
          color: "#7aab88",
          marginBottom: "3px",
        }}
      >
        <span>{label}</span>
        <span style={{ color }}>
          {score}/{max}
        </span>
      </div>
      <div
        style={{
          height: "5px",
          background: "#1a2e1e",
          borderRadius: "3px",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            height: "100%",
            width: `${pct}%`,
            background: color,
            borderRadius: "3px",
            transition: "width 0.8s ease",
          }}
        />
      </div>
    </div>
  );
}

function ActionLabel({ action }) {
  const styles = {
    Buy: { color: "#52B788", prefix: "▶ " },
    "Research Further": { color: "#d4912a", prefix: "◉ " },
    Pass: { color: "#d45a5a", prefix: "✕ " },
  };
  const s = styles[action] || { color: "#888", prefix: "" };
  return (
    <div
      style={{
        fontWeight: "bold",
        fontSize: "15px",
        color: s.color,
        letterSpacing: "0.05em",
        marginTop: "4px",
      }}
    >
      {s.prefix}
      {action}
    </div>
  );
}

function DemandPill({ rating }) {
  const colors = {
    High: { bg: "#1a3d28", text: "#52B788" },
    Medium: { bg: "#3d2e1a", text: "#d4912a" },
    Low: { bg: "#3d1a1a", text: "#d45a5a" },
  };
  const c = colors[rating] || colors.Medium;
  return (
    <span
      style={{
        background: c.bg,
        color: c.text,
        fontSize: "10px",
        padding: "2px 8px",
        borderRadius: "10px",
        letterSpacing: "0.05em",
      }}
    >
      {rating} Demand
    </span>
  );
}

export default function ListingCard({ listing, apiKey, onLog, onAnalyzed, registerRunAll }) {
  const [analysis, setAnalysis] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const capRate = calcCapRate(listing);

  const formatPrice = (n) =>
    n >= 1000000
      ? `$${(n / 1000000).toFixed(2)}M`
      : `$${(n / 1000).toFixed(0)}k`;

  const analyze = useCallback(async () => {
    if (!apiKey) {
      setError("No API key set in .env");
      return;
    }
    setLoading(true);
    setError(null);
    onLog &&
      onLog({
        type: "start",
        message: `Analyzing ${listing.address}...`,
      });

    const userPrompt = `
Property: ${listing.address}, ${listing.neighborhood}, Columbia SC
Price: $${listing.price.toLocaleString()}
Bedrooms: ${listing.beds} | Bathrooms: ${listing.baths}
Sqft: ${listing.sqft} | Year Built: ${listing.yearBuilt}
Lot Size: ${listing.lotSize} | Type: ${listing.propertyType}
Distance to USC: ${listing.distanceToUSC} miles
Walk Score: ${listing.walkScore}
Days on Market: ${listing.daysOnMarket}
Price History: ${listing.priceHistory.map((p) => `${p.date}: $${p.price.toLocaleString()}`).join(", ")}
Tax Assessed Value: $${listing.taxAssessedValue.toLocaleString()}
Annual Taxes: $${listing.annualTaxes.toLocaleString()}
Zestimate: $${listing.zestimate.toLocaleString()}
Public Record: ${listing.publicRecord}
Estimated Cap Rate (beds×$750×12×0.55/price): ${capRate}%
`.trim();

    try {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": apiKey,
          "anthropic-version": "2023-06-01",
          "anthropic-dangerous-direct-browser-calls": "true",
        },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 1024,
          system:
            "You are a student housing investment analyst for Columbia SC near USC. Evaluate properties on location (proximity to campus, walkability), cash flow potential (per-bedroom rents $600-900/mo, vacancy, expenses), and investment grade. Always respond in raw JSON only, no markdown. JSON schema: { summary, locationScore (0-10), cashFlowScore (0-10), investmentGrade (A/B/C/D), estimatedGrossYield, estimatedMonthlyRent, keyRisks (array), keyStrengths (array), action (Buy | Research Further | Pass), neighborhoodNotes, studentDemandRating (High/Medium/Low) }",
          messages: [{ role: "user", content: userPrompt }],
        }),
      });

      if (!res.ok) {
        const errBody = await res.text();
        throw new Error(`API error ${res.status}: ${errBody}`);
      }

      const data = await res.json();
      const text = data.content[0].text;
      const parsed = JSON.parse(text);
      setAnalysis(parsed);
      onAnalyzed && onAnalyzed(parsed.investmentGrade);
      onLog &&
        onLog({
          type: "success",
          message: `✓ ${listing.address} → Grade ${parsed.investmentGrade} | ${parsed.action}`,
        });
    } catch (e) {
      setError(e.message);
      onLog &&
        onLog({
          type: "error",
          message: `✗ ${listing.address}: ${e.message.slice(0, 80)}`,
        });
    } finally {
      setLoading(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listing, apiKey, capRate]);

  useEffect(() => {
    if (registerRunAll) {
      registerRunAll(analyze);
    }
  }, [registerRunAll, analyze]);

  const gradeColors = analysis ? GradeColors(analysis.investmentGrade) : null;

  return (
    <div
      style={{
        background: "#111a14",
        border: "1px solid #1e2d22",
        borderRadius: "10px",
        padding: "20px",
        fontFamily: "'DM Mono', monospace",
        fontSize: "13px",
        color: "#e2f0e8",
        display: "flex",
        flexDirection: "column",
        gap: "0",
        transition: "border-color 0.2s",
        position: "relative",
        overflow: "hidden",
      }}
      onMouseEnter={(e) =>
        (e.currentTarget.style.borderColor = "#2d6a4f")
      }
      onMouseLeave={(e) =>
        (e.currentTarget.style.borderColor = "#1e2d22")
      }
    >
      {/* Header */}
      <div
        style={{
          borderBottom: "1px solid #1e2d22",
          paddingBottom: "12px",
          marginBottom: "12px",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
          }}
        >
          <div>
            <div
              style={{
                fontSize: "15px",
                fontWeight: "500",
                color: "#c8e6d0",
                marginBottom: "2px",
              }}
            >
              {listing.address}
            </div>
            <div style={{ fontSize: "11px", color: "#52B788" }}>
              {listing.neighborhood}
            </div>
          </div>
          <div style={{ textAlign: "right" }}>
            <div
              style={{
                fontSize: "17px",
                fontWeight: "500",
                color: ACCENT,
              }}
            >
              {formatPrice(listing.price)}
            </div>
            {analysis && gradeColors && (
              <div
                style={{
                  background: gradeColors.bg,
                  color: gradeColors.text,
                  border: `1px solid ${gradeColors.border}`,
                  borderRadius: "5px",
                  padding: "2px 10px",
                  fontSize: "12px",
                  fontWeight: "bold",
                  marginTop: "4px",
                  textAlign: "center",
                }}
              >
                Grade {analysis.investmentGrade}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Quick stats */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr 1fr",
          gap: "8px",
          marginBottom: "12px",
        }}
      >
        {[
          { label: "Beds/Baths", value: `${listing.beds}bd/${listing.baths}ba` },
          { label: "Dist. USC", value: `${listing.distanceToUSC} mi` },
          { label: "Cap Rate~", value: `${capRate}%` },
          { label: "Sqft", value: listing.sqft.toLocaleString() },
          { label: "Walk Score", value: listing.walkScore },
          { label: "DOM", value: `${listing.daysOnMarket}d` },
        ].map((s) => (
          <div
            key={s.label}
            style={{
              background: "#0d1610",
              borderRadius: "5px",
              padding: "6px 8px",
              border: "1px solid #172019",
            }}
          >
            <div style={{ fontSize: "9px", color: "#4a7a55", marginBottom: "2px" }}>
              {s.label}
            </div>
            <div style={{ fontSize: "12px", color: "#c8e6d0" }}>{s.value}</div>
          </div>
        ))}
      </div>

      {/* Public record */}
      <div
        style={{
          background: "#0a1409",
          border: "1px solid #172019",
          borderRadius: "5px",
          padding: "8px 10px",
          fontSize: "11px",
          color: "#6b8f72",
          marginBottom: "12px",
          lineHeight: "1.5",
        }}
      >
        <span style={{ color: "#3a6b45", marginRight: "6px" }}>⊙</span>
        {listing.publicRecord}
      </div>

      {/* Tax / Zestimate row */}
      <div
        style={{
          display: "flex",
          gap: "8px",
          marginBottom: "14px",
          fontSize: "11px",
        }}
      >
        <div style={{ flex: 1, color: "#6b8f72" }}>
          Assessed:{" "}
          <span style={{ color: "#a0c4a8" }}>
            {formatPrice(listing.taxAssessedValue)}
          </span>
        </div>
        <div style={{ flex: 1, color: "#6b8f72" }}>
          Tax/yr:{" "}
          <span style={{ color: "#a0c4a8" }}>
            ${listing.annualTaxes.toLocaleString()}
          </span>
        </div>
        <div style={{ flex: 1, color: "#6b8f72" }}>
          Zestimate:{" "}
          <span style={{ color: "#a0c4a8" }}>
            {formatPrice(listing.zestimate)}
          </span>
        </div>
      </div>

      {/* Analyze button */}
      {!analysis && (
        <button
          onClick={analyze}
          disabled={loading}
          style={{
            background: loading ? "#1a3d28" : ACCENT,
            color: loading ? "#52B788" : "#0a0f0d",
            border: "none",
            borderRadius: "6px",
            padding: "10px 0",
            fontFamily: "'DM Mono', monospace",
            fontSize: "12px",
            fontWeight: "500",
            cursor: loading ? "not-allowed" : "pointer",
            letterSpacing: "0.05em",
            transition: "all 0.2s",
            opacity: loading ? 0.7 : 1,
          }}
        >
          {loading ? "Analyzing..." : "▶ Analyze Property"}
        </button>
      )}

      {error && (
        <div
          style={{
            background: "#3d1a1a",
            border: "1px solid #6a2d2d",
            borderRadius: "5px",
            padding: "8px 10px",
            fontSize: "11px",
            color: "#e07070",
            marginTop: "8px",
          }}
        >
          {error}
        </div>
      )}

      {/* Analysis results */}
      {analysis && (
        <div style={{ marginTop: "4px" }}>
          <div
            style={{
              borderTop: "1px solid #1e2d22",
              paddingTop: "14px",
              marginTop: "4px",
            }}
          >
            {/* Action + Demand */}
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: "12px",
              }}
            >
              <ActionLabel action={analysis.action} />
              <DemandPill rating={analysis.studentDemandRating} />
            </div>

            {/* Score bars */}
            <ScoreBar label="Location Score" score={analysis.locationScore} />
            <ScoreBar label="Cash Flow Score" score={analysis.cashFlowScore} />

            {/* Yield / Rent */}
            <div
              style={{
                display: "flex",
                gap: "8px",
                margin: "12px 0",
                fontSize: "11px",
              }}
            >
              <div
                style={{
                  flex: 1,
                  background: "#0d1610",
                  borderRadius: "5px",
                  padding: "6px 10px",
                  border: "1px solid #172019",
                }}
              >
                <div style={{ color: "#4a7a55", fontSize: "9px", marginBottom: "2px" }}>
                  EST. GROSS YIELD
                </div>
                <div style={{ color: ACCENT, fontSize: "14px", fontWeight: "500" }}>
                  {analysis.estimatedGrossYield}
                </div>
              </div>
              <div
                style={{
                  flex: 1,
                  background: "#0d1610",
                  borderRadius: "5px",
                  padding: "6px 10px",
                  border: "1px solid #172019",
                }}
              >
                <div style={{ color: "#4a7a55", fontSize: "9px", marginBottom: "2px" }}>
                  EST. MONTHLY RENT
                </div>
                <div style={{ color: ACCENT, fontSize: "14px", fontWeight: "500" }}>
                  {analysis.estimatedMonthlyRent}
                </div>
              </div>
            </div>

            {/* Summary */}
            <div
              style={{
                background: "#0a1409",
                border: "1px solid #172019",
                borderRadius: "5px",
                padding: "10px",
                fontSize: "11px",
                color: "#8ab895",
                lineHeight: "1.6",
                marginBottom: "12px",
              }}
            >
              {analysis.summary}
            </div>

            {/* Neighborhood notes */}
            {analysis.neighborhoodNotes && (
              <div
                style={{
                  fontSize: "11px",
                  color: "#6b8f72",
                  fontStyle: "italic",
                  marginBottom: "12px",
                  lineHeight: "1.5",
                }}
              >
                <span style={{ color: "#3a6b45" }}>Neighborhood: </span>
                {analysis.neighborhoodNotes}
              </div>
            )}

            {/* Strengths + Risks */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
              <div>
                <div
                  style={{
                    fontSize: "9px",
                    color: "#52B788",
                    letterSpacing: "0.1em",
                    marginBottom: "6px",
                    textTransform: "uppercase",
                  }}
                >
                  Strengths
                </div>
                {analysis.keyStrengths?.map((s, i) => (
                  <div
                    key={i}
                    style={{
                      fontSize: "10px",
                      color: "#7aab88",
                      marginBottom: "3px",
                      paddingLeft: "10px",
                      position: "relative",
                      lineHeight: "1.4",
                    }}
                  >
                    <span
                      style={{
                        position: "absolute",
                        left: 0,
                        color: "#52B788",
                      }}
                    >
                      +
                    </span>
                    {s}
                  </div>
                ))}
              </div>
              <div>
                <div
                  style={{
                    fontSize: "9px",
                    color: "#d45a5a",
                    letterSpacing: "0.1em",
                    marginBottom: "6px",
                    textTransform: "uppercase",
                  }}
                >
                  Risks
                </div>
                {analysis.keyRisks?.map((r, i) => (
                  <div
                    key={i}
                    style={{
                      fontSize: "10px",
                      color: "#ab7a7a",
                      marginBottom: "3px",
                      paddingLeft: "10px",
                      position: "relative",
                      lineHeight: "1.4",
                    }}
                  >
                    <span
                      style={{
                        position: "absolute",
                        left: 0,
                        color: "#d45a5a",
                      }}
                    >
                      −
                    </span>
                    {r}
                  </div>
                ))}
              </div>
            </div>

            {/* Re-analyze */}
            <button
              onClick={analyze}
              disabled={loading}
              style={{
                background: "transparent",
                color: "#3a6b45",
                border: "1px solid #1e2d22",
                borderRadius: "5px",
                padding: "6px 0",
                fontFamily: "'DM Mono', monospace",
                fontSize: "10px",
                cursor: "pointer",
                width: "100%",
                marginTop: "12px",
                letterSpacing: "0.05em",
                transition: "all 0.2s",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.borderColor = "#2d6a4f";
                e.currentTarget.style.color = "#52B788";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.borderColor = "#1e2d22";
                e.currentTarget.style.color = "#3a6b45";
              }}
            >
              ↻ Re-analyze
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
