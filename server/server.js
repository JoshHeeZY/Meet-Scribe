// ========================================
// MeetScribe — Backend Server
// Express HTTP + WebSocket for real-time
// audio transcription & summarization
// ========================================

require('dotenv').config();
const express = require('express');
const cors = require('cors');
const http = require('http');
const { WebSocketServer } = require('ws');
const { transcribeAudio } = require('./services/transcription');
const { summarizeTranscript } = require('./services/summarization');
const { saveMeeting, getMeetings, getMeeting, updateMeetingSummary } = require('./services/storage');

const app = express();
const server = http.createServer(app);
const PORT = process.env.PORT || 3000;

// ========================================
// Middleware
// ========================================

app.use(cors());
app.use(express.json({ limit: '50mb' }));

// Runtime settings (can be overridden by extension)
let runtimeSettings = {
  provider: process.env.AI_PROVIDER || 'openai',
  apiKey: process.env.OPENAI_API_KEY || process.env.GROQ_API_KEY || ''
};

// ========================================
// REST Endpoints
// ========================================

// Update settings from extension
app.post('/api/settings', (req, res) => {
  const { provider, apiKey } = req.body;
  if (provider) runtimeSettings.provider = provider;
  if (apiKey) runtimeSettings.apiKey = apiKey;
  console.log(`[Settings] Provider: ${runtimeSettings.provider}`);
  res.json({ success: true });
});

// Get current settings (no key exposed)
app.get('/api/settings', (req, res) => {
  res.json({
    provider: runtimeSettings.provider,
    hasApiKey: !!runtimeSettings.apiKey
  });
});

// Summarize transcript
app.post('/api/summarize', async (req, res) => {
  try {
    const { transcript, meetingId } = req.body;
    if (!transcript) {
      return res.status(400).json({ error: 'No transcript provided' });
    }

    if (!runtimeSettings.apiKey) {
      return res.status(400).json({ error: 'API key not configured. Open extension settings to add your key.' });
    }

    const summary = await summarizeTranscript(transcript, runtimeSettings);

    // Save summary if meeting ID provided
    if (meetingId) {
      await updateMeetingSummary(meetingId, summary);
    }

    res.json({ summary });
  } catch (err) {
    console.error('[Summarize Error]', err.message);
    res.status(500).json({ error: err.message });
  }
});

// Save a meeting
app.post('/api/meetings', async (req, res) => {
  try {
    const { transcript, duration, date } = req.body;
    const meeting = await saveMeeting({ transcript, duration, date });
    res.json(meeting);
  } catch (err) {
    console.error('[Save Meeting Error]', err.message);
    res.status(500).json({ error: err.message });
  }
});

// Get all meetings
app.get('/api/meetings', async (req, res) => {
  try {
    const meetings = await getMeetings();
    res.json(meetings);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get specific meeting
app.get('/api/meetings/:id', async (req, res) => {
  try {
    const meeting = await getMeeting(req.params.id);
    if (!meeting) {
      return res.status(404).json({ error: 'Meeting not found' });
    }
    res.json(meeting);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ========================================
// WebSocket — Real-time Audio Transcription
// ========================================

const wss = new WebSocketServer({ noServer: true });

server.on('upgrade', (req, socket, head) => {
  if (req.url === '/ws/transcribe') {
    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit('connection', ws, req);
    });
  } else {
    socket.destroy();
  }
});

wss.on('connection', (ws) => {
  console.log('[WS] Client connected');

  let audioChunks = [];
  let chunkCount = 0;

  ws.on('message', async (data) => {
    try {
      // data is an audio buffer (webm/opus chunk)
      if (data instanceof Buffer || data instanceof ArrayBuffer) {
        const buffer = Buffer.from(data);
        chunkCount++;
        console.log(`[WS] Received audio chunk #${chunkCount} (${buffer.length} bytes)`);

        if (!runtimeSettings.apiKey) {
          ws.send(JSON.stringify({
            type: 'error',
            message: 'API key not configured'
          }));
          return;
        }

        // Transcribe the audio chunk
        const text = await transcribeAudio(buffer, runtimeSettings);

        if (text && text.trim()) {
          ws.send(JSON.stringify({
            type: 'transcript',
            text: text.trim(),
            chunk: chunkCount
          }));
        }
      }
    } catch (err) {
      console.error('[WS] Transcription error:', err.message);
      ws.send(JSON.stringify({
        type: 'error',
        message: err.message
      }));
    }
  });

  ws.on('close', () => {
    console.log('[WS] Client disconnected');
  });

  ws.on('error', (err) => {
    console.error('[WS] Error:', err.message);
  });
});

// ========================================
// Start Server
// ========================================

server.listen(PORT, () => {
  console.log('');
  console.log('  ╔══════════════════════════════════════╗');
  console.log('  ║          MeetScribe Server           ║');
  console.log('  ╠══════════════════════════════════════╣');
  console.log(`  ║  HTTP:      http://localhost:${PORT}     ║`);
  console.log(`  ║  WebSocket: ws://localhost:${PORT}/ws    ║`);
  console.log(`  ║  Provider:  ${runtimeSettings.provider.padEnd(22)}  ║`);
  console.log(`  ║  API Key:   ${runtimeSettings.apiKey ? 'Configured ✓' : 'Not set ✗'.padEnd(22)}   ║`);
  console.log('  ╚══════════════════════════════════════╝');
  console.log('');
});
