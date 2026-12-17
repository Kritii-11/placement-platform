import sqlite3

conn = sqlite3.connect("placement.db")

query = """
SELECT name, branch, cgpa
FROM students
WHERE cgpa >= 8
"""

for row in conn.execute(query):
    print(row)