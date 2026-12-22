import { useEffect, useState } from "react";
import { authFetch } from "./api";

function StatCard({ label, value }) {
  return (
    <div className="card">
      <div className="card-value">{value}</div>
      <div className="card-label">{label}</div>
    </div>
  );
}

function Dashboard() {
  const [summary, setSummary] = useState(null);
  const [companies, setCompanies] = useState([]);
  const [chartUrl, setChartUrl] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([
      authFetch("/analytics/summary").then((r) => r.json()),
      authFetch("/analytics/company-hiring").then((r) => r.json()),
      authFetch("/reports/placement-chart").then((r) => r.blob()),
    ])
      .then(([summaryData, companyData, chartBlob]) => {
        setSummary(summaryData);
        setCompanies(companyData);
        setChartUrl(URL.createObjectURL(chartBlob));
      })
      .catch(() =>
        setError("Could not reach the backend. Is it running on port 8000?")
      );
  }, []);

  if (error) return <p className="message">{error}</p>;
  if (!summary) return <p className="message">Loading...</p>;

  return (
    <div>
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
          {chartUrl && (
            <img src={chartUrl} alt="Placement percentage by branch" />
          )}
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

export default Dashboard;