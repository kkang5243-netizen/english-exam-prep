/**
 * OpenAI connection settings.
 * - Replit: AI_INTEGRATIONS_OPENAI_API_KEY + AI_INTEGRATIONS_OPENAI_BASE_URL (Replit AI integration).
 * - Other hosts: OPENAI_API_KEY (and optionally OPENAI_BASE_URL); defaults to api.openai.com.
 */
const apiKey = process.env.AI_INTEGRATIONS_OPENAI_API_KEY || process.env.OPENAI_API_KEY;
const baseURL = process.env.AI_INTEGRATIONS_OPENAI_BASE_URL || process.env.OPENAI_BASE_URL || undefined;

if (!apiKey) {
  throw new Error(
    "OpenAI API key is not set. Set OPENAI_API_KEY (or AI_INTEGRATIONS_OPENAI_API_KEY on Replit) in the host's secrets.",
  );
}

export const openaiOptions = { apiKey, baseURL };
