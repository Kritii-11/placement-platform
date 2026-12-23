import { useState } from "react";
import "./App.css";
import { clearSession, loadSession } from "./api";
import AdminPanel from "./AdminPanel";
import Dashboard from "./Dashboard";
import Login from "./Login";
import Register from "./Register";
import StudentPortal from "./StudentPortal";
import TopBar from "./TopBar";
import Directory from "./Directory";
import JobCandidates from "./JobCandidates";

const ADMIN_TABS = [
  { id: "dashboard", label: "Placement Cell" },
  { id: "students", label: "Students" },
  { id: "jobs", label: "Jobs" },
  { id: "manage", label: "Manage" },
];

function App() {
  const [session, setSession] = useState(loadSession);
  const [page, setPage] = useState("dashboard");
  const [authPage, setAuthPage] = useState("login");
  const [welcome, setWelcome] = useState(false);

  function handleLogin(newSession) {
    setSession(newSession);
    setPage("dashboard");
  }

  // A brand-new student: log them in and show a welcome message
  function handleRegistered(newSession) {
    setSession(newSession);
    setWelcome(true);
  }

  function logout() {
    clearSession();
    setSession(null);
    setAuthPage("login");
    setWelcome(false);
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
        {authPage === "login" ? (
          <Login onLogin={handleLogin} />
        ) : (
          <Register onRegistered={handleRegistered} />
        )}
      </div>
    );
  }

  const isAdmin = session.role === "admin";

  return (
    <div className="page">
      <TopBar session={session} onLogout={logout} />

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
          {page === "students" && <Directory />}
          {page === "jobs" && <JobCandidates />}
        </>
      ) : (
        <StudentPortal studentId={session.student_id} welcome={welcome} />
      )}
    </div>
  );
}

export default App;