import { useEffect, useRef } from "react";

export default function AgentLog({ logs, isRunning }) {
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [logs]);

  if (!logs.length && !isRunning) return null;

  return (
    <div
      style={{
        background: "#070d09",
        border: "1px solid #1a2e1e",
        borderRadius: "8px",
        padding: "16px",
        fontFamily: "'DM Mono', monospace",
        fontSize: "12px",
        maxHeight: "220px",
        overflowY: "auto",
        marginBottom: "32px",
      }}
    >
      <div
        style={{
          color: "#52B788",
          marginBottom: "10px",
          fontSize: "11px",
          letterSpacing: "0.1em",
          textTransform: "uppercase",
          display: "flex",
          alignItems: "center",
          gap: "8px",
        }}
      >
        {isRunning && (
          <span
            style={{
              width: "8px",
              height: "8px",
              borderRadius: "50%",
              background: "#52B788",
              display: "inline-block",
              animation: "pulse 1s infinite",
            }}
          />
        )}
        Agent Log
      </div>
      {logs.map((log, i) => (
        <div
          key={i}
          style={{
            padding: "3px 0",
            borderBottom: "1px solid #0f1a11",
            color:
              log.type === "error"
                ? "#e07070"
                : log.type === "success"
                ? "#52B788"
                : log.type === "info"
                ? "#a0c4a8"
                : "#6b8f72",
          }}
        >
          <span style={{ color: "#2d4a35", marginRight: "8px" }}>
            {log.time}
          </span>
          <span
            style={{
              color:
                log.type === "error"
                  ? "#e07070"
                  : log.type === "success"
                  ? "#52B788"
                  : log.type === "start"
                  ? "#a8d8b8"
                  : "#7aab88",
            }}
          >
            {log.message}
          </span>
        </div>
      ))}
      <div ref={bottomRef} />
    </div>
  );
}
