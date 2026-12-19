import { useState } from "react";
import "./App.css";
import Dashboard from "./Dashboard";
import StudentPortal from "./StudentPortal";

function App() {
  const [page, setPage] = useState("dashboard");

  return (
    <div className="page">
      <h1>Campus Placement Platform</h1>

      <nav className="tabs">
        <button
          className={page === "dashboard" ? "tab active" : "tab"}
          onClick={() => setPage("dashboard")}
        >
          Placement Cell
        </button>
        <button
          className={page === "student" ? "tab active" : "tab"}
          onClick={() => setPage("student")}
        >
          Student Portal
        </button>
      </nav>

      {page === "dashboard" ? <Dashboard /> : <StudentPortal />}
    </div>
  );
}

export default App;