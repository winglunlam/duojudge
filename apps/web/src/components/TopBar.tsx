export default function TopBar() {
  return (
    <header className="topbar">
      <div className="topbar-in">
        <a className="logo" href="#">
          <span className="logo-mark">DJ</span>duojudge
        </a>
        <span className="tag">Two models label. You only judge the disagreements.</span>
        <span className="spacer" />
        <span className="pill">
          <span className="dot" />
          Local-first · keys stay on this machine
        </span>
        <span className="pill accent">BYO key</span>
        <a className="btn ghost" href="#step-history" style={{ padding: "7px 10px" }}>
          History
        </a>
      </div>
    </header>
  );
}
