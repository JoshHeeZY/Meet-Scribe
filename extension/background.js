// ========================================
// MeetScribe — Background Service Worker
// ========================================

let recording = false;
let startTime = null;
let transcript = '';

// ========================================
// Message Handler
// ========================================

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  switch (msg.type) {
    case 'START_RECORDING':
      handleStartRecording(sendResponse);
      return true; // async response

    case 'STOP_RECORDING':
      handleStopRecording(sendResponse);
      return true;

    case 'GET_STATE':
      sendResponse({
        isRecording: recording,
        elapsed: startTime ? Math.floor((Date.now() - startTime) / 1000) : 0,
        transcript: transcript
      });
      return false;

    case 'TRANSCRIPT_CHUNK':
      // Received from offscreen document
      transcript += (transcript ? '\n' : '') + msg.text;
      // Forward to popup
      chrome.runtime.sendMessage({
        type: 'TRANSCRIPT_UPDATE',
        text: msg.text
      }).catch(() => {}); // popup might be closed
      return false;

    case 'OFFSCREEN_READY':
      sendResponse({ ok: true });
      return false;

    case 'RECORDING_ERROR':
      recording = false;
      startTime = null;
      chrome.runtime.sendMessage({
        type: 'RECORDING_STOPPED',
        error: msg.error
      }).catch(() => {});
      return false;
  }
});

// ========================================
// Start Recording
// ========================================

async function handleStartRecording(sendResponse) {
  try {
    // Get the current active tab
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab) {
      sendResponse({ success: false, error: 'No active tab found' });
      return;
    }

    // Get media stream ID for the tab
    const streamId = await chrome.tabCapture.getMediaStreamId({
      targetTabId: tab.id
    });

    // Create offscreen document if needed
    const existingContexts = await chrome.runtime.getContexts({
      contextTypes: ['OFFSCREEN_DOCUMENT']
    });

    if (existingContexts.length === 0) {
      await chrome.offscreen.createDocument({
        url: 'offscreen.html',
        reasons: ['USER_MEDIA'],
        justification: 'Recording tab audio for transcription'
      });
    }

    // Get settings
    const data = await chrome.storage.local.get('meetscribe_settings');
    const settings = data.meetscribe_settings || {
      backendUrl: 'http://localhost:3000'
    };

    // Send stream ID to offscreen document
    await chrome.runtime.sendMessage({
      type: 'START_CAPTURE',
      target: 'offscreen',
      streamId: streamId,
      backendUrl: settings.backendUrl
    });

    recording = true;
    startTime = Date.now();
    transcript = '';

    sendResponse({ success: true });
  } catch (err) {
    console.error('Start recording error:', err);
    sendResponse({ success: false, error: err.message });
  }
}

// ========================================
// Stop Recording
// ========================================

async function handleStopRecording(sendResponse) {
  try {
    // Tell offscreen to stop
    await chrome.runtime.sendMessage({
      type: 'STOP_CAPTURE',
      target: 'offscreen'
    });

    // Save meeting
    const data = await chrome.storage.local.get('meetscribe_settings');
    const settings = data.meetscribe_settings || {
      backendUrl: 'http://localhost:3000'
    };

    if (transcript) {
      try {
        await fetch(`${settings.backendUrl}/api/meetings`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            transcript: transcript,
            duration: startTime ? Math.floor((Date.now() - startTime) / 1000) : 0,
            date: new Date().toISOString()
          })
        });
      } catch {
        // Backend might not be running — silent fail
      }
    }

    recording = false;
    startTime = null;

    sendResponse({ success: true });
  } catch (err) {
    console.error('Stop recording error:', err);
    sendResponse({ success: false, error: err.message });
  }
}
