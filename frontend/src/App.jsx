import { useEffect, useState } from "react";
import "./App.css";

const API = "http://127.0.0.1:8000";

function StatCard({ label, value }) {
  return (
    <div className="card">
      <div className="card-value">{value}</div>
      <div className="card-label">{label}</div>
    </div>
  );
}

function App() {
  const [summary, setSummary] = useState(null);
  const [companies, setCompanies] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([
      fetch(`${API}/analytics/summary`).then((r) => r.json()),
      fetch(`${API}/analytics/company-hiring`).then((r) => r.json()),
    ])
      .then(([summaryData, companyData]) => {
        setSummary(summaryData);
        setCompanies(companyData);
      })
      .catch(() =>
        setError("Could not reach the backend. Is it running on port 8000?")
      );
  }, []);

  if (error) return <p className="message">{error}</p>;
  if (!summary) return <p className="message">Loading...</p>;

  return (
    <div className="page">
      <h1>Placement Dashboard</h1>

      <div className="cards">
        <StatCard label="Total students" value={summary.total_students} />
        <StatCard label="Placed" value={summary.placed_students} />
        <StatCard label="Placement rate" value={`${summary.placement_percent}%`} />
        <StatCard
          label="Average package"
          value={
            summary.average_package_lpa
              ? `${summary.average_package_lpa} LPA`
              : "N/A"
          }
        />
      </div>

      <div className="panels">
        <section className="panel">
          <h2>Placement by branch</h2>
          <img
            src={`${API}/reports/placement-chart`}
            alt="Placement percentage by branch"
          />
        </section>

        <section className="panel">
          <h2>Company-wise hiring</h2>
          <table>
            <thead>
              <tr>
                <th>Company</th>
                <th>Applications</th>
                <th>Selected</th>
              </tr>
            </thead>
            <tbody>
              {companies.map((c) => (
                <tr key={c.company}>
                  <td>{c.company}</td>
                  <td>{c.applications}</td>
                  <td>{c.selected}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
    </div>
  );
}

export default App;