import { GoogleGenAI } from "@google/genai";

let cachedClient: GoogleGenAI | null = null;

export function getGeminiModel(): string {
  return process.env.GEMINI_MODEL || "gemini-2.5-flash";
}

export function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "PASTE_GEMINI_API_KEY_HERE") {
    throw new Error(
      "GEMINI_API_KEY is not configured. Please paste your Gemini API key in .env.local and restart the server."
    );
  }

  if (!cachedClient) {
    cachedClient = new GoogleGenAI({ apiKey });
  }
  return cachedClient;
}

export function formatGeminiError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  const lower = msg.toLowerCase();
  if (lower.includes("api_key") || lower.includes("api key") || lower.includes("unauthorized")) {
    return "Invalid or missing Gemini API key. Check GEMINI_API_KEY in .env.local.";
  }
  if (lower.includes("quota") || lower.includes("rate limit") || lower.includes("429")) {
    return "Gemini API rate limit or quota exceeded. Please wait a moment and try again.";
  }
  if (lower.includes("timeout") || lower.includes("aborted")) {
    return "Gemini API request timed out. Please try again.";
  }
  return msg;
}
