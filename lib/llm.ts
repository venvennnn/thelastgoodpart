import { GoogleGenAI } from "@google/genai";

export function geminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY);
}

export function geminiModel(): string {
  return process.env.GEMINI_MODEL || "gemini-2.5-flash";
}

export async function generateJson(prompt: string, parts?: { mimeType: string; data: string }[]): Promise<string> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("LLM not configured");
  const ai = new GoogleGenAI({ apiKey: key });
  const contentParts: ({ text: string } | { inlineData: { mimeType: string; data: string } })[] = [];
  for (const part of parts ?? []) contentParts.push({ inlineData: part });
  contentParts.push({ text: prompt });
  const response = await ai.models.generateContent({
    model: geminiModel(),
    contents: [{ role: "user", parts: contentParts }],
    config: { responseMimeType: "application/json", temperature: 0.2 },
  });
  const text = response.text;
  if (!text) throw new Error("Empty model response");
  return text;
}
