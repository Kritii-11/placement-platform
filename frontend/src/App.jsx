import { useState } from "react";
import "./App.css";
import { clearSession, loadSession } from "./api";
import AdminPanel from "./AdminPanel";
import Dashboard from "./Dashboard";
import Login from "./Login";
import Register from "./Register";
import StudentPortal from "./StudentPortal";

const ADMIN_TABS = [
  { id: "dashboard", label: "Placement Cell" },
  { id: "manage", label: "Manage" },
];

function App() {
  const [session, setSession] = useState(loadSession);
  const [page, setPage] = useState("dashboard");
  const [authPage, setAuthPage] = useState("login");

  function handleLogin(newSession) {
    setSession(newSession);
    setPage("dashboard");
  }

  function logout() {
    clearSession();
    setSession(null);
    setAuthPage("login");
  }

  // Not logged in: show Login and Register only
  if (!session) {
    return (
      <div className="page">
        <h1>Campus Placement Platform</h1>
        <nav className="tabs">
          <button
            className={authPage === "login" ? "tab active" : "tab"}
            onClick={() => setAuthPage("login")}
          >
            Login
          </button>
          <button
            className={authPage === "register" ? "tab active" : "tab"}
            onClick={() => setAuthPage("register")}
          >
            Register
          </button>
        </nav>
        {authPage === "login" ? <Login onLogin={handleLogin} /> : <Register />}
      </div>
    );
  }

  const isAdmin = session.role === "admin";

  return (
    <div className="page">
      <div className="topbar">
        <h1>Campus Placement Platform</h1>
        <div className="user-box">
          <span className="muted">
            {session.email} ({session.role})
          </span>
          <button className="tab" onClick={logout}>
            Log out
          </button>
        </div>
      </div>

      {isAdmin ? (
        <>
          <nav className="tabs">
            {ADMIN_TABS.map((tab) => (
              <button
                key={tab.id}
                className={page === tab.id ? "tab active" : "tab"}
                onClick={() => setPage(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </nav>
          {page === "dashboard" && <Dashboard />}
          {page === "manage" && <AdminPanel />}
        </>
      ) : (
        <StudentPortal studentId={session.student_id} />
      )}
    </div>
  );
}

export default App;