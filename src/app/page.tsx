export default function Home() {
  return (
    <main style={{
      minHeight: "100vh",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      background: "#0a0a0a",
      fontFamily: "'Courier New', monospace",
      color: "#c9d1d9",
    }}>
      <div style={{ maxWidth: 480, width: "100%", padding: "0 24px" }}>
        <h1 style={{ fontSize: 20, fontWeight: 600, color: "#f0f6fc", marginBottom: 8 }}>
          Telegram Group Bot
        </h1>
        <p style={{ fontSize: 13, color: "#8b949e", marginBottom: 32, lineHeight: 1.6 }}>
          Group management bot with moderation, warn system, anti-links, banned words, and global owner controls.
        </p>
        <div style={{
          background: "#161b22",
          border: "1px solid #30363d",
          borderRadius: 8,
          padding: "16px 20px",
          fontSize: 13,
          lineHeight: 2.2,
        }}>
          {[
            ["Status", "Online"],
            ["Webhook", "/api/webhook"],
            ["Stats API", "/api/stats"],
            ["Setup", "/api/setup?secret=..."],
          ].map(([label, value]) => (
            <div key={label} style={{ display: "flex", justifyContent: "space-between" }}>
              <span style={{ color: "#8b949e" }}>{label}</span>
              <span style={{ color: label === "Status" ? "#3fb950" : "#f0f6fc" }}>{value}</span>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
