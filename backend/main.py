import sqlite3
from pathlib import Path

from fastapi import FastAPI, HTTPException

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