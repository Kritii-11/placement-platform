import { useState } from "react";
import "./App.css";
import Dashboard from "./Dashboard";
import StudentPortal from "./StudentPortal";
import AdminPanel from "./AdminPanel";
import Register from "./Register";

const TABS = [
  { id: "dashboard", label: "Placement Cell" },
  { id: "manage", label: "Manage" },
  { id: "register", label: "Register" },
  { id: "student", label: "Student Portal" },
];

function App() {
  const [page, setPage] = useState("dashboard");

  return (
    <div className="page">
      <h1>Campus Placement Platform</h1>

      <nav className="tabs">
        {TABS.map((tab) => (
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
      {page === "student" && <StudentPortal />}
       {page === "register" && <Register />}
    </div>
  );
}

export default App;