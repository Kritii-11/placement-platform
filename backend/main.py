import sqlite3
from pathlib import Path

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel

DB_PATH = Path(__file__).parent / "placement.db"

app = FastAPI(title="Placement Platform API")


def run_query(sql, params=()):
    """Run a SELECT query and return the rows as a list of dictionaries."""
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    rows = conn.execute(sql, params).fetchall()
    conn.close()
    return [dict(row) for row in rows]


@app.get("/")
def home():
    return {"message": "Placement Platform API is running"}


@app.get("/students")
def get_students():
    return run_query("SELECT * FROM students")


@app.get("/students/{student_id}")
def get_student(student_id: int):
    rows = run_query("SELECT * FROM students WHERE id = ?", (student_id,))
    if not rows:
        raise HTTPException(status_code=404, detail="Student not found")
    return rows[0]


@app.get("/jobs")
def get_jobs():
    return run_query("""
        SELECT jobs.id, jobs.title, jobs.job_type, jobs.min_cgpa,
               jobs.max_backlogs, jobs.package_lpa, jobs.stipend_per_month,
               jobs.deadline, companies.name AS company
        FROM jobs
        JOIN companies ON jobs.company_id = companies.id
    """)


def check_eligibility(student, job):
    """Return (is_eligible, list_of_reasons_if_not)."""
    reasons = []
    if student["cgpa"] < job["min_cgpa"]:
        reasons.append(
            f"CGPA {student['cgpa']} is below the required {job['min_cgpa']}"
        )
    if student["backlogs"] > job["max_backlogs"]:
        reasons.append(
            f"{student['backlogs']} backlog(s) is more than the allowed {job['max_backlogs']}"
        )
    return len(reasons) == 0, reasons


def skill_match(student_id, job_id):
    """Compare a student's skills with the skills a job requires."""
    required = run_query(
        """SELECT skills.name FROM job_skills
           JOIN skills ON job_skills.skill_id = skills.id
           WHERE job_skills.job_id = ?""",
        (job_id,),
    )
    have = run_query(
        """SELECT skills.name FROM student_skills
           JOIN skills ON student_skills.skill_id = skills.id
           WHERE student_skills.student_id = ?""",
        (student_id,),
    )
    required_names = {row["name"] for row in required}
    have_names = {row["name"] for row in have}

    matched = sorted(required_names & have_names)
    missing = sorted(required_names - have_names)
    if required_names:
        percent = round(len(matched) / len(required_names) * 100)
    else:
        percent = 100
    return {"matched": matched, "missing": missing, "match_percent": percent}


@app.get("/eligibility/{student_id}/{job_id}")
def get_eligibility(student_id: int, job_id: int):
    students = run_query("SELECT * FROM students WHERE id = ?", (student_id,))
    jobs = run_query("SELECT * FROM jobs WHERE id = ?", (job_id,))
    if not students:
        raise HTTPException(status_code=404, detail="Student not found")
    if not jobs:
        raise HTTPException(status_code=404, detail="Job not found")

    eligible, reasons = check_eligibility(students[0], jobs[0])
    return {
        "student": students[0]["name"],
        "job": jobs[0]["title"],
        "eligible": eligible,
        "reasons": reasons,
        "skills": skill_match(student_id, job_id),
    }


@app.get("/students/{student_id}/eligible-jobs")
def get_eligible_jobs(student_id: int):
    students = run_query("SELECT * FROM students WHERE id = ?", (student_id,))
    if not students:
        raise HTTPException(status_code=404, detail="Student not found")

    result = []
    for job in run_query("SELECT * FROM jobs"):
        eligible, _ = check_eligibility(students[0], job)
        if eligible:
            result.append({
                "job_id": job["id"],
                "title": job["title"],
                "skills": skill_match(student_id, job["id"]),
            })
    return result



VALID_STATUSES = ["Applied", "Shortlisted", "Interview", "Selected", "Rejected"]


def run_write(sql, params=()):
    """Run an INSERT/UPDATE query and return the new row's id."""
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.execute(sql, params)
    conn.commit()
    new_id = cursor.lastrowid
    conn.close()
    return new_id


class ApplicationIn(BaseModel):
    student_id: int
    job_id: int


class StatusUpdate(BaseModel):
    status: str


@app.post("/applications")
def apply_to_job(data: ApplicationIn):
    students = run_query("SELECT * FROM students WHERE id = ?", (data.student_id,))
    jobs = run_query("SELECT * FROM jobs WHERE id = ?", (data.job_id,))
    if not students:
        raise HTTPException(status_code=404, detail="Student not found")
    if not jobs:
        raise HTTPException(status_code=404, detail="Job not found")

    # Rule 1: the student must be eligible
    eligible, reasons = check_eligibility(students[0], jobs[0])
    if not eligible:
        raise HTTPException(
            status_code=400,
            detail={"message": "Not eligible for this job", "reasons": reasons},
        )

    # Rule 2: no duplicate applications
    existing = run_query(
        "SELECT id FROM applications WHERE student_id = ? AND job_id = ?",
        (data.student_id, data.job_id),
    )
    if existing:
        raise HTTPException(status_code=400, detail="Already applied to this job")

    new_id = run_write(
        "INSERT INTO applications (student_id, job_id) VALUES (?, ?)",
        (data.student_id, data.job_id),
    )
    return {
        "message": "Application submitted",
        "application_id": new_id,
        "student": students[0]["name"],
        "job": jobs[0]["title"],
    }


@app.get("/applications")
def get_applications():
    return run_query("""
        SELECT applications.id, students.name AS student, jobs.title AS job,
               companies.name AS company, applications.status,
               applications.applied_on
        FROM applications
        JOIN students ON applications.student_id = students.id
        JOIN jobs ON applications.job_id = jobs.id
        JOIN companies ON jobs.company_id = companies.id
        ORDER BY applications.id
    """)


@app.get("/students/{student_id}/applications")
def get_student_applications(student_id: int):
    return run_query("""
        SELECT applications.id, jobs.title AS job, companies.name AS company,
               applications.status, applications.applied_on
        FROM applications
        JOIN jobs ON applications.job_id = jobs.id
        JOIN companies ON jobs.company_id = companies.id
        WHERE applications.student_id = ?
    """, (student_id,))


@app.patch("/applications/{application_id}/status")
def update_status(application_id: int, data: StatusUpdate):
    if data.status not in VALID_STATUSES:
        raise HTTPException(
            status_code=400,
            detail=f"Status must be one of: {', '.join(VALID_STATUSES)}",
        )
    existing = run_query("SELECT id FROM applications WHERE id = ?", (application_id,))
    if not existing:
        raise HTTPException(status_code=404, detail="Application not found")

    run_write(
        "UPDATE applications SET status = ? WHERE id = ?",
        (data.status, application_id),
    )
    return {"message": "Status updated", "application_id": application_id,
            "status": data.status}