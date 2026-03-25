// ========================================
// MeetScribe — Transcription Service
// Supports OpenAI Whisper & Groq Whisper
// ========================================

const fs = require('fs');
const path = require('path');
const os = require('os');

/**
 * Transcribe an audio buffer using the configured provider.
 * @param {Buffer} audioBuffer - Raw audio data (webm/opus)
 * @param {Object} settings - { provider: 'openai'|'groq', apiKey: string }
 * @returns {string} Transcribed text
 */
async function transcribeAudio(audioBuffer, settings) {
  const { provider, apiKey } = settings;

  // Write buffer to temp file (Whisper API needs a file)
  const tempFile = path.join(os.tmpdir(), `meetscribe_${Date.now()}.webm`);
  fs.writeFileSync(tempFile, audioBuffer);

  try {
    let text = '';

    if (provider === 'groq') {
      text = await transcribeWithGroq(tempFile, apiKey);
    } else {
      text = await transcribeWithOpenAI(tempFile, apiKey);
    }

    return text;
  } finally {
    // Clean up temp file
    try { fs.unlinkSync(tempFile); } catch {}
  }
}

/**
 * Transcribe using OpenAI Whisper API
 */
async function transcribeWithOpenAI(filePath, apiKey) {
  const OpenAI = require('openai');
  const client = new OpenAI({ apiKey });

  const response = await client.audio.transcriptions.create({
    model: 'whisper-1',
    file: fs.createReadStream(filePath),
    response_format: 'text',
    language: 'en'
  });

  return response;
}

/**
 * Transcribe using Groq Whisper API
 */
async function transcribeWithGroq(filePath, apiKey) {
  const Groq = require('groq-sdk');
  const client = new Groq({ apiKey });

  const response = await client.audio.transcriptions.create({
    model: 'whisper-large-v3',
    file: fs.createReadStream(filePath),
    response_format: 'text',
    language: 'en'
  });

  return response;
}

module.exports = { transcribeAudio };
