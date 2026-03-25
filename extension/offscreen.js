// ========================================
// MeetScribe — Offscreen Document
// Handles audio capture, recording, and
// streaming to backend via WebSocket
// ========================================

let mediaStream = null;
let mediaRecorder = null;
let audioContext = null;
let ws = null;
let backendUrl = 'http://localhost:3000';

// ========================================
// Message Handler
// ========================================

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.target !== 'offscreen') return;

  switch (msg.type) {
    case 'START_CAPTURE':
      startCapture(msg.streamId, msg.backendUrl);
      sendResponse({ ok: true });
      return false;

    case 'STOP_CAPTURE':
      stopCapture();
      sendResponse({ ok: true });
      return false;
  }
});

// ========================================
// Start Capture
// ========================================

async function startCapture(streamId, serverUrl) {
  backendUrl = serverUrl || 'http://localhost:3000';

  try {
    // 1. Get the media stream from the tab
    mediaStream = await navigator.mediaDevices.getUserMedia({
      audio: {
        mandatory: {
          chromeMediaSource: 'tab',
          chromeMediaSourceId: streamId
        }
      }
    });

    // 2. Audio passthrough — so the user can still hear the meeting
    audioContext = new AudioContext();
    const source = audioContext.createMediaStreamSource(mediaStream);
    source.connect(audioContext.destination);

    // 3. Connect to backend WebSocket
    const wsUrl = backendUrl.replace('http', 'ws');
    ws = new WebSocket(`${wsUrl}/ws/transcribe`);

    ws.onopen = () => {
      console.log('[MeetScribe] WebSocket connected');
      startMediaRecorder();
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === 'transcript' && data.text) {
          // Forward transcript to background service worker
          chrome.runtime.sendMessage({
            type: 'TRANSCRIPT_CHUNK',
            text: data.text
          });
        }
      } catch (e) {
        console.error('[MeetScribe] Parse error:', e);
      }
    };

    ws.onerror = (err) => {
      console.error('[MeetScribe] WebSocket error:', err);
      chrome.runtime.sendMessage({
        type: 'RECORDING_ERROR',
        error: 'WebSocket connection failed. Is the server running?'
      });
    };

    ws.onclose = () => {
      console.log('[MeetScribe] WebSocket closed');
    };

  } catch (err) {
    console.error('[MeetScribe] Capture error:', err);
    chrome.runtime.sendMessage({
      type: 'RECORDING_ERROR',
      error: err.message
    });
  }
}

// ========================================
// MediaRecorder — Chunk audio and send
// ========================================

function startMediaRecorder() {
  if (!mediaStream) return;

  // Record in webm/opus format — widely supported
  const options = { mimeType: 'audio/webm;codecs=opus' };

  try {
    mediaRecorder = new MediaRecorder(mediaStream, options);
  } catch {
    // Fallback
    mediaRecorder = new MediaRecorder(mediaStream);
  }

  mediaRecorder.ondataavailable = async (event) => {
    if (event.data.size > 0 && ws && ws.readyState === WebSocket.OPEN) {
      // Convert blob to ArrayBuffer and send over WebSocket
      const buffer = await event.data.arrayBuffer();
      ws.send(buffer);
    }
  };

  // Chunk every 5 seconds for near-real-time transcription
  mediaRecorder.start(5000);
  console.log('[MeetScribe] MediaRecorder started — chunking every 5s');
}

// ========================================
// Stop Capture
// ========================================

function stopCapture() {
  // Stop MediaRecorder
  if (mediaRecorder && mediaRecorder.state !== 'inactive') {
    mediaRecorder.stop();
    mediaRecorder = null;
  }

  // Close WebSocket
  if (ws) {
    ws.close();
    ws = null;
  }

  // Stop audio context
  if (audioContext) {
    audioContext.close();
    audioContext = null;
  }

  // Stop all tracks
  if (mediaStream) {
    mediaStream.getTracks().forEach(track => track.stop());
    mediaStream = null;
  }

  console.log('[MeetScribe] Capture stopped');
}
