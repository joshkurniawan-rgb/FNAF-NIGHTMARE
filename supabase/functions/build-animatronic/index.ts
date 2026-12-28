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
const allowedMouths = ["grin", "beak", "jaw", "stitches", "plain", "dark", "teeth"];
const allowedAppendages = ["wings", "cables", "extraArms", "spiderLegs", "tail", "horns", "antennae"];
const allowedMarkings = ["stripes", "cracks", "spots", "patches"];
const allowedMaterials = ["metal", "fabric", "plastic", "shadow", "mixed"];
const allowedAccessories = ["topHat", "bowTie", "tie", "muzzle", "mask", "chestPlate", "visor"];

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
    appendages: { type: "array", items: { type: "string", enum: allowedAppendages } },
    markingPatterns: { type: "array", items: { type: "string", enum: allowedMarkings } },
    accessories: { type: "array", items: { type: "string", enum: allowedAccessories } },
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
    "name", "type", "visualDescription", "silhouette", "earStyle", "eyeCount", "mouthStyle", "appendages", "markingPatterns", "accessories", "material", "bodyColor", "eyeColor",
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
  const appendages = Array.isArray(raw.appendages)
    ? [...new Set(raw.appendages.filter((x) => allowedAppendages.includes(String(x))))]
    : [];
  const markingPatterns = Array.isArray(raw.markingPatterns)
    ? [...new Set(raw.markingPatterns.filter((x) => allowedMarkings.includes(String(x))))]
    : [];
  const accessories = Array.isArray(raw.accessories)
    ? [...new Set(raw.accessories.filter((x) => allowedAccessories.includes(String(x))))]
    : [];

  return {
    name: String(raw.name ?? "Custom Animatronic").replace(/[<>]/g, "").trim().slice(0, 28) || "Custom Animatronic",
    type: allowedTypes.includes(String(raw.type)) ? raw.type : "Other",
    visualDescription: String(raw.visualDescription ?? "").trim().slice(0, 700),
    silhouette: allowedShapes.includes(String(raw.silhouette)) ? raw.silhouette : "custom",
    earStyle: allowedEars.includes(String(raw.earStyle)) ? raw.earStyle : "short",
    eyeCount: Math.round(clamp(raw.eyeCount, 0, 3, 2)),
    mouthStyle: allowedMouths.includes(String(raw.mouthStyle)) ? raw.mouthStyle : "dark",
    appendages,
    markingPatterns,
    accessories,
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

  const model = Deno.env.get("OPENAI_MODEL") || "gpt-6-luna";
  const systemPrompt = [
    "You design custom animatronics specifically for the existing browser game FNAF: NIGHTMARE.",
    "Treat the player's prompt as a specification, not loose inspiration. Preserve each requested shape, color, visual feature, movement style, preferred location, and gameplay rule that the schema can represent. Do not silently omit details or replace a requested feature with a generic default.",
    "Keep visualDescription faithful to the prompt. Map the detailed look into the renderable fields: silhouette, earStyle, eyeCount, mouthStyle, appendages, markingPattern, material, and the three colors.",
    "The available shapes are bear, bunny, fox, bird, shadow, endoskeleton, spider, or custom. Ear styles are none, round, short, long, or pointed. Mouth styles are grin, beak, jaw, stitches, plain, or dark. appendages is an array, so preserve every requested feature: wings, cables, extra arms, spider legs, a tail, horns, and/or antennae. markingPatterns is also an array, so include every requested pattern such as stripes, cracks, spots, and patches. accessories is an array for requested top hats, bow ties, neck ties, muzzles, masks, chest plates, and visors. Use the teeth mouthStyle for explicitly requested visible teeth.",
    "Choose exact bodyColor, eyeColor, and accentColor as six-digit hex values that match the prompt. Use eyeCount 0-3 exactly as requested.",
    "Translate mechanics into FNAF: NIGHTMARE modules only: musicBox means go to BED and wind the music box before depth reaches zero; flashlight means flash the animatronic in its location; door means close its matching LEFT or RIGHT hallway door; sanity means apply the configured warning, appearance/static, and fatal thresholds.",
    "A design may use multiple modules when the player requests multiple countermeasures. Choose the preferred room and patrol/stalk/guard behavior from the description. If the player gives no countermeasure, use flashlight as the safe default so the encounter remains playable.",
    "Never output code, HTML, CSS, markup, scripts, or instructions for another FNAF game. Return only the requested structured design data for FNAF: NIGHTMARE.",
    "Keep visual details non-graphic and age-appropriate. Put unimplemented features in limitations instead of pretending they work; preserve their intent in visualDescription."
  ].join(" ");

  try {
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        "Authorization": "Bearer " + apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        instructions: systemPrompt,
        input: "Create this FNAF: NIGHTMARE animatronic exactly from the player's design description:\n" + prompt,
        text: {
          format: {
            type: "json_schema",
            name: "fnaf_nightmare_animatronic",
            strict: true,
            schema,
          },
        },
        max_output_tokens: 1100,
        store: false,
      }),
    });

    if (!response.ok) {
      const details = await response.text();
      console.error("AI Builder upstream error:", response.status, details.slice(0, 500));
      return jsonResponse({ error: "The AI service could not generate this design right now." }, 502);
    }

    const result = await response.json();
    const content = (result?.output || []).flatMap((item: any) => Array.isArray(item?.content) ? item.content : []);
    if (content.some((part: any) => part?.type === "refusal" || part?.refusal)) {
      return jsonResponse({ error: "The design request could not be completed. Try describing a different animatronic." }, 422);
    }
    const outputText = content.find((part: any) => part?.type === "output_text")?.text;
    if (typeof outputText !== "string" || !outputText.trim()) {
      console.error("AI Builder response was incomplete:", result?.status || "unknown");
      return jsonResponse({ error: "The AI service returned an incomplete design." }, 502);
    }

    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(outputText);
    } catch {
      return jsonResponse({ error: "The AI service returned invalid design data." }, 502);
    }
    return jsonResponse(normalizeSpec(parsed));
  } catch (error) {
    console.error("AI Builder error:", error);
    return jsonResponse({ error: "The AI Builder is temporarily unavailable." }, 502);
  }
});
