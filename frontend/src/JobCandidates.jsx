import { useEffect, useState } from "react";
import { authFetch } from "./api";

const STATUSES = ["Applied", "Shortlisted", "Interview", "Selected", "Rejected"];

function JobCandidates() {
  const [jobs, setJobs] = useState([]);
  const [jobId, setJobId] = useState("");
  const [data, setData] = useState(null);
  const [onlyApplicants, setOnlyApplicants] = useState(false);
  const [message, setMessage] = useState("");
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    authFetch("/jobs")
      .then((r) => r.json())
      .then((list) => setJobs(Array.isArray(list) ? list : []));
  }, []);

  useEffect(() => {
    if (!jobId) {
      setData(null);
      return;
    }
    authFetch(`/admin/jobs/${jobId}/candidates`)
      .then((r) => r.json())
      .then(setData);
  }, [jobId, refresh]);

  async function changeStatus(applicationId, status) {
    const response = await authFetch(`/applications/${applicationId}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    setMessage(response.ok ? "Status updated" : "Could not update status");
    setRefresh((n) => n + 1);
  }

  const candidates = data
    ? data.candidates.filter((c) => !onlyApplicants || c.application_id)
    : [];
  const applicantCount = data
    ? data.candidates.filter((c) => c.application_id).length
    : 0;

  return (
    <section className="panel">
      <h2>Eligible students for a job</h2>

      <label>
        Choose a job:{" "}
        <select value={jobId} onChange={(e) => setJobId(e.target.value)}>
          <option value="">-- select --</option>
          {jobs.map((j) => (
            <option key={j.id} value={j.id}>
              {j.title} · {j.company}
            </option>
          ))}
        </select>
      </label>

      {message && <p className="notice">{message}</p>}

      {data && (
        <>
          <p className="muted">
            Rules: CGPA at least {data.job.min_cgpa}, at most{" "}
            {data.job.max_backlogs} backlog(s). Required skills:{" "}
            {data.job.required_skills.length > 0
              ? data.job.required_skills.join(", ")
              : "none listed"}
            .
          </p>
          <p>
            <strong>{data.eligible_count}</strong> of {data.total_students}{" "}
            students are eligible, and <strong>{applicantCount}</strong> have
            applied.
          </p>

          <label className="check">
            <input
              type="checkbox"
              checked={onlyApplicants}
              onChange={(e) => setOnlyApplicants(e.target.checked)}
            />
            Show only students who applied
          </label>

          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>Student</th>
                <th>CGPA</th>
                <th>Skill match</th>
                <th>Application</th>
              </tr>
            </thead>
            <tbody>
              {candidates.map((c, index) => (
                <tr key={c.student_id}>
                  <td>{index + 1}</td>
                  <td>
                    {c.name}
                    <div className="muted">
                      {c.roll_no} · {c.branch}
                    </div>
                  </td>
                  <td>
                    {c.cgpa}
                    <div className="muted">{c.backlogs} backlog(s)</div>
                  </td>
                  <td>
                    {c.match_percent}%
                    <div className="bar">
                      <div
                        className="bar-fill"
                        style={{ width: `${c.match_percent}%` }}
                      />
                    </div>
                    {c.missing.length > 0 && (
                      <div className="muted">Missing: {c.missing.join(", ")}</div>
                    )}
                  </td>
                  <td>
                    {c.application_id ? (
                      <select
                        value={c.status}
                        onChange={(e) => changeStatus(c.application_id, e.target.value)}
                      >
                        {STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span className="muted">Not applied</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {candidates.length === 0 && <p>No students to show.</p>}
        </>
      )}
    </section>
  );
}

export default JobCandidates;