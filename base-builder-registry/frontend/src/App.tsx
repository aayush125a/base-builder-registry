import { useState, useEffect } from "react";
import { ethers } from "ethers";

const CONTRACT_ADDRESS = "0x0000000000000000000000000000000000000000"; // replace after deploy
const ABI = [
  "function register(string handle, string bio) external",
  "function createProject(string name, string description, string repoUrl, string deployedUrl) external returns (uint256)",
  "function starProject(uint256 projectId) external",
  "function endorse(address builder) external",
  "function reputationTier(address builder) external view returns (string)",
  "function builders(address) external view returns (string handle, string bio, uint256 reputation, uint256 registeredAt, bool exists)",
  "function projects(uint256) external view returns (uint256 id, address owner, string name, string description, string repoUrl, string deployedUrl, uint256 stars, uint256 createdAt, bool exists)",
  "function projectCount() external view returns (uint256)",
  "function builderCount() external view returns (uint256)",
  "event BuilderRegistered(address indexed builder, string handle, uint256 timestamp)",
  "event ProjectCreated(uint256 indexed projectId, address indexed owner, string name)",
  "event MilestoneReached(address indexed builder, uint256 reputation, string milestone)",
];

const TIER_COLORS: Record<string, string> = {
  Newcomer:   "#6b7280",
  Apprentice: "#3b82f6",
  Builder:    "#8b5cf6",
  Architect:  "#f59e0b",
  Legend:     "#ef4444",
};

const BASE_BLUE = "#0052ff";

export default function App() {
  const [provider, setProvider]       = useState<ethers.BrowserProvider | null>(null);
  const [signer, setSigner]           = useState<ethers.JsonRpcSigner | null>(null);
  const [contract, setContract]       = useState<ethers.Contract | null>(null);
  const [address, setAddress]         = useState<string>("");
  const [builderInfo, setBuilderInfo] = useState<any>(null);
  const [tier, setTier]               = useState<string>("");
  const [projects, setProjects]       = useState<any[]>([]);
  const [tab, setTab]                 = useState<"profile" | "projects" | "register">("profile");
  const [status, setStatus]           = useState<string>("");

  // Register form
  const [handle, setHandle]     = useState("");
  const [bio, setBio]           = useState("");

  // Project form
  const [projName, setProjName]   = useState("");
  const [projDesc, setProjDesc]   = useState("");
  const [projRepo, setProjRepo]   = useState("");
  const [projLive, setProjLive]   = useState("");

  async function connect() {
    if (!window.ethereum) { setStatus("Install a wallet (e.g. Coinbase Wallet)"); return; }
    const _provider = new ethers.BrowserProvider(window.ethereum);
    const _signer   = await _provider.getSigner();
    const _contract = new ethers.Contract(CONTRACT_ADDRESS, ABI, _signer);
    const _address  = await _signer.getAddress();
    setProvider(_provider);
    setSigner(_signer);
    setContract(_contract);
    setAddress(_address);
    await loadProfile(_contract, _address);
  }

  async function loadProfile(c: ethers.Contract, addr: string) {
    try {
      const b = await c.builders(addr);
      if (b.exists) {
        setBuilderInfo(b);
        setTier(await c.reputationTier(addr));
        const count = await c.projectCount();
        const list = [];
        for (let i = 1n; i <= count; i++) {
          const p = await c.projects(i);
          if (p.owner.toLowerCase() === addr.toLowerCase()) list.push(p);
        }
        setProjects(list);
      } else {
        setTab("register");
      }
    } catch (e) {
      console.error(e);
    }
  }

  async function registerBuilder() {
    if (!contract) return;
    try {
      setStatus("Registering...");
      const tx = await contract.register(handle, bio);
      await tx.wait();
      setStatus("✅ Registered!");
      await loadProfile(contract, address);
      setTab("profile");
    } catch (e: any) {
      setStatus(`❌ ${e.reason || e.message}`);
    }
  }

  async function submitProject() {
    if (!contract) return;
    try {
      setStatus("Submitting project...");
      const tx = await contract.createProject(projName, projDesc, projRepo, projLive);
      await tx.wait();
      setStatus("✅ Project created! +5 reputation");
      await loadProfile(contract, address);
      setTab("projects");
    } catch (e: any) {
      setStatus(`❌ ${e.reason || e.message}`);
    }
  }

  const tierColor = TIER_COLORS[tier] || BASE_BLUE;

  return (
    <div style={{ fontFamily: "'Inter', sans-serif", background: "#0a0a0a", minHeight: "100vh", color: "#f0f0f0" }}>
      {/* Header */}
      <div style={{ background: "#111", borderBottom: "1px solid #222", padding: "16px 32px", display: "flex", alignItems: "center", gap: 16 }}>
        <div style={{ width: 32, height: 32, borderRadius: "50%", background: BASE_BLUE, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 700 }}>B</div>
        <span style={{ fontWeight: 700, fontSize: 18 }}>BuilderRegistry</span>
        <span style={{ marginLeft: "auto", fontSize: 12, color: "#555" }}>on Base</span>
        {!address ? (
          <button onClick={connect} style={{ background: BASE_BLUE, color: "#fff", border: "none", borderRadius: 8, padding: "8px 20px", cursor: "pointer", fontWeight: 600 }}>
            Connect Wallet
          </button>
        ) : (
          <span style={{ background: "#1e1e1e", border: "1px solid #333", borderRadius: 8, padding: "6px 14px", fontSize: 13, color: "#aaa" }}>
            {address.slice(0, 6)}…{address.slice(-4)}
          </span>
        )}
      </div>

      <div style={{ maxWidth: 720, margin: "40px auto", padding: "0 16px" }}>
        {/* Status */}
        {status && (
          <div style={{ background: "#1a1a1a", border: "1px solid #333", borderRadius: 10, padding: "12px 16px", marginBottom: 24, fontSize: 14, color: "#ccc" }}>
            {status}
          </div>
        )}

        {/* Profile card */}
        {builderInfo && (
          <div style={{ background: "#111", border: "1px solid #222", borderRadius: 16, padding: 24, marginBottom: 24 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
              <div style={{ width: 56, height: 56, borderRadius: "50%", background: BASE_BLUE, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 24, fontWeight: 700 }}>
                {builderInfo.handle[0]?.toUpperCase()}
              </div>
              <div>
                <div style={{ fontWeight: 700, fontSize: 20 }}>{builderInfo.handle}</div>
                <div style={{ color: "#888", fontSize: 14 }}>{builderInfo.bio}</div>
              </div>
              <div style={{ marginLeft: "auto", textAlign: "right" }}>
                <div style={{ fontSize: 28, fontWeight: 800 }}>{builderInfo.reputation.toString()}</div>
                <div style={{ fontSize: 12, color: tierColor, fontWeight: 600 }}>{tier}</div>
              </div>
            </div>
          </div>
        )}

        {/* Tabs */}
        {address && (
          <div style={{ display: "flex", gap: 8, marginBottom: 24 }}>
            {(["profile", "projects", "register"] as const).filter(t => t !== "register" || !builderInfo).concat(builderInfo ? ["projects"] as const : []).filter((v, i, a) => a.indexOf(v) === i).map(t => (
              <button key={t} onClick={() => setTab(t as any)} style={{
                background: tab === t ? BASE_BLUE : "#1a1a1a",
                color: tab === t ? "#fff" : "#888",
                border: `1px solid ${tab === t ? BASE_BLUE : "#333"}`,
                borderRadius: 8, padding: "8px 18px", cursor: "pointer", fontWeight: 600, textTransform: "capitalize", fontSize: 14
              }}>
                {t}
              </button>
            ))}
            {builderInfo && (
              <button onClick={() => setTab("register")} style={{
                background: tab === "register" ? BASE_BLUE : "#1a1a1a",
                color: tab === "register" ? "#fff" : "#888",
                border: `1px solid ${tab === "register" ? BASE_BLUE : "#333"}`,
                borderRadius: 8, padding: "8px 18px", cursor: "pointer", fontWeight: 600, fontSize: 14
              }}>
                + New Project
              </button>
            )}
          </div>
        )}

        {/* Register form */}
        {tab === "register" && !builderInfo && (
          <div style={{ background: "#111", border: "1px solid #222", borderRadius: 16, padding: 24 }}>
            <h2 style={{ marginTop: 0, marginBottom: 20 }}>Join as a Builder 🔵</h2>
            <input value={handle} onChange={e => setHandle(e.target.value)} placeholder="Your handle (e.g. alice.base)" style={inputStyle} />
            <textarea value={bio} onChange={e => setBio(e.target.value)} placeholder="Short bio" style={{ ...inputStyle, height: 80, resize: "vertical" }} />
            <button onClick={registerBuilder} style={btnStyle}>Register Onchain</button>
          </div>
        )}

        {/* New Project form */}
        {tab === "register" && builderInfo && (
          <div style={{ background: "#111", border: "1px solid #222", borderRadius: 16, padding: 24 }}>
            <h2 style={{ marginTop: 0, marginBottom: 20 }}>Add a Project</h2>
            <input value={projName} onChange={e => setProjName(e.target.value)} placeholder="Project name" style={inputStyle} />
            <textarea value={projDesc} onChange={e => setProjDesc(e.target.value)} placeholder="Description" style={{ ...inputStyle, height: 80, resize: "vertical" }} />
            <input value={projRepo} onChange={e => setProjRepo(e.target.value)} placeholder="Repo URL" style={inputStyle} />
            <input value={projLive} onChange={e => setProjLive(e.target.value)} placeholder="Live URL or contract address (optional)" style={inputStyle} />
            <button onClick={submitProject} style={btnStyle}>Submit Project (+5 rep)</button>
          </div>
        )}

        {/* Projects list */}
        {tab === "projects" && (
          <div>
            {projects.length === 0 ? (
              <div style={{ color: "#555", textAlign: "center", padding: 40 }}>No projects yet. Add your first one!</div>
            ) : (
              projects.map((p, i) => (
                <div key={i} style={{ background: "#111", border: "1px solid #222", borderRadius: 12, padding: 20, marginBottom: 12 }}>
                  <div style={{ fontWeight: 700, fontSize: 16 }}>{p.name}</div>
                  <div style={{ color: "#888", fontSize: 14, marginTop: 4 }}>{p.description}</div>
                  <div style={{ display: "flex", gap: 12, marginTop: 12 }}>
                    {p.repoUrl && <a href={p.repoUrl} target="_blank" rel="noreferrer" style={{ color: BASE_BLUE, fontSize: 13 }}>GitHub ↗</a>}
                    {p.deployedUrl && <a href={p.deployedUrl} target="_blank" rel="noreferrer" style={{ color: "#8b5cf6", fontSize: 13 }}>Live ↗</a>}
                    <span style={{ marginLeft: "auto", color: "#f59e0b", fontSize: 13 }}>⭐ {p.stars.toString()}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {!address && (
          <div style={{ textAlign: "center", color: "#444", marginTop: 80 }}>
            <div style={{ fontSize: 48, marginBottom: 16 }}>🔵</div>
            <div style={{ fontSize: 20, color: "#666" }}>Connect your wallet to get started</div>
            <div style={{ fontSize: 14, color: "#444", marginTop: 8 }}>Make sure you're on Base network</div>
          </div>
        )}
      </div>
    </div>
  );
}

const inputStyle: React.CSSProperties = {
  width: "100%", background: "#0d0d0d", border: "1px solid #2a2a2a",
  borderRadius: 8, padding: "12px 14px", color: "#f0f0f0",
  fontSize: 14, marginBottom: 12, boxSizing: "border-box", outline: "none",
};

const btnStyle: React.CSSProperties = {
  background: BASE_BLUE, color: "#fff", border: "none",
  borderRadius: 10, padding: "12px 24px", cursor: "pointer",
  fontWeight: 700, fontSize: 15, width: "100%", marginTop: 4,
};
