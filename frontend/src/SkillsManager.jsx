import { Fragment, useEffect, useState } from "react";
import { authFetch } from "./api";

function SkillsManager() {
  const [skills, setSkills] = useState([]);
  const [search, setSearch] = useState("");
  const [message, setMessage] = useState("");
  const [refresh, setRefresh] = useState(0);

  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState("");
  const [mergeId, setMergeId] = useState(null);
  const [mergeTarget, setMergeTarget] = useState("");

  useEffect(() => {
    authFetch("/admin/skills")
      .then((r) => r.json())
      .then((data) => setSkills(Array.isArray(data) ? data : []));
  }, [refresh]);

  // One helper for all three actions. Returns true if the server accepted it.
  async function send(path, method, body) {
    const response = await authFetch(path, {
      method,
      headers: { "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await response.json();

    setMessage(
      response.ok
        ? data.message
        : typeof data.detail === "string"
        ? data.detail
        : "Please check the fields"
    );
    if (response.ok) setRefresh((n) => n + 1);
    return response.ok;
  }

  async function saveRename(id) {
    if (await send(`/admin/skills/${id}`, "PUT", { name: editName })) {
      setEditingId(null);
    }
  }

  async function doMerge() {
    if (!mergeTarget) {
      setMessage("Choose the skill to merge into");
      return;
    }
    const ok = await send("/admin/skills/merge", "POST", {
      from_id: mergeId,
      into_id: Number(mergeTarget),
    });
    if (ok) {
      setMergeId(null);
      setMergeTarget("");
    }
  }

  async function remove(skill) {
    if (!window.confirm(`Delete the skill "${skill.name}"?`)) return;
    await send(`/admin/skills/${skill.id}`, "DELETE");
  }

  const term = search.trim().toLowerCase();
  const visible = skills.filter((s) => s.name.toLowerCase().includes(term));

  return (
    <section className="panel">
      <h2>Skills manager</h2>
      <p className="muted">
        Keep the skill list tidy. Merge duplicates such as "React" and "ReactJS"
        so that students and jobs are matched correctly.
      </p>

      {message && <p className="notice">{message}</p>}

      <div className="filters">
        <input
          type="search"
          placeholder="Search skills"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <table>
        <thead>
          <tr>
            <th>Skill</th>
            <th>Students</th>
            <th>Jobs</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {visible.map((skill) => (
            <Fragment key={skill.id}>
              <tr>
                <td>
                  {editingId === skill.id ? (
                    <input
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                    />
                  ) : (
                    <strong>{skill.name}</strong>
                  )}
                </td>
                <td>{skill.students}</td>
                <td>{skill.jobs}</td>
                <td>
                  <div className="actions">
                    {editingId === skill.id ? (
                      <>
                        <button
                          className="save-btn"
                          onClick={() => saveRename(skill.id)}
                        >
                          Save
                        </button>
                        <button className="tab" onClick={() => setEditingId(null)}>
                          Cancel
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          className="tab"
                          onClick={() => {
                            setEditingId(skill.id);
                            setEditName(skill.name);
                            setMergeId(null);
                          }}
                        >
                          Rename
                        </button>
                        <button
                          className="tab"
                          onClick={() => {
                            setMergeId(skill.id);
                            setMergeTarget("");
                            setEditingId(null);
                          }}
                        >
                          Merge
                        </button>
                        {skill.students === 0 && skill.jobs === 0 && (
                          <button className="tab" onClick={() => remove(skill)}>
                            Delete
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </td>
              </tr>

              {mergeId === skill.id && (
                <tr>
                  <td colSpan={4}>
                    <div className="details">
                      <p>
                        Merge <strong>{skill.name}</strong> into:
                      </p>
                      <div className="actions">
                        <select
                          value={mergeTarget}
                          onChange={(e) => setMergeTarget(e.target.value)}
                        >
                          <option value="">-- choose a skill --</option>
                          {skills
                            .filter((s) => s.id !== skill.id)
                            .map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.name}
                              </option>
                            ))}
                        </select>
                        <button className="save-btn" onClick={doMerge}>
                          Merge
                        </button>
                        <button className="tab" onClick={() => setMergeId(null)}>
                          Cancel
                        </button>
                      </div>
                      <p className="muted">
                        "{skill.name}" will be removed. Its {skill.students}{" "}
                        student(s) and {skill.jobs} job(s) move to the chosen
                        skill. This cannot be undone.
                      </p>
                    </div>
                  </td>
                </tr>
              )}
            </Fragment>
          ))}
        </tbody>
      </table>

      {visible.length === 0 && <p>No skills match your search.</p>}
    </section>
  );
}

export default SkillsManager;