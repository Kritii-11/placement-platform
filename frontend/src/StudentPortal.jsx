import { useEffect, useState } from "react";
import { authFetch } from "./api";
import SkillAdvice from "./SkillAdvice";
import NotYetEligible from "./NotYetEligible";

function StudentPortal({ studentId, welcome }) {
  const [profile, setProfile] = useState(null);
  const [allSkills, setAllSkills] = useState([]);
  const [mySkillIds, setMySkillIds] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [applications, setApplications] = useState([]);
   const [message, setMessage] = useState(
    welcome
      ? "Welcome to the platform! Your account is ready. Tick your skills below, then check the jobs you can apply for."
      : ""
  );
  const [refresh, setRefresh] = useState(0);

  // Profile and the list of all skills: loaded once
  useEffect(() => {
    authFetch(`/students/${studentId}`)
      .then((r) => r.json())
      .then(setProfile);
    authFetch(`/skills`)
      .then((r) => r.json())
      .then(setAllSkills);
  }, [studentId]);

  // Jobs, applications and my skills: reloaded after apply or skill changes
  useEffect(() => {
    Promise.all([
      authFetch(`/students/${studentId}/eligible-jobs`).then((r) => r.json()),
      authFetch(`/students/${studentId}/applications`).then((r) => r.json()),
      authFetch(`/students/${studentId}/skills`).then((r) => r.json()),
    ]).then(([jobsData, appsData, skillsData]) => {
      setJobs(jobsData);
      setApplications(appsData);
      setMySkillIds(skillsData.map((s) => s.id));
    });
  }, [studentId, refresh]);

  async function apply(jobId) {
    const response = await authFetch(`/applications`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ student_id: studentId, job_id: jobId }),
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

  function toggleSkill(id) {
    setMySkillIds((current) =>
      current.includes(id)
        ? current.filter((s) => s !== id)
        : [...current, id]
    );
  }

  async function saveSkills() {
    const response = await authFetch(`/students/${studentId}/skills`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ skill_ids: mySkillIds }),
    });
    if (response.ok) {
      setMessage("Skills updated!");
      setRefresh((n) => n + 1);
    } else {
      setMessage("Could not update skills.");
    }
  }

  return (
    <div>
      {profile && (
        <p className="muted">
          {profile.roll_no} · {profile.branch} · CGPA {profile.cgpa} ·{" "}
          {profile.backlogs} backlogs
        </p>
      )}

      {message && <p className="notice">{message}</p>}

      <section className="panel skills-panel">
        <h2>My skills</h2>
        <div className="skill-list">
          {allSkills.map((skill) => (
            <label key={skill.id}>
              <input
                type="checkbox"
                checked={mySkillIds.includes(skill.id)}
                onChange={() => toggleSkill(skill.id)}
              />
              {skill.name}
            </label>
          ))}
        </div>
        <button className="save-btn" onClick={saveSkills}>
          Save skills
        </button>
      </section>
       
      <SkillAdvice studentId={studentId} refresh={refresh} />

      
      <div className="panels student-panels">
        <section className="panel">
          <h2>Jobs you are eligible for ({jobs.length})</h2>
          {jobs.length === 0 && <p>No eligible jobs right now.</p>}

          {jobs.map((job) => {
            const applied = applications.some((a) => a.job_id === job.job_id);
            const pay = job.package_lpa
              ? `${job.package_lpa} LPA`
              : job.stipend_per_month
              ? `₹${job.stipend_per_month}/month`
              : "Pay not specified";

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
                    <td>
                    <span className={`status status-${a.status.toLowerCase()}`}>
                      {a.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
       <NotYetEligible studentId={studentId} />
    </div>
  );
}

export default StudentPortal;