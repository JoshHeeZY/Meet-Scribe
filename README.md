# 🎙️ MeetScribe

AI-powered meeting transcription & summarization tool. Captures audio from Microsoft Teams and Zoom meetings in your browser, transcribes everything in real-time, and summarizes it with one click.

## ✨ Features

- 🔴 **Real-time transcription** — captures tab audio and transcribes as people speak
- ⚡ **One-click summarization** — get key points, action items, and decisions
- 🔄 **Switchable AI providers** — use OpenAI (GPT + Whisper) or Groq (Llama + Whisper, free!)
- 📋 **Meeting history** — all transcripts and summaries saved locally
- 🎯 **Auto-detection** — detects when you're in a Teams or Zoom meeting
- 🔊 **Audio passthrough** — you still hear the meeting normally while recording

## 🏗️ Architecture

```
Chrome/Edge Extension → captures tab audio
        ↓ WebSocket
Node.js Backend → sends audio to Whisper API → returns transcript
        ↓
GPT/Llama API → returns structured summary
```

## 🚀 Quick Start

### 1. Set up the backend server

```bash
cd server
npm install
```

Copy `.env.example` to `.env` and add your API key:
```bash
cp .env.example .env
```

Edit `.env`:
```
AI_PROVIDER=openai
OPENAI_API_KEY=sk-your-key-here
```

Or for free Groq:
```
AI_PROVIDER=groq
GROQ_API_KEY=gsk_your-key-here
```

Start the server:
```bash
npm start
```

### 2. Install the browser extension

1. Open Chrome/Edge → navigate to `chrome://extensions`
2. Enable **Developer mode** (toggle in top right)
3. Click **Load unpacked**
4. Select the `extension/` folder from this project
5. Pin the MeetScribe extension in your toolbar

### 3. Use it!

1. Join a Microsoft Teams or Zoom meeting in your browser
2. Click the MeetScribe extension icon
3. Click **Start Recording** 🔴
4. The meeting audio is transcribed in real-time
5. Click **Summarize Meeting** ⚡ when done
6. Get a structured summary with key points and action items!

## ⚙️ Configuration

You can configure the AI provider directly in the extension popup:

1. Click the ⚙️ gear icon in the extension
2. Choose your **AI Provider** (OpenAI or Groq)
3. Enter your **API Key**
4. Set the **Backend URL** (default: `http://localhost:3000`)
5. Click **Save**

## 🔑 Getting API Keys

### OpenAI (Paid)
1. Go to [platform.openai.com](https://platform.openai.com)
2. Navigate to API Keys
3. Create a new key

### Groq (FREE!)
1. Go to [console.groq.com](https://console.groq.com)
2. Sign up (no credit card needed)
3. Go to API Keys → Create

## 📁 Project Structure

```
MeetScribe/
├── extension/           # Chrome/Edge extension
│   ├── manifest.json    # Extension config
│   ├── popup.html/css/js # Extension popup UI
│   ├── background.js    # Service worker
│   ├── offscreen.html/js # Audio capture
│   ├── content.js       # Meeting detection
│   └── icons/           # Extension icons
├── server/              # Node.js backend
│   ├── server.js        # Express + WebSocket server
│   ├── services/
│   │   ├── transcription.js  # Whisper API
│   │   ├── summarization.js  # GPT/Llama API
│   │   └── storage.js        # JSON file storage
│   ├── .env.example     # Environment template
│   └── package.json     # Dependencies
└── README.md
```

## 📝 License

MIT
