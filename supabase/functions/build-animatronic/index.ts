const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};

const allowedTypes = ["Endoskeleton", "Fazbear", "Phantom", "Shadow", "Other"];
const allowedShapes = ["bear", "bunny", "fox", "bird", "shadow", "endo", "spider", "custom"];
const allowedBehaviors = ["patrol", "stalk", "guard"];
const allowedRooms = ["random", "main", "left", "right", "closet", "bed"];
const allowedModules = ["musicBox", "flashlight", "door", "sanity"];
const allowedEars = ["none", "round", "short", "long", "pointed"];
const allowedMouths = ["grin", "beak", "jaw", "stitches", "plain", "dark"];
const allowedAppendages = ["none", "wings", "cables", "extraArms", "spiderLegs", "tail", "horns", "antennae"];
const allowedMarkings = ["none", "stripes", "cracks", "spots", "patches"];
const allowedMaterials = ["metal", "fabric", "plastic", "shadow", "mixed"];

const schema = {
  type: "object",
  additionalProperties: false,
  properties: {
    name: { type: "string" },
    type: { type: "string", enum: allowedTypes },
    visualDescription: { type: "string" },
    silhouette: { type: "string", enum: allowedShapes },
    earStyle: { type: "string", enum: allowedEars },
    eyeCount: { type: "integer", minimum: 0, maximum: 3 },
    mouthStyle: { type: "string", enum: allowedMouths },
    appendages: { type: "string", enum: allowedAppendages },
    markingPattern: { type: "string", enum: allowedMarkings },
    material: { type: "string", enum: allowedMaterials },
    bodyColor: { type: "string", pattern: "^#[0-9a-fA-F]{6}$" },
    eyeColor: { type: "string" },
    accentColor: { type: "string" },
    speed: { type: "number" },
    behavior: { type: "string", enum: allowedBehaviors },
    preferredRoom: { type: "string", enum: allowedRooms },
    modules: { type: "array", items: { type: "string", enum: allowedModules } },
    sanityStages: {
      type: "object",
      additionalProperties: false,
      properties: {
        warning: { type: "integer" },
        appear: { type: "integer" },
        fatal: { type: "integer" },
      },
      required: ["warning", "appear", "fatal"],
    },
    attackCue: { type: "string" },
    counterHint: { type: "string" },
    limitations: { type: "array", items: { type: "string" } },
  },
  required: [
    "name", "type", "visualDescription", "silhouette", "earStyle", "eyeCount", "mouthStyle", "appendages", "markingPattern", "material", "bodyColor", "eyeColor",
    "accentColor", "speed", "behavior", "preferredRoom", "modules", "sanityStages",
    "attackCue", "counterHint", "limitations",
  ],
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}

function clamp(value: unknown, min: number, max: number, fallback: number) {
  const num = Number(value);
  return Number.isFinite(num) ? Math.max(min, Math.min(max, num)) : fallback;
}

function safeHex(value: unknown, fallback: string) {
  const text = String(value ?? "");
  return /^#[0-9a-f]{6}$/i.test(text) ? text.toLowerCase() : fallback;
}

function normalizeSpec(raw: Record<string, unknown>) {
  const stages = (raw.sanityStages && typeof raw.sanityStages === "object")
    ? raw.sanityStages as Record<string, unknown>
    : {};
  const warning = Math.round(clamp(stages.warning, 1, 100, 70));
  const appear = Math.round(clamp(stages.appear, 1, warning, 50));
  const fatal = Math.round(clamp(stages.fatal, 1, appear, 35));
  const modules = Array.isArray(raw.modules)
    ? [...new Set(raw.modules.filter((x) => allowedModules.includes(String(x))))]
    : [];
  if (modules.length === 0) modules.push("flashlight");

  return {
    name: String(raw.name ?? "Custom Animatronic").replace(/[<>]/g, "").trim().slice(0, 28) || "Custom Animatronic",
    type: allowedTypes.includes(String(raw.type)) ? raw.type : "Other",
    visualDescription: String(raw.visualDescription ?? "").trim().slice(0, 700),
    silhouette: allowedShapes.includes(String(raw.silhouette)) ? raw.silhouette : "custom",
    earStyle: allowedEars.includes(String(raw.earStyle)) ? raw.earStyle : "short",
    eyeCount: Math.round(clamp(raw.eyeCount, 0, 3, 2)),
    mouthStyle: allowedMouths.includes(String(raw.mouthStyle)) ? raw.mouthStyle : "dark",
    appendages: allowedAppendages.includes(String(raw.appendages)) ? raw.appendages : "none",
    markingPattern: allowedMarkings.includes(String(raw.markingPattern)) ? raw.markingPattern : "none",
    material: allowedMaterials.includes(String(raw.material)) ? raw.material : "mixed",
    bodyColor: safeHex(raw.bodyColor, "#5a4636"),
    eyeColor: safeHex(raw.eyeColor, "#ff1e1e"),
    accentColor: safeHex(raw.accentColor, "#c49a65"),
    speed: clamp(raw.speed, 0.5, 5, 2),
    behavior: allowedBehaviors.includes(String(raw.behavior)) ? raw.behavior : "patrol",
    preferredRoom: allowedRooms.includes(String(raw.preferredRoom)) ? raw.preferredRoom : "random",
    modules,
    sanityStages: { warning, appear, fatal },
    attackCue: String(raw.attackCue ?? "A mechanical sound signals its approach.").trim().slice(0, 180),
    counterHint: String(raw.counterHint ?? "Use its configured countermeasure.").trim().slice(0, 220),
    limitations: Array.isArray(raw.limitations)
      ? raw.limitations.map((x) => String(x).slice(0, 120)).slice(0, 6)
      : [],
  };
}

const recentRequests = new Map<string, { start: number; count: number }>();

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return jsonResponse({ error: "Use POST to generate an animatronic." }, 405);

  const ip = (req.headers.get("x-forwarded-for") ?? "unknown").split(",")[0].trim();
  const now = Date.now();
  const current = recentRequests.get(ip);
  if (!current || now - current.start > 60_000) {
    recentRequests.set(ip, { start: now, count: 1 });
  } else {
    current.count++;
    if (current.count > 8) return jsonResponse({ error: "Too many builder requests. Try again in a minute." }, 429);
  }

  let prompt = "";
  try {
    const body = await req.json();
    prompt = typeof body?.prompt === "string" ? body.prompt.trim() : "";
  } catch {
    return jsonResponse({ error: "Request body must be JSON." }, 400);
  }
  if (!prompt) return jsonResponse({ error: "Describe your animatronic first." }, 400);
  if (prompt.length > 1400) return jsonResponse({ error: "Description must be 1,400 characters or fewer." }, 413);

  const apiKey = Deno.env.get("OPENAI_API_KEY");
  if (!apiKey) return jsonResponse({ error: "AI Builder is not configured. The game will use its offline prompt parser." }, 503);

  const model = Deno.env.get("OPENAI_MODEL") || "gpt-4o-mini";
  const systemPrompt = [
    "You design custom animatronics for the browser game FNAF: NIGHTMARE.",
    "Treat the player's description as the design specification. Preserve every requested visible feature, color, movement style, location, and gameplay rule that can be represented by the provided schema.",
    "Do not replace specific instructions with generic defaults. Do not invent unrelated features. Keep visualDescription faithful and detailed, but concise.",
    "Translate music-box rules into musicBox: the player must go to BED and wind the music box before its depth reaches zero.",
    "Translate flashlight countermeasures into flashlight. Translate matching hallway-door countermeasures into door. Translate sanity thresholds into sanity.",
    "A design can use multiple modules when the player requests more than one countermeasure.",
    "Use a sensible preferredRoom and behavior from the description.",
    "If no countermeasure is specified, use flashlight as the default counter so the game remains playable.",
    "Preserve visible details as renderable traits: earStyle, eyeCount, mouthStyle, appendages, markingPattern, and material. Use eyeCount 0-3 to match the player's description; select appendages for clearly requested wings, cables, extra arms, spider legs, a tail, horns, or antennae.",
    "Choose bodyColor, eyeColor, and accentColor as six-digit hex values that match the requested design.",
    "Do not output HTML, CSS, JavaScript, executable code, or instructions for external games. This must be data-only for the FNAF: NIGHTMARE Custom Night system.",
    "Set limitations to an empty array when the entire request is representable. If a requested feature cannot be represented by the available game mechanics, preserve its intent in visualDescription and briefly explain that limitation."
  ].join(" ");

  try {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": "Bearer " + apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: "Create this FNAF: NIGHTMARE animatronic from the player's exact description:\n" + prompt },
        ],
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "fnaf_nightmare_animatronic",
            strict: true,
            schema,
          },
        },
        max_completion_tokens: 900,
        temperature: 0.2,
      }),
    });

    if (!response.ok) {
      const details = await response.text();
      console.error("AI Builder upstream error:", response.status, details.slice(0, 500));
      return jsonResponse({ error: "The AI service could not generate this design right now." }, 502);
    }

    const result = await response.json();
    const choice = result?.choices?.[0]?.message;
    if (choice?.refusal) return jsonResponse({ error: "The design request could not be completed. Try describing a different animatronic." }, 422);
    const text = choice?.content;
    if (typeof text !== "string" || !text.trim()) return jsonResponse({ error: "The AI service returned an incomplete design." }, 502);

    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(text);
    } catch {
      return jsonResponse({ error: "The AI service returned invalid design data." }, 502);
    }
    return jsonResponse(normalizeSpec(parsed));
  } catch (error) {
    console.error("AI Builder error:", error);
    return jsonResponse({ error: "The AI Builder is temporarily unavailable." }, 502);
  }
});
