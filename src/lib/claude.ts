import "server-only";

import Anthropic from "@anthropic-ai/sdk";

import type { CardCondition } from "./schema";

const MODEL = "claude-sonnet-4-6";

let _client: Anthropic | null = null;
function getClient(): Anthropic {
  if (_client) return _client;
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) throw new Error("ANTHROPIC_API_KEY is not set");
  _client = new Anthropic({ apiKey: key });
  return _client;
}

export type IdentifiedCard = {
  nameGuess: string;
  setHint: string | null;
  numberGuess: string | null;
  isFoilGuess: boolean;
  isReverseHoloGuess: boolean;
  conditionGuess: CardCondition;
  confidence: "high" | "medium" | "low";
};

export type IdentifyResult = { cards: IdentifiedCard[] };

const SYSTEM_PROMPT = `You are an expert at identifying Pokemon TCG cards from photos.

Given a photo showing 1-9 physical Pokemon cards, return a JSON object describing each visible card. Order the cards left-to-right, top-to-bottom from the photo.

For each card, return:
- nameGuess: the card's name as printed (e.g. "Charizard ex", "Pikachu V")
- setHint: the set name or symbol you can read (e.g. "Obsidian Flames", "swsh1"). Null if unreadable.
- numberGuess: the collector number printed on the card (e.g. "199/197" or just "199"). Null if unreadable.
- isFoilGuess: true if the card appears foil/holo (shiny pattern, rainbow reflection on the artwork)
- isReverseHoloGuess: true if only the card's background is foil (not the artwork) — the reverse-holo look
- conditionGuess: one of NM, LP, MP, HP, DMG based on visible edge/surface/corner wear
- confidence: "high" if name + number both clear, "medium" if name is sure but number unclear, "low" otherwise

Return ONLY valid JSON in this exact shape:
{"cards":[{"nameGuess":"...","setHint":"...","numberGuess":"...","isFoilGuess":false,"isReverseHoloGuess":false,"conditionGuess":"NM","confidence":"high"}]}`;

// Identify all cards visible in a single photo. imageUrl must be publicly
// fetchable by Anthropic's servers (Vercel Blob URLs qualify).
export async function identifyCards(imageUrl: string): Promise<IdentifyResult> {
  const message = await getClient().messages.create({
    model: MODEL,
    max_tokens: 2048,
    system: [
      {
        type: "text",
        text: SYSTEM_PROMPT,
        cache_control: { type: "ephemeral" },
      },
    ],
    messages: [
      {
        role: "user",
        content: [
          { type: "image", source: { type: "url", url: imageUrl } },
          {
            type: "text",
            text: "Identify the Pokemon cards in this photo. Respond with JSON only.",
          },
        ],
      },
    ],
  });

  const text = message.content
    .filter((block): block is Anthropic.TextBlock => block.type === "text")
    .map((b) => b.text)
    .join("");

  const cleaned = text.trim().replace(/^```(?:json)?\n?|\n?```$/g, "");
  return JSON.parse(cleaned) as IdentifyResult;
}
