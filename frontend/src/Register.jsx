import { useEffect, useState } from "react";

import { API, loginWithPassword } from "./api";
const emptyForm = {
  name: "",
  email: "",
  password: "",
  branch: "",
  cgpa: "",
  backlogs: "0",
  graduation_year: "",
  roll_no: "",
};

function Register({ onRegistered }) {
  const [branches, setBranches] = useState([]);
  const [allSkills, setAllSkills] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [skillIds, setSkillIds] = useState([]);
  const [message, setMessage] = useState("");

  useEffect(() => {
    fetch(`${API}/branches`)
      .then((r) => r.json())
      .then(setBranches);
    fetch(`${API}/skills`)
      .then((r) => r.json())
      .then(setAllSkills);
  }, []);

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

   async function register(event) {
    event.preventDefault();
    setMessage("");

    const body = {
      name: form.name,
      roll_no: form.roll_no,
      email: form.email,
      password: form.password,
      branch: form.branch,
      cgpa: Number(form.cgpa),
      backlogs: Number(form.backlogs),
      graduation_year:
        form.graduation_year === "" ? null : Number(form.graduation_year),
      skill_ids: skillIds,
    };

    const response = await fetch(`${API}/students`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await response.json();

    if (!response.ok) {
      setMessage(
        typeof data.detail === "string"
          ? data.detail
          : "Please check the form fields."
      );
      return;
    }

    // Registration worked: log the new student in straight away
    try {
      const session = await loginWithPassword(form.email, form.password);
      onRegistered(session);
    } catch {
      // Very unlikely, but if auto-login fails the account still exists
      setMessage(`Welcome, ${data.name}! Your account is created. Please log in.`);
      setForm(emptyForm);
      setSkillIds([]);
    }
  }
  return (
    <div className="narrow">
      {message && <p className="notice">{message}</p>}

      <section className="panel">
        <h2>Student registration</h2>
        <form className="job-form" onSubmit={register}>
          <label>
            Full name
            <input
              name="name"
              value={form.name}
              onChange={updateField}
              required
            />
          </label>
            <label>
            univ. roll number (as on your college ID)
            <input
              name="roll_no"
              value={form.roll_no}
              onChange={updateField}
              placeholder="e.g. 24CS045"
              required
            />
          </label>

          <label>
            Email
            <input
              type="email"
              name="email"
              value={form.email}
              onChange={updateField}
              required
            />
          </label>
        <label>
            Password (at least 8 characters)
            <input
              type="password"
              name="password"
              value={form.password}
              onChange={updateField}
              minLength={8}
              required
            />
        </label>

          <label>
            Branch
            <select
              name="branch"
              value={form.branch}
              onChange={updateField}
              required
            >
              <option value="">-- select --</option>
              {branches.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </label>

          <label>
            CGPA
            <input
              type="number"
              step="0.01"
              min="0"
              max="10"
              name="cgpa"
              value={form.cgpa}
              onChange={updateField}
              required
            />
          </label>

          <label>
            Current backlogs
            <input
              type="number"
              min="0"
              name="backlogs"
              value={form.backlogs}
              onChange={updateField}
              required
            />
          </label>

          <label>
            Graduation year
            <input
              type="number"
              min="2020"
              max="2040"
              name="graduation_year"
              value={form.graduation_year}
              onChange={updateField}
            />
          </label>

          <div>
            Your skills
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
          </div>

          <button className="save-btn" type="submit">
            Register
          </button>
        </form>
      </section>
    </div>
  );
}

export default Register;