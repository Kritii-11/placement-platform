import { useEffect, useState } from "react";
import { authFetch } from "./api";

function NotYetEligible({ studentId }) {
  const [jobs, setJobs] = useState([]);

  useEffect(() => {
    authFetch(`/students/${studentId}/ineligible-jobs`)
      .then((r) => r.json())
      .then((data) => setJobs(Array.isArray(data) ? data : []));
  }, [studentId]);

  // Nothing to show if the student qualifies for every job
  if (jobs.length === 0) return null;

  return (
    <section className="panel locked-panel">
      <h2>Not eligible yet ({jobs.length})</h2>
      <p className="muted">
        You can't apply to these right now. Here is what stands in the way:
      </p>

      {jobs.map((job) => {
        const pay = job.package_lpa
          ? `${job.package_lpa} LPA`
          : job.stipend_per_month
          ? `₹${job.stipend_per_month}/month`
          : "Pay not specified";

        const todo = [];
        if (job.cgpa_gap > 0) todo.push(`raise your CGPA by ${job.cgpa_gap}`);
        if (job.backlogs_to_clear > 0) {
          todo.push(`clear ${job.backlogs_to_clear} backlog(s)`);
        }

        return (
          <div className="job locked" key={job.job_id}>
            <div className="job-head">
              <div>
                <strong>{job.title}</strong>
                <div className="muted">
                  {job.company} · {job.job_type} · {pay}
                </div>
              </div>
              {job.reasons.length === 1 && (
                <span className="tag tag-green">Almost there</span>
              )}
            </div>

            <ul className="reasons">
              {job.reasons.map((reason) => (
                <li key={reason}>{reason}</li>
              ))}
            </ul>
            <div className="muted">To qualify: {todo.join(" and ")}</div>
          </div>
        );
      })}
    </section>
  );
}

export default NotYetEligible;