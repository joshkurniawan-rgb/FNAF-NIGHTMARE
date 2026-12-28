# FNAF: NIGHTMARE — AI Animatronic Builder setup

The game now has two builder modes:

- **AI Builder** turns a written animatronic description into a structured FNAF: NIGHTMARE design.
- **Manual Builder** lets the player set the name, appearance, movement style, colors, difficulty, and gameplay modules themselves.

Both modes save to the player's existing profile and create a selectable Custom Night animatronic.

## How the AI request works

The browser calls the Supabase Edge Function named `build-animatronic`. The function calls the OpenAI Responses API on the server and returns validated JSON for the FNAF: NIGHTMARE threat system. The API request disables response storage (`store: false`). The OpenAI API key is never placed in `index.html` or sent to the browser.

Each successful AI generation uses your OpenAI API account and may incur API usage charges. The Edge Function is not deployed automatically by GitHub Pages; deploy it separately using the steps below. When the Edge Function is unavailable, the game uses its offline prompt parser. That fallback recognizes common shapes, colors, locations, movement descriptions, and the four implemented gameplay modules. It is a best-effort keyword parser, not a language model, so detailed or unusual descriptions need the deployed AI function.

## One-time deployment

From the repository root, with the Supabase CLI installed and signed in:

```sh
supabase login
supabase link --project-ref frfiosimzgvgifjgwuds
supabase secrets set OPENAI_API_KEY=YOUR_KEY
supabase functions deploy build-animatronic
```

Set the key as a Supabase Function secret. **Do not paste it into `index.html`, a GitHub commit, or a browser-side setting.** You can optionally set `OPENAI_MODEL` as a Supabase secret to use another model that supports Structured Outputs. The default is `gpt-6-luna`. The server uses the OpenAI Responses API with a strict JSON Schema, so the result is data for the FNAF: NIGHTMARE builder rather than executable game code.

The function is configured with `verify_jwt = false` so Guest players can also request designs. It applies a small per-instance request limit and a prompt-length limit, but that in-memory limit is not a global abuse-prevention system. Keep an eye on the project’s function/API usage.

## Mechanics supported by FNAF: NIGHTMARE

The AI maps a description to these actual Custom Night mechanics:

- **Music box:** use the BED location to wind the gauge before it reaches zero.
- **Flashlight repel:** flash the custom animatronic in its current location.
- **Door close:** close the matching LEFT or RIGHT hallway door.
- **Sanity stages:** warning, appearance/static, and critical thresholds configured as percentages.

Multiple modules can be attached to one custom animatronic. Appearance fields include body shape, ear style, eye count, mouth style (including visible teeth), multiple appendages, multiple markings, accessories such as top hats and bow ties, material, and body/eye/accent colors. Room preference, patrol/stalk/guard behavior, speed, audio cue, counter hint, and sanity thresholds are saved with the profile.

A request for a mechanic the current game does not implement is described in the generated design's limitations rather than being falsely reported as playable.
