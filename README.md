# Smart Lecture Assistant 🎓
### AI-Powered Lecture Transcription, Note Generation and Exam Preparation System

[![FastAPI](https://img.shields.io/badge/Backend-FastAPI-009688.svg?style=flat-square&logo=fastapi)](https://fastapi.tiangolo.com)
[![React](https://img.shields.io/badge/Frontend-React%2019%20%7C%20TypeScript-61DAFB.svg?style=flat-square&logo=react)](https://react.dev)
[![Tailwind CSS](https://img.shields.io/badge/Styling-Tailwind%20CSS%20v4-38B2AC.svg?style=flat-square&logo=tailwind-css)](https://tailwindcss.com)
[![SQLAlchemy](https://img.shields.io/badge/ORM-SQLAlchemy%202.0-D71F00.svg?style=flat-square&logo=sqlalchemy)](https://www.sqlalchemy.org)
[![Python](https://img.shields.io/badge/Python-3.11%20%7C%203.12%20%7C%203.14-3776AB.svg?style=flat-square&logo=python)](https://www.python.org)

**Smart Lecture Assistant** is a professional, production-ready educational web application built to solve a genuine, universal problem faced by university students: **the critical knowledge gap between concise lecture slides and extensive verbal spoken explanations.**

University lecturers typically use PowerPoint slides with only brief bullet points. The essential definitions, real-world examples, edge-case clarifications, and exam tips are given verbally. Re-listening to 2-3 hour recordings after lectures is time-consuming and inefficient.

Smart Lecture Assistant bridges this gap by transcribing audio recordings, extracting text from uploaded slides, and synthesizing both into structured, high-yield study materials, interactive exam practice questions, and a grounded AI chatbot.

---

## 🎨 UI/UX Design & Brand System

Built strictly according to university SaaS design principles:
- **Primary Navy (`#172B4D`):** Headings, active structural elements, sidebar, typography
- **Secondary Teal (`#20B8A6`):** Primary actions, active highlights, key badges, status chips
- **Background (`#F7F9FC`):** Soft, clean, readable workspace background
- **Card Surface (`#FFFFFF`):** High-contrast cards with subtle shadows and border framing (`#E2E8F0`)
- **Semantic Feedback:** Success (`#16A34A`), Warning (`#F59E0B`), Error (`#DC2626`)
- **Typography:** Modern clean sans-serif (Inter) with strict visual hierarchy and responsive mobile drawer navigation.

---

## 🌟 Core Features & Modules

### 1. User Authentication & Multi-Tenant Data Isolation
- Secure JWT Bearer token authentication (`passlib` + `bcrypt`).
- Student registration with university and degree major tracking.
- Strict user-scoped database isolation: students can only access their own recordings, transcripts, notes, and chat histories.

### 2. Audio Processing & Speech-to-Text Transcription
- Validates formats: MP3, WAV, M4A, AAC, WebM, FLAC (up to 500MB).
- Background processing pipeline with live 6-stage status tracker:
  `uploaded` ➔ `preparing_audio` ➔ `transcribing` ➔ `creating_transcript` ➔ `generating_study_materials` ➔ `completed`.
- Full transcripts partitioned into paragraph segments with precise start and end timestamps.
- **Clickable Timestamp Player:** Clicking any timestamp chip (`[04:15]`) immediately seeks the built-in HTML5 audio player to that exact second.
- **Transcript Mistake Correction:** Students can edit any segment text directly inline and persist corrections to the database.

### 3. Slide Content vs Spoken Explanation Integration (Core Differentiating Feature)
- Extracts text page-by-page from uploaded PDF lecture slides using `pypdf`.
- Correlates each slide with matching verbal speech segments from the audio recording.
- Side-by-side comparative 3-column analysis:
  1. **Slide Content:** Exact bullet points taken from the slides.
  2. **Lecturer's Explanation:** Spoken explanations, real-world examples, and exam warnings spoken in class.
  3. **Combined Study Notes:** Unified revision notes combining both sources.
- Highlights verbal additions with a distinct visual badge whenever the lecturer explained concepts not written on the slides.

### 4. AI Study Notes Generation
Supports 5 distinct educational note formats:
1. **Quick Summary:** Executive overview with 5 bullet takeaways.
2. **Short Notes:** Rapid-review notes for pre-class or lab preparation.
3. **Detailed Notes:** In-depth academic notes with formal definitions, mechanisms, and examples.
4. **Topic-Wise Notes:** Structured modular breakdown analyzing topics sequentially.
5. **Revision Notes:** Exam preparation guide with formulas, common pitfalls, and review checklists.
- Full markdown editing and one-click **PDF document export** generated with ReportLab.

### 5. Exam Preparation & Practice Assessment
- Generates Multiple Choice Questions (MCQs), Short-Answer, Long-Answer, and True/False questions with customized difficulty (Easy, Medium, Hard).
- **Interactive Quiz Testing:** Students choose an answer, submit, receive instant score validation, and view comprehensive answer explanations.
- One-click PDF practice test export with solutions.

### 6. Lecture-Specific AI Study Assistant (RAG Chatbot)
- Grounded Retrieval-Augmented Generation (RAG) assistant using only the selected lecture recording transcript and slides as knowledge sources.
- Does not hallucinate generic answers; clearly informs students if a query is not covered in the lecture materials.
- Attaches source citations with clickable timestamps (`[Transcript @ 01:25]`, `[Slide 2]`).

### 7. Global Search & Analytics Dashboard
- Search by lecture title, subject, spoken transcript text, or note contents.
- Real database statistics (Total Lectures, Processed Lectures, Study Notes, Generated Questions, Study Hours).
- Real user activity audit trail.

---

## 🏗️ Technology Architecture

```
SMART_LECTURE_ASSISTANT/
├── backend/
│   ├── app/
│   │   ├── api/                 # REST API endpoints (auth, lectures, transcripts, notes, questions, chat, search, stats)
│   │   ├── core/                # JWT security, password hashing, dependency injection
│   │   ├── models/              # SQLAlchemy relational models (User, Lecture, Transcript, Note, Question, Chat)
│   │   ├── schemas/             # Pydantic request/response validation schemas
│   │   ├── services/            # Audio processor, Whisper transcription, PDF parser, RAG chat, Note generator, ReportLab exporter
│   │   ├── config.py            # Pydantic BaseSettings configuration
│   │   ├── database.py          # Database engine & session maker (PostgreSQL & SQLite)
│   │   └── main.py              # FastAPI application & CORS configuration
│   ├── seed.py                  # Database seeder with sample lecture, audio, transcript & notes
│   ├── test_api.py              # 11-step automated verification test suite
│   ├── requirements.txt         # Python dependencies
│   └── run.py                   # Uvicorn server launcher
├── frontend/
│   ├── src/
│   │   ├── components/          # Reusable UI cards, audio player, slide viewer, transcript viewer, note editor
│   │   ├── context/             # AuthContext (token persistence & profile state)
│   │   ├── pages/               # Dashboard, LecturesList, LectureDetail, Upload, NotesHub, QuestionsHub, AssistantHub, Search
│   │   ├── services/            # Type-safe API client
│   │   ├── types/               # TypeScript data definitions
│   │   ├── App.tsx              # React Router v7 routes & authentication guards
│   │   └── index.css            # Tailwind CSS v4 styling & color tokens
│   ├── package.json
│   ├── vite.config.ts           # Vite + Tailwind plugin + API reverse proxy
│   └── vercel.json              # Vercel SPA deployment configuration
└── README.md
```

---

## 🚀 Quickstart & Local Installation Guide

### Prerequisites
- Python 3.10+ (tested on Python 3.11, 3.12, and 3.14)
- Node.js 18+ and npm

---

### Step 1: Backend Setup

1. Open your terminal in the backend directory:
   ```bash
   cd backend
   ```

2. (Optional) Create and activate a Python virtual environment:
   ```bash
   # Windows PowerShell:
   python -m venv venv
   .\venv\Scripts\Activate.ps1

   # macOS / Linux:
   python3 -m venv venv
   source venv/bin/activate
   ```

3. Install backend dependencies:
   ```bash
   pip install -r requirements.txt
   ```

4. Create environment configuration:
   Copy `.env.example` to `.env`:
   ```bash
   copy .env.example .env    # Windows
   cp .env.example .env      # macOS/Linux
   ```
   > **Note on AI Keys:** By default, `OPENAI_API_KEY=""` runs the built-in intelligent domain academic engine, enabling **100% zero-cost local testing** with realistic transcription, slide correlation, and note generation. To connect to live OpenAI Whisper & GPT models, simply enter your `OPENAI_API_KEY="sk-..."` in `backend/.env`.

5. Seed the database with sample data:
   ```bash
   python seed.py
   ```
   *Creates a demo student account (`student@university.edu` / `student123`) and a sample lecture on "Distributed Consensus & Raft Protocol" with audio, slides, transcripts, notes, and quiz questions.*

6. Start the FastAPI backend server:
   ```bash
   python run.py
   ```
   The backend API will start at: `http://127.0.0.1:8000`  
   Interactive Swagger documentation: `http://127.0.0.1:8000/docs`

---

### Step 2: Frontend Setup

1. Open a new terminal in the `frontend` directory:
   ```bash
   cd frontend
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Start the Vite development server:
   ```bash
   npm run dev
   ```
   The application will be accessible at: `http://localhost:5173`

4. Log in using the seeded test account:
   - **Email:** `student@university.edu`
   - **Password:** `student123`  
   *(Or click the "Auto-fill" demo button on the login screen).*

---

### Step 3: Run Automated Test Suite

A complete in-process test suite verifies all 11 backend subsystems:
```bash
python backend/test_api.py
```
**Expected Output:**
```
--- 1. Testing Root & Health ---
[PASS] Root endpoint: healthy
--- 2. Testing Authentication ---
[PASS] Logged in as: Alex Morgan (student@university.edu)
--- 3. Testing Dashboard Statistics ---
[PASS] Real Database Stats verified
--- 4. Testing Lecture Management ---
[PASS] Retrieved lecture: Distributed Consensus & Raft Protocol
--- 5. Testing Transcript & Clickable Timestamps ---
[PASS] Transcript word count across 6 segments verified
--- 6. Testing Transcript Segment Editing ---
[PASS] Successfully edited transcript segment
--- 7. Testing Slide Content vs Spoken Explanation Integration ---
[PASS] Compared 4 slides with spoken audio (verbal additions detected)
--- 8. Testing Study Notes Generation & PDF Export ---
[PASS] Exported formatted PDF: 4548 bytes
--- 9. Testing Questions Generation & Interactive Quiz ---
[PASS] Quiz attempt evaluated
--- 10. Testing AI Study Assistant (RAG Chatbot with Citations) ---
[PASS] AI Assistant Response with source citations verified
--- 11. Testing Global Search ---
[PASS] Search returned matches for 'consensus'
========================================================
ALL 11 BACKEND PIPELINE TESTS PASSED WITH 100% SUCCESS!
========================================================
```

---

## 📡 REST API Reference

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/auth/register` | Register new university student |
| `POST` | `/api/auth/login-json` | Authenticate and obtain JWT Bearer token |
| `GET` | `/api/auth/me` | Get current logged-in user profile |
| `PUT` | `/api/auth/profile` | Update profile (name, university, major) |
| `PUT` | `/api/auth/password` | Change account password |
| `POST` | `/api/lectures` | Upload audio recording & slides PDF to initiate processing |
| `GET` | `/api/lectures` | List lectures with search, subject & status filters |
| `GET` | `/api/lectures/{id}` | Get full lecture details and progress status |
| `GET` | `/api/lectures/{id}/status`| Fast status polling endpoint |
| `POST` | `/api/lectures/{id}/retry` | Safely retry failed processing pipeline |
| `DELETE`| `/api/lectures/{id}` | Delete lecture and associated files |
| `GET` | `/api/transcripts/lecture/{id}` | Get full transcript with ordered timestamped segments |
| `PUT` | `/api/transcripts/segment/{id}` | Edit transcript mistakes and save changes |
| `GET` | `/api/transcripts/lecture/{id}/download` | Download full transcript as text file |
| `GET` | `/api/comparison/lecture/{id}` | **Slide vs Spoken Explanation 3-column comparative integration** |
| `POST` | `/api/notes/generate/{id}` | Generate AI study notes (Summary, Short, Detailed, Topic, Revision) |
| `GET` | `/api/notes/lecture/{id}` | Get all notes for a specific lecture |
| `GET` | `/api/notes/all` | Get all notes across all user lectures (Study Materials Hub) |
| `GET` | `/api/notes/{id}/export/pdf` | Download formatted PDF study notes |
| `POST` | `/api/questions/generate/{id}`| Generate MCQs, Short-Answer, Long-Answer, or True/False |
| `POST` | `/api/questions/attempt` | Submit student answer and receive instant evaluation |
| `GET` | `/api/questions/lecture/{id}/export/pdf` | Download practice test PDF with solutions |
| `POST` | `/api/chat/lecture/{id}` | Ask lecture AI Study Assistant (grounded RAG with citations) |
| `GET` | `/api/chat/lecture/{id}/history`| Retrieve chat history for lecture |
| `GET` | `/api/search?q={query}` | Global search across titles, spoken transcripts & notes |
| `GET` | `/api/stats/dashboard` | Real database counts for dashboard statistics cards |

---

## ☁️ Deployment Guide

### Frontend Deployment (Vercel)
1. Fork or push the repository to GitHub.
2. Connect your GitHub repository to [Vercel](https://vercel.com).
3. Set the **Root Directory** to `frontend`.
4. Build settings:
   - Framework Preset: `Vite`
   - Build Command: `npm run build`
   - Output Directory: `dist`
5. Environment Variable:
   - `VITE_API_URL`: URL of your deployed backend (e.g. `https://smart-lecture-backend.onrender.com`).
6. Deploy! The included `frontend/vercel.json` automatically handles single-page application routing.

### Backend Deployment (Railway / Render / Fly.io / AWS)
1. Set the Root Directory to `backend` or use the included `backend/run.py`.
2. Set Environment Variables:
   - `DATABASE_URL`: Your managed PostgreSQL connection string (e.g., Supabase, Neon, or Railway PostgreSQL):
     `postgresql://user:password@host:5432/dbname`
   - `SECRET_KEY`: A secure random secret string.
   - `OPENAI_API_KEY`: Your OpenAI API key (for live Whisper and GPT-4o-mini).
   - `PORT`: `8000` (or provided dynamically by the cloud host).
3. Start Command:
   ```bash
   python -m uvicorn app.main:app --host 0.0.0.0 --port $PORT
   ```

---

## 🏆 Academic Project Verification Summary

- [x] **Real User Authentication:** Registration, login, profile, password hashing, and user-scoped data access.
- [x] **Full-Stack Implementation:** React 19 + TypeScript frontend with a FastAPI Python backend and SQLAlchemy relational database.
- [x] **Audio Speech-to-Text Pipeline:** Validates audio, calculates duration, generates paragraph segments with preserved timestamps.
- [x] **Interactive Audio Player:** Full playback controls, speed selector, and clickable transcript timestamp seeking.
- [x] **Transcript Editing:** Students can edit speech recognition mistakes and save updates to the database.
- [x] **Lecture Slides & Spoken Explanation Integration:** Extracts PDF text and compares slide content vs spoken lecturer explanations side-by-side, explicitly highlighting verbal additions.
- [x] **AI Study Notes Generation:** 5 distinct study note types with markdown editing and ReportLab PDF document export.
- [x] **Practice Questions & Assessment:** MCQs, Short-Answer, Long-Answer, True/False with interactive self-assessment scoring.
- [x] **Lecture-Grounded RAG Chatbot:** Lecture AI Study Assistant that only answers from the recording and slides, citing exact timestamps and slide references.
- [x] **Global Search:** Finds spoken explanations with exact timestamp locations across recordings.
- [x] **Responsive SaaS Interface:** Follows the specified Navy/Teal palette, responsive desktop sidebar, and mobile drawer.
- [x] **Zero-Cost Local Testing:** Works immediately out of the box with SQLite and the built-in domain academic engine, or connects directly to live OpenAI / Groq keys.
