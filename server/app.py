"""Garden Manager: local web server that connects the website to MySQL.

Serves the site in ../public and exposes a small JSON API that runs SQL on the
local MySQL server (the same one MySQL Workbench connects to). Because this
server and MySQL run on the same laptop, "localhost" works.

    pip install -r server/requirements.txt
    python server/app.py            # asks for the MySQL password, then open http://localhost:5000/app
    python server/app.py --init     # (re)creates garden_management_system from the project .sql first

Settings (optional environment variables): MYSQL_HOST, MYSQL_PORT, MYSQL_USER,
MYSQL_PASSWORD, MYSQL_DATABASE.

The API runs any SQL it is given, so it only listens on 127.0.0.1 (this laptop).
Don't expose it to a network.
"""
import argparse
import datetime
import decimal
import getpass
import os
import sys
from pathlib import Path

try:
    import mysql.connector
    from flask import Flask, jsonify, request, send_from_directory
except ImportError:
    sys.exit("Missing packages. Run:  pip install -r server/requirements.txt")

ROOT = Path(__file__).resolve().parent.parent
PUBLIC = ROOT / "public"
PAGES = PUBLIC / "garden-pages"
BASE_SQL = PUBLIC / "files" / "Garden_Management_SQL_base.sql"

CFG = {
    "host": os.environ.get("MYSQL_HOST", "127.0.0.1"),
    "port": int(os.environ.get("MYSQL_PORT", "3306")),
    "user": os.environ.get("MYSQL_USER", "root"),
    "password": os.environ.get("MYSQL_PASSWORD"),
    "database": os.environ.get("MYSQL_DATABASE", "garden_management_system"),
}

app = Flask(__name__, static_folder=str(PUBLIC), static_url_path="")


def connect(use_db=True):
    kw = dict(CFG)
    if not use_db:
        kw.pop("database")
    return mysql.connector.connect(autocommit=True, **kw)


def split_sql(text):
    """Split a script into statements. Skips whole-line # and -- comments."""
    stmts, buf = [], []
    for line in text.splitlines():
        s = line.strip()
        if not s and not buf:
            continue
        if s.startswith("#") or s.startswith("--"):
            continue
        buf.append(line)
        if s.endswith(";"):
            stmts.append("\n".join(buf).strip().rstrip(";").strip())
            buf = []
    rest = "\n".join(buf).strip().rstrip(";").strip()
    if rest:
        stmts.append(rest)
    return [s for s in stmts if s]


def cell(v):
    if isinstance(v, decimal.Decimal):
        return str(v)
    if isinstance(v, (datetime.date, datetime.datetime, datetime.timedelta)):
        return str(v)
    if isinstance(v, (bytes, bytearray)):
        return v.decode("utf-8", "replace")
    return v


def run(cur, sql, params=None):
    if params:
        # The page writes "?" placeholders; mysql-connector uses %s.
        cur.execute(sql.replace("%", "%%").replace("?", "%s"), params)
    else:
        cur.execute(sql)
    if cur.with_rows:
        columns = [d[0] for d in cur.description]
        values = [[cell(v) for v in row] for row in cur.fetchall()]
        return {"columns": columns, "values": values, "rowcount": len(values)}
    return {"columns": [], "values": [], "rowcount": cur.rowcount}


def init_database():
    """Run the project's MySQL script: drops and recreates the schema with sample data."""
    text = BASE_SQL.read_text(encoding="utf-8")
    # Stop before the DCL section: creating roles/users needs admin rights and is done by hand.
    text = text.split("## Access control (DCL)")[0]
    stmts = split_sql(text)
    conn = connect(use_db=False)
    try:
        cur = conn.cursor()
        for s in stmts:
            run(cur, s)
    finally:
        conn.close()
    return len(stmts)


@app.get("/")
def index():
    return send_from_directory(PUBLIC, "index.html")


@app.get("/app")
def app_page():
    return send_from_directory(PUBLIC, "app.html")


@app.get("/garden-pages/<path:filename>")
def garden_pages(filename):
    return send_from_directory(PAGES, filename)


@app.get("/api/health")
def health():
    try:
        conn = connect()
        try:
            cur = conn.cursor()
            cur.execute("SELECT VERSION(), DATABASE(), CURRENT_USER()")
            version, db, user = cur.fetchone()
        finally:
            conn.close()
        return jsonify(ok=True, engine="MySQL", version=version, database=db,
                       user=user, host=f"{CFG['host']}:{CFG['port']}")
    except mysql.connector.Error as e:
        return jsonify(ok=False, error=str(e)), 500


@app.post("/api/query")
def query():
    body = request.get_json(force=True) or {}
    sql = (body.get("sql") or "").strip()
    params = body.get("params") or []
    if not sql:
        return jsonify(ok=False, error="No SQL given"), 400
    stmts = [sql.rstrip(";")] if params else split_sql(sql)
    try:
        conn = connect()
        try:
            cur = conn.cursor()
            result = None
            for s in stmts:
                result = run(cur, s, params or None)
        finally:
            conn.close()
        return jsonify(ok=True, statements=len(stmts), **(result or {"columns": [], "values": [], "rowcount": 0}))
    except mysql.connector.Error as e:
        return jsonify(ok=False, error=str(e)), 400


@app.post("/api/reset")
def reset():
    try:
        n = init_database()
        return jsonify(ok=True, statements=n)
    except mysql.connector.Error as e:
        return jsonify(ok=False, error=str(e)), 500


def main():
    ap = argparse.ArgumentParser(description="Garden Manager local server (website <-> MySQL)")
    ap.add_argument("--init", action="store_true", help="recreate the database from the project .sql before starting")
    ap.add_argument("--port", type=int, default=5000)
    args = ap.parse_args()

    if CFG["password"] is None:
        CFG["password"] = getpass.getpass(f"MySQL password for {CFG['user']}@{CFG['host']}: ")

    try:
        if args.init:
            print(f"Creating {CFG['database']} from {BASE_SQL.name} ...")
            print(f"  ran {init_database()} statements")
        conn = connect()
        conn.close()
    except mysql.connector.Error as e:
        if e.errno == 1049:
            sys.exit(f"Database '{CFG['database']}' doesn't exist yet. Run:  python server/app.py --init")
        sys.exit(f"Could not connect to MySQL: {e}")

    print(f"Connected to MySQL {CFG['host']}:{CFG['port']} / {CFG['database']} as {CFG['user']}")
    print(f"Open  http://localhost:{args.port}/app   (Ctrl+C to stop)")
    app.run(host="127.0.0.1", port=args.port, debug=False)


if __name__ == "__main__":
    main()
