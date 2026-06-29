# Community Hero AI

A production-grade, AI-powered civic operations platform designed to facilitate collaborative community issue reporting, verification, and resolution.

## Project Structure

This project is organized as a monorepo:

```
community-hero-ai/
├── frontend/             # Next.js 15 Web Application
├── backend/              # FastAPI Python Web Service
├── docs/                 # Project documentation and architectural guides
├── docker-compose.yml    # Orchestrated local multi-container development environment
├── .env.example          # Environment variables template
└── README.md             # This guide
```

## Prerequisites

- **Node.js**: v18.17.0 or higher (v20+ recommended)
- **Python**: v3.12 or higher
- **Docker**: Desktop or Daemon with Docker Compose support

## Local Development Setup

### 1. Environment Setup

Copy `.env.example` to `.env` in the root:
```bash
cp .env.example .env
```

### 2. Frontend Setup

Navigate to the `frontend/` directory, install dependencies, and start the development server:

```bash
cd frontend
npm install
npm run dev
```

The frontend will start on [http://localhost:3000](http://localhost:3000).

### 3. Backend Setup

Navigate to the `backend/` directory, create a virtual environment, install dependencies, and run the FastAPI server:

#### Windows (PowerShell)
```powershell
cd backend
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

#### macOS/Linux
```bash
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

The backend API will start on [http://localhost:8000](http://localhost:8000).
- Health check: [http://localhost:8000/health](http://localhost:8000/health)
- Swagger documentation: [http://localhost:8000/docs](http://localhost:8000/docs)

---

## Docker Compose Setup

To run both services orchestrating via Docker:

```bash
docker compose up --build
```

- Frontend: [http://localhost:3000](http://localhost:3000)
- Backend: [http://localhost:8000](http://localhost:8000)
- Backend Health: [http://localhost:8000/health](http://localhost:8000/health)
