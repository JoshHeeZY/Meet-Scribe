// ========================================
// MeetScribe — Popup Controller
// ========================================

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

// State
let isRecording = false;
let timerInterval = null;
let seconds = 0;
let transcript = '';

// ========================================
// Init
// ========================================

document.addEventListener('DOMContentLoaded', async () => {
  loadSettings();
  setupTabs();
  setupRecordButton();
  setupSummarizeButton();
  setupSettings();
  setupCopyButtons();
  loadHistory();

  // Listen for messages from background
  chrome.runtime.onMessage.addListener(handleMessage);

  // Check if already recording
  const state = await chrome.runtime.sendMessage({ type: 'GET_STATE' });
  if (state && state.isRecording) {
    isRecording = true;
    seconds = state.elapsed || 0;
    transcript = state.transcript || '';
    updateRecordingUI(true);
    renderTranscript();
    startTimer();
  }
});

// ========================================
// Tab Navigation
// ========================================

function setupTabs() {
  $$('.tab').forEach(tab => {
    tab.addEventListener('click', () => {
      $$('.tab').forEach(t => t.classList.remove('active'));
      $$('.tab-content').forEach(c => c.classList.remove('active'));
      tab.classList.add('active');
      $(`#${tab.dataset.tab}-tab`).classList.add('active');
    });
  });
}

// ========================================
// Recording
// ========================================

function setupRecordButton() {
  $('#record-btn').addEventListener('click', async () => {
    if (isRecording) {
      stopRecording();
    } else {
      startRecording();
    }
  });
}

async function startRecording() {
  try {
    const response = await chrome.runtime.sendMessage({ type: 'START_RECORDING' });
    if (response && response.success) {
      isRecording = true;
      seconds = 0;
      transcript = '';
      updateRecordingUI(true);
      clearTranscriptArea();
      startTimer();
      showToast('Recording started', 'success');
    } else {
      showToast(response?.error || 'Failed to start recording', 'error');
    }
  } catch (err) {
    showToast('Extension error: ' + err.message, 'error');
  }
}

async function stopRecording() {
  try {
    await chrome.runtime.sendMessage({ type: 'STOP_RECORDING' });
    isRecording = false;
    updateRecordingUI(false);
    stopTimer();
    showToast('Recording stopped', 'success');
  } catch (err) {
    showToast('Error stopping: ' + err.message, 'error');
  }
}

function updateRecordingUI(recording) {
  const btn = $('#record-btn');
  const indicator = $('#status-indicator');

  if (recording) {
    btn.classList.add('recording');
    btn.querySelector('span').textContent = 'Stop Recording';
    indicator.classList.add('recording');
    indicator.querySelector('.status-text').textContent = 'Recording...';
    $('#summarize-btn').disabled = false;
  } else {
    btn.classList.remove('recording');
    btn.querySelector('span').textContent = 'Start Recording';
    indicator.classList.remove('recording');
    indicator.querySelector('.status-text').textContent = transcript ? 'Stopped' : 'Ready';
    // Keep summarize enabled if there's transcript
    $('#summarize-btn').disabled = !transcript;
  }
}

// ========================================
// Timer
// ========================================

function startTimer() {
  stopTimer();
  timerInterval = setInterval(() => {
    seconds++;
    updateTimerDisplay();
  }, 1000);
  updateTimerDisplay();
}

function stopTimer() {
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
}

function updateTimerDisplay() {
  const h = String(Math.floor(seconds / 3600)).padStart(2, '0');
  const m = String(Math.floor((seconds % 3600) / 60)).padStart(2, '0');
  const s = String(seconds % 60).padStart(2, '0');
  $('#timer').textContent = `${h}:${m}:${s}`;
}

// ========================================
// Transcript
// ========================================

function handleMessage(msg) {
  if (msg.type === 'TRANSCRIPT_UPDATE') {
    transcript += (transcript ? '\n' : '') + msg.text;
    renderTranscript();
    $('#summarize-btn').disabled = false;
  } else if (msg.type === 'RECORDING_STOPPED') {
    isRecording = false;
    updateRecordingUI(false);
    stopTimer();
  }
}

function renderTranscript() {
  const area = $('#transcript-area');
  if (!transcript) return;

  const lines = transcript.split('\n').filter(l => l.trim());
  area.innerHTML = lines.map((line, i) => {
    const elapsed = formatElapsed(i * 5); // approx timestamp
    return `<div class="transcript-entry">
      <div class="timestamp">${elapsed}</div>
      <div class="text">${escapeHtml(line)}</div>
    </div>`;
  }).join('');

  // Auto-scroll to bottom
  area.scrollTop = area.scrollHeight;
}

function clearTranscriptArea() {
  $('#transcript-area').innerHTML = `
    <div class="empty-state">
      <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.4">
        <path d="M12 1a3 3 0 00-3 3v8a3 3 0 006 0V4a3 3 0 00-3-3z"/><path d="M19 10v2a7 7 0 01-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/>
      </svg>
      <p>Recording... waiting for speech</p>
    </div>`;
}

function formatElapsed(totalSecs) {
  const m = Math.floor(totalSecs / 60);
  const s = totalSecs % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

// ========================================
// Summarize
// ========================================

function setupSummarizeButton() {
  $('#summarize-btn').addEventListener('click', async () => {
    if (!transcript) return;

    const btn = $('#summarize-btn');
    btn.classList.add('loading');
    btn.querySelector('span').textContent = 'Summarizing';
    btn.disabled = true;

    try {
      const settings = await getSettings();
      const res = await fetch(`${settings.backendUrl}/api/summarize`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transcript })
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || `Server error: ${res.status}`);
      }

      const data = await res.json();
      displaySummary(data.summary);
      showToast('Summary generated!', 'success');
    } catch (err) {
      showToast('Summarization failed: ' + err.message, 'error');
    } finally {
      btn.classList.remove('loading');
      btn.querySelector('span').textContent = 'Summarize Meeting';
      btn.disabled = !transcript;
    }
  });
}

function displaySummary(summaryText) {
  const panel = $('#summary-panel');
  const content = $('#summary-content');
  panel.style.display = 'block';

  // Parse markdown-like summary into HTML
  let html = summaryText
    .replace(/## (.*)/g, '<h4>$1</h4>')
    .replace(/- (.*)/g, '<li>$1</li>')
    .replace(/\n\n/g, '</p><p>')
    .replace(/\n/g, '<br>');

  // Wrap consecutive <li> in <ul>
  html = html.replace(/((<li>.*<\/li>\s*<br>?)+)/g, '<ul>$1</ul>');
  html = html.replace(/<br><\/ul>/g, '</ul>');
  html = `<p>${html}</p>`;

  content.innerHTML = html;
}

// ========================================
// Copy Buttons
// ========================================

function setupCopyButtons() {
  $('#copy-transcript-btn').addEventListener('click', () => {
    if (transcript) {
      navigator.clipboard.writeText(transcript);
      showToast('Transcript copied!', 'success');
    }
  });

  $('#copy-summary-btn').addEventListener('click', () => {
    const text = $('#summary-content').innerText;
    if (text) {
      navigator.clipboard.writeText(text);
      showToast('Summary copied!', 'success');
    }
  });
}

// ========================================
// Settings
// ========================================

function setupSettings() {
  $('#settings-btn').addEventListener('click', () => {
    $('#settings-modal').style.display = 'flex';
  });

  $('#close-settings').addEventListener('click', () => {
    $('#settings-modal').style.display = 'none';
  });

  // Click outside to close
  $('#settings-modal').addEventListener('click', (e) => {
    if (e.target === $('#settings-modal')) {
      $('#settings-modal').style.display = 'none';
    }
  });

  // Provider change updates label
  $('#provider-select').addEventListener('change', () => {
    updateApiKeyLabel();
  });

  // Toggle key visibility
  $('#toggle-key').addEventListener('click', () => {
    const input = $('#api-key-input');
    input.type = input.type === 'password' ? 'text' : 'password';
  });

  // Save
  $('#save-settings').addEventListener('click', async () => {
    const settings = {
      provider: $('#provider-select').value,
      apiKey: $('#api-key-input').value.trim(),
      backendUrl: $('#backend-url').value.trim() || 'http://localhost:3000'
    };

    await chrome.storage.local.set({ meetscribe_settings: settings });

    // Also notify backend of settings change
    try {
      await fetch(`${settings.backendUrl}/api/settings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider: settings.provider,
          apiKey: settings.apiKey
        })
      });
    } catch (e) {
      // Backend might not be running yet, that's fine
    }

    $('#settings-modal').style.display = 'none';
    showToast('Settings saved!', 'success');
  });
}

function updateApiKeyLabel() {
  const provider = $('#provider-select').value;
  const label = $('#api-key-label');
  const input = $('#api-key-input');

  if (provider === 'openai') {
    label.textContent = 'OpenAI API Key';
    input.placeholder = 'sk-...';
  } else {
    label.textContent = 'Groq API Key';
    input.placeholder = 'gsk_...';
  }
}

async function loadSettings() {
  const data = await chrome.storage.local.get('meetscribe_settings');
  const settings = data.meetscribe_settings || {};

  if (settings.provider) {
    $('#provider-select').value = settings.provider;
  }
  if (settings.apiKey) {
    $('#api-key-input').value = settings.apiKey;
  }
  if (settings.backendUrl) {
    $('#backend-url').value = settings.backendUrl;
  }

  updateApiKeyLabel();
}

async function getSettings() {
  const data = await chrome.storage.local.get('meetscribe_settings');
  return data.meetscribe_settings || {
    provider: 'openai',
    apiKey: '',
    backendUrl: 'http://localhost:3000'
  };
}

// ========================================
// History
// ========================================

async function loadHistory() {
  try {
    const settings = await getSettings();
    const res = await fetch(`${settings.backendUrl}/api/meetings`);
    if (!res.ok) return;

    const meetings = await res.json();
    renderHistory(meetings);
  } catch {
    // Backend not running — show empty state
  }
}

function renderHistory(meetings) {
  const list = $('#meetings-list');

  if (!meetings || meetings.length === 0) {
    list.innerHTML = `<div class="empty-state">
      <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" opacity="0.4">
        <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/>
        <line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>
      </svg>
      <p>No meetings recorded yet</p>
    </div>`;
    return;
  }

  list.innerHTML = meetings.map(m => `
    <div class="meeting-card" data-id="${m.id}">
      <div class="meeting-date">${new Date(m.date).toLocaleString()}</div>
      <div class="meeting-title">${escapeHtml(m.title || 'Meeting')}</div>
      <div class="meeting-preview">${escapeHtml((m.transcript || '').substring(0, 100))}...</div>
      <div class="meeting-meta">
        <span>⏱ ${m.duration || '—'}</span>
        <span>${m.hasSummary ? '✅ Summarized' : '📝 Transcript only'}</span>
      </div>
    </div>`).join('');
}

// ========================================
// Utilities
// ========================================

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function showToast(message, type = '') {
  // Remove existing toast
  const existing = document.querySelector('.toast');
  if (existing) existing.remove();

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = message;
  document.body.appendChild(toast);

  requestAnimationFrame(() => {
    toast.classList.add('show');
  });

  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 300);
  }, 2500);
}
