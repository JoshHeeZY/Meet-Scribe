// ========================================
// MeetScribe — Summarization Service
// Supports OpenAI GPT & Groq Llama
// ========================================

const SYSTEM_PROMPT = `You are a meeting summarization assistant. Given a meeting transcript, produce a clear, structured summary with the following sections:

## Overview
A brief 2-3 sentence summary of what the meeting was about.

## Key Points
- Bullet points of the most important topics discussed

## Action Items
- Specific tasks or actions that were assigned or agreed upon
- Include who is responsible if mentioned

## Decisions Made
- Any decisions that were reached during the meeting

## Follow-ups
- Items that need follow-up or were left unresolved

Keep the summary concise and actionable. Use clear, professional language.`;

/**
 * Summarize a meeting transcript using the configured provider.
 * @param {string} transcript - Full meeting transcript text
 * @param {Object} settings - { provider: 'openai'|'groq', apiKey: string }
 * @returns {string} Structured summary
 */
async function summarizeTranscript(transcript, settings) {
  const { provider, apiKey } = settings;

  if (provider === 'groq') {
    return await summarizeWithGroq(transcript, apiKey);
  } else {
    return await summarizeWithOpenAI(transcript, apiKey);
  }
}

/**
 * Summarize using OpenAI GPT
 */
async function summarizeWithOpenAI(transcript, apiKey) {
  const OpenAI = require('openai');
  const client = new OpenAI({ apiKey });

  const response = await client.chat.completions.create({
    model: 'gpt-4o-mini',
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      { role: 'user', content: `Please summarize the following meeting transcript:\n\n${transcript}` }
    ],
    temperature: 0.3,
    max_tokens: 2000
  });

  return response.choices[0].message.content;
}

/**
 * Summarize using Groq Llama
 */
async function summarizeWithGroq(transcript, apiKey) {
  const Groq = require('groq-sdk');
  const client = new Groq({ apiKey });

  const response = await client.chat.completions.create({
    model: 'llama-3.3-70b-versatile',
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      { role: 'user', content: `Please summarize the following meeting transcript:\n\n${transcript}` }
    ],
    temperature: 0.3,
    max_tokens: 2000
  });

  return response.choices[0].message.content;
}

module.exports = { summarizeTranscript };
