# Attendify — Smart Student Attendance Management System

A full-stack web application built with **Next.js (TypeScript + Tailwind CSS)**, **FastAPI**, **SQLAlchemy**, **Alembic**, and **PostgreSQL**.

## Folder Structure

```text
student_attendence/
├── backend/
│   ├── alembic/                  # Alembic migrations
│   │   ├── env.py
│   │   └── versions/
│   │       └── 0001_initial_schema.py
│   ├── app/
│   │   ├── core/                 # Config (.env), bcrypt/JWT security, dependencies
│   │   ├── db/                   # SQLAlchemy engine, base metadata, seed script
│   │   ├── models/               # Relational PostgreSQL ORM models
│   │   ├── schemas/              # Pydantic request/response schemas
│   │   ├── routers/              # auth, admin, faculty, student, attendance, reports
│   │   ├── services/             # Attendance %, QR generation, PDF/Excel exports
│   │   └── main.py               # FastAPI entry point & Swagger (/docs)
│   ├── alembic.ini
│   ├── requirements.txt
│   └── .env.example
└── frontend/
    ├── src/
    │   ├── app/
    │   │   ├── login/            # Authentication page
    │   │   ├── admin/            # Admin dashboard, departments, classes, subjects, faculty, students, reports
    │   │   ├── faculty/          # Faculty dashboard, subjects, manual attendance, QR codes, reports
    │   │   └── student/          # Student dashboard, history, QR scanner, profile
    │   ├── components/
    │   │   ├── layout/           # AppShell (responsive sidebar + header)
    │   │   ├── ui/               # Reusable Button, Card, StatCard, Modal, Input, Select, Badge, Toast, EmptyState
    │   │   ├── charts/           # Recharts trend, donut, and bar charts
    │   │   └── reports/          # Shared daily/weekly/monthly reports + PDF/Excel export panel
    │   └── lib/                  # Typed API client, AuthContext, TypeScript types
    ├── package.json
    ├── tsconfig.json
    ├── next.config.ts
    └── .env.example
```

## Quick Start

### 1. Database (PostgreSQL)
Create a PostgreSQL database named `attendify`:
```sql
CREATE DATABASE attendify;
```
Update `backend/.env` with your PostgreSQL credentials if different from the defaults:
```env
DATABASE_URL=postgresql+psycopg://postgres:postgres@localhost:5432/attendify
```

### 2. Backend (FastAPI)
```powershell
cd backend
.\venv\Scripts\python.exe -m alembic upgrade head
.\venv\Scripts\python.exe -m app.db.seed
.\venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```
- API Base URL: `http://localhost:8000`
- Swagger UI Docs: `http://localhost:8000/docs`

### 3. Frontend (Next.js)
```powershell
cd frontend
npm run dev
```
- Web App URL: `http://localhost:3000`

## Seeded Demo Accounts
| Role    | Email                         | Password      |
| ------- | ----------------------------- | ------------- |
| Admin   | `admin@attendify.edu`         | `Admin@123`   |
| Faculty | `priya.sharma@attendify.edu`  | `Faculty@123` |
| Student | `aarav.patel@attendify.edu`   | `Student@123` |

## Key Features
- **Admin:** Full CRUD for departments, classes, subjects, faculty, and students; faculty-to-subject assignments; overall analytics dashboard.
- **Faculty:** View assigned subjects and student rosters; mark manual attendance (`Present`, `Absent`, `Late`) with duplicate prevention; generate expiring QR codes with live scan tracking; view/export reports.
- **Student:** View subject-wise attendance and overall percentage; scan QR codes (camera or manual session code); browse filterable attendance history; view profile and change password.
- **Reports:** Daily, weekly, monthly, and custom date range reports grouped by student or subject, exportable to **PDF** and **Excel (`.xlsx`)**.
