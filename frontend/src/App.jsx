import { useState } from "react";
import "./App.css";
import { clearSession, loadSession } from "./api";
import AdminPanel from "./AdminPanel";
import Dashboard from "./Dashboard";
import Directory from "./Directory";
import JobCandidates from "./JobCandidates";
import Login from "./Login";
import Register from "./Register";
import Requests from "./Requests";
import Settings from "./Settings";
import StudentPortal from "./StudentPortal";
import TopBar from "./TopBar";

const ADMIN_TABS = [
  { id: "dashboard", label: "Placement Cell" },
  { id: "students", label: "Students" },
  { id: "jobs", label: "Jobs" },
  { id: "manage", label: "Manage" },
  { id: "requests", label: "Requests" },
  { id: "settings", label: "Settings" },
];

const STUDENT_TABS = [
  { id: "home", label: "Home" },
  { id: "settings", label: "Settings" },
];

function startPage(session) {
  return session && session.role === "student" ? "home" : "dashboard";
}

function App() {
  const [session, setSession] = useState(loadSession);
  const [page, setPage] = useState(() => startPage(loadSession()));
  const [authPage, setAuthPage] = useState("login");
  const [welcome, setWelcome] = useState(false);
  const [profileVersion, setProfileVersion] = useState(0);

  function handleLogin(newSession) {
    setSession(newSession);
    setPage(startPage(newSession));
  }

  // A brand-new student: log them in and show a welcome message
  function handleRegistered(newSession) {
    setSession(newSession);
    setPage("home");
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
  const tabs = isAdmin ? ADMIN_TABS : STUDENT_TABS;

  return (
    <div className="page">
      <TopBar session={session} onLogout={logout} refreshKey={profileVersion} />

      <nav className="tabs">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            className={page === tab.id ? "tab active" : "tab"}
            onClick={() => {
              setPage(tab.id);
              setWelcome(false);
            }}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      {isAdmin && page === "dashboard" && <Dashboard />}
      {isAdmin && page === "students" && <Directory />}
      {isAdmin && page === "jobs" && <JobCandidates />}
      {isAdmin && page === "manage" && <AdminPanel />}
      {isAdmin && page === "requests" && <Requests />}
      {!isAdmin && page === "home" && (
        <StudentPortal studentId={session.student_id} welcome={welcome} />
      )}
      {page === "settings" && (
        <Settings
          session={session}
          onProfileChanged={() => setProfileVersion((n) => n + 1)}
        />
      )}
    </div>
  );
}

export default App;