import { NextResponse } from "next/server";
import { z } from "zod";
import { generateJson, geminiConfigured } from "@/lib/llm";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const linkSchema = z.object({
  from: z.string(),
  to: z.string(),
  confidence: z.number().min(0).max(1),
  status: z.enum(["confirmed", "uncertain", "missing"]),
});

export async function POST(request: Request) {
  if (!geminiConfigured()) {
    return NextResponse.json({ error: "LLM not configured", links: [] }, { status: 503 });
  }
  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "Attach a file" }, { status: 400 });
  const bytes = Buffer.from(await file.arrayBuffer());
  const isText = file.type.startsWith("text") || /\.(csv|txt|json)$/i.test(file.name);
  const prompt = `Extract traceability links from this factory record. Return {"links": [{"from": string, "to": string, "confidence": number, "status": "confirmed"|"uncertain"|"missing"}], "snippet": string}. Confidence is your probability the link is real. Use status "uncertain" below 0.8 and "missing" when the field is blank. Do not invent ids that are not on the page.`;
  try {
    const raw = isText
      ? await generateJson(`${prompt}\n\nFILENAME ${file.name}\n${bytes.toString("utf8").slice(0, 20000)}`)
      : await generateJson(prompt, [{ mimeType: file.type || "application/octet-stream", data: bytes.toString("base64") }]);
    const parsed = z.object({ links: z.array(linkSchema), snippet: z.string().optional() }).safeParse(JSON.parse(raw));
    if (!parsed.success) return NextResponse.json({ error: "Could not read a link list from the model", links: [] }, { status: 422 });
    return NextResponse.json({
      filename: file.name,
      snippet: parsed.data.snippet ?? "",
      links: parsed.data.links.map((link) => ({ ...link, sourceRecordId: "UPLOAD", review: link.confidence < 0.8 ? "needs-review" : "ok" })),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Extraction failed";
    return NextResponse.json({ error: message, links: [] }, { status: 502 });
  }
}
