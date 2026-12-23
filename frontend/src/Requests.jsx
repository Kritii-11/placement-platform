import { useEffect, useState } from "react";
import { authFetch } from "./api";

function Requests() {
  const [requests, setRequests] = useState([]);
  const [message, setMessage] = useState("");
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    authFetch("/admin/profile-requests")
      .then((r) => r.json())
      .then((data) => setRequests(Array.isArray(data) ? data : []));
  }, [refresh]);

  async function decide(id, decision) {
    const response = await authFetch(`/admin/profile-requests/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ decision }),
    });
    const data = await response.json();
    setMessage(response.ok ? data.message : data.detail);
    setRefresh((n) => n + 1);
  }

  const pending = requests.filter((r) => r.status === "Pending");
  const history = requests.filter((r) => r.status !== "Pending");

  return (
    <div>
      {message && <p className="notice">{message}</p>}

      <section className="panel">
        <h2>Pending requests ({pending.length})</h2>
        <p className="muted">
          Check the student's marksheet before approving. Approving changes
          their CGPA and backlogs, and so the jobs they are eligible for.
        </p>

        {pending.length === 0 && <p>No pending requests.</p>}

        {pending.length > 0 && (
          <table>
            <thead>
              <tr>
                <th>Student</th>
                <th>Current</th>
                <th>Requested</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {pending.map((r) => (
                <tr key={r.id}>
                  <td>
                    {r.name}
                    <div className="muted">{r.roll_no}</div>
                  </td>
                  <td>
                    CGPA {r.cgpa}
                    <div className="muted">{r.backlogs} backlog(s)</div>
                  </td>
                  <td>
                    CGPA {r.new_cgpa}
                    <div className="muted">{r.new_backlogs} backlog(s)</div>
                  </td>
                  <td>
                    <div className="actions">
                      <button
                        className="save-btn"
                        onClick={() => decide(r.id, "Approved")}
                      >
                        Approve
                      </button>
                      <button
                        className="tab"
                        onClick={() => decide(r.id, "Rejected")}
                      >
                        Reject
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {history.length > 0 && (
        <section className="panel history-panel">
          <h2>Reviewed requests</h2>
          <table>
            <tbody>
              {history.map((r) => (
                <tr key={r.id}>
                  <td>
                    {r.name}
                    <div className="muted">{r.roll_no}</div>
                  </td>
                  <td>
                    CGPA {r.new_cgpa}, {r.new_backlogs} backlog(s)
                  </td>
                  <td>
                    <span
                      className={
                        r.status === "Approved" ? "tag tag-green" : "tag"
                      }
                    >
                      {r.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
}

export default Requests;