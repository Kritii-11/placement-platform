import sqlite3
from pathlib import Path

BASE = Path(__file__).parent
DB_PATH = BASE / "placement.db"

# Start fresh every time we run this
if DB_PATH.exists():
    DB_PATH.unlink()

conn = sqlite3.connect(DB_PATH)
conn.executescript((BASE / "schema.sql").read_text(encoding="utf-8"))
conn.executescript((BASE / "seed.sql").read_text(encoding="utf-8"))
conn.commit()
conn.close()

print("Database created:", DB_PATH)