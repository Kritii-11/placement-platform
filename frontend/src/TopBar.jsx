import { useEffect, useState } from "react";
import Avatar from "./Avatar";
import Icon from "./Icon";
import { authFetch } from "./api";

function TopBar({ session, onLogout, refreshKey, title, subtitle }) {
  const [profile, setProfile] = useState(null);
  const isAdmin = session.role === "admin";

  // Admins have no student profile, so only students load one
  useEffect(() => {
    if (isAdmin) return;
    authFetch(`/students/${session.student_id}`)
      .then((r) => r.json())
      .then(setProfile);
  }, [isAdmin, session.student_id, refreshKey]);

  const name = isAdmin ? "Placement Cell" : profile ? profile.name : "";
  const detail = isAdmin
    ? session.email
    : profile
    ? `${profile.roll_no} · ${profile.branch}`
    : "";

  return (
    <header className="topbar">
      <div>
        <h1>{title}</h1>
        {subtitle && <p className="subtitle">{subtitle}</p>}
      </div>

      <div className="user-box">
        {name && <Avatar name={name} size={36} />}
        <div className="user-info">
          <strong>{name}</strong>
          <span className="muted">{detail}</span>
        </div>
        <button className="tab" onClick={onLogout}>
          <Icon name="logout" />
          Log out
        </button>
      </div>
    </header>
  );
}

export default TopBar;