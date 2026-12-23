import { useEffect, useState } from "react";
import { authFetch } from "./api";

const STATUSES = ["Applied", "Shortlisted", "Interview", "Selected", "Rejected"];

const emptyForm = {
  company_id: "",
  title: "",
  job_type: "Internship",
  min_cgpa: "7",
  max_backlogs: "0",
  package_lpa: "",
  stipend_per_month: "",
  deadline: "",
};

function AdminPanel() {
  const [applications, setApplications] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [allSkills, setAllSkills] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [skillIds, setSkillIds] = useState([]);
  const [message, setMessage] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [newSkill, setNewSkill] = useState("");

  // Companies and skills are loaded once
  useEffect(() => {
    authFetch(`/companies`)
      .then((r) => r.json())
      .then(setCompanies);
    authFetch(`/skills`)
      .then((r) => r.json())
      .then(setAllSkills);
  }, []);

  // Applications are reloaded whenever "refresh" changes
  useEffect(() => {
    authFetch(`/applications`)
      .then((r) => r.json())
      .then(setApplications);
  }, [refresh]);

  async function changeStatus(applicationId, status) {
    const response = await authFetch(
      `/applications/${applicationId}/status`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      }
    );
    setMessage(response.ok ? "Status updated" : "Could not update status");
    setRefresh((n) => n + 1);
  }

  function updateField(event) {
    setForm({ ...form, [event.target.name]: event.target.value });
  }

  function toggleSkill(id) {
    setSkillIds((current) =>
      current.includes(id)
        ? current.filter((s) => s !== id)
        : [...current, id]
    );
  }
    async function addSkill() {
    if (!newSkill.trim()) return;

    const response = await authFetch("/skills", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: newSkill }),
    });
    const data = await response.json();

    if (!response.ok) {
      setMessage(
        typeof data.detail === "string" ? data.detail : "Could not add the skill"
      );
      return;
    }

    // Reload the list so the new skill appears, then tick it
    const list = await authFetch("/skills").then((r) => r.json());
    setAllSkills(list);
    setSkillIds((current) =>
      current.includes(data.id) ? current : [...current, data.id]
    );
    setNewSkill("");
    setMessage(
      data.created
        ? `Skill "${data.name}" added and selected`
        : `"${data.name}" already exists, so it was selected for you`
    );
  }

  async function postJob(event) {
    event.preventDefault();

    const body = {
      company_id: Number(form.company_id),
      title: form.title,
      job_type: form.job_type,
      min_cgpa: Number(form.min_cgpa),
      max_backlogs: Number(form.max_backlogs),
      package_lpa: form.package_lpa === "" ? null : Number(form.package_lpa),
      stipend_per_month:
        form.stipend_per_month === "" ? null : Number(form.stipend_per_month),
      deadline: form.deadline || null,
      skill_ids: skillIds,
    };

    const response = await authFetch(`/jobs`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await response.json();

    if (response.ok) {
      setMessage(`Job posted: ${form.title}`);
      setForm(emptyForm);
      setSkillIds([]);
    } else if (typeof data.detail === "string") {
      setMessage(data.detail);
    } else {
      setMessage("Please check the form fields.");
    }
  }
  const term = search.trim().toLowerCase();
  const visibleApplications = applications.filter(
    (a) =>
      (statusFilter === "" || a.status === statusFilter) &&
      (term === "" ||
        a.student.toLowerCase().includes(term) ||
        a.roll_no.toLowerCase().includes(term) ||
        a.job.toLowerCase().includes(term) ||
        a.company.toLowerCase().includes(term))
  );

  return (
    <div>
      {message && <p className="notice">{message}</p>}

      <div className="panels">
        <section className="panel">
          <h2>Manage applications</h2>

          <div className="filters">
            <input
              type="search"
              placeholder="Search name, roll no, job or company"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">All statuses</option>
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <p className="muted">
            Showing {visibleApplications.length} of {applications.length}
          </p>
          {applications.length === 0 && <p>No applications yet.</p>}
          {applications.length > 0 && visibleApplications.length === 0 && (
            <p>No applications match your search.</p>
          )}
          <table>
            <thead>
              <tr>
                <th>Student</th>
                <th>Job</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
                {visibleApplications.map((a) => (
                <tr key={a.id}>
                    <td>
                    {a.student}
                    <div className="muted">{a.roll_no}</div>
                  </td>
                  <td>
                    {a.job}
                    <div className="muted">{a.company}</div>
                  </td>
                  <td>
                    <select
                      value={a.status}
                      onChange={(e) => changeStatus(a.id, e.target.value)}
                    >
                      {STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="panel">
          <h2>Post a new job</h2>
          <form className="job-form" onSubmit={postJob}>
            <label>
              Company
              <select
                name="company_id"
                value={form.company_id}
                onChange={updateField}
                required
              >
                <option value="">-- select --</option>
                {companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Job title
              <input
                name="title"
                value={form.title}
                onChange={updateField}
                required
              />
            </label>

            <label>
              Type
              <select
                name="job_type"
                value={form.job_type}
                onChange={updateField}
              >
                <option>Internship</option>
                <option>Job</option>
              </select>
            </label>

            <label>
              Minimum CGPA
              <input
                type="number"
                step="0.1"
                min="0"
                max="10"
                name="min_cgpa"
                value={form.min_cgpa}
                onChange={updateField}
                required
              />
            </label>

            <label>
              Maximum backlogs allowed
              <input
                type="number"
                min="0"
                name="max_backlogs"
                value={form.max_backlogs}
                onChange={updateField}
                required
              />
            </label>

            <label>
              Package (LPA), for jobs
              <input
                type="number"
                step="0.1"
                min="0"
                name="package_lpa"
                value={form.package_lpa}
                onChange={updateField}
              />
            </label>

            <label>
              Stipend per month (₹), for internships
              <input
                type="number"
                min="0"
                name="stipend_per_month"
                value={form.stipend_per_month}
                onChange={updateField}
              />
            </label>

            <label>
              Deadline
              <input
                type="date"
                name="deadline"
                value={form.deadline}
                onChange={updateField}
              />
            </label>

            <div>
              Required skills
              <div className="skill-list">
                {allSkills.map((skill) => (
                  <label key={skill.id}>
                    <input
                      type="checkbox"
                      checked={skillIds.includes(skill.id)}
                      onChange={() => toggleSkill(skill.id)}
                    />
                    {skill.name}
                  </label>
                ))}
              </div>
                <div className="add-skill">
                <input
                  placeholder="Skill not listed? Type it here, e.g. Docker"
                  value={newSkill}
                  onChange={(e) => setNewSkill(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addSkill();
                    }
                  }}
                />
                <button type="button" className="tab" onClick={addSkill}>
                  Add skill
                </button>
              </div>
            </div>

            <button className="save-btn" type="submit">
              Post job
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}

export default AdminPanel;