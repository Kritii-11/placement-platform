import { useEffect, useState } from "react";
import { authFetch } from "./api";

function SkillAdvice({ studentId, refresh }) {
  const [advice, setAdvice] = useState([]);

  useEffect(() => {
    authFetch(`/students/${studentId}/skill-advice`)
      .then((r) => r.json())
      .then((data) => setAdvice(Array.isArray(data) ? data : []));
  }, [studentId, refresh]);

  return (
    <section className="panel skills-panel">
      <h2>Skill advice</h2>

      {advice.length === 0 ? (
        <p>You have every skill your eligible jobs ask for. Great work!</p>
      ) : (
        <>
          <p className="muted">
            Learning these would improve your match for the jobs you can apply
            to, best first:
          </p>
          {advice.map((item) => (
            <div className="advice" key={item.skill}>
              <strong>{item.skill}</strong>
              <div className="muted">
                Improves your match for {item.jobs_helped} job(s)
                {item.jobs_unlocked > 0 &&
                  `, and gives a 100% match on ${item.jobs_unlocked}`}
              </div>
              <div className="muted">{item.improves.join(" · ")}</div>
            </div>
          ))}
        </>
      )}
    </section>
  );
}

export default SkillAdvice;