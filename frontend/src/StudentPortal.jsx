import { useEffect, useState } from "react";
import { API } from "./api";

function StudentPortal() {
  const [students, setStudents] = useState([]);
  const [studentId, setStudentId] = useState("");
  const [jobs, setJobs] = useState([]);
  const [applications, setApplications] = useState([]);
  const [message, setMessage] = useState("");
  const [refresh, setRefresh] = useState(0);

  // Load the list of students once
  useEffect(() => {
    fetch(`${API}/students`)
      .then((r) => r.json())
      .then(setStudents);
  }, []);

  // Load jobs and applications whenever the student changes
  // (or when "refresh" changes after applying)
  useEffect(() => {
    if (!studentId) return;
    Promise.all([
      fetch(`${API}/students/${studentId}/eligible-jobs`).then((r) => r.json()),
      fetch(`${API}/students/${studentId}/applications`).then((r) => r.json()),
    ]).then(([jobsData, appsData]) => {
      setJobs(jobsData);
      setApplications(appsData);
    });
  }, [studentId, refresh]);

  async function apply(jobId) {
    const response = await fetch(`${API}/applications`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ student_id: Number(studentId), job_id: jobId }),
    });
    const data = await response.json();

    if (response.ok) {
      setMessage(`Applied to ${data.job}!`);
    } else if (typeof data.detail === "string") {
      setMessage(data.detail);
    } else {
      setMessage(data.detail.message);
    }
    setRefresh((n) => n + 1);
  }

  function changeStudent(event) {
    setStudentId(event.target.value);
    setMessage("");
  }

  return (
    <div>
      <label>
        Choose a student:{" "}
        <select value={studentId} onChange={changeStudent}>
          <option value="">-- select --</option>
          {students.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name} (CGPA {s.cgpa}, {s.backlogs} backlogs)
            </option>
          ))}
        </select>
      </label>

      {message && <p className="notice">{message}</p>}

      {studentId && (
        <div className="panels student-panels">
          <section className="panel">
            <h2>Jobs you are eligible for ({jobs.length})</h2>
            {jobs.length === 0 && <p>No eligible jobs right now.</p>}

            {jobs.map((job) => {
              const applied = applications.some((a) => a.job_id === job.job_id);
              const pay = job.package_lpa
                ? `${job.package_lpa} LPA`
                : `₹${job.stipend_per_month}/month`;

              return (
                <div className="job" key={job.job_id}>
                  <div className="job-head">
                    <div>
                      <strong>{job.title}</strong>
                      <div className="muted">
                        {job.company} · {job.job_type} · {pay}
                      </div>
                    </div>
                    <button disabled={applied} onClick={() => apply(job.job_id)}>
                      {applied ? "Applied" : "Apply"}
                    </button>
                  </div>

                  <div className="muted">
                    Skill match: {job.skills.match_percent}%
                  </div>
                  <div className="bar">
                    <div
                      className="bar-fill"
                      style={{ width: `${job.skills.match_percent}%` }}
                    />
                  </div>
                  {job.skills.missing.length > 0 && (
                    <div className="muted">
                      Missing skills: {job.skills.missing.join(", ")}
                    </div>
                  )}
                </div>
              );
            })}
          </section>

          <section className="panel">
            <h2>My applications</h2>
            {applications.length === 0 && <p>No applications yet.</p>}
            <table>
              <tbody>
                {applications.map((a) => (
                  <tr key={a.id}>
                    <td>
                      {a.job}
                      <div className="muted">{a.company}</div>
                    </td>
                    <td>{a.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </div>
      )}
    </div>
  );
}

export default StudentPortal;