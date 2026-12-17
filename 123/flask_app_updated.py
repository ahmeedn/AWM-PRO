import os
import sqlite3
import secrets
import hashlib
import html
import json
import datetime as dt
from functools import wraps
from urllib.parse import urlencode

import jwt
from flask import Flask, request, jsonify, Response
from flask_cors import CORS
from werkzeug.security import generate_password_hash, check_password_hash

app = Flask(__name__)
app.config["SECRET_KEY"] = os.environ.get("FLASK_SECRET_KEY", "CHANGE-ME-IN-PRODUCTION")
CORS(app, origins=os.environ.get("CORS_ORIGINS", "*").split(","))

DB_NAME = os.environ.get("DATABASE_PATH", "app.db")
SHARE_FRONTEND_URL = os.environ.get("SHARE_FRONTEND_URL", "").strip()
SHARE_DEFAULT_DAYS = int(os.environ.get("SHARE_DEFAULT_DAYS", "30"))


# ------------------ DATABASE ------------------
def get_db():
    db = sqlite3.connect(DB_NAME, timeout=15)
    db.row_factory = sqlite3.Row
    db.execute("PRAGMA foreign_keys = ON")
    return db


def init_db():
    with get_db() as db:
        db.execute("""
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT UNIQUE NOT NULL,
                password TEXT NOT NULL
            )
        """)
        db.execute("""
            CREATE TABLE IF NOT EXISTS items (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                name TEXT NOT NULL,
                price REAL NOT NULL,
                state TEXT,
                created_at TEXT,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            )
        """)
        db.execute("""
            CREATE TABLE IF NOT EXISTS discounts (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                name TEXT NOT NULL,
                price REAL NOT NULL,
                created_at TEXT,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            )
        """)
        db.execute("""
            CREATE TABLE IF NOT EXISTS share_links (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                token_hash TEXT NOT NULL UNIQUE,
                created_at TEXT NOT NULL,
                expires_at TEXT,
                revoked INTEGER NOT NULL DEFAULT 0,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            )
        """)
        cols = [row["name"] for row in db.execute("PRAGMA table_info(share_links)").fetchall()]
        if "token" not in cols:
            db.execute("ALTER TABLE share_links ADD COLUMN token TEXT")
        db.execute("CREATE INDEX IF NOT EXISTS idx_items_user ON items(user_id)")
        db.execute("CREATE INDEX IF NOT EXISTS idx_discounts_user ON discounts(user_id)")
        db.execute("CREATE INDEX IF NOT EXISTS idx_shares_user ON share_links(user_id)")


def utc_now():
    return dt.datetime.now(dt.timezone.utc)


def iso_now():
    return utc_now().isoformat()


def token_digest(token):
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def current_month_key():
    return utc_now().strftime("%Y-%m")


def extract_month_key(date_value):
    s = str(date_value or "").strip()
    if len(s) >= 7 and s[4] == "-" and s[:4].isdigit() and s[5:7].isdigit():
        return s[:7]
    return current_month_key()


def compute_summary(items_list, discounts_list):
    total_all = sum(float(i["price"] or 0) for i in items_list)
    total_paid = sum(float(i["price"] or 0) for i in items_list if i["state"] == "paid")
    total_unpaid = total_all - total_paid
    total_discounts = sum(float(d["price"] or 0) for d in discounts_list)
    return {
        "total_all": total_all,
        "total_paid": total_paid,
        "total_unpaid": total_unpaid,
        "total_discounts": total_discounts,
        "net_total": total_paid - total_discounts
    }


def group_by_month(items_list, discounts_list):
    curr = current_month_key()
    month_set = {curr}
    grouped_items = {}
    grouped_discounts = {}

    for item in items_list:
        m = extract_month_key(item.get("created_at"))
        month_set.add(m)
        grouped_items.setdefault(m, []).append(item)

    for disc in discounts_list:
        m = extract_month_key(disc.get("created_at"))
        month_set.add(m)
        grouped_discounts.setdefault(m, []).append(disc)

    months = sorted(month_set)
    by_month = {}
    for m in months:
        m_items = grouped_items.get(m, [])
        m_discounts = grouped_discounts.get(m, [])
        by_month[m] = {
            "items": m_items,
            "discounts": m_discounts,
            "summary": compute_summary(m_items, m_discounts)
        }
    return months, curr, by_month


# ------------------ AUTH ------------------
def create_token(user_id):
    now = utc_now()
    return jwt.encode(
        {
            "user_id": user_id,
            "iat": now,
            "exp": now + dt.timedelta(days=1)
        },
        app.config["SECRET_KEY"],
        algorithm="HS256"
    )


def token_required(func):
    @wraps(func)
    def decorated(*args, **kwargs):
        auth = request.headers.get("Authorization", "")
        parts = auth.split()
        if len(parts) != 2 or parts[0].lower() != "bearer":
            return jsonify({"error": "Token missing or malformed"}), 401
        try:
            payload = jwt.decode(
                parts[1],
                app.config["SECRET_KEY"],
                algorithms=["HS256"]
            )
            user_id = int(payload["user_id"])
        except (jwt.InvalidTokenError, KeyError, TypeError, ValueError):
            return jsonify({"error": "Invalid or expired token"}), 401
        return func(user_id, *args, **kwargs)
    return decorated


# ------------------ SIGNUP / LOGIN ------------------
@app.route("/signup", methods=["POST"])
def signup():
    data = request.get_json(silent=True) or {}
    name = str(data.get("name", "")).strip()
    password = data.get("password", "")

    if not name or not isinstance(password, str) or len(password) < 8:
        return jsonify({"error": "Name and password (at least 8 characters) are required"}), 400

    try:
        with get_db() as db:
            cur = db.execute(
                "INSERT INTO users (name, password) VALUES (?, ?)",
                (name, generate_password_hash(password))
            )
            user_id = cur.lastrowid
    except sqlite3.IntegrityError:
        return jsonify({"error": "Name already used"}), 409

    return jsonify({"message": "User created", "id": user_id}), 201


@app.route("/log", methods=["POST"])
def login():
    data = request.get_json(silent=True) or {}
    name = str(data.get("name", "")).strip()
    password = data.get("password", "")

    if not name or not isinstance(password, str):
        return jsonify({"error": "Invalid data"}), 400

    with get_db() as db:
        user = db.execute(
            "SELECT id, password FROM users WHERE name = ?",
            (name,)
        ).fetchone()

        if not user:
            return jsonify({"error": "Wrong credentials"}), 401

        stored = user["password"] or ""
        valid = False
        if stored.startswith(("scrypt:", "pbkdf2:")):
            try:
                valid = check_password_hash(stored, password)
            except ValueError:
                valid = False
        else:
            # One-time compatibility for accounts created by the old plaintext version.
            valid = secrets.compare_digest(stored, password)
            if valid:
                db.execute(
                    "UPDATE users SET password = ? WHERE id = ?",
                    (generate_password_hash(password), user["id"])
                )

        if not valid:
            return jsonify({"error": "Wrong credentials"}), 401

        user_id = user["id"]

    return jsonify({
        "message": "Login success",
        "token": create_token(user_id)
    })


# ------------------ ITEMS ------------------
@app.route("/items", methods=["POST"])
@token_required
def add_item(user_id):
    data = request.get_json(silent=True) or {}
    name = str(data.get("name", "")).strip()
    price = data.get("price")
    if not name or price is None:
        return jsonify({"error": "Name and price are required"}), 400
    try:
        price = float(price)
        if price < 0:
            raise ValueError()
    except (TypeError, ValueError):
        return jsonify({"error": "Price must be a non-negative number"}), 400

    with get_db() as db:
        cur = db.execute("""
            INSERT INTO items (user_id, name, price, state, created_at)
            VALUES (?, ?, ?, ?, ?)
        """, (user_id, name, price, data.get("state", "new"), data.get("created_at") or iso_now()))
        item_id = cur.lastrowid
    return jsonify({"message": "Item added", "id": item_id}), 201


@app.route("/items", methods=["GET"])
@token_required
def get_items(user_id):
    month = request.args.get("month", "").strip()
    with get_db() as db:
        if month and len(month) == 7 and month[4] == "-":
            rows = db.execute("""
                SELECT id, name, price, state, created_at
                FROM items WHERE user_id = ? AND substr(created_at, 1, 7) = ?
                ORDER BY id DESC
            """, (user_id, month)).fetchall()
        else:
            rows = db.execute("""
                SELECT id, name, price, state, created_at
                FROM items WHERE user_id = ? ORDER BY id DESC
            """, (user_id,)).fetchall()
    return jsonify([dict(row) for row in rows])


@app.route("/items/<int:item_id>", methods=["PUT"])
@token_required
def update_item(user_id, item_id):
    data = request.get_json(silent=True) or {}
    if not data:
        return jsonify({"error": "Invalid data"}), 400

    with get_db() as db:
        current = db.execute(
            "SELECT * FROM items WHERE id = ? AND user_id = ?",
            (item_id, user_id)
        ).fetchone()
        if not current:
            return jsonify({"error": "Item not found"}), 404

        name = str(data.get("name", current["name"])).strip()
        price = data.get("price", current["price"])
        state = data.get("state", current["state"])
        created_at = data.get("created_at", current["created_at"])
        try:
            price = float(price)
            if not name or price < 0:
                raise ValueError()
        except (TypeError, ValueError):
            return jsonify({"error": "Invalid name or price"}), 400

        db.execute("""
            UPDATE items SET name = ?, price = ?, state = ?, created_at = ?
            WHERE id = ? AND user_id = ?
        """, (name, price, state, created_at, item_id, user_id))

    return jsonify({"message": "Item updated"})


@app.route("/items/<int:item_id>", methods=["DELETE"])
@token_required
def delete_item(user_id, item_id):
    with get_db() as db:
        cur = db.execute(
            "DELETE FROM items WHERE id = ? AND user_id = ?",
            (item_id, user_id)
        )
    if cur.rowcount == 0:
        return jsonify({"error": "Item not found"}), 404
    return jsonify({"message": "Item deleted"})


# ------------------ DISCOUNTS ------------------
@app.route("/discounts", methods=["POST"])
@token_required
def add_discount(user_id):
    data = request.get_json(silent=True) or {}
    name = str(data.get("name", "")).strip()
    price = data.get("price")
    if not name or price is None:
        return jsonify({"error": "Name and price are required"}), 400
    try:
        price = float(price)
        if price < 0:
            raise ValueError()
    except (TypeError, ValueError):
        return jsonify({"error": "Price must be a non-negative number"}), 400

    with get_db() as db:
        cur = db.execute("""
            INSERT INTO discounts (user_id, name, price, created_at)
            VALUES (?, ?, ?, ?)
        """, (user_id, name, price, data.get("created_at") or iso_now()))
        discount_id = cur.lastrowid
    return jsonify({"message": "Discount added", "id": discount_id}), 201


@app.route("/discounts", methods=["GET"])
@token_required
def get_discounts(user_id):
    month = request.args.get("month", "").strip()
    with get_db() as db:
        if month and len(month) == 7 and month[4] == "-":
            rows = db.execute("""
                SELECT id, name, price, created_at
                FROM discounts WHERE user_id = ? AND substr(created_at, 1, 7) = ?
                ORDER BY id DESC
            """, (user_id, month)).fetchall()
        else:
            rows = db.execute("""
                SELECT id, name, price, created_at
                FROM discounts WHERE user_id = ? ORDER BY id DESC
            """, (user_id,)).fetchall()
    return jsonify([dict(row) for row in rows])


@app.route("/months", methods=["GET"])
@token_required
def get_months(user_id):
    curr = current_month_key()
    month_set = {curr}
    with get_db() as db:
        for row in db.execute("SELECT DISTINCT substr(created_at, 1, 7) AS m FROM items WHERE user_id = ? AND created_at IS NOT NULL", (user_id,)).fetchall():
            if row["m"] and len(row["m"]) == 7:
                month_set.add(row["m"])
        for row in db.execute("SELECT DISTINCT substr(created_at, 1, 7) AS m FROM discounts WHERE user_id = ? AND created_at IS NOT NULL", (user_id,)).fetchall():
            if row["m"] and len(row["m"]) == 7:
                month_set.add(row["m"])
    return jsonify({"current_month": curr, "months": sorted(month_set)})


@app.route("/discounts/<int:discount_id>", methods=["DELETE"])
@token_required
def delete_discount(user_id, discount_id):
    with get_db() as db:
        cur = db.execute(
            "DELETE FROM discounts WHERE id = ? AND user_id = ?",
            (discount_id, user_id)
        )
    if cur.rowcount == 0:
        return jsonify({"error": "Discount not found"}), 404
    return jsonify({"message": "Discount deleted"})


# ------------------ READ-ONLY SHARE LINKS ------------------
def build_share_url(raw_token):
    if not raw_token:
        return ""
    if SHARE_FRONTEND_URL:
        sep = "&" if "?" in SHARE_FRONTEND_URL else "?"
        return SHARE_FRONTEND_URL + sep + urlencode({"share": raw_token})
    return request.host_url.rstrip("/") + "/view/" + raw_token


def fetch_shared_payload(token):
    """Return (payload_dict, status_code) for a share token, or (error_dict, status_code)."""
    if not token or len(token) > 256:
        return {"error": "رابط المشاركة غير صالح"}, 404

    with get_db() as db:
        share = db.execute("""
            SELECT s.user_id, s.expires_at, s.revoked, u.name
            FROM share_links s
            JOIN users u ON u.id = s.user_id
            WHERE s.token_hash = ?
        """, (token_digest(token),)).fetchone()

        if not share or share["revoked"]:
            return {"error": "رابط المشاركة غير صالح أو تم إلغاؤه"}, 404

        if share["expires_at"]:
            try:
                expires = dt.datetime.fromisoformat(share["expires_at"])
                if expires.tzinfo is None:
                    expires = expires.replace(tzinfo=dt.timezone.utc)
                if expires <= utc_now():
                    return {"error": "انتهت صلاحية رابط المشاركة"}, 410
            except (TypeError, ValueError):
                return {"error": "رابط المشاركة غير صالح"}, 404

        items = db.execute("""
            SELECT id, name, price, state, created_at
            FROM items WHERE user_id = ? ORDER BY id DESC
        """, (share["user_id"],)).fetchall()
        discounts = db.execute("""
            SELECT id, name, price, created_at
            FROM discounts WHERE user_id = ? ORDER BY id DESC
        """, (share["user_id"],)).fetchall()

    items_list = [dict(row) for row in items]
    discounts_list = [dict(row) for row in discounts]
    months, curr_month, by_month = group_by_month(items_list, discounts_list)
    curr_data = by_month[curr_month]

    return {
        "permission": "viewer",
        "read_only": True,
        "permanent": not bool(share["expires_at"]),
        "owner": share["name"],
        "owner_name": share["name"],
        "current_month": curr_month,
        "months": months,
        "by_month": by_month,
        "summary": curr_data["summary"],
        "all_summary": compute_summary(items_list, discounts_list),
        "items": items_list,
        "discounts": discounts_list,
        "expires_at": share["expires_at"]
    }, 200


def render_share_html(payload, status_code=200):
    if status_code != 200:
        msg = html.escape(str(payload.get("error", "رابط المشاركة غير متاح")))
        page = f"""<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>رابط المشاركة غير متاح</title>
<style>
body{{font-family:'Segoe UI',Tahoma,Arial,sans-serif;background:#f4f6fb;margin:0;padding:24px;display:flex;justify-content:center;align-items:center;min-height:100vh;color:#222}}
.card{{background:#fff;padding:28px;border-radius:14px;box-shadow:0 6px 24px rgba(0,0,0,.08);max-width:460px;text-align:center}}
.banner{{background:#fff7e6;color:#8a5200;border:1px solid #f5d58a;padding:12px 16px;border-radius:10px;font-weight:600}}
</style>
</head>
<body><div class="card"><div class="banner">{msg}</div></div></body>
</html>"""
        return Response(page, status=status_code, mimetype="text/html; charset=utf-8")

    owner = html.escape(str(payload.get("owner_name") or "الحساب المشترك"))
    safe_json = json.dumps({
        "current_month": payload.get("current_month"),
        "months": payload.get("months", []),
        "by_month": payload.get("by_month", {})
    }, ensure_ascii=False).replace("</", "<\/")

    page = f"""<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>عرض حساب {owner}</title>
<style>
*{{box-sizing:border-box;font-family:'Segoe UI',Tahoma,Arial,sans-serif}}
body{{margin:0;padding:18px;background:#f4f6fb;color:#1f2937}}
.container{{max-width:1024px;margin:0 auto}}
.banner{{background:#fff7e6;color:#8a5200;border:1px solid #f5d58a;padding:12px 16px;border-radius:12px;margin-bottom:16px;font-weight:600;text-align:center}}
.card{{background:#fff;padding:20px;border-radius:14px;box-shadow:0 5px 20px rgba(0,0,0,.07);margin-bottom:16px}}
h1{{margin:0 0 14px;font-size:22px;color:#1e3a8a}}
h2{{margin:16px 0 10px;font-size:18px;color:#111827}}
.month-nav{{display:flex;align-items:center;justify-content:space-between;gap:12px;background:#eef2ff;border:1px solid #c7d2fe;padding:12px 16px;border-radius:12px;margin-bottom:16px;flex-wrap:wrap}}
.month-nav button{{background:#2563eb;color:#fff;border:none;border-radius:8px;padding:8px 14px;font-size:14px;font-weight:600;cursor:pointer;transition:opacity .2s}}
.month-nav button:disabled{{opacity:.35;cursor:not-allowed}}
.month-title{{text-align:center;font-size:17px;font-weight:700;color:#1e3a8a}}
.month-badge{{display:inline-block;margin-right:6px;padding:2px 8px;border-radius:999px;font-size:12px;font-weight:600;background:#dbeafe;color:#1d4ed8}}
.month-badge.archive{{background:#fef3c7;color:#92400e}}
.summary{{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:12px}}
.summary article{{background:#f8fafc;border:1px solid #e5e7eb;border-radius:10px;padding:12px;text-align:center;font-size:14px;color:#4b5563}}
.summary strong{{display:block;margin-top:6px;font-size:18px;color:#111827}}
.table-wrap{{overflow-x:auto}}
table{{width:100%;border-collapse:collapse;min-width:420px}}
th,td{{padding:10px 12px;border-bottom:1px solid #eef2f7;text-align:right;white-space:nowrap}}
th{{background:#f1f5f9;color:#334155;font-weight:600}}
.badge{{display:inline-block;padding:4px 10px;border-radius:999px;font-size:12px;font-weight:600}}
.paid{{background:#dcfce7;color:#166534}}
.unpaid{{background:#fee2e2;color:#991b1b}}
.empty{{text-align:center;color:#6b7280;padding:18px}}
</style>
</head>
<body>
<div class="container">
  <div class="banner">وضع المشاهدة فقط — رابط دائم للعرض دون أي صلاحية للتعديل أو الحذف أو الإضافة.</div>
  <div class="month-nav">
    <button id="prevMonthBtn" type="button">→ الشهر السابق</button>
    <div class="month-title"><span id="monthLabel"></span><span id="monthBadge" class="month-badge"></span></div>
    <button id="nextMonthBtn" type="button">الشهر التالي ←</button>
  </div>
  <div class="card">
    <h1>حساب: {owner}</h1>
    <div class="summary" id="summaryCards"></div>
  </div>
  <div class="card">
    <h2>المستأجرون</h2>
    <div class="table-wrap"><table><thead><tr><th>الاسم</th><th>المبلغ</th><th>التاريخ</th><th>الحالة</th></tr></thead><tbody id="itemsBody"></tbody></table></div>
  </div>
  <div class="card">
    <h2>الخصومات</h2>
    <div class="table-wrap"><table><thead><tr><th>الاسم</th><th>المبلغ</th><th>التاريخ</th></tr></thead><tbody id="discountsBody"></tbody></table></div>
  </div>
</div>
<script>
const DATA = {safe_json};
const MONTHS_AR = ["يناير","فبراير","مارس","أبريل","مايو","يونيو","يوليو","أغسطس","سبتمبر","أكتوبر","نوفمبر","ديسمبر"];
function esc(v) {{ return String(v ?? "").replace(/[&<>"']/g, c => ({{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}}[c])); }}
function fmt(v) {{ return `${{Number(v || 0).toLocaleString("ar-EG")}} جنيه`; }}
function monthName(ym) {{
  if (!ym || !ym.includes("-")) return ym || "";
  const [y, m] = ym.split("-");
  const idx = parseInt(m, 10) - 1;
  return `${{MONTHS_AR[idx] || m}} ${{y}}`;
}}
const months = (DATA.months && DATA.months.length) ? DATA.months : [DATA.current_month];
let currentIndex = Math.max(0, months.indexOf(DATA.current_month));
function render() {{
  const ym = months[currentIndex];
  const entry = (DATA.by_month && DATA.by_month[ym]) || {{ items: [], discounts: [], summary: {{}} }};
  const s = entry.summary || {{}};
  document.getElementById("monthLabel").textContent = monthName(ym);
  const badge = document.getElementById("monthBadge");
  if (ym === DATA.current_month) {{
    badge.textContent = "الشهر الحالي";
    badge.className = "month-badge";
  }} else {{
    badge.textContent = "شهر محفوظ";
    badge.className = "month-badge archive";
  }}
  document.getElementById("prevMonthBtn").disabled = currentIndex <= 0;
  document.getElementById("nextMonthBtn").disabled = currentIndex >= months.length - 1;
  document.getElementById("summaryCards").innerHTML =
    `<article>إجمالي الإيجارات<strong>${{fmt(s.total_all)}}</strong></article>` +
    `<article>المدفوع<strong>${{fmt(s.total_paid)}}</strong></article>` +
    `<article>غير المدفوع<strong>${{fmt(s.total_unpaid)}}</strong></article>` +
    `<article>الخصومات<strong>${{fmt(s.total_discounts)}}</strong></article>` +
    `<article>الصافي<strong>${{fmt(s.net_total)}}</strong></article>`;
  const itemsBody = document.getElementById("itemsBody");
  if (!entry.items.length) {{
    itemsBody.innerHTML = "<tr><td colspan='4' class='empty'>لا توجد بيانات مستأجرين في هذا الشهر</td></tr>";
  }} else {{
    itemsBody.innerHTML = entry.items.map(i => {{
      const paid = i.state === "paid";
      return `<tr><td>${{esc(i.name)}}</td><td>${{fmt(i.price)}}</td><td>${{esc(String(i.created_at || "").split("T")[0])}}</td><td><span class='badge ${{paid ? "paid" : "unpaid"}}'>${{paid ? "مدفوع" : "غير مدفوع"}}</span></td></tr>`;
    }}).join("");
  }}
  const discountsBody = document.getElementById("discountsBody");
  if (!entry.discounts.length) {{
    discountsBody.innerHTML = "<tr><td colspan='3' class='empty'>لا توجد خصومات في هذا الشهر</td></tr>";
  }} else {{
    discountsBody.innerHTML = entry.discounts.map(d =>
      `<tr><td>${{esc(d.name)}}</td><td>${{fmt(d.price)}}</td><td>${{esc(String(d.created_at || "").split("T")[0])}}</td></tr>`
    ).join("");
  }}
}}
document.getElementById("prevMonthBtn").onclick = () => {{ if (currentIndex > 0) {{ currentIndex--; render(); }} }};
document.getElementById("nextMonthBtn").onclick = () => {{ if (currentIndex < months.length - 1) {{ currentIndex++; render(); }} }};
render();
</script>
</body>
</html>"""
    return Response(page, status=200, mimetype="text/html; charset=utf-8")


@app.route("/shares", methods=["POST"])
@token_required
def create_share(user_id):
    data = request.get_json(silent=True) or {}
    permanent = data.get("permanent", True)
    expires_iso = None

    if not permanent and data.get("expires_in_days") is not None:
        try:
            days = int(data.get("expires_in_days"))
            if days < 1 or days > 3650:
                raise ValueError()
        except (TypeError, ValueError):
            return jsonify({"error": "expires_in_days must be between 1 and 3650"}), 400
        expires_iso = (utc_now() + dt.timedelta(days=days)).isoformat()

    raw_token = secrets.token_urlsafe(32)
    created = utc_now()
    with get_db() as db:
        cur = db.execute("""
            INSERT INTO share_links (user_id, token_hash, token, created_at, expires_at)
            VALUES (?, ?, ?, ?, ?)
        """, (user_id, token_digest(raw_token), raw_token, created.isoformat(), expires_iso))
        share_id = cur.lastrowid

    share_url = build_share_url(raw_token)
    return jsonify({
        "id": share_id,
        "token": raw_token,
        "url": share_url,
        "share_url": share_url,
        "created_at": created.isoformat(),
        "expires_at": expires_iso,
        "permanent": expires_iso is None,
        "active": True,
        "permission": "viewer"
    }), 201


@app.route("/shares", methods=["GET"])
@token_required
def list_shares(user_id):
    with get_db() as db:
        rows = db.execute("""
            SELECT id, token, created_at, expires_at, revoked
            FROM share_links WHERE user_id = ? ORDER BY id DESC
        """, (user_id,)).fetchall()
    result = []
    for row in rows:
        raw_token = row["token"] or ""
        share_url = build_share_url(raw_token) if raw_token else ""
        result.append({
            "id": row["id"],
            "token": raw_token,
            "url": share_url,
            "share_url": share_url,
            "created_at": row["created_at"],
            "expires_at": row["expires_at"],
            "permanent": not bool(row["expires_at"]),
            "revoked": row["revoked"],
            "active": not bool(row["revoked"])
        })
    return jsonify(result)


@app.route("/shares/<int:share_id>", methods=["DELETE"])
@token_required
def revoke_share(user_id, share_id):
    with get_db() as db:
        cur = db.execute("""
            UPDATE share_links SET revoked = 1
            WHERE id = ? AND user_id = ? AND revoked = 0
        """, (share_id, user_id))
    if cur.rowcount == 0:
        return jsonify({"error": "Share link not found or already revoked"}), 404
    return jsonify({"message": "Share link revoked"})


@app.route("/shared/<token>", methods=["GET"])
@app.route("/shares/<token>", methods=["GET"])
def view_shared_account(token):
    # Public endpoint deliberately supports GET only and exposes no mutation controls.
    payload, status_code = fetch_shared_payload(token)
    return jsonify(payload), status_code


@app.route("/view/<token>", methods=["GET"])
def view_shared_page(token):
    # Public read-only HTML page: opens directly on any device without login or separate frontend hosting.
    payload, status_code = fetch_shared_payload(token)
    return render_share_html(payload, status_code)


@app.route("/", methods=["GET"])
def root_share_redirect():
    token = request.args.get("share", "").strip()
    if token:
        payload, status_code = fetch_shared_payload(token)
        return render_share_html(payload, status_code)
    return jsonify({"status": "ok", "service": "rental-dashboard-api"})


@app.get("/health")
def health():
    return jsonify({"status": "ok"})


# Initialize tables even when deployed through a WSGI server (not only `python flask_app.py`).
init_db()

if __name__ == "__main__":
    app.run(
        host=os.environ.get("HOST", "127.0.0.1"),
        port=int(os.environ.get("PORT", "5000")),
        debug=os.environ.get("FLASK_DEBUG", "0") == "1"
    )
