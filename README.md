# RedThread — AI-Powered Investigation & Timeline Reconstructor

RedThread is a full-stack investigation workspace built for researching complex cases—true crime, breaking news, historical mysteries, legal disputes, and investigative journalism. Instead of blending multiple articles into a single vague summary, RedThread extracts structured facts (`who`, `when`, `where`, `what`), cross-examines sources pairwise, and highlights exact contradictions with grounded citations.

## Key Features
- **Dashboard:** Manage saved and recent case dossiers, plus one-click **AI Dossier Auto-Fill** from just a case name.
- **Timeline (`/timeline`):** Chronological reconstruction showing victim/accused headers, dates, locations, event summaries, source badges, and conflicting timestamps.
- **Evidence Corkboard (`/corkboard`):** Interactive React Flow graph connecting people, locations, and events with:
  - **Filter modes:** `All Connections`, `Conflicts Only`, and `My Notes`.
  - **Focus mode:** Click any thread to dim unrelated cards and inspect the exact `Source A` vs. `Source B` proof card (`HIGH` / `MEDIUM` red/amber conflict cards or green `LOW / 0%` alignment cards).
  - **Per-user workspace isolation:** Drag nodes, add personal sticky notes, and draw `MY THEORY` threads saved locally in `localStorage` per case ID.
- **Case Search (`/search`):** 3-column article grid with category filters (`All`, `News`, `Articles`, `Journals`, `Blogs`) and multi-select handoff to the Contradiction Lab.
- **Contradiction Lab (`/contradictions`):** Pairwise comparison (`Source A vs. Source B`, `B vs. C`, `A vs. C`) in a 3-column row layout with calculated contradiction percentages (`conflicting_claims / total_shared_claims * 100`) and side-by-side quote inspection.

## Tech Stack
- **Backend:** Python, FastAPI, Uvicorn, `google-genai` (`gemini-3.5-flash-lite`), `python-dotenv`
- **Frontend:** React, TypeScript, Vite, React Router, Lucide React, `@xyflow/react`

## Local Setup

### 1. Backend
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt

Create a `backend/.env` file with your Gemini API key:
```env
GEMINI_API_KEY=your_api_key_here
```

Run the backend server:
```powershell
python -m uvicorn main:app --reload --port 8000
```

### 2. Frontend
```powershell
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` in your browser.
