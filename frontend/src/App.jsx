import { useEffect, useState } from "react";
import "./App.css";
import { SESSION_KEY, clearSession, loadSession } from "./api";
import AdminPanel from "./AdminPanel";
import Dashboard from "./Dashboard";
import Directory from "./Directory";
import Icon from "./Icon";
import JobCandidates from "./JobCandidates";
import Login from "./Login";
import Register from "./Register";
import Requests from "./Requests";
import Settings from "./Settings";
import StudentPortal from "./StudentPortal";
import TopBar from "./TopBar";

const ADMIN_TABS = [
  { id: "dashboard", label: "Overview", icon: "dashboard" },
  { id: "students", label: "Students", icon: "students" },
  { id: "jobs", label: "Jobs", icon: "jobs" },
  { id: "manage", label: "Manage", icon: "manage" },
  { id: "requests", label: "Requests", icon: "requests" },
  { id: "settings", label: "Settings", icon: "settings" },
];

const STUDENT_TABS = [
  { id: "home", label: "Home", icon: "home" },
  { id: "settings", label: "Settings", icon: "settings" },
];

const PAGE_INFO = {
  dashboard: ["Placement overview", "How the college is doing this season"],
  students: ["Students", "Search and review every student"],
  jobs: ["Jobs and candidates", "See who is eligible for each opening"],
  manage: ["Manage", "Update application statuses and post new jobs"],
  requests: ["Requests", "Review CGPA and backlog update requests"],
  settings: ["Settings", "Manage your account"],
  home: ["Home", "Your jobs, skills and applications"],
};

function startPage(session) {
  return session && session.role === "student" ? "home" : "dashboard";
}

function App() {
  const [session, setSession] = useState(loadSession);
  const [page, setPage] = useState(() => startPage(loadSession()));
  const [authPage, setAuthPage] = useState("login");
  const [welcome, setWelcome] = useState(false);
  const [profileVersion, setProfileVersion] = useState(0);

    // If the login changes in another tab, follow it here
  useEffect(() => {
    function onStorage(event) {
      // event.key is null when the whole storage was cleared
      if (event.key !== null && event.key !== SESSION_KEY) return;
      const latest = loadSession();
      setSession(latest);
      setPage(startPage(latest));
    }

    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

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

  // Not logged in: Login and Register
  if (!session) {
    return (
      <div className="auth-page">
        <div className="auth-card">
          <div className="auth-brand">
            <div className="brand-logo">CP</div>
            <h1>Campus Placement Platform</h1>
            <p className="muted">
              Jobs, internships and skill insights for your campus
            </p>
          </div>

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
      </div>
    );
  }

  const isAdmin = session.role === "admin";
  const tabs = isAdmin ? ADMIN_TABS : STUDENT_TABS;
  const [title, subtitle] = PAGE_INFO[page] || ["", ""];

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-logo">CP</div>
          <div>
            <div className="brand-name">Campus Placement</div>
            <div className="brand-sub">
              {isAdmin ? "Placement cell" : "Student portal"}
            </div>
          </div>
        </div>

        <nav className="nav">
          <div className="nav-label">Menu</div>
          {tabs.map((tab) => (
            <button
              key={tab.id}
              className={page === tab.id ? "nav-item active" : "nav-item"}
              onClick={() => {
                setPage(tab.id);
                setWelcome(false);
              }}
            >
              <Icon name={tab.icon} />
              {tab.label}
            </button>
          ))}
        </nav>

        <div className="sidebar-footer">
          Campus Placement &amp; Internship Intelligence Platform
        </div>
      </aside>

      <main className="main">
        <TopBar
          session={session}
          onLogout={logout}
          refreshKey={profileVersion}
          title={title}
          subtitle={subtitle}
        />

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
      </main>
    </div>
  );
}

export default App;