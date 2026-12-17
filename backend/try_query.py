import sqlite3
from pathlib import Path

DB_PATH = Path(__file__).parent / "placement.db"
conn = sqlite3.connect(DB_PATH)

print("Students with CGPA >= 8:")
for row in conn.execute("""
    SELECT name, branch, cgpa
    FROM students
    WHERE cgpa >= 8
"""):
    print(row)

print()
print("Jobs with min CGPA <= 7.5:")
for row in conn.execute("""
    SELECT title, min_cgpa
    FROM jobs
    WHERE min_cgpa <= 7.5
"""):
    print(row)

conn.close()