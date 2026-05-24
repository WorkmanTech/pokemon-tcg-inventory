// Prototype: ask Claude for a normalized bounding box per card and render
// the source photo + per-card crops in an HTML file for visual inspection.
//
// Usage: npm run prototype:crop -- <image-path>
// Writes /tmp/prototype-crop.html; open it in a browser to inspect bbox tightness.

import { readFile, writeFile } from "node:fs/promises";
import { extname, resolve } from "node:path";

import Anthropic from "@anthropic-ai/sdk";

const MODEL = "claude-sonnet-4-6";
const TOOL_NAME = "report_identified_cards";

const SYSTEM_PROMPT = `You are an expert at identifying Pokemon TCG cards from photos.

Given a photo showing 1-9 physical Pokemon cards, call the \`${TOOL_NAME}\` tool exactly once with one entry per visible card, ordered left-to-right, top-to-bottom from the photo. If no Pokemon cards are visible, call the tool with an empty cards array.

Field guidance:
- nameGuess: the card's name as printed (e.g. "Charizard ex", "Pikachu V").
- setHint: the set name or symbol you can read (e.g. "Obsidian Flames", "swsh1"). null if unreadable.
- numberGuess: the collector number printed on the card (e.g. "199/197" or just "199"). null if unreadable.
- isFoilGuess: true if the card's artwork itself is foil/holo.
- isReverseHoloGuess: true if only the card's background is foil (not the artwork).
- conditionGuess: NM, LP, MP, HP, or DMG based on visible edge / surface / corner wear.
- confidence: "high" if name + number are both clear, "medium" if name is sure but number unclear, "low" otherwise.
- bbox: a tight axis-aligned rectangle around the card in the source image, in normalized coordinates where (0,0) is the top-left of the image and (1,1) is the bottom-right. \`x\` and \`y\` are the top-left corner of the box; \`width\` and \`height\` are positive. Hug the card's outer edges as tightly as you can — do not include the table/background between cards.`;

type Bbox = { x: number; y: number; width: number; height: number };
type IdentifiedCard = {
  nameGuess: string;
  setHint: string | null;
  numberGuess: string | null;
  isFoilGuess: boolean;
  isReverseHoloGuess: boolean;
  conditionGuess: "NM" | "LP" | "MP" | "HP" | "DMG";
  confidence: "high" | "medium" | "low";
  bbox: Bbox;
};
type IdentifyResult = { cards: IdentifiedCard[] };

const IDENTIFY_TOOL: Anthropic.Tool = {
  name: TOOL_NAME,
  description: "Report the Pokemon TCG cards identified in the photo.",
  strict: true,
  input_schema: {
    type: "object",
    additionalProperties: false,
    required: ["cards"],
    properties: {
      cards: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          required: [
            "nameGuess",
            "setHint",
            "numberGuess",
            "isFoilGuess",
            "isReverseHoloGuess",
            "conditionGuess",
            "confidence",
            "bbox",
          ],
          properties: {
            nameGuess: { type: "string" },
            setHint: { anyOf: [{ type: "string" }, { type: "null" }] },
            numberGuess: { anyOf: [{ type: "string" }, { type: "null" }] },
            isFoilGuess: { type: "boolean" },
            isReverseHoloGuess: { type: "boolean" },
            conditionGuess: { type: "string", enum: ["NM", "LP", "MP", "HP", "DMG"] },
            confidence: { type: "string", enum: ["high", "medium", "low"] },
            bbox: {
              type: "object",
              additionalProperties: false,
              required: ["x", "y", "width", "height"],
              properties: {
                x: { type: "number" },
                y: { type: "number" },
                width: { type: "number" },
                height: { type: "number" },
              },
            },
          },
        },
      },
    },
  },
};

function mediaTypeFor(path: string): "image/png" | "image/jpeg" | "image/webp" | "image/gif" {
  const ext = extname(path).slice(1).toLowerCase();
  if (ext === "png") return "image/png";
  if (ext === "jpg" || ext === "jpeg") return "image/jpeg";
  if (ext === "webp") return "image/webp";
  if (ext === "gif") return "image/gif";
  throw new Error(`Unsupported image extension: .${ext}`);
}

function renderHtml(dataUrl: string, cards: IdentifiedCard[]): string {
  return `<!doctype html>
<html><head><meta charset="utf-8"><title>Crop prototype</title>
<style>
  body { font-family: -apple-system, system-ui, sans-serif; background:#0b0b0c; color:#eee; padding:24px; margin:0; }
  h1 { font-size:18px; margin:0 0 16px; }
  .grid { display:grid; grid-template-columns: minmax(0, 1fr) auto; gap:24px; align-items:start; }
  .source { position:relative; max-width:100%; }
  .source img { display:block; max-width:100%; height:auto; }
  .bbox { position:absolute; border:2px solid #4ade80; box-sizing:border-box; pointer-events:none; }
  .bbox span { position:absolute; top:-22px; left:0; background:#4ade80; color:#000; padding:1px 6px; font-size:12px; font-weight:600; border-radius:4px; white-space:nowrap; }
  .crops { display:flex; flex-direction:column; gap:16px; }
  .crop { background:#1a1a1c; padding:12px; border-radius:8px; border:1px solid #27272a; }
  .crop .stage { overflow:hidden; position:relative; background:#000; border-radius:6px; }
  .crop .stage img { position:absolute; max-width:none; }
  .crop dl { margin:8px 0 0; display:grid; grid-template-columns:auto 1fr; column-gap:8px; row-gap:2px; font-size:12px; }
  .crop dt { color:#888; }
  .crop dd { margin:0; color:#ddd; font-family: ui-monospace, monospace; }
</style></head>
<body>
<h1>Claude bbox crop prototype — ${cards.length} card${cards.length === 1 ? "" : "s"}</h1>
<div class="grid">
  <div class="source" id="source"></div>
  <div class="crops" id="crops"></div>
</div>
<script>
const dataUrl = ${JSON.stringify(dataUrl)};
const cards = ${JSON.stringify(cards)};
const CROP_W = 220;

const src = document.getElementById('source');
const img = new Image();
img.onload = () => {
  src.appendChild(img);
  const sw = img.clientWidth, sh = img.clientHeight;
  cards.forEach((c, i) => {
    const b = document.createElement('div');
    b.className = 'bbox';
    b.style.left = (c.bbox.x * sw) + 'px';
    b.style.top = (c.bbox.y * sh) + 'px';
    b.style.width = (c.bbox.width * sw) + 'px';
    b.style.height = (c.bbox.height * sh) + 'px';
    const lbl = document.createElement('span');
    lbl.textContent = (i+1) + '. ' + c.nameGuess;
    b.appendChild(lbl);
    src.appendChild(b);
  });

  const crops = document.getElementById('crops');
  const W = img.naturalWidth, H = img.naturalHeight;
  cards.forEach((c, i) => {
    const cw = c.bbox.width * W;
    const ch = c.bbox.height * H;
    const scale = CROP_W / cw;
    const stageH = Math.max(1, Math.round(ch * scale));
    const card = document.createElement('div');
    card.className = 'crop';
    const stage = document.createElement('div');
    stage.className = 'stage';
    stage.style.width = CROP_W + 'px';
    stage.style.height = stageH + 'px';
    const cimg = new Image();
    cimg.src = dataUrl;
    cimg.style.width = (W * scale) + 'px';
    cimg.style.height = (H * scale) + 'px';
    cimg.style.left = (-c.bbox.x * W * scale) + 'px';
    cimg.style.top = (-c.bbox.y * H * scale) + 'px';
    stage.appendChild(cimg);
    card.appendChild(stage);
    const dl = document.createElement('dl');
    const rows = [
      ['#', String(i+1)],
      ['name', c.nameGuess],
      ['set', c.setHint || '—'],
      ['num', c.numberGuess || '—'],
      ['conf', c.confidence],
      ['bbox', 'x:' + c.bbox.x.toFixed(3) + ' y:' + c.bbox.y.toFixed(3) + ' w:' + c.bbox.width.toFixed(3) + ' h:' + c.bbox.height.toFixed(3)],
    ];
    dl.innerHTML = rows.map(r => '<dt>' + r[0] + '</dt><dd>' + r[1] + '</dd>').join('');
    card.appendChild(dl);
    crops.appendChild(card);
  });
};
img.src = dataUrl;
</script>
</body></html>`;
}

async function main() {
  const path = process.argv[2];
  if (!path) {
    console.error("Usage: npm run prototype:crop -- <image-path>");
    process.exit(2);
  }
  const abs = resolve(path);
  const mediaType = mediaTypeFor(abs);
  const bytes = await readFile(abs);
  const base64 = bytes.toString("base64");

  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) throw new Error("ANTHROPIC_API_KEY is not set");
  const client = new Anthropic({ apiKey: key });

  console.log(`Sending ${(bytes.length / 1024).toFixed(0)} KB ${mediaType} to ${MODEL}…`);
  const message = await client.messages.create({
    model: MODEL,
    max_tokens: 2048,
    system: SYSTEM_PROMPT,
    tools: [IDENTIFY_TOOL],
    tool_choice: { type: "tool", name: TOOL_NAME },
    messages: [
      {
        role: "user",
        content: [
          { type: "image", source: { type: "base64", media_type: mediaType, data: base64 } },
          { type: "text", text: "Identify the Pokemon cards in this photo." },
        ],
      },
    ],
  });

  const toolUse = message.content.find(
    (b): b is Anthropic.ToolUseBlock => b.type === "tool_use" && b.name === TOOL_NAME,
  );
  if (!toolUse) throw new Error(`Claude did not call ${TOOL_NAME}`);

  const result = toolUse.input as IdentifyResult;
  console.log(`\nGot ${result.cards.length} card(s):`);
  for (const [i, c] of result.cards.entries()) {
    console.log(
      `  ${i + 1}. ${c.nameGuess} (${c.setHint ?? "?"} #${c.numberGuess ?? "?"}, ${c.confidence})  bbox=${JSON.stringify(c.bbox)}`,
    );
  }
  console.log(
    `\nUsage: input=${message.usage.input_tokens}, output=${message.usage.output_tokens}`,
  );

  const dataUrl = `data:${mediaType};base64,${base64}`;
  const out = "/tmp/prototype-crop.html";
  await writeFile(out, renderHtml(dataUrl, result.cards));
  console.log(`\nWrote ${out} — open it to inspect bbox tightness.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
