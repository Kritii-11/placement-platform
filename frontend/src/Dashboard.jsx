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
  const [skills, setSkills] = useState([]);
  const [chartUrl, setChartUrl] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([
      authFetch("/analytics/summary").then((r) => r.json()),
      authFetch("/analytics/company-hiring").then((r) => r.json()),
      authFetch("/analytics/skill-distribution").then((r) => r.json()),
      authFetch("/reports/placement-chart").then((r) => r.blob()),
    ])
      .then(([summaryData, companyData, skillData, chartBlob]) => {
        setSummary(summaryData);
        setCompanies(companyData);
        setSkills(skillData);
        setChartUrl(URL.createObjectURL(chartBlob));
      })
      .catch(() =>
        setError("Could not reach the backend. Is it running on port 8000?")
      );
  }, []);

  if (error) return <p className="message">{error}</p>;
  if (!summary) return <p className="message">Loading...</p>;

  // Demand = % of jobs asking for the skill; supply = % of students who have it
  const skillRows = skills
    .map((s) => {
      const demand = summary.total_jobs
        ? Math.round((s.jobs_requiring_skill / summary.total_jobs) * 100)
        : 0;
      const supply = summary.total_students
        ? Math.round((s.students_with_skill / summary.total_students) * 100)
        : 0;
      return { ...s, demand, supply, gap: demand - supply };
    })
    .sort((a, b) => b.gap - a.gap);

  const topGap = skillRows.length > 0 && skillRows[0].gap > 0 ? skillRows[0] : null;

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

      <section className="panel gap-panel">
        <h2>Skill gap: demand vs supply</h2>
        {topGap ? (
          <p className="notice">
            Biggest gap: <strong>{topGap.skill}</strong> is required by{" "}
            {topGap.demand}% of jobs, but only {topGap.supply}% of students have
            it. A workshop on this skill would help.
          </p>
        ) : (
          <p className="muted">No skill is in short supply right now.</p>
        )}

        {skillRows.map((s) => (
          <div className="gap-row" key={s.skill}>
            <div className="gap-head">
              <strong>{s.skill}</strong>
              {s.gap > 0 && <span className="tag">Gap +{s.gap}%</span>}
            </div>
            <div className="muted">Demand: {s.demand}% of jobs</div>
            <div className="bar">
              <div
                className="bar-fill"
                style={{ width: `${s.demand}%`, background: "#f59e0b" }}
              />
            </div>
            <div className="muted">Supply: {s.supply}% of students</div>
            <div className="bar">
              <div className="bar-fill" style={{ width: `${s.supply}%` }} />
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}

export default Dashboard;