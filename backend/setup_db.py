import sqlite3
from pathlib import Path

from security import hash_password

BASE = Path(__file__).parent
DB_PATH = BASE / "placement.db"

# Start fresh every time we run this
if DB_PATH.exists():
    DB_PATH.unlink()

conn = sqlite3.connect(DB_PATH)
conn.executescript((BASE / "schema.sql").read_text(encoding="utf-8"))
conn.executescript((BASE / "seed.sql").read_text(encoding="utf-8"))

# Demo accounts (practice data only, never use these in a real system)
conn.execute(
    "INSERT INTO users (email, password_hash, role) VALUES (?, ?, 'admin')",
    ("admin@college.edu", hash_password("admin123")),
)
for student_id, email in conn.execute("SELECT id, email FROM students").fetchall():
    conn.execute(
        "INSERT INTO users (email, password_hash, role, student_id) "
        "VALUES (?, ?, 'student', ?)",
        (email, hash_password("student123"), student_id),
    )

conn.commit()
conn.close()

print("Database created:", DB_PATH)
print("Admin login: admin@college.edu / admin123")
print("Student logins: <their seed email> / student123")