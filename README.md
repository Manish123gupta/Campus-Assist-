# CampusAssist — Parul University AI Student Helpdesk

## Project Description

**CampusAssist** is an AI-powered student helpdesk web application built for **Parul University**. It gives students and prospective applicants a responsive blue-and-white university dashboard where they can explore campus topics, ask follow-up questions with conversation memory, rate AI responses, revisit saved chat sessions, and view verified knowledge-base source references when `data/parul-university-faq.txt` is provided on the server.

---

## Implemented Features

- **Welcome Screen & Suggested Questions**: Displays the CampusAssist logo, welcome greeting (*"Hello! I am CampusAssist. How can I help you today?"*), and 6 suggested topic cards (**Admissions**, **Placements**, **Exams**, **Fees**, **Student Services**, and **University Information**).
- **Google Gemini AI Integration**: Connects to Gemini (`gemini-3.1-flash-lite`) via a secure server-side Next.js API route (`POST /api/chat`) using the official `@google/genai` SDK.
- **Conversation History & New Chat Button**: Sends recent turns to Gemini for multi-turn context, saves conversations locally in browser `localStorage`, and lets users switch between recent chats, delete chats, or start a **New Chat**.
- **Server-Side Knowledge Base & Source References**: Reads `data/parul-university-faq.txt` privately on the server (outside `public/`), retrieves matching sections, grounds Gemini strictly on verified entries, and renders **Verified Knowledge Base Sources** (with clickable official links when present).
- **Anti-Hallucination Guardrails**: Instructs the assistant never to invent fees, exam dates, timetables, attendance policies, or procedures, and returns an explicit fallback message when verified KB info is unavailable.
- **Thumbs Up / Thumbs Down Feedback**: Lets students rate AI replies (**Helpful** / **Needs work**) with instant confirmation and saves ratings in chat history.
- **About CampusAssist Modal**: Explains the application's purpose, privacy safeguards, and technology stack.
- **Loading & Friendly Error Handling**: Shows an animated typing indicator while Gemini responds, translates API/network failures into clear messages, and provides a **Try Again** button on failed messages.
- **Mobile & Desktop Responsive Design**: Adapts cleanly across mobile phones, tablets, and desktops with a slide-over navigation drawer.

---

## Technology Stack

- **Framework**: Next.js `16.5.0` (App Router, Turbopack)
- **UI Library**: React `19.3.1`
- **Language**: TypeScript `5.8`
- **Styling**: Tailwind CSS `4.2`
- **Icons**: Lucide React (`lucide-react` `^1.87.0`)
- **AI SDK & Model**: Official Google GenAI SDK (`@google/genai` `^3.7.0`) using `gemini-3.1-flash-lite`

---

## Installation & Setup Instructions

### 1. Prerequisites
Make sure **Node.js LTS** (tested on `v26.14.0`) and **npm** are installed:
```bash
node -v
```

### 2. Clone the Repository & Open the Folder
```bash
git clone <your-github-repo-url>
cd CampusAssist
```

### 3. Install Dependencies
```bash
npm install
```
> **Windows PowerShell tip:** If PowerShell blocks `npm.ps1`, run `npm.cmd install` and `npm.cmd run dev` instead (or use Command Prompt `cmd`).

---

## Configuring the Google Gemini API

1. Get an API key from **Google AI Studio**.
2. Copy `.env.example` to `.env.local` in the project root:
   - **Windows Command Prompt**:
     ```cmd
     copy .env.example .env.local
     ```
   - **macOS / Linux / PowerShell**:
     ```bash
     cp .env.example .env.local
     ```
3. Open `.env.local` and replace the placeholder with your real key:
   ```env
   GEMINI_API_KEY=your_gemini_api_key_here
   ```
4. **Security Rules**:
   - Never prefix the key with `NEXT_PUBLIC_` (that would expose it to browsers).
   - Never commit `.env.local` to Git (it is automatically excluded by `.gitignore`).
   - Only `src/app/api/chat/route.ts` reads `process.env.GEMINI_API_KEY` on the server.

### Optional: Add Your University Knowledge Base
Place your private FAQ file at `data/parul-university-faq.txt`. It is read strictly on the server by `src/lib/knowledgeBase.ts` and never served publicly.

### Start the App
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## Project Structure

```text
CampusAssist/
├── .env.example                     # Safe template showing required environment variables
├── .gitignore                       # Excludes node_modules, .next, .env.local, and secret keys
├── README.md                        # Setup, features, and testing documentation
├── PROJECT_REPORT.md                # Technical implementation & verification report
├── package.json                     # Dependencies and npm scripts
└── src/
    ├── types/
    │   └── chat.ts                  # TypeScript interfaces for messages, sources, and sessions
    ├── data/
    │   └── sampleResponses.ts       # Welcome greeting and 6 suggested topic definitions
    ├── lib/
    │   └── knowledgeBase.ts         # Server-only reader & retriever for data/parul-university-faq.txt
    ├── components/
    │   ├── AboutModal.tsx           # "About CampusAssist" information dialog
    │   ├── CampusAssistLogo.tsx     # Custom SVG CampusAssist emblem
    │   ├── ChatInput.tsx            # Message input bar, quick-topic pills, and Send button
    │   ├── ChatMessage.tsx          # User/AI bubbles, Source References, Feedback, and Retry button
    │   ├── Sidebar.tsx              # New Chat, Chat History list, Quick Topics, and About link
    │   ├── TopicIcon.tsx            # Topic icon mapper
    │   ├── TypingIndicator.tsx      # Loading indicator shown while waiting for Gemini
    │   └── WelcomeScreen.tsx        # Landing greeting and 6 suggested question cards
    └── app/
        ├── api/
        │   └── chat/
        │       └── route.ts         # Secure server-side POST /api/chat Gemini endpoint
        ├── globals.css              # Tailwind CSS configuration and animations
        ├── layout.tsx               # Root HTML layout and page metadata
        └── page.tsx                 # Main chat dashboard, session persistence, and state
```

---

## Testing Instructions

1. **Production Build & Type Check**:
   ```bash
   npm run build
   ```
2. **Code Quality (ESLint)**:
   ```bash
   npm run lint
   ```
3. **Manual Browser Walkthrough** (at `http://localhost:3000`):
   - Click a suggested question card (e.g., **Admissions** or **Placements**) and verify the typing indicator and Gemini reply appear.
   - Click **Helpful** (thumbs up) or **Needs work** (thumbs down) under an AI reply and confirm the rating highlights and saves.
   - Ask a follow-up question (e.g., *"Which topic did I just ask about?"*) to verify multi-turn conversation history.
   - Click **New Chat**, confirm the earlier conversation appears in **Chat History** in the sidebar, and click it to restore the chat.
   - Open **About CampusAssist** and close it with **Got it** or `Escape`.
   - Resize the browser window to mobile width (~390px) to verify responsive layout and drawer navigation.
4. **API Smoke Tests**:
   - Send an empty message to `POST /api/chat` and confirm HTTP `400` with `"Please enter a message before sending."`
   - Send a valid message and confirm HTTP `200` with `{ reply, sources, knowledgeBaseLoaded }`.
