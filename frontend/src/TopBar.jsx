import { useEffect, useState } from "react";
import Avatar from "./Avatar";
import { authFetch } from "./api";

function TopBar({ session, onLogout, refreshKey }) {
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
      <h1>Campus Placement Platform</h1>

      <div className="user-box">
        {name && <Avatar name={name} />}
        <div className="user-info">
          <strong>{name}</strong>
          <span className="muted">{detail}</span>
        </div>
        <button className="tab" onClick={onLogout}>
          Log out
        </button>
      </div>
    </header>
  );
}

export default TopBar;