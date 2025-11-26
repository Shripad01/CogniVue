# CogniVue – AI-Powered Mock Interview Agent

![CogniVue Banner](public/interview.png)

## 1. Project Title & Description

**CogniVue** is an advanced AI-powered mock interview platform designed to help users practice and improve their interview skills. Built for the **Eightfold.ai Recruitment AI Agent Building Assignment**, this project leverages cutting-edge AI to simulate realistic, voice-based technical and behavioral interviews.

**Why it exists:**
Traditional interview preparation often lacks the pressure and dynamic nature of a real interview. CogniVue bridges this gap by providing an "always-available" interviewer that listens, speaks, and adapts to the candidate's responses in real-time.

**Value for Users:**
- **Realistic Practice:** Experience the flow of a real interview with voice interaction.
- **Instant Feedback:** Receive detailed, objective scoring on communication, technical accuracy, and cultural fit.
- **Personalized Growth:** Identify specific strengths and areas for improvement to land your dream job.

---

## 2. Table of Contents

- [1. Project Title & Description](#1-project-title--description)
- [2. Table of Contents](#2-table-of-contents)
- [3. Project Overview](#3-project-overview)
- [4. Key Features](#4-key-features)
- [5. Full Architecture Overview](#5-full-architecture-overview)
- [6. Agentic Behaviour & Design Decisions](#6-agentic-behaviour--design-decisions)
- [7. Handling Multiple User Personas](#7-handling-multiple-user-personas)
- [8. Setup Instructions](#8-setup-instructions)
- [9. How to Use the Application](#9-how-to-use-the-application)
- [10. Demo Video Instructions](#10-demo-video-instructions)
- [11. Evaluation Criteria Mapping](#11-evaluation-criteria-mapping)
- [12. Future Improvements](#12-future-improvements)
- [13. Folder Structure](#13-folder-structure)
- [14. Tech Stack Summary](#14-tech-stack-summary)
- [15. Credits](#15-credits)

---

## 3. Project Overview

CogniVue is a comprehensive platform that simulates the entire interview lifecycle.
1.  **Simulation:** It conducts realistic interview sessions where the AI speaks questions and the user responds via voice.
2.  **Analysis:** It transcribes and analyzes every response using advanced LLMs.
3.  **Feedback:** It delivers a structured scorecard with actionable insights.
4.  **Flexibility:** It supports multiple roles (Frontend, Backend, etc.), personas, and dynamic question flows that adapt based on the user's answers.

---

## 4. Key Features

### 🎙️ AI Voice Interviewer
- **ElevenLabs Integration:** Utilizes high-quality Text-to-Speech (TTS) for a natural, human-like interviewer voice and Speech-to-Text (STT) for accurate transcription of user answers.
- **Realistic Flow:** The conversation feels natural, with the AI waiting for responses and replying instantly.
- **Context-Aware:** Powered by **Google Gemini**, the AI remembers previous context and generates relevant follow-up questions.

### ⚙️ Customizable Interviews
- **Job Roles:** Choose from various tracks like Frontend Developer, Backend Engineer, Full Stack, etc.
- **Experience Levels:** Tailor the difficulty for Junior, Intermediate, or Senior levels.
- **Tech Stack:** Select specific technologies (e.g., React, Node.js, Python) to be tested on.
- **Formats:** Focus on Technical skills, Behavioral questions, or a Mixed approach.

### 📊 Feedback System
- **Detailed Scoring:** Users are rated on categories such as Communication Skills, Technical Knowledge, Problem Solving, and Cultural Fit.
- **Strengths & Weaknesses:** The AI identifies specific areas where the candidate excelled or struggled.
- **Scorecard UX:** A clean, visual dashboard presents the feedback clearly.

### 👤 User Dashboard
- **Interview History:** Access past interview transcripts and scores.
- **Score Trends:** Monitor improvement over time.
- **Recent Activity:** Quickly resume or review recent sessions.
- **Library:** Browse available interview templates.

---

## 5. Full Architecture Overview

```mermaid
graph TD
    User[User] -->|Voice Input| Client[Next.js Frontend]
    Client -->|Audio Blob| API[Next.js API Routes]
    
    subgraph "AI Services Layer"
        API -->|Audio| ElevenSTT[ElevenLabs STT]
        ElevenSTT -->|Transcript| Gemini[Google Gemini 2.0 Flash]
        Gemini -->|Response Text| ElevenTTS[ElevenLabs TTS]
        ElevenTTS -->|Audio| API
    end
    
    subgraph "Data Layer"
        API -->|Store Interview/Feedback| Firestore[Firebase Firestore]
        Firestore -->|Retrieve History| Client
    end
    
    API -->|"Response (Audio + Text)"| Client
    Client -->|Play Audio| User
```

### Components
*   **Frontend:** Built with **Next.js 15 (App Router)** and **React 19**, styled with **Tailwind CSS** and **Shadcn UI** for a premium, responsive feel.
*   **Backend:** Next.js API Routes handle the orchestration between the frontend, AI services, and database.
*   **Database:** **Firebase Firestore** stores User profiles, Interview sessions, Transcripts, and Feedback reports.
*   **AI Engine:**
    *   **Google Gemini 2.0 Flash:** Acts as the "brain," generating questions, evaluating answers, and managing conversation flow.
    *   **ElevenLabs:** Provides the "voice" (Scribe v1 for STT, Turbo v2.5 for TTS).

### Flow Explanation
1.  **Start:** User initiates an interview.
2.  **Input:** User speaks their answer. The audio is recorded by the browser.
3.  **Processing:** The audio is sent to the `/api/interview/process-turn` endpoint.
4.  **Transcription:** ElevenLabs converts speech to text.
5.  **Cognition:** Gemini analyzes the text, context, and current question to generate a relevant response or follow-up.
6.  **Synthesis:** ElevenLabs converts Gemini's text response back to audio.
7.  **Output:** The frontend plays the audio and updates the chat transcript.
8.  **Evaluation:** At the end, Gemini analyzes the full transcript to generate a feedback report stored in Firestore.

---

## 6. Agentic Behaviour & Design Decisions

### Context-Awareness
The agent doesn't just read from a list. It maintains a `context` window of the conversation. If a user gives a partial answer, the agent detects this via Gemini and asks a clarifying follow-up instead of moving to the next topic.

### Design Decisions
*   **Voice-First:** We chose voice over text to mimic the pressure of real interviews where you cannot "backspace" your spoken words.
*   **Gemini 2.0 Flash:** Selected for its extreme speed and low latency, which is critical for maintaining a natural conversational cadence.
*   **Next.js App Router:** Chosen for its robust API capabilities and Server-Side Rendering (SSR), allowing us to build a full-stack application in a single repo.
*   **State Management:** We use React's `useState` and `useRef` for handling audio streams and conversation history locally, while persisting critical state to Firebase.

### Error Handling
*   **Fallback:** If STT fails, the UI notifies the user to try again.
*   **Silence Detection:** The agent waits for a clear response before processing.

---

## 7. Handling Multiple User Personas

The agent is prompted to handle various user behaviors:

*   **🤔 The Confused User:**
    *   *User:* "I don't understand the question."
    *   *Agent:* "No problem. Let me rephrase that. Can you explain how you would handle state management in a large application?"
*   **⚡ The Efficient User:**
    *   *User:* "I'd use Redux for global state and local state for UI components."
    *   *Agent:* "Concise and correct. Moving on, how do you handle side effects in Redux?"
*   **🗣️ The Chatty User:**
    *   *User:* [Goes on a long tangent about their weekend]
    *   *Agent:* "That sounds interesting, but let's focus back on the technical question. How would you optimize a React component?"
*   **🚫 The Edge Case:**
    *   *User:* [Gibberish or silence]
    *   *Agent:* "I didn't quite catch that. Could you please repeat your answer?"

---

## 8. Setup Instructions

### Prerequisites
*   Node.js v18+
*   npm or yarn
*   Firebase Project (Firestore & Auth enabled)
*   ElevenLabs Account (API Key)
*   Google Cloud Project (Gemini API Key)
*   Stripe Account (Optional, for payments)

### Installation

1.  **Clone the repository:**
    ```bash
    git clone https://github.com/yourusername/cognivue.git
    cd cognivue
    ```

2.  **Install dependencies:**
    ```bash
    npm install
    ```

3.  **Environment Variables:**
    Create a `.env` file in the root directory and add the following keys:

    ```env
    # AI Services
    GOOGLE_GENERATIVE_AI_API_KEY=your_gemini_key
    ELEVENLABS_API_KEY=your_elevenlabs_key

    # Firebase Admin (Server-side)
    FIREBASE_PROJECT_ID=your_project_id
    FIREBASE_CLIENT_EMAIL=your_client_email
    FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n..."

    # Firebase Client (Client-side)
    NEXT_PUBLIC_FIREBASE_API_KEY=your_api_key
    NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
    NEXT_PUBLIC_FIREBASE_PROJECT_ID=your_project_id
    NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=your_project.appspot.com
    NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
    NEXT_PUBLIC_FIREBASE_APP_ID=your_app_id
    NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID=your_measurement_id

    # Stripe (Optional)
    NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_...
    NEXT_PUBLIC_STRIPE_BASIC_PRICE_ID=price_...
    NEXT_PUBLIC_STRIPE_PRO_PRICE_ID=price_...
    NEXT_PUBLIC_STRIPE_ENTERPRISE_PRICE_ID=price_...
    ```

4.  **Run the development server:**
    ```bash
    npm run dev
    ```

5.  Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## 9. How to Use the Application

1.  **Sign In:** Log in using your credentials (or guest access if enabled).
2.  **Create Interview:** Click the "+" button or "Create Interview".
3.  **Configure:** Select your target Role (e.g., Frontend), Tech Stack, and Experience Level.
4.  **Start:** Enter the interview room. Click "Start Interview".
5.  **Speak:** Listen to the AI's question, then click "Record Answer" to speak. Click "Stop & Send" when done.
6.  **Review:** After the session, view your comprehensive scorecard and feedback on the dashboard.

*(Add screenshots of the Dashboard and Interview Room here)*

---

## 10. Demo Video Instructions

To record a great demo:
1.  **Setup:** Ensure your microphone is clear and system audio is recorded (so the AI voice is heard).
2.  **Scenario:** Start a "Frontend Developer" interview.
3.  **Action:** Answer the first question correctly. Answer the second question vaguely to trigger a follow-up.
4.  **Conclusion:** End the interview and show the feedback generation process.
5.  **Highlight:** Point out the latency speed and the quality of the voice.

---

## 11. Evaluation Criteria Mapping

| Criteria | Implementation in CogniVue |
| :--- | :--- |
| **Conversational Quality** | Uses ElevenLabs for near-human voice and Gemini for natural language understanding. |
| **Agentic Behaviour** | The agent decides whether to accept an answer, ask for clarification, or move on based on context. |
| **Technical Implementation** | Full-stack Next.js app with real-time audio processing and serverless API architecture. |
| **Intelligence** | Adapts questions dynamically; doesn't just read a static script. |

---

## 12. Future Improvements

*   **🌍 Multi-language Support:** Conduct interviews in Spanish, French, etc.
*   **📹 Video Analysis:** Analyze facial expressions and body language.
*   **📱 Mobile App:** Native React Native application for on-the-go practice.
*   **📈 Advanced Analytics:** detailed charts showing progress over months.

---

## 13. Folder Structure

```
cognivue/
├── app/                    # Next.js App Router pages & API
│   ├── (root)/             # Main UI pages (Dashboard, Interview)
│   └── api/                # Backend API routes (Gemini, ElevenLabs)
├── components/             # Reusable React components
│   └── ui/                 # Shadcn UI components
├── constants/              # Static data & configurations
├── firebase/               # Firebase config (Admin & Client)
├── lib/                    # Utility functions & actions
├── public/                 # Static assets
└── types/                  # TypeScript interfaces
```

---

## 14. Tech Stack Summary

*   **Framework:** Next.js 15
*   **Language:** TypeScript
*   **Styling:** Tailwind CSS, Shadcn UI
*   **AI Models:** Google Gemini 2.0 Flash
*   **Voice AI:** ElevenLabs (Scribe & Turbo v2.5)
*   **Database:** Firebase Firestore
*   **Auth:** Firebase Auth

---

## 15. Credits

*   **Google Gemini** for the intelligence engine.
*   **ElevenLabs** for the voice capabilities.
*   **Eightfold.ai** for the inspiration and challenge.