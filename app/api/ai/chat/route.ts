import { NextResponse } from "next/server";

const API_URL = "https://models.inference.ai.azure.com/chat/completions";
const MODEL_NAME = "gpt-4o-mini";

// ==================== MULTI-KEY ROTATION ====================
const ALL_TOKENS = (() => {
  // Read tokens securely from server environment
  const multi = process.env.GITHUB_TOKENS || process.env.NEXT_PUBLIC_GITHUB_TOKENS;
  const single = process.env.GITHUB_TOKEN || process.env.NEXT_PUBLIC_GITHUB_TOKEN;
  const raw = multi || single || "";
  const tokens = raw
    .split(",")
    .map((t) => t.trim())
    .filter((t) => t.length > 10 && t !== "your_github_token_here");
  console.log(`🔑 Secure AI tokens loaded: ${tokens.length} key(s) found`);
  return tokens;
})();

let currentKeyIndex = 0;

function getActiveToken(): string | null {
  if (ALL_TOKENS.length === 0) return null;
  return ALL_TOKENS[currentKeyIndex % ALL_TOKENS.length];
}

function rotateKey(): boolean {
  if (ALL_TOKENS.length <= 1) return false;
  const prev = currentKeyIndex;
  currentKeyIndex = (currentKeyIndex + 1) % ALL_TOKENS.length;
  console.log(`🔄 API key rotated: key ${prev + 1} → key ${currentKeyIndex + 1} of ${ALL_TOKENS.length}`);
  return true;
}

export async function POST(req: Request) {
  try {
    const { messages, useTools, tools } = await req.json();

    const body: Record<string, any> = {
      model: MODEL_NAME,
      messages,
      temperature: 0.7,
      max_tokens: 1000,
    };

    if (useTools && tools) {
      body.tools = tools;
    }

    const totalKeys = ALL_TOKENS.length;
    let lastError = null;

    if (totalKeys === 0) {
      return NextResponse.json({ error: "AI not available — token not set on server" }, { status: 503 });
    }

    for (let attempt = 0; attempt < totalKeys; attempt++) {
      const token = getActiveToken();
      if (!token) break;

      const response = await fetch(API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(body),
      });

      if ((response.status === 429 || response.status === 503) && attempt < totalKeys - 1) {
        const errorBody = await response.text();
        console.warn(`⚠️ Key ${currentKeyIndex + 1} hit rate limit (${response.status}). Rotating...`);
        lastError = `API error (${response.status}): ${errorBody.slice(0, 200)}`;
        rotateKey();
        await new Promise((r) => setTimeout(r, 300));
        continue;
      }

      if (!response.ok) {
        const errorBody = await response.text();
        return NextResponse.json({ error: `API error (${response.status}): ${errorBody.slice(0, 300)}` }, { status: response.status });
      }

      const data = await response.json();
      return NextResponse.json(data);
    }

    return NextResponse.json({ error: `All ${totalKeys} API keys hit rate limits. ${lastError || "Try again in a minute."}` }, { status: 429 });

  } catch (error: any) {
    console.error("AI Server Route Error:", error);
    return NextResponse.json({ error: error.message || "Failed to process request" }, { status: 500 });
  }
}
