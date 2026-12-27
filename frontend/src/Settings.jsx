import { useEffect, useState } from "react";
import { authFetch } from "./api";
import SkillsManager from "./SkillsManager";

function PasswordSection() {
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [message, setMessage] = useState("");

  async function submit(event) {
    event.preventDefault();
    if (newPassword !== confirm) {
      setMessage("The new passwords do not match");
      return;
    }

    const response = await authFetch("/auth/change-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        old_password: oldPassword,
        new_password: newPassword,
      }),
    });
    const data = await response.json();

    if (response.ok) {
      setMessage("Password changed");
      setOldPassword("");
      setNewPassword("");
      setConfirm("");
    } else {
      setMessage(
        typeof data.detail === "string" ? data.detail : "Please check the fields"
      );
    }
  }

  return (
    <section className="panel">
      <h2>Change password</h2>
      {message && <p className="notice">{message}</p>}
      <form className="job-form" onSubmit={submit}>
        <label>
          Current password
          <input
            type="password"
            value={oldPassword}
            onChange={(e) => setOldPassword(e.target.value)}
            required
          />
        </label>
        <label>
          New password (at least 8 characters)
          <input
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            minLength={8}
            required
          />
        </label>
        <label>
          Confirm new password
          <input
            type="password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            required
          />
        </label>
        <button className="save-btn" type="submit">
          Change password
        </button>
      </form>
    </section>
  );
}

function ProfileSection({ studentId, onProfileChanged }) {
  const [profile, setProfile] = useState(null);
  const [name, setName] = useState("");
  const [year, setYear] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    authFetch(`/students/${studentId}`)
      .then((r) => r.json())
      .then((data) => {
        setProfile(data);
        setName(data.name);
        setYear(data.graduation_year ?? "");
      });
  }, [studentId]);

  async function save(event) {
    event.preventDefault();
    const response = await authFetch(`/students/${studentId}/profile`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        graduation_year: year === "" ? null : Number(year),
      }),
    });
    const data = await response.json();

    if (response.ok) {
      setName(data.name);
      setMessage("Profile updated");
      onProfileChanged();
    } else {
      setMessage(
        typeof data.detail === "string" ? data.detail : "Please check the fields"
      );
    }
  }

  if (!profile) return null;

  return (
    <section className="panel">
      <h2>My profile</h2>
      {message && <p className="notice">{message}</p>}
      <form className="job-form" onSubmit={save}>
        <label>
          Full name
          <input value={name} onChange={(e) => setName(e.target.value)} required />
        </label>
        <label>
          Graduation year
          <input
            type="number"
            min="2020"
            max="2040"
            value={year}
            onChange={(e) => setYear(e.target.value)}
          />
        </label>
        <label>
          Roll number (locked)
          <input value={profile.roll_no} disabled />
        </label>
        <label>
          Email (locked)
          <input value={profile.email} disabled />
        </label>
        <label>
          Branch (locked)
          <input value={profile.branch} disabled />
        </label>
        <p className="muted">
          Roll number, email and branch can only be changed by the placement
          cell.
        </p>
        <button className="save-btn" type="submit">
          Save profile
        </button>
      </form>
    </section>
  );
}

function AcademicSection({ studentId }) {
  const [profile, setProfile] = useState(null);
  const [requests, setRequests] = useState([]);
  const [cgpa, setCgpa] = useState("");
  const [backlogs, setBacklogs] = useState("");
  const [message, setMessage] = useState("");
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    Promise.all([
      authFetch(`/students/${studentId}`).then((r) => r.json()),
      authFetch(`/students/${studentId}/profile-requests`).then((r) => r.json()),
    ]).then(([profileData, requestData]) => {
      setProfile(profileData);
      setRequests(Array.isArray(requestData) ? requestData : []);
      setCgpa(String(profileData.cgpa));
      setBacklogs(String(profileData.backlogs));
    });
  }, [studentId, refresh]);

  async function submit(event) {
    event.preventDefault();
    const response = await authFetch(`/students/${studentId}/profile-requests`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        new_cgpa: Number(cgpa),
        new_backlogs: Number(backlogs),
      }),
    });
    const data = await response.json();

    setMessage(
      response.ok
        ? data.message
        : typeof data.detail === "string"
        ? data.detail
        : "Please check the fields"
    );
    setRefresh((n) => n + 1);
  }

  if (!profile) return null;
  const pending = requests.some((r) => r.status === "Pending");

  return (
    <section className="panel">
      <h2>Academic record</h2>
      <p>
        Current CGPA: <strong>{profile.cgpa}</strong> · Backlogs:{" "}
        <strong>{profile.backlogs}</strong>
      </p>
      <p className="muted">
        These numbers decide which jobs you are eligible for, so changes are
        checked by the placement cell before they are applied.
      </p>

      {message && <p className="notice">{message}</p>}

      <form className="job-form" onSubmit={submit}>
        <label>
          New CGPA
          <input
            type="number"
            step="0.01"
            min="0"
            max="10"
            value={cgpa}
            onChange={(e) => setCgpa(e.target.value)}
            disabled={pending}
            required
          />
        </label>
        <label>
          New backlogs
          <input
            type="number"
            min="0"
            value={backlogs}
            onChange={(e) => setBacklogs(e.target.value)}
            disabled={pending}
            required
          />
        </label>
        <button className="save-btn" type="submit" disabled={pending}>
          {pending ? "Request pending" : "Request update"}
        </button>
      </form>

      {requests.length > 0 && (
        <>
          <h3>My requests</h3>
          <ul className="reasons">
            {requests.map((r) => (
              <li key={r.id}>
                CGPA {r.new_cgpa}, {r.new_backlogs} backlog(s):{" "}
                <strong>{r.status}</strong>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function Settings({ session, onProfileChanged }) {
  const isStudent = session.role === "student";

  return (
    <div className="narrow">
      <PasswordSection />
      {!isStudent && <SkillsManager />}
      {isStudent && (
        <ProfileSection
          studentId={session.student_id}
          onProfileChanged={onProfileChanged}
        />
      )}
      {isStudent && <AcademicSection studentId={session.student_id} />}
    </div>
  );
}

export default Settings;