# HSO Estimator Pro

Construction cost estimation (RAB) and scheduling SaaS built with React + Python AI Skills.

![Dashboard](https://raw.githubusercontent.com/your-username/hso-estimator-pro/main/docs/dashboard.png)

## Features

- **RAB Calculator** — HPP-transparent cost estimation with Material + Upah breakdown
- **CPM/PERT Scheduling** — Critical path analysis with auto-generated dependencies
- **Kurva S (BCWS)** — Cumulative budget curve with weekly/monthly granularity
- **QC Validator** — Automatic price validation against tolerance ranges
- **Excel Export** — Download RAB reports with audit log
- **Guest Mode** — Test without authentication

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 19 + TypeScript + Tailwind CSS + shadcn/ui + Recharts |
| Backend | Hono + tRPC 11.x + Drizzle ORM + MySQL |
| Auth | OAuth 2.0 (Kimi) / Guest Mode |
| AI Engine | 5 Python skills via subprocess |
| Database | MySQL (10 tables) |

## Quick Start

### Prerequisites
- Node.js 20+
- MySQL 8+
- Python 3.10+ (for RAB/Schedule engine)

### 1. Clone & Install

```bash
git clone https://github.com/your-username/hso-estimator-pro.git
cd hso-estimator-pro
npm install
```

### 2. Environment

Copy `.env.example` to `.env` and fill in your credentials:

```env
DATABASE_URL=mysql://user:password@host:port/database
VITE_APP_ID=your_kimi_app_id
VITE_KIMI_AUTH_URL=https://auth.kimi.com
GUEST_MODE=true
```

### 3. Database

```bash
npm run db:push
```

### 4. Run

```bash
npm run dev
```

Open http://localhost:3000

## Python Skills Integration

The backend integrates 5 AI skills via subprocess:

| Skill | Script | Purpose |
|-------|--------|---------|
| rab-calculator | `api/python/wrapper_rab.py` | HPP calculation with price lookup |
| pricelist | `scripts/price_db.py` | 3,249 construction material prices |
| ahsp-labor | `scripts/ahsp_labor.py` | Labor coefficients (PUPR 2026) |
| rab-qc-validator | `api/python/wrapper_qc.py` | Price validation |
| hso-scheduler | `api/python/wrapper_schedule.py` | CPM/PERT + Kurva S |

## Project Structure

```
app/
├── src/pages/           # 7 React pages
├── api/                 # Backend (tRPC routers + Python wrappers)
│   ├── routers/         # project, rab, schedule, export
│   └── python/          # Python subprocess wrappers
├── db/                  # Drizzle ORM schema + seed
└── .env                 # Environment variables
```

## License

MIT
