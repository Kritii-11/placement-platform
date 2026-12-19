import { useEffect, useState } from "react";

function App() {
  const [summary, setSummary] = useState(null);

  useEffect(() => {
    fetch("http://127.0.0.1:8000/analytics/summary")
      .then((response) => response.json())
      .then((data) => setSummary(data));
  }, []);

  if (!summary) return <p>Loading...</p>;

  return (
    <div style={{ padding: "2rem", fontFamily: "sans-serif" }}>
      <h1>Placement Dashboard</h1>
      <p>Total students: {summary.total_students}</p>
      <p>Placed: {summary.placed_students}</p>
      <p>Placement rate: {summary.placement_percent}%</p>
      <p>Average package: {summary.average_package_lpa} LPA</p>
    </div>
  );
}

export default App;