documentation:
https://docs.google.com/document/d/14NPFXaFjlWEnCEdNiAajioZhPm7Lm2BNi0GHu0h72YY/edit?usp=sharing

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

---

## ☁️ Google Cloud Deployment Instructions

This monorepo is fully optimized for deployment to **Google Cloud Platform (GCP)** using **Google Cloud Run** for serverless container execution.

### Prerequisites & Setup
1. **Google Cloud SDK**: Install the `gcloud` CLI and authenticate:
   ```bash
   gcloud auth login
   gcloud auth configure-docker
   ```
2. **Project ID Setup**: Set your active GCP Project ID:
   ```bash
   gcloud config set project YOUR_GCP_PROJECT_ID
   ```
3. **Enable APIs**: Enable Cloud Run, Artifact Registry, and Build APIs:
   ```bash
   gcloud services enable run.googleapis.com artifactregistry.googleapis.com cloudbuild.googleapis.com
   ```
4. **Artifact Registry**: Create a Docker repository named `community-hero`:
   ```bash
   gcloud artifacts repositories create community-hero \
     --repository-format=docker \
     --location=us-central1 \
     --description="Community Hero AI Docker Repository"
   ```

---

### 1. Backend Deployment (FastAPI on Cloud Run)

Build, push, and deploy the FastAPI backend service to Cloud Run.

```bash
# 1. Build and tag the backend container image
docker build -t us-central1-docker.pkg.dev/YOUR_GCP_PROJECT_ID/community-hero/backend:latest ./backend

# 2. Push image to Artifact Registry
docker push us-central1-docker.pkg.dev/YOUR_GCP_PROJECT_ID/community-hero/backend:latest

# 3. Deploy to Cloud Run
gcloud run deploy community-hero-backend \
  --image us-central1-docker.pkg.dev/YOUR_GCP_PROJECT_ID/community-hero/backend:latest \
  --platform managed \
  --region us-central1 \
  --allow-unauthenticated \
  --set-env-vars="ENV=production,ALLOWED_ORIGINS=https://YOUR_FRONTEND_DOMAIN" \
  --set-secrets="GEMINI_API_KEY=GEMINI_API_KEY:latest"
```
*Note down the generated **Service URL** (e.g. `https://community-hero-backend-xxx.run.app`), as this will be required for the frontend setup.*

---

### 2. Frontend Deployment (Next.js on Cloud Run / Firebase Hosting)

For dynamic Next.js applications, deploying to Cloud Run is the recommended serverless approach.

```bash
# 1. Build and tag the frontend container image
docker build \
  --build-arg NEXT_PUBLIC_API_URL=https://YOUR_BACKEND_CLOUD_RUN_URL \
  -t us-central1-docker.pkg.dev/YOUR_GCP_PROJECT_ID/community-hero/frontend:latest ./frontend

# 2. Push image to Artifact Registry
docker push us-central1-docker.pkg.dev/YOUR_GCP_PROJECT_ID/community-hero/frontend:latest

# 3. Deploy to Cloud Run
gcloud run deploy community-hero-frontend \
  --image us-central1-docker.pkg.dev/YOUR_GCP_PROJECT_ID/community-hero/frontend:latest \
  --platform managed \
  --region us-central1 \
  --allow-unauthenticated \
  --port 3000
```

---

### 3. Production Environment Secret Configuration
Use Google Cloud **Secret Manager** to securely map secrets like `GEMINI_API_KEY` and Firebase credentials to your backend environment rather than exposing them in source control.

