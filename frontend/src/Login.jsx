import { useState } from "react";
import { API, saveSession } from "./api";

function Login({ onLogin }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");

  async function submit(event) {
    event.preventDefault();
    setMessage("");

    try {
      const response = await fetch(`${API}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await response.json();

      if (!response.ok) {
        setMessage(
          typeof data.detail === "string" ? data.detail : "Please check your details"
        );
        return;
      }

      const session = {
        token: data.access_token,
        role: data.role,
        student_id: data.student_id,
        email: email.trim().toLowerCase(),
      };
      saveSession(session);
      onLogin(session);
    } catch {
      setMessage("Could not reach the server. Is the backend running?");
    }
  }

  return (
    <div className="narrow">
      {message && <p className="notice">{message}</p>}

      <section className="panel">
        <h2>Login</h2>
        <form className="job-form" onSubmit={submit}>
          <label>
            Email
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </label>
          <label>
            Password
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </label>
          <button className="save-btn" type="submit">
            Log in
          </button>
        </form>

        <p className="muted">
          Demo accounts (sample data): admin@college.edu / admin123, or
          priya@example.com / student123
        </p>
      </section>
    </div>
  );
}

export default Login;