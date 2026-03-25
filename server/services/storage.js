// ========================================
// MeetScribe — Storage Service
// JSON file-based meeting storage
// ========================================

const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

const DATA_DIR = path.join(__dirname, '..', 'data');

// Ensure data directory exists
function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

/**
 * Save a new meeting
 */
async function saveMeeting({ transcript, duration, date }) {
  ensureDataDir();

  const id = uuidv4();
  const meeting = {
    id,
    title: generateTitle(transcript),
    transcript: transcript || '',
    summary: null,
    hasSummary: false,
    duration: formatDuration(duration),
    durationSeconds: duration || 0,
    date: date || new Date().toISOString(),
    createdAt: new Date().toISOString()
  };

  const filePath = path.join(DATA_DIR, `${id}.json`);
  fs.writeFileSync(filePath, JSON.stringify(meeting, null, 2));

  console.log(`[Storage] Saved meeting: ${id}`);
  return meeting;
}

/**
 * Update a meeting with a summary
 */
async function updateMeetingSummary(id, summary) {
  const meeting = await getMeeting(id);
  if (!meeting) throw new Error('Meeting not found');

  meeting.summary = summary;
  meeting.hasSummary = true;

  const filePath = path.join(DATA_DIR, `${id}.json`);
  fs.writeFileSync(filePath, JSON.stringify(meeting, null, 2));

  return meeting;
}

/**
 * Get all meetings, sorted by date (newest first)
 */
async function getMeetings() {
  ensureDataDir();

  const files = fs.readdirSync(DATA_DIR).filter(f => f.endsWith('.json'));
  const meetings = files.map(f => {
    const data = JSON.parse(fs.readFileSync(path.join(DATA_DIR, f), 'utf-8'));
    // Return a lightweight version (no full transcript)
    return {
      id: data.id,
      title: data.title,
      transcript: (data.transcript || '').substring(0, 200),
      hasSummary: data.hasSummary,
      duration: data.duration,
      date: data.date
    };
  });

  // Sort by date descending
  meetings.sort((a, b) => new Date(b.date) - new Date(a.date));
  return meetings;
}

/**
 * Get a specific meeting by ID
 */
async function getMeeting(id) {
  ensureDataDir();

  const filePath = path.join(DATA_DIR, `${id}.json`);
  if (!fs.existsSync(filePath)) return null;

  return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
}

/**
 * Generate a title from the first line of transcript
 */
function generateTitle(transcript) {
  if (!transcript) return 'Untitled Meeting';
  const firstLine = transcript.split('\n')[0].trim();
  if (firstLine.length > 60) {
    return firstLine.substring(0, 57) + '...';
  }
  return firstLine || 'Untitled Meeting';
}

/**
 * Format seconds into a readable duration
 */
function formatDuration(seconds) {
  if (!seconds) return '0:00';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${m}:${String(s).padStart(2, '0')}`;
}

module.exports = { saveMeeting, getMeetings, getMeeting, updateMeetingSummary };
