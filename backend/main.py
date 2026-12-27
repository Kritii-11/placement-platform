import io
import sqlite3
from pathlib import Path
import re

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import pandas as pd
from fastapi.middleware.cors import CORSMiddleware
from fastapi import FastAPI, HTTPException, Response
from pydantic import BaseModel

import jwt
from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from security import create_token, decode_token, hash_password, verify_password

DB_PATH = Path(__file__).parent / "placement.db"

app = FastAPI(title="Placement Platform API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)


def run_query(sql, params=()):
    """Run a SELECT query and return the rows as a list of dictionaries."""
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    rows = conn.execute(sql, params).fetchall()
    conn.close()
    return [dict(row) for row in rows]

bearer = HTTPBearer(auto_error=False)


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
):
    """Read the token from the request and return who is calling."""
    if credentials is None:
        raise HTTPException(status_code=401, detail="Please log in")
    try:
        payload = decode_token(credentials.credentials)
    except jwt.PyJWTError:
        raise HTTPException(
            status_code=401, detail="Session expired or invalid. Please log in again"
        )
    return {
        "user_id": int(payload["sub"]),
        "role": payload["role"],
        "student_id": payload.get("student_id"),
    }


def require_admin(user=Depends(get_current_user)):
    if user["role"] != "admin":
        raise HTTPException(
            status_code=403, detail="Only the placement cell can do this"
        )
    return user


def require_self_or_admin(student_id: int, user=Depends(get_current_user)):
    """Allow admins, or a student whose own id matches the URL."""
    if user["role"] == "admin" or user["student_id"] == student_id:
        return user
    raise HTTPException(
        status_code=403, detail="You can only access your own data"
    )


@app.get("/")
def home():
    return {"message": "Placement Platform API is running"}


@app.get("/students", dependencies=[Depends(require_admin)])
def get_students():
    return run_query("SELECT * FROM students")


@app.get("/students/{student_id}", dependencies=[Depends(require_self_or_admin)])

def get_student(student_id: int):
    rows = run_query("SELECT * FROM students WHERE id = ?", (student_id,))
    if not rows:
        raise HTTPException(status_code=404, detail="Student not found")
    return rows[0]


@app.get("/jobs", dependencies=[Depends(get_current_user)])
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


@app.get("/eligibility/{student_id}/{job_id}", dependencies=[Depends(require_self_or_admin)])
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


@app.get("/students/{student_id}/eligible-jobs", dependencies=[Depends(require_self_or_admin)])
def get_eligible_jobs(student_id: int):
    students = run_query("SELECT * FROM students WHERE id = ?", (student_id,))
    if not students:
        raise HTTPException(status_code=404, detail="Student not found")

    all_jobs = run_query("""
        SELECT jobs.*, companies.name AS company
        FROM jobs
        JOIN companies ON jobs.company_id = companies.id
    """)

    result = []
    for job in all_jobs:
        eligible, _ = check_eligibility(students[0], job)
        if eligible:
            result.append({
                "job_id": job["id"],
                "title": job["title"],
                "company": job["company"],
                "job_type": job["job_type"],
                "package_lpa": job["package_lpa"],
                "stipend_per_month": job["stipend_per_month"],
                "deadline": job["deadline"],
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
def apply_to_job(data: ApplicationIn, user=Depends(get_current_user)):
    if user["student_id"] != data.student_id:
        raise HTTPException(status_code=403, detail="You can only apply for yourself")

    students = run_query("SELECT * FROM students WHERE id = ?", (data.student_id,))
    # ... the rest of the function stays the same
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


@app.get("/applications", dependencies=[Depends(require_admin)])
def get_applications():
    return run_query("""
        SELECT applications.id, students.name AS student, students.roll_no,
               jobs.title AS job, companies.name AS company,
               applications.status, applications.applied_on
        FROM applications
        JOIN students ON applications.student_id = students.id
        JOIN jobs ON applications.job_id = jobs.id
        JOIN companies ON jobs.company_id = companies.id
        ORDER BY applications.id
    """)


@app.get("/students/{student_id}/applications", dependencies=[Depends(require_self_or_admin)])
def get_student_applications(student_id: int):
    return run_query("""
        SELECT applications.job_id, applications.id, jobs.title AS job, companies.name AS company,
               applications.status, applications.applied_on
        FROM applications
        JOIN jobs ON applications.job_id = jobs.id
        JOIN companies ON jobs.company_id = companies.id
        WHERE applications.student_id = ?
    """, (student_id,))


@app.patch("/applications/{application_id}/status", dependencies=[Depends(require_admin)])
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


def run_df(sql, params=()):
    """Run a query and return the result as a Pandas table (DataFrame)."""
    conn = sqlite3.connect(DB_PATH)
    df = pd.read_sql_query(sql, conn, params=params)
    conn.close()
    return df


@app.get("/analytics/summary", dependencies=[Depends(require_admin)])

def analytics_summary():
    total_students = len(run_df("SELECT id FROM students"))
    placed = run_df(
        "SELECT DISTINCT student_id FROM applications WHERE status = 'Selected'"
    )
    packages = run_df("""
        SELECT jobs.package_lpa
        FROM applications
        JOIN jobs ON applications.job_id = jobs.id
        WHERE applications.status = 'Selected' AND jobs.package_lpa IS NOT NULL
    """)

    if total_students:
        placement_percent = round(len(placed) / total_students * 100, 1)
    else:
        placement_percent = 0

    if packages.empty:
        average_package = None
        highest_package = None
    else:
        average_package = round(float(packages["package_lpa"].mean()), 2)
        highest_package = float(packages["package_lpa"].max())

    return {
        "total_students": total_students,
        "placed_students": len(placed),
        "placement_percent": placement_percent,
        "total_companies": len(run_df("SELECT id FROM companies")),
        "total_jobs": len(run_df("SELECT id FROM jobs")),
        "total_applications": len(run_df("SELECT id FROM applications")),
        "average_package_lpa": average_package,
        "highest_package_lpa": highest_package,
    }


@app.get("/analytics/placement-by-branch", dependencies=[Depends(require_admin)])
def placement_by_branch():
    df = run_df("""
        SELECT students.branch,
               CASE WHEN EXISTS (
                   SELECT 1 FROM applications
                   WHERE applications.student_id = students.id
                     AND applications.status = 'Selected'
               ) THEN 1 ELSE 0 END AS placed
        FROM students
    """)
    grouped = df.groupby("branch")["placed"].agg(total="count", placed="sum")
    grouped = grouped.reset_index()
    grouped["placement_percent"] = (grouped["placed"] / grouped["total"] * 100).round(1)
    return grouped.to_dict(orient="records")


@app.get("/analytics/company-hiring", dependencies=[Depends(require_admin)])

def company_hiring():
    return run_query("""
        SELECT companies.name AS company,
               COUNT(applications.id) AS applications,
               COALESCE(SUM(CASE WHEN applications.status = 'Selected'
                                 THEN 1 ELSE 0 END), 0) AS selected
        FROM companies
        LEFT JOIN jobs ON jobs.company_id = companies.id
        LEFT JOIN applications ON applications.job_id = jobs.id
        GROUP BY companies.id
        ORDER BY selected DESC, applications DESC
    """)


@app.get("/analytics/skill-distribution", dependencies=[Depends(require_admin)])

def skill_distribution():
    supply = run_df("""
        SELECT skills.name AS skill,
               COUNT(student_skills.student_id) AS students_with_skill
        FROM skills
        LEFT JOIN student_skills ON skills.id = student_skills.skill_id
        GROUP BY skills.id
    """)
    demand = run_df("""
        SELECT skills.name AS skill,
               COUNT(job_skills.job_id) AS jobs_requiring_skill
        FROM skills
        LEFT JOIN job_skills ON skills.id = job_skills.skill_id
        GROUP BY skills.id
    """)
    merged = supply.merge(demand, on="skill")
    merged["gap"] = merged["jobs_requiring_skill"] - merged["students_with_skill"]
    merged = merged.sort_values("jobs_requiring_skill", ascending=False)
    return merged.to_dict(orient="records")


@app.get("/analytics/status-breakdown", dependencies=[Depends(require_admin)])
def status_breakdown():
    return run_query("""
        SELECT status, COUNT(*) AS count
        FROM applications
        GROUP BY status
        ORDER BY count DESC
    """)


@app.get("/reports/placement-chart", dependencies=[Depends(require_admin)])
def placement_chart():
    df = pd.DataFrame(placement_by_branch())

    fig, ax = plt.subplots(figsize=(7, 4))
    ax.bar(df["branch"], df["placement_percent"], color="#4f46e5")
    ax.set_title("Placement Percentage by Branch")
    ax.set_ylabel("Placement %")
    ax.set_ylim(0, 100)
    plt.xticks(rotation=15)
    fig.tight_layout()

    buffer = io.BytesIO()
    fig.savefig(buffer, format="png")
    plt.close(fig)
    return Response(content=buffer.getvalue(), media_type="image/png")

class SkillsUpdate(BaseModel):
    skill_ids: list[int]


@app.get("/skills")
def get_skills():
    return run_query("SELECT id, name FROM skills ORDER BY name")


@app.get("/students/{student_id}/skills", dependencies=[Depends(require_self_or_admin)])

def get_student_skills(student_id: int):
    return run_query("""
        SELECT skills.id, skills.name
        FROM student_skills
        JOIN skills ON student_skills.skill_id = skills.id
        WHERE student_skills.student_id = ?
        ORDER BY skills.name
    """, (student_id,))


@app.put("/students/{student_id}/skills", dependencies=[Depends(require_self_or_admin)])
def update_student_skills(student_id: int, data: SkillsUpdate):
    if not run_query("SELECT id FROM students WHERE id = ?", (student_id,)):
        raise HTTPException(status_code=404, detail="Student not found")

    valid_ids = {row["id"] for row in run_query("SELECT id FROM skills")}
    if any(skill_id not in valid_ids for skill_id in data.skill_ids):
        raise HTTPException(status_code=400, detail="Unknown skill id")

    conn = sqlite3.connect(DB_PATH)
    conn.execute("DELETE FROM student_skills WHERE student_id = ?", (student_id,))
    conn.executemany(
        "INSERT INTO student_skills (student_id, skill_id) VALUES (?, ?)",
        [(student_id, skill_id) for skill_id in set(data.skill_ids)],
    )
    conn.commit()
    conn.close()
    return {"message": "Skills updated", "count": len(set(data.skill_ids))}

@app.get("/companies", dependencies=[Depends(require_admin)])

def get_companies():
    return run_query("SELECT * FROM companies ORDER BY name")


class JobIn(BaseModel):
    company_id: int
    title: str
    job_type: str
    min_cgpa: float = 0
    max_backlogs: int = 0
    package_lpa: float | None = None
    stipend_per_month: int | None = None
    deadline: str | None = None
    skill_ids: list[int] = []


@app.post("/jobs", dependencies=[Depends(require_admin)])
def create_job(data: JobIn):
    if not run_query("SELECT id FROM companies WHERE id = ?", (data.company_id,)):
        raise HTTPException(status_code=404, detail="Company not found")
    if not data.title.strip():
        raise HTTPException(status_code=400, detail="Job title is required")
    if data.job_type not in ("Job", "Internship"):
        raise HTTPException(status_code=400, detail="Type must be Job or Internship")
    if not 0 <= data.min_cgpa <= 10:
        raise HTTPException(status_code=400, detail="Minimum CGPA must be between 0 and 10")
    if data.max_backlogs < 0:
        raise HTTPException(status_code=400, detail="Backlogs cannot be negative")

    valid_ids = {row["id"] for row in run_query("SELECT id FROM skills")}
    if any(skill_id not in valid_ids for skill_id in data.skill_ids):
        raise HTTPException(status_code=400, detail="Unknown skill id")

    conn = sqlite3.connect(DB_PATH)
    cursor = conn.execute(
        """INSERT INTO jobs (company_id, title, job_type, min_cgpa, max_backlogs,
                             package_lpa, stipend_per_month, deadline)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
        (data.company_id, data.title.strip(), data.job_type, data.min_cgpa,
         data.max_backlogs, data.package_lpa, data.stipend_per_month, data.deadline),
    )
    job_id = cursor.lastrowid
    conn.executemany(
        "INSERT INTO job_skills (job_id, skill_id) VALUES (?, ?)",
        [(job_id, skill_id) for skill_id in set(data.skill_ids)],
    )
    conn.commit()
    conn.close()
    return {"message": "Job posted", "job_id": job_id}

VALID_BRANCHES = [
    "CSE",
    "CSE (Data Science)",
    "IT",
    "ECE",
    "Mechanical",
    "Civil",
]
ROLL_NO_PATTERN = re.compile(r"^[A-Z0-9][A-Z0-9/\-]{3,19}$")
SKILL_PATTERN = re.compile(r"^[A-Za-z0-9][A-Za-z0-9 +#./&\-]*$")
def clean_skill_name(raw: str) -> str:
    """Trim, collapse spaces and validate a skill name (raises a 400 if invalid)."""
    name = " ".join(raw.split())
    if not 2 <= len(name) <= 40:
        raise HTTPException(
            status_code=400, detail="Skill name must be 2 to 40 characters"
        )
    if not SKILL_PATTERN.match(name):
        raise HTTPException(
            status_code=400,
            detail="Skill names can use letters, digits, spaces and + # . / & -",
        )
    return name

class StudentIn(BaseModel):
    name: str
    email: str
    password: str
    branch: str
    cgpa: float
    backlogs: int = 0
    graduation_year: int | None = None
    skill_ids: list[int] = []
    roll_no: str


@app.get("/branches")
def get_branches():
    return VALID_BRANCHES


@app.post("/students")
def register_student(data: StudentIn):
    name = data.name.strip()
    email = data.email.strip().lower()
    roll_no = data.roll_no.strip().upper()

    if not name:
        raise HTTPException(status_code=400, detail="Name is required")
    if not ROLL_NO_PATTERN.match(roll_no):
        raise HTTPException(
            status_code=400,
            detail="Roll number must be 4-20 letters, digits, / or - (for example 24CS045)",
        )
    if "@" not in email or "." not in email.split("@")[-1]:
        raise HTTPException(status_code=400, detail="Enter a valid email address")
    if len(data.password) < 8:
        raise HTTPException(status_code=400, detail="Password must be at least 8 characters")
    if data.branch not in VALID_BRANCHES:
        raise HTTPException(status_code=400, detail="Choose a valid branch")
    if not 0 <= data.cgpa <= 10:
        raise HTTPException(status_code=400, detail="CGPA must be between 0 and 10")
    if data.backlogs < 0:
        raise HTTPException(status_code=400, detail="Backlogs cannot be negative")
    if data.graduation_year is not None and not 2020 <= data.graduation_year <= 2040:
        raise HTTPException(status_code=400, detail="Enter a valid graduation year")

    if run_query("SELECT id FROM students WHERE email = ?", (email,)) or run_query(
        "SELECT id FROM users WHERE email = ?", (email,)
    ):
        raise HTTPException(status_code=400, detail="Email already registered")
    if run_query("SELECT id FROM students WHERE roll_no = ?", (roll_no,)):
        raise HTTPException(status_code=400, detail="Roll number already registered")

    valid_ids = {row["id"] for row in run_query("SELECT id FROM skills")}
    if any(skill_id not in valid_ids for skill_id in data.skill_ids):
        raise HTTPException(status_code=400, detail="Unknown skill id")

    conn = sqlite3.connect(DB_PATH)
    try:
        cursor = conn.execute(
            """INSERT INTO students
               (roll_no, name, email, branch, cgpa, backlogs, graduation_year)
               VALUES (?, ?, ?, ?, ?, ?, ?)""",
            (roll_no, name, email, data.branch, data.cgpa, data.backlogs,
             data.graduation_year),
        )
        student_id = cursor.lastrowid
        conn.executemany(
            "INSERT INTO student_skills (student_id, skill_id) VALUES (?, ?)",
            [(student_id, skill_id) for skill_id in set(data.skill_ids)],
        )
        conn.execute(
            "INSERT INTO users (email, password_hash, role, student_id) "
            "VALUES (?, ?, 'student', ?)",
            (email, hash_password(data.password), student_id),
        )
        conn.commit()
    except sqlite3.IntegrityError:
        conn.rollback()
        raise HTTPException(
            status_code=400, detail="Email or roll number already registered"
        )
    finally:
        conn.close()

    return {"message": "Registered successfully", "student_id": student_id, "name": name}

class LoginIn(BaseModel):
    email: str
    password: str


@app.post("/auth/login")
def login(data: LoginIn):
    rows = run_query(
        "SELECT * FROM users WHERE email = ?", (data.email.strip().lower(),)
    )
    # One message for both cases, so attackers can't tell which emails exist
    if not rows or not verify_password(data.password, rows[0]["password_hash"]):
        raise HTTPException(status_code=401, detail="Wrong email or password")

    user = rows[0]
    token = create_token(user["id"], user["role"], user["student_id"])
    return {
        "access_token": token,
        "token_type": "bearer",
        "role": user["role"],
        "student_id": user["student_id"],
    }


@app.get("/auth/me")
def me(user=Depends(get_current_user)):
    return user

@app.get(
    "/students/{student_id}/skill-advice",
    dependencies=[Depends(require_self_or_admin)],
)
def skill_advice(student_id: int):
    students = run_query("SELECT * FROM students WHERE id = ?", (student_id,))
    if not students:
        raise HTTPException(status_code=404, detail="Student not found")

    jobs = run_query("""
        SELECT jobs.*, companies.name AS company
        FROM jobs
        JOIN companies ON jobs.company_id = companies.id
    """)

    advice = {}
    for job in jobs:
        # Only jobs the student can actually apply to matter
        eligible, _ = check_eligibility(students[0], job)
        if not eligible:
            continue

        missing = skill_match(student_id, job["id"])["missing"]
        label = f"{job['title']} at {job['company']}"
        for skill in missing:
            entry = advice.setdefault(
                skill, {"skill": skill, "improves": [], "unlocks": []}
            )
            entry["improves"].append(label)
            if len(missing) == 1:
                # This is the ONLY missing skill: learning it makes a 100% match
                entry["unlocks"].append(label)

    result = list(advice.values())
    for entry in result:
        entry["jobs_helped"] = len(entry["improves"])
        entry["jobs_unlocked"] = len(entry["unlocks"])

    # Best advice first: most 100% matches, then most jobs helped
    result.sort(key=lambda e: (e["jobs_unlocked"], e["jobs_helped"]), reverse=True)
    return result

@app.get(
    "/students/{student_id}/ineligible-jobs",
    dependencies=[Depends(require_self_or_admin)],
)
def get_ineligible_jobs(student_id: int):
    students = run_query("SELECT * FROM students WHERE id = ?", (student_id,))
    if not students:
        raise HTTPException(status_code=404, detail="Student not found")
    student = students[0]

    all_jobs = run_query("""
        SELECT jobs.*, companies.name AS company
        FROM jobs
        JOIN companies ON jobs.company_id = companies.id
    """)

    result = []
    for job in all_jobs:
        eligible, reasons = check_eligibility(student, job)
        if eligible:
            continue
        result.append({
            "job_id": job["id"],
            "title": job["title"],
            "company": job["company"],
            "job_type": job["job_type"],
            "package_lpa": job["package_lpa"],
            "stipend_per_month": job["stipend_per_month"],
            "deadline": job["deadline"],
            "reasons": reasons,
            "cgpa_gap": max(0, round(job["min_cgpa"] - student["cgpa"], 2)),
            "backlogs_to_clear": max(0, student["backlogs"] - job["max_backlogs"]),
        })

    # Closest to qualifying first: fewest blockers, then smallest CGPA gap
    result.sort(key=lambda j: (len(j["reasons"]), j["cgpa_gap"]))
    return result

@app.get("/admin/students", dependencies=[Depends(require_admin)])
def admin_students():
    students = run_query("SELECT * FROM students ORDER BY name")

    skill_rows = run_query("""
        SELECT student_skills.student_id, skills.name
        FROM student_skills
        JOIN skills ON student_skills.skill_id = skills.id
        ORDER BY skills.name
    """)
    application_rows = run_query("""
        SELECT student_id,
               COUNT(*) AS total,
               SUM(CASE WHEN status = 'Selected' THEN 1 ELSE 0 END) AS selected
        FROM applications
        GROUP BY student_id
    """)

    skills_by_student = {}
    for row in skill_rows:
        skills_by_student.setdefault(row["student_id"], []).append(row["name"])
    applications_by_student = {row["student_id"]: row for row in application_rows}

    for student in students:
        student["skills"] = skills_by_student.get(student["id"], [])
        apps = applications_by_student.get(student["id"])
        student["applications"] = apps["total"] if apps else 0
        student["placed"] = bool(apps and apps["selected"])
    return students


@app.get("/admin/jobs/{job_id}/candidates", dependencies=[Depends(require_admin)])
def job_candidates(job_id: int):
    jobs = run_query("""
        SELECT jobs.*, companies.name AS company
        FROM jobs
        JOIN companies ON jobs.company_id = companies.id
        WHERE jobs.id = ?
    """, (job_id,))
    if not jobs:
        raise HTTPException(status_code=404, detail="Job not found")
    job = jobs[0]

    required = sorted(
        row["name"]
        for row in run_query(
            """SELECT skills.name FROM job_skills
               JOIN skills ON job_skills.skill_id = skills.id
               WHERE job_skills.job_id = ?""",
            (job_id,),
        )
    )
    required_set = set(required)

    students = run_query("SELECT * FROM students")
    skills_by_student = {}
    for row in run_query("""
        SELECT student_skills.student_id, skills.name
        FROM student_skills
        JOIN skills ON student_skills.skill_id = skills.id
    """):
        skills_by_student.setdefault(row["student_id"], set()).add(row["name"])

    application_by_student = {
        row["student_id"]: row
        for row in run_query(
            "SELECT id, student_id, status FROM applications WHERE job_id = ?",
            (job_id,),
        )
    }

    candidates = []
    for student in students:
        eligible, _ = check_eligibility(student, job)
        if not eligible:
            continue

        have = skills_by_student.get(student["id"], set())
        matched = sorted(required_set & have)
        missing = sorted(required_set - have)
        percent = round(len(matched) / len(required_set) * 100) if required_set else 100
        application = application_by_student.get(student["id"])

        candidates.append({
            "student_id": student["id"],
            "name": student["name"],
            "roll_no": student["roll_no"],
            "branch": student["branch"],
            "cgpa": student["cgpa"],
            "backlogs": student["backlogs"],
            "match_percent": percent,
            "matched": matched,
            "missing": missing,
            "application_id": application["id"] if application else None,
            "status": application["status"] if application else None,
        })

    # Best match first; CGPA breaks ties
    candidates.sort(key=lambda c: (c["match_percent"], c["cgpa"]), reverse=True)

    return {
        "job": {
            "id": job["id"],
            "title": job["title"],
            "company": job["company"],
            "job_type": job["job_type"],
            "min_cgpa": job["min_cgpa"],
            "max_backlogs": job["max_backlogs"],
            "required_skills": required,
        },
        "total_students": len(students),
        "eligible_count": len(candidates),
        "candidates": candidates,
    }

class SkillIn(BaseModel):
    name: str


@app.post("/skills", dependencies=[Depends(require_admin)])
def create_skill(data: SkillIn):
    # Trim the ends and collapse repeated spaces: "  Machine   Learning " -> "Machine Learning"
    name = clean_skill_name(data.name)

    # If it already exists (in any capitalisation), return the existing one
    existing = run_query(
        "SELECT id, name FROM skills WHERE name = ? COLLATE NOCASE", (name,)
    )
    if existing:
        return {**existing[0], "created": False}

    conn = sqlite3.connect(DB_PATH)
    try:
        cursor = conn.execute("INSERT INTO skills (name) VALUES (?)", (name,))
        conn.commit()
        new_id = cursor.lastrowid
    except sqlite3.IntegrityError:
        conn.rollback()
        raise HTTPException(status_code=400, detail="That skill already exists")
    finally:
        conn.close()

    return {"id": new_id, "name": name, "created": True}
class PasswordChange(BaseModel):
    old_password: str
    new_password: str


@app.post("/auth/change-password")
def change_password(data: PasswordChange, user=Depends(get_current_user)):
    rows = run_query("SELECT * FROM users WHERE id = ?", (user["user_id"],))
    # A wrong current password is a 400, not a 401: a 401 would log the person out
    if not rows or not verify_password(data.old_password, rows[0]["password_hash"]):
        raise HTTPException(status_code=400, detail="Current password is wrong")
    if len(data.new_password) < 8:
        raise HTTPException(
            status_code=400, detail="New password must be at least 8 characters"
        )
    if data.new_password == data.old_password:
        raise HTTPException(
            status_code=400, detail="New password must be different from the old one"
        )

    run_write(
        "UPDATE users SET password_hash = ? WHERE id = ?",
        (hash_password(data.new_password), user["user_id"]),
    )
    return {"message": "Password changed"}


class ProfileUpdate(BaseModel):
    name: str
    graduation_year: int | None = None


@app.put(
    "/students/{student_id}/profile",
    dependencies=[Depends(require_self_or_admin)],
)
def update_profile(student_id: int, data: ProfileUpdate):
    name = " ".join(data.name.split())
    if not 2 <= len(name) <= 80:
        raise HTTPException(
            status_code=400, detail="Name must be 2 to 80 characters"
        )
    if data.graduation_year is not None and not 2020 <= data.graduation_year <= 2040:
        raise HTTPException(status_code=400, detail="Enter a valid graduation year")
    if not run_query("SELECT id FROM students WHERE id = ?", (student_id,)):
        raise HTTPException(status_code=404, detail="Student not found")

    run_write(
        "UPDATE students SET name = ?, graduation_year = ? WHERE id = ?",
        (name, data.graduation_year, student_id),
    )
    return {"message": "Profile updated", "name": name}


class ProfileRequestIn(BaseModel):
    new_cgpa: float
    new_backlogs: int


@app.post(
    "/students/{student_id}/profile-requests",
    dependencies=[Depends(require_self_or_admin)],
)
def create_profile_request(student_id: int, data: ProfileRequestIn):
    students = run_query("SELECT * FROM students WHERE id = ?", (student_id,))
    if not students:
        raise HTTPException(status_code=404, detail="Student not found")
    student = students[0]

    if not 0 <= data.new_cgpa <= 10:
        raise HTTPException(status_code=400, detail="CGPA must be between 0 and 10")
    if data.new_backlogs < 0:
        raise HTTPException(status_code=400, detail="Backlogs cannot be negative")
    if data.new_cgpa == student["cgpa"] and data.new_backlogs == student["backlogs"]:
        raise HTTPException(
            status_code=400, detail="These are the same as your current values"
        )
    if run_query(
        "SELECT id FROM profile_requests WHERE student_id = ? AND status = 'Pending'",
        (student_id,),
    ):
        raise HTTPException(
            status_code=400, detail="You already have a pending request"
        )

    request_id = run_write(
        "INSERT INTO profile_requests (student_id, new_cgpa, new_backlogs) "
        "VALUES (?, ?, ?)",
        (student_id, data.new_cgpa, data.new_backlogs),
    )
    return {"message": "Request sent to the placement cell", "request_id": request_id}


@app.get(
    "/students/{student_id}/profile-requests",
    dependencies=[Depends(require_self_or_admin)],
)
def list_profile_requests(student_id: int):
    return run_query(
        """SELECT id, new_cgpa, new_backlogs, status, created_on, reviewed_on
           FROM profile_requests
           WHERE student_id = ?
           ORDER BY id DESC""",
        (student_id,),
    )


@app.get("/admin/profile-requests", dependencies=[Depends(require_admin)])
def admin_profile_requests():
    return run_query("""
        SELECT profile_requests.id, profile_requests.status,
               profile_requests.created_on, profile_requests.reviewed_on,
               profile_requests.new_cgpa, profile_requests.new_backlogs,
               students.name, students.roll_no,
               students.cgpa, students.backlogs
        FROM profile_requests
        JOIN students ON profile_requests.student_id = students.id
        ORDER BY CASE profile_requests.status WHEN 'Pending' THEN 0 ELSE 1 END,
                 profile_requests.id DESC
    """)


class RequestDecision(BaseModel):
    decision: str


@app.patch(
    "/admin/profile-requests/{request_id}", dependencies=[Depends(require_admin)]
)
def decide_profile_request(request_id: int, data: RequestDecision):
    if data.decision not in ("Approved", "Rejected"):
        raise HTTPException(
            status_code=400, detail="Decision must be Approved or Rejected"
        )
    rows = run_query("SELECT * FROM profile_requests WHERE id = ?", (request_id,))
    if not rows:
        raise HTTPException(status_code=404, detail="Request not found")
    request = rows[0]
    if request["status"] != "Pending":
        raise HTTPException(status_code=400, detail="This request was already reviewed")

    conn = sqlite3.connect(DB_PATH)
    try:
        conn.execute(
            "UPDATE profile_requests SET status = ?, reviewed_on = CURRENT_TIMESTAMP "
            "WHERE id = ?",
            (data.decision, request_id),
        )
        if data.decision == "Approved":
            conn.execute(
                "UPDATE students SET cgpa = ?, backlogs = ? WHERE id = ?",
                (request["new_cgpa"], request["new_backlogs"], request["student_id"]),
            )
        # Both changes are saved together, or neither is
        conn.commit()
    finally:
        conn.close()

    return {"message": f"Request {data.decision.lower()}"}
@app.get("/admin/skills", dependencies=[Depends(require_admin)])
def admin_skills():
    return run_query("""
        SELECT skills.id, skills.name,
               (SELECT COUNT(*) FROM student_skills
                WHERE student_skills.skill_id = skills.id) AS students,
               (SELECT COUNT(*) FROM job_skills
                WHERE job_skills.skill_id = skills.id) AS jobs
        FROM skills
        ORDER BY skills.name COLLATE NOCASE
    """)


class SkillRename(BaseModel):
    name: str


@app.put("/admin/skills/{skill_id}", dependencies=[Depends(require_admin)])
def rename_skill(skill_id: int, data: SkillRename):
    if not run_query("SELECT id FROM skills WHERE id = ?", (skill_id,)):
        raise HTTPException(status_code=404, detail="Skill not found")

    name = clean_skill_name(data.name)

    # Another skill (not this one) already uses that name
    clash = run_query(
        "SELECT id FROM skills WHERE name = ? COLLATE NOCASE AND id != ?",
        (name, skill_id),
    )
    if clash:
        raise HTTPException(
            status_code=400,
            detail="Another skill already has that name. Use Merge instead",
        )

    run_write("UPDATE skills SET name = ? WHERE id = ?", (name, skill_id))
    return {"message": f'Skill renamed to "{name}"'}


class SkillMerge(BaseModel):
    from_id: int
    into_id: int


@app.post("/admin/skills/merge", dependencies=[Depends(require_admin)])
def merge_skills(data: SkillMerge):
    if data.from_id == data.into_id:
        raise HTTPException(status_code=400, detail="Choose two different skills")

    source = run_query("SELECT * FROM skills WHERE id = ?", (data.from_id,))
    target = run_query("SELECT * FROM skills WHERE id = ?", (data.into_id,))
    if not source or not target:
        raise HTTPException(status_code=404, detail="Skill not found")
    source_name = source[0]["name"]
    target_name = target[0]["name"]

    conn = sqlite3.connect(DB_PATH)
    try:
        # Move students across. OR IGNORE skips anyone who already has both skills.
        conn.execute(
            "INSERT OR IGNORE INTO student_skills (student_id, skill_id) "
            "SELECT student_id, ? FROM student_skills WHERE skill_id = ?",
            (data.into_id, data.from_id),
        )
        conn.execute("DELETE FROM student_skills WHERE skill_id = ?", (data.from_id,))

        # Same for jobs
        conn.execute(
            "INSERT OR IGNORE INTO job_skills (job_id, skill_id) "
            "SELECT job_id, ? FROM job_skills WHERE skill_id = ?",
            (data.into_id, data.from_id),
        )
        conn.execute("DELETE FROM job_skills WHERE skill_id = ?", (data.from_id,))

        # Finally remove the old skill itself
        conn.execute("DELETE FROM skills WHERE id = ?", (data.from_id,))

        # All of the above is saved together, or none of it is
        conn.commit()
    finally:
        conn.close()

    return {"message": f'Merged "{source_name}" into "{target_name}"'}


@app.delete("/admin/skills/{skill_id}", dependencies=[Depends(require_admin)])
def delete_skill(skill_id: int):
    rows = run_query("SELECT * FROM skills WHERE id = ?", (skill_id,))
    if not rows:
        raise HTTPException(status_code=404, detail="Skill not found")

    uses = run_query(
        """SELECT (SELECT COUNT(*) FROM student_skills WHERE skill_id = ?)
                + (SELECT COUNT(*) FROM job_skills WHERE skill_id = ?) AS uses""",
        (skill_id, skill_id),
    )[0]["uses"]
    if uses > 0:
        raise HTTPException(
            status_code=400,
            detail="This skill is in use. Merge it into another skill instead",
        )

    run_write("DELETE FROM skills WHERE id = ?", (skill_id,))
    return {"message": f'Skill "{rows[0]["name"]}" deleted'}