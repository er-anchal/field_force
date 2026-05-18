# Field Force Management System

A production-ready full-stack Field Force Management System with role-based access control, multi-level task delegation, visit tracking, AI-powered risk analysis, and SQL analytics reporting.

**Stack:** Django 5 · Django REST Framework · React 18 · Vite · Tailwind CSS · SQLite (dev) / PostgreSQL (prod) · JWT Auth

---

## Project Structure

```
interview/
├── backend/                        # Django REST API
│   ├── apps/
│   │   ├── accounts/               # Users, Roles, Regions, JWT auth
│   │   ├── tasks/                  # Task CRUD, assignment workflow, media upload
│   │   ├── visits/                 # Visit tracking, GPS check-in, AI analysis
│   │   ├── ai_service/             # Mock AI engine (keyword-based risk scoring)
│   │   ├── audit/                  # ActivityLog + request middleware
│   │   ├── permissions/            # RoleBasedPermission + scoped querysets
│   │   └── reports/                # Dashboard stats + SQL analytics views
│   ├── core/
│   │   ├── settings.py             # Django config (JWT, DRF, CORS, pagination)
│   │   ├── urls.py                 # Root URL routing
│   │   └── wsgi.py
│   ├── tests/
│   │   └── test_permissions.py     # 9 unit tests (permissions, scoping, AI)
│   ├── manage.py
│   ├── requirements.txt
│   ├── seed_v2.py                  # Rich seed data script
│   ├── build.sh                    # Render.com build script
│   └── Procfile                    # gunicorn start command
│
├── frontend/                       # React + Vite SPA
│   ├── src/
│   │   ├── pages/
│   │   │   ├── Login.jsx           # JWT login
│   │   │   ├── Register.jsx        # User registration (region hidden for Admin)
│   │   │   ├── Dashboard.jsx       # Role-aware dashboard + AI HIGH risk panel
│   │   │   ├── TaskList.jsx        # Task list + AI high-risk filter toggle
│   │   │   ├── TaskDetail.jsx      # Task workflow + visit management + AI panel
│   │   │   ├── Users.jsx           # User management (Admin only)
│   │   │   ├── Reports.jsx         # SQL analytics + AI risk distribution
│   │   │   └── Logs.jsx            # Audit activity logs
│   │   ├── components/
│   │   │   └── Layout.jsx          # Sidebar navigation (role-aware links)
│   │   ├── context/
│   │   │   └── AuthContext.jsx     # JWT auth state + user context
│   │   ├── services/
│   │   │   └── api.js              # Axios instance with JWT interceptor
│   │   ├── App.jsx                 # Routes + ProtectedRoute
│   │   └── main.jsx
│   ├── vercel.json                 # Vercel config + SPA routing rewrites
│   ├── vite.config.js
│   ├── tailwind.config.js
│   └── package.json
│
├── start_backend.bat               # Windows: double-click to start backend
├── docker-compose.yml              # Docker multi-service setup
└── README.md
```

---

## Quick Start (Local Development)

### Prerequisites
- Python 3.11+
- Node.js 18+

### Backend Setup
```bash
cd backend
python -m venv venv

# Windows
venv\Scripts\activate
# macOS/Linux
source venv/bin/activate

pip install -r requirements.txt
python manage.py migrate
python seed_v2.py           # loads rich demo data
python manage.py runserver  # runs on http://localhost:8000
```

### Frontend Setup
```bash
cd frontend
npm install
npm run dev                 # runs on http://localhost:5173
```

Open **http://localhost:5173**

---

## Demo Credentials

All passwords: `password`

| Role | Username | Scope |
|---|---|---|
| Admin | `admin` | Full access — all regions |
| Auditor | `auditor` | Read-only — full visibility |
| Regional Manager | `rm_north` | North region only |
| Regional Manager | `rm_south` | South region only |
| Regional Manager | `rm_east` | East region only |
| Team Leader | `tl_north` | North region team |
| Team Leader | `tl_south` | South region team |
| Field Agent | `agent_rahul` | Assigned tasks only |
| Field Agent | `agent_priya` | Assigned tasks only |
| Field Agent | `agent_amit` | Assigned tasks only |
| Field Agent | `agent_neha` | Assigned tasks only |

---

## Role-Based Access Control

| Feature | Admin | RM | TL | Agent | Auditor |
|---|:---:|:---:|:---:|:---:|:---:|
| View all tasks (global) | ✅ | ❌ | ❌ | ❌ | ✅ |
| View region tasks | ✅ | ✅ | ✅ | ❌ | ✅ |
| View own tasks only | ✅ | ✅ | ✅ | ✅ | ✅ |
| Create tasks | ✅ | ✅ | ✅ | ❌ | ❌ |
| Assign tasks | ✅ | ✅ | ✅ | ❌ | ❌ |
| Start/complete visits | ✅ | ❌ | ❌ | ✅ | ❌ |
| View AI risk dashboard | ✅ | ✅ | ✅ | ❌ | ✅ |
| Manage users | ✅ | ❌ | ❌ | ❌ | ❌ |
| View audit logs | ✅ | ❌ | ❌ | ❌ | ✅ |
| View SQL reports | ✅ | ❌ | ❌ | ❌ | ✅ |

---

## Demo Workflow

```
1. Login as admin
   → Dashboard shows all tasks across 4 regions
   → HIGH Risk panel shows AI-flagged visits
   → Assign PENDING "Emergency Response" task to RM

2. Login as rm_north
   → Sees only North region tasks
   → Assign task to tl_north

3. Login as tl_north
   → Assign task to agent_neha

4. Login as agent_neha
   → View assigned task → Start Visit (enter GPS)
   → Complete Visit → Write notes
   → AI instantly analyses notes → shows risk badge

5. Login as rm_south
   → HIGH Risk panel: "Kovalam Retail Hub" visit flagged
   → Click "View Task →" → set status to REDO

6. Login as auditor
   → Dashboard: full analytics
   → Reports: SQL tables + AI risk distribution by region
   → Logs: complete activity trail
```

---

## API Reference

### Authentication
| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/accounts/auth/login/` | JWT login → returns `access` + `refresh` tokens |
| POST | `/api/accounts/auth/register/` | Register new user |

### Tasks
| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/tasks/` | List tasks (role-scoped) |
| POST | `/api/tasks/` | Create task |
| GET | `/api/tasks/{id}/` | Task detail |
| POST | `/api/tasks/{id}/assign/` | Assign task to RM/TL/Agent |
| POST | `/api/tasks/{id}/update_status/` | Change task status |

**Filters:** `?status=PENDING` · `?status=REDO` · `?search=survey` · `?ordering=-created_at`

### Visits
| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/visits/` | List visits (role-scoped) |
| POST | `/api/visits/start/` | Start a visit (Agent only) |
| POST | `/api/visits/{id}/complete/` | Complete visit + trigger AI analysis |
| PATCH | `/api/visits/{id}/add_notes/` | Update notes → re-run AI |

**Filters:** `?task_id=1` · `?risk_flag=HIGH` · `?outcome=FAILED`

### Reports & Analytics
| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/reports/dashboard/` | Dashboard stats + HIGH risk visits list |
| GET | `/api/reports/sql-reports/` | SQL analytics: pending by region, avg completion time, RM distribution, AI risk breakdown |

### Audit & Users
| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/audit/logs/` | Activity logs (role-scoped) |
| GET | `/api/accounts/users/` | User list |
| GET | `/api/accounts/roles/` | Role list |
| GET | `/api/accounts/regions/` | Region list |

---

## AI Risk Analysis

Triggered automatically when a Field Agent completes a visit.

**How it works:**
1. Agent submits visit notes as free text
2. AI engine scores the notes using keyword detection:
   - `angry`, `refused`, `cancel`, `furious` → +5 each
   - `complaint`, `refund`, `escalate` → +4 each
   - `issue`, `delay`, `problem` → +3 each
   - `satisfied`, `resolved`, `success` → -2 each
3. Score ≥ 7 → **HIGH** 🔴 (auto-creates follow-up task)
4. Score ≥ 3 → **MEDIUM** ⚠️
5. Score < 3 → **LOW** ✅

**Who sees AI output:**
- **Field Agent** — sees risk badge + summary in task detail after completing visit
- **TL / RM / Admin** — HIGH risk panel on Dashboard + AI Risk column in Task List
- **Auditor / Admin** — AI risk distribution by region in Reports page

> The AI engine is in `backend/apps/ai_service/mock.py`. Replace `analyze_notes()` with an OpenAI/Gemini API call to upgrade to real LLM analysis.

---

## Running Tests
```bash
cd backend
python manage.py test tests --verbosity=2
```

**9 tests covering:**
- Admin bypasses all permission checks
- Auditor is read-only (GET only)
- RM can read and create tasks
- Unauthenticated requests denied
- Admin sees all tasks across regions
- RM sees only their region's tasks
- AI correctly flags HIGH risk notes
- AI correctly flags LOW risk notes
- AI summary contains detected keywords

---

## Deployment

### Backend → [Render.com](https://render.com) (Free)

| Setting | Value |
|---|---|
| Root Directory | `backend` |
| Build Command | `pip install -r requirements.txt && python manage.py migrate && python seed_v2.py` |
| Start Command | `gunicorn core.wsgi:application` |
| Environment Variables | `SECRET_KEY=<random>`, `DEBUG=False` |

### Frontend → [Vercel](https://vercel.com) (Free)

| Setting | Value |
|---|---|
| Root Directory | `frontend` |
| Framework | Vite |
| Environment Variables | `VITE_API_URL=https://your-app.onrender.com/api` |

> ⚠️ Render free tier sleeps after 15 min of inactivity. First request after sleep may take 30-60 seconds.

---

## Assumptions & Tradeoffs

- **SQLite in development** — zero config, replaced by PostgreSQL on Render via `DATABASE_URL` env var
- **Mock AI engine** — deterministic keyword scoring for demo; drop-in replaceable with real LLM
- **JWT stored in localStorage** — simple for demo; production should use httpOnly cookies
- **Pagination** — all list endpoints paginated at 10 items/page via DRF global setting
- **Media uploads** — stored locally in `media/`; production should use S3/Cloudinary
