import { Fragment, useEffect, useState } from "react";
import Avatar from "./Avatar";
import { authFetch } from "./api";

function Directory() {
  const [students, setStudents] = useState([]);
  const [search, setSearch] = useState("");
  const [branch, setBranch] = useState("");
  const [placement, setPlacement] = useState("");
  const [sortBy, setSortBy] = useState("name");
  const [openId, setOpenId] = useState(null);
  const [applications, setApplications] = useState([]);

  useEffect(() => {
    authFetch("/admin/students")
      .then((r) => r.json())
      .then((data) => setStudents(Array.isArray(data) ? data : []));
  }, []);

  function toggle(studentId) {
    if (openId === studentId) {
      setOpenId(null);
      return;
    }
    setOpenId(studentId);
    setApplications([]);
    authFetch(`/students/${studentId}/applications`)
      .then((r) => r.json())
      .then((data) => setApplications(Array.isArray(data) ? data : []));
  }

  const branches = [...new Set(students.map((s) => s.branch))].sort();
  const term = search.trim().toLowerCase();

  const visible = students
    .filter(
      (s) =>
        term === "" ||
        s.name.toLowerCase().includes(term) ||
        s.roll_no.toLowerCase().includes(term) ||
        s.email.toLowerCase().includes(term)
    )
    .filter((s) => branch === "" || s.branch === branch)
    .filter(
      (s) => placement === "" || (placement === "placed" ? s.placed : !s.placed)
    )
    .sort((a, b) => {
      if (sortBy === "cgpa") return b.cgpa - a.cgpa;
      if (sortBy === "roll") return a.roll_no.localeCompare(b.roll_no);
      return a.name.localeCompare(b.name);
    });

  return (
    <section className="panel">
      <h2>Student directory</h2>

      <div className="filters">
        <input
          type="search"
          placeholder="Search by name, roll number or email"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select value={branch} onChange={(e) => setBranch(e.target.value)}>
          <option value="">All branches</option>
          {branches.map((b) => (
            <option key={b} value={b}>
              {b}
            </option>
          ))}
        </select>
        <select value={placement} onChange={(e) => setPlacement(e.target.value)}>
          <option value="">Placed and not placed</option>
          <option value="placed">Placed</option>
          <option value="not">Not placed yet</option>
        </select>
        <select value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
          <option value="name">Sort by name</option>
          <option value="cgpa">Sort by CGPA</option>
          <option value="roll">Sort by roll number</option>
        </select>
      </div>

      <p className="muted">
        Showing {visible.length} of {students.length} students. Click a student
        for details.
      </p>

      <table>
        <thead>
          <tr>
            <th>Student</th>
            <th>Branch</th>
            <th>CGPA</th>
            <th>Backlogs</th>
            <th>Applications</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {visible.map((s) => (
            <Fragment key={s.id}>
              <tr className="clickable" onClick={() => toggle(s.id)}>
                <td>
                  <div className="person">
                    <Avatar name={s.name} size={32} />
                    <div>
                      {s.name}
                      <div className="muted">{s.roll_no}</div>
                    </div>
                  </div>
                </td>
                <td>{s.branch}</td>
                <td>{s.cgpa}</td>
                <td>{s.backlogs}</td>
                <td>{s.applications}</td>
                <td>
                  {s.placed ? (
                    <span className="tag tag-green">Placed</span>
                  ) : (
                    <span className="muted">Not placed</span>
                  )}
                </td>
              </tr>

              {openId === s.id && (
                <tr>
                  <td colSpan={6}>
                    <div className="details">
                      <div className="muted">
                        {s.email} · Graduation {s.graduation_year ?? "not given"}
                      </div>
                      <div className="chips">
                        {s.skills.length === 0 ? (
                          <span className="muted">No skills added</span>
                        ) : (
                          s.skills.map((skill) => (
                            <span className="chip" key={skill}>
                              {skill}
                            </span>
                          ))
                        )}
                      </div>
                      {applications.length === 0 ? (
                        <p className="muted">No applications yet.</p>
                      ) : (
                        <ul className="reasons">
                          {applications.map((a) => (
                            <li key={a.id}>
                              {a.job} at {a.company}: <strong>{a.status}</strong>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </td>
                </tr>
              )}
            </Fragment>
          ))}
        </tbody>
      </table>

      {visible.length === 0 && <p>No students match your search.</p>}
    </section>
  );
}

export default Directory;