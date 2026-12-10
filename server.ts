import "dotenv/config";
import express from "express";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

const ttsAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

function safeJsonParse<T = Record<string, unknown>>(rawText: string | undefined, fallback: T): T {
  const cleaned = String(rawText ?? "")
    .replace(/^\uFEFF/, "")
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  if (!cleaned) return fallback;
  try {
    return JSON.parse(cleaned) as T;
  } catch {
    const firstBrace = cleaned.indexOf("{");
    const lastBrace = cleaned.lastIndexOf("}");
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      try {
        return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1)) as T;
      } catch {
        // fall through
      }
    }
    return fallback;
  }
}

function normalizeStyle(style: unknown): "3d" | "animated" | "realistic" | "stickman" | "motion" {
  const s = String(style || "").toLowerCase();
  if (s.includes("3d") || s.includes("cinema")) return "3d";
  if (s.includes("stick")) return "stickman";
  if (s.includes("real") || s.includes("noir") || s.includes("doc")) return "realistic";
  if (s.includes("motion") || s.includes("kinetic")) return "motion";
  return "animated";
}

function normalizeAspectRatio(ratio: unknown): "16:9" | "9:16" | "1:1" {
  const r = String(ratio || "").trim();
  if (r === "9:16" || r.toLowerCase().includes("short") || r.toLowerCase().includes("vertical")) {
    return "9:16";
  }
  if (r === "1:1" || r.toLowerCase().includes("square")) return "1:1";
  return "16:9";
}

function getErrorStatus(err: unknown): { status: number; message: string } {
  if (!err || typeof err !== "object") {
    return { status: 500, message: String(err || "Unknown server error") };
  }
  const anyErr = err as { status?: number; code?: number; message?: string };
  const status =
    typeof anyErr.status === "number"
      ? anyErr.status
      : typeof anyErr.code === "number"
        ? anyErr.code
        : 500;
  return {
    status: status >= 400 && status < 600 ? status : 500,
    message: anyErr.message || "Upstream AI request failed",
  };
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.use(express.json({ limit: "8mb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, hasKey: Boolean(process.env.GEMINI_API_KEY) });
  });

  // 1. Prompt-to-Video Storyboard & Motion Choreography (gemini-4-hydrogen)
  app.post("/api/video/storyboard", async (req, res) => {
    try {
      const {
        prompt,
        style = "animated",
        aspectRatio = "16:9",
        durationSec = 30,
        resolution = "1080p",
        voiceStyle = "Engaging creator narrator",
        avatarContext = "",
      } = req.body ?? {};

      if (!prompt || typeof prompt !== "string" || !prompt.trim()) {
        return res.status(400).json({ error: "Please enter a video prompt." });
      }
      if (!process.env.GEMINI_API_KEY) {
        return res.status(500).json({
          error: "GEMINI_API_KEY is not configured in Settings > Secrets.",
        });
      }

      const clampedDuration = Math.max(5, Math.min(600, Math.round(Number(durationSec) || 30)));
      const targetSceneCount = Math.max(3, Math.min(18, Math.round(clampedDuration / 7)));

      const systemInstruction = [
        "You are an award-winning film director, storyboard artist, and social video strategist for videomaker.",
        `Create a cohesive multi-scene video blueprint totaling ${clampedDuration} seconds across roughly ${targetSceneCount} scenes.`,
        `Visual style: ${style}. Format: ${aspectRatio}. Resolution target: ${resolution}.`,
        `Narration tone: ${voiceStyle}.`,
        avatarContext ? `Presenter context: ${avatarContext}` : "",
        "Ensure each scene has vivid visualDirection, a punchy short on-screen caption (3-8 words), natural spoken narration timed to the scene duration (roughly 2.4 words per second), an expressive stickman/actor action, a prop, camera motion, and harmonious hex color palette (bgTop, bgBottom, accent, ink with high readability).",
        "Make sure the scene durationSec values sum closely to the requested total duration.",
      ]
        .filter(Boolean)
        .join(" ");

      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: `Create a complete video storyboard for this prompt:\n"${prompt.trim()}"`,
        config: {
          systemInstruction,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              hook: { type: Type.STRING },
              musicMood: { type: Type.STRING },
              socialCopy: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  description: { type: Type.STRING },
                  hashtags: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                },
                required: ["title", "description", "hashtags"],
              },
              scenes: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    durationSec: { type: Type.INTEGER },
                    narration: { type: Type.STRING },
                    caption: { type: Type.STRING },
                    visualDirection: { type: Type.STRING },
                    action: {
                      type: Type.STRING,
                      description:
                        "One of: run, wave, think, point, jump, present, celebrate, build",
                    },
                    cameraMotion: {
                      type: Type.STRING,
                      description:
                        "One of: zoom-in, zoom-out, pan-left, pan-right, static",
                    },
                    prop: {
                      type: Type.STRING,
                      description:
                        "One of: rocket, chart, lightbulb, camera, planet, mic, clock, none",
                    },
                    transition: {
                      type: Type.STRING,
                      description: "One of: fade, slide, cut",
                    },
                    palette: {
                      type: Type.OBJECT,
                      properties: {
                        bgTop: { type: Type.STRING },
                        bgBottom: { type: Type.STRING },
                        accent: { type: Type.STRING },
                        ink: { type: Type.STRING },
                      },
                      required: ["bgTop", "bgBottom", "accent", "ink"],
                    },
                  },
                  required: [
                    "title",
                    "durationSec",
                    "narration",
                    "caption",
                    "visualDirection",
                    "action",
                    "cameraMotion",
                    "prop",
                    "transition",
                    "palette",
                  ],
                },
              },
            },
            required: ["title", "hook", "musicMood", "socialCopy", "scenes"],
          },
        },
      });

      const raw = safeJsonParse<Record<string, unknown>>(response.text, {});
      const allowedActions = ["run", "wave", "think", "point", "jump", "present", "celebrate", "build"];
      const allowedMotions = ["zoom-in", "zoom-out", "pan-left", "pan-right", "static"];
      const allowedProps = ["rocket", "chart", "lightbulb", "camera", "planet", "mic", "clock", "none"];
      const allowedTransitions = ["fade", "slide", "cut"];

      const rawScenes = Array.isArray(raw.scenes) ? raw.scenes.slice(0, 30) : [];
      if (rawScenes.length === 0) {
        return res.status(502).json({ error: "Model returned no storyboard scenes. Please try again." });
      }

      // Normalize durations to exactly match clampedDuration
      const rawTotal = rawScenes.reduce(
        (acc: number, s: { durationSec?: number }) => acc + Math.max(2, Number(s.durationSec) || 5),
        0
      );
      let assignedTotal = 0;
      const scenes = rawScenes.map((s: Record<string, unknown>, idx: number) => {
        const isLast = idx === rawScenes.length - 1;
        const baseDur = Math.max(2, Number(s.durationSec) || 5);
        const scaled = isLast
          ? Math.max(2, clampedDuration - assignedTotal)
          : Math.max(2, Math.round((baseDur / rawTotal) * clampedDuration));
        assignedTotal += scaled;

        const pal = (s.palette as Record<string, string>) || {};
        return {
          id: `scene_${idx + 1}`,
          title: String(s.title || `Scene ${idx + 1}`).slice(0, 80),
          durationSec: scaled,
          narration: String(s.narration || "").slice(0, 600),
          caption: String(s.caption || "").slice(0, 120),
          visualDirection: String(s.visualDirection || "").slice(0, 300),
          action: allowedActions.includes(String(s.action)) ? String(s.action) : "present",
          cameraMotion: allowedMotions.includes(String(s.cameraMotion)) ? String(s.cameraMotion) : "zoom-in",
          prop: allowedProps.includes(String(s.prop)) ? String(s.prop) : "none",
          transition: allowedTransitions.includes(String(s.transition)) ? String(s.transition) : "fade",
          palette: {
            bgTop: /^#[0-9a-fA-F]{6}$/.test(pal.bgTop || "") ? pal.bgTop : "#0f172a",
            bgBottom: /^#[0-9a-fA-F]{6}$/.test(pal.bgBottom || "") ? pal.bgBottom : "#1e293b",
            accent: /^#[0-9a-fA-F]{6}$/.test(pal.accent || "") ? pal.accent : "#f59e0b",
            ink: /^#[0-9a-fA-F]{6}$/.test(pal.ink || "") ? pal.ink : "#f8fafc",
          },
        };
      });

      const finalDuration = scenes.reduce((acc: number, s: { durationSec: number }) => acc + s.durationSec, 0);
      const socialCopyRaw = (raw.socialCopy as Record<string, unknown> | undefined) || {};

      return res.json({
        title: String(raw.title || "Untitled Video").slice(0, 180),
        hook: String(raw.hook || "").slice(0, 240),
        musicMood: String(raw.musicMood || "Cinematic Pulse").slice(0, 80),
        durationSec: finalDuration,
        socialCopy: {
          title: String(socialCopyRaw.title || raw.title || "New Video").slice(0, 140),
          description: String(socialCopyRaw.description || "").slice(0, 600),
          hashtags: Array.isArray(socialCopyRaw.hashtags)
            ? socialCopyRaw.hashtags.slice(0, 8).map((h: unknown) => String(h).slice(0, 40))
            : ["#videomaker", "#aivideo"],
        },
        scenes,
      });
    } catch (err) {
      const { status, message } = getErrorStatus(err);
      return res.status(status).json({ error: message });
    }
  });

  // 2. AI Voiceover Generation (gemini-3.8-flash-lite-tts & gemini-3.8-flash-tts)
  app.post("/api/tts/generate", async (req, res) => {
    try {
      const {
        text,
        voiceName = "Kore",
        style = "Clear, expressive creator narrator",
        dualSpeaker = false,
        secondaryVoiceName = "Puck",
      } = req.body ?? {};

      if (!text || typeof text !== "string" || !text.trim()) {
        return res.status(400).json({ error: "Narration text is required for voiceover." });
      }
      if (!process.env.GEMINI_API_KEY) {
        return res.status(500).json({
          error: "GEMINI_API_KEY is not configured in Settings > Secrets.",
        });
      }

      const validVoices = ["Puck", "Charon", "Kore", "Fenrir", "Zephyr"];
      const primaryVoice = validVoices.includes(voiceName) ? voiceName : "Kore";
      const coVoice = validVoices.includes(secondaryVoiceName) ? secondaryVoiceName : "Puck";

      if (dualSpeaker) {
        const lines = text
          .split(/\n+/)
          .map((l: string) => l.trim())
          .filter(Boolean);
        const firstLine = lines.slice(0, Math.ceil(lines.length / 2)).join(" ") || text.trim();
        const secondLine = lines.slice(Math.ceil(lines.length / 2)).join(" ") || "That's a fascinating perspective, let's see what happens next.";

        const response = await ttsAi.models.generateContent({
          model: "gemini-3.8-flash-tts",
          contents: [
            {
              role: "user",
              parts: [
                {
                  text: `Host: ${firstLine}`,
                  speechMetadata: {
                    speaker: "Host",
                    style: String(style).slice(0, 100),
                  },
                },
                {
                  text: `CoHost: ${secondLine}`,
                  speechMetadata: {
                    speaker: "CoHost",
                    style: "Curious, upbeat co-host",
                  },
                },
              ],
            },
          ],
          config: {
            responseModalities: ["AUDIO"],
            speechConfig: {
              multiSpeakerVoiceConfig: {
                speakerVoiceConfigs: [
                  {
                    speaker: "Host",
                    voiceConfig: { prebuiltVoiceConfig: { voiceName: primaryVoice } },
                  },
                  {
                    speaker: "CoHost",
                    voiceConfig: { prebuiltVoiceConfig: { voiceName: coVoice } },
                  },
                ],
              },
            },
          },
        });

        const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
        if (!base64Audio) {
          return res.status(502).json({ error: "TTS model returned no audio data." });
        }
        return res.json({ audioBase64: base64Audio, mimeType: "audio/wav" });
      }

      const response = await ttsAi.models.generateContent({
        model: "gemini-3.8-flash-lite-tts",
        contents: [
          {
            role: "user",
            parts: [
              {
                text: text.trim().slice(0, 4000),
                speechMetadata: {
                  style: String(style).slice(0, 120),
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: primaryVoice },
            },
          },
        },
      });

      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio) {
        return res.status(502).json({ error: "TTS model returned no audio data." });
      }
      return res.json({ audioBase64: base64Audio, mimeType: "audio/wav" });
    } catch (err) {
      const { status, message } = getErrorStatus(err);
      return res.status(status).json({ error: message });
    }
  });

  // 3. Custom Avatar Generator (gemini-4-hydrogen)
  app.post("/api/avatar/generate", async (req, res) => {
    try {
      const { prompt, style = "studio", role = "Host", voiceName = "Kore" } = req.body ?? {};
      if (!prompt || typeof prompt !== "string" || !prompt.trim()) {
        return res.status(400).json({ error: "Please describe your avatar." });
      }
      if (!process.env.GEMINI_API_KEY) {
        return res.status(500).json({
          error: "GEMINI_API_KEY is not configured in Settings > Secrets.",
        });
      }

      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: `Design a distinctive video presenter avatar based on: "${prompt.trim()}". Visual style: ${style}. Desired role: ${role}.`,
        config: {
          systemInstruction:
            "Generate a rich parametric avatar profile with cohesive hex colors and clear character traits for SVG/Canvas portrait rendering.",
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              name: { type: Type.STRING },
              role: { type: Type.STRING },
              bio: { type: Type.STRING },
              appearance: {
                type: Type.OBJECT,
                properties: {
                  skinTone: { type: Type.STRING },
                  hairStyle: {
                    type: Type.STRING,
                    description: "One of: short, curly, bob, swept, bald, spiky",
                  },
                  hairColor: { type: Type.STRING },
                  outfitStyle: {
                    type: Type.STRING,
                    description: "One of: knit, blazer, hoodie, collar",
                  },
                  outfitColor: { type: Type.STRING },
                  backdropColor: { type: Type.STRING },
                  accentColor: { type: Type.STRING },
                  eyewear: {
                    type: Type.STRING,
                    description: "One of: none, round, square, shades",
                  },
                  expression: {
                    type: Type.STRING,
                    description: "One of: warm, confident, curious, energetic",
                  },
                  studioMic: { type: Type.BOOLEAN },
                },
                required: [
                  "skinTone",
                  "hairStyle",
                  "hairColor",
                  "outfitStyle",
                  "outfitColor",
                  "backdropColor",
                  "accentColor",
                  "eyewear",
                  "expression",
                  "studioMic",
                ],
              },
            },
            required: ["name", "role", "bio", "appearance"],
          },
        },
      });

      const data = safeJsonParse<Record<string, unknown>>(response.text, {});
      return res.json({
        name: String(data.name || "Nova Host").slice(0, 80),
        role: String(data.role || role).slice(0, 100),
        bio: String(data.bio || "").slice(0, 400),
        style,
        voiceName,
        appearance: data.appearance || {},
      });
    } catch (err) {
      const { status, message } = getErrorStatus(err);
      return res.status(status).json({ error: message });
    }
  });

  // 4. AI Director Chat & Multi-Episode Series Planner (gemini-4-hydrogen)
  app.post("/api/chat/director", async (req, res) => {
    try {
      const { messages = [] } = req.body ?? {};
      if (!Array.isArray(messages) || messages.length === 0) {
        return res.status(400).json({ error: "Messages array is required." });
      }
      if (!process.env.GEMINI_API_KEY) {
        return res.status(500).json({
          error: "GEMINI_API_KEY is not configured in Settings > Secrets.",
        });
      }

      const conversationText = messages
        .slice(-24)
        .map((m: { role?: string; text?: string }) => `${m.role === "user" ? "Creator" : "Director"}: ${String(m.text || "")}`)
        .join("\n\n");

      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: conversationText,
        config: {
          systemInstruction: [
            "You are the AI Creative Director inside videomaker.",
            "You help creators turn simple prompts into full videos, Shorts, or multi-episode series across YouTube, TikTok, and Instagram.",
            "Always reply warmly, concisely, and practically in `reply`.",
            "If the creator asks to continue to the next episode (or continue the story), carefully read the previous messages to keep the exact characters, tone, plot continuity, and numbering (Episode N+1), and provide BOTH a `singleVideoPlan` for that next episode (so they can make it in one click) and/or an updated `seriesPlan`.",
            "If the creator describes a multi-episode series (or asks for episodes/scheduling), set `hasSeriesPlan: true` and populate `seriesPlan` with 3 to 8 crisp episodes (including prompt, durationSec, hook, platform).",
            "If the creator describes a single video or Short, set `hasVideoPlan: true` and populate `singleVideoPlan` so they can launch it straight into the Video Studio.",
            "For `style`, always pick one of: 3d, animated, realistic, stickman, motion. For `aspectRatio`, always pick one of: 16:9, 9:16, 1:1.",
          ].join(" "),
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              reply: { type: Type.STRING },
              hasVideoPlan: { type: Type.BOOLEAN },
              singleVideoPlan: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  prompt: { type: Type.STRING },
                  style: { type: Type.STRING },
                  aspectRatio: { type: Type.STRING },
                  durationSec: { type: Type.INTEGER },
                  episodeNumber: { type: Type.INTEGER },
                },
                required: ["title", "prompt", "style", "aspectRatio", "durationSec"],
              },
              hasSeriesPlan: { type: Type.BOOLEAN },
              seriesPlan: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  premise: { type: Type.STRING },
                  style: { type: Type.STRING },
                  aspectRatio: { type: Type.STRING },
                  cadence: { type: Type.STRING },
                  targetPlatforms: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                  episodes: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        episodeNumber: { type: Type.INTEGER },
                        title: { type: Type.STRING },
                        hook: { type: Type.STRING },
                        prompt: { type: Type.STRING },
                        durationSec: { type: Type.INTEGER },
                        platform: { type: Type.STRING },
                      },
                      required: ["episodeNumber", "title", "hook", "prompt", "durationSec", "platform"],
                    },
                  },
                },
                required: ["title", "premise", "style", "aspectRatio", "cadence", "targetPlatforms", "episodes"],
              },
            },
            required: ["reply", "hasVideoPlan", "hasSeriesPlan"],
          },
        },
      });

      const parsed = safeJsonParse<Record<string, unknown>>(response.text, {});
      const single = parsed.singleVideoPlan as Record<string, unknown> | undefined;
      const series = parsed.seriesPlan as Record<string, unknown> | undefined;

      return res.json({
        reply: String(parsed.reply || "Here is a production plan ready to generate."),
        hasVideoPlan: Boolean(parsed.hasVideoPlan && single),
        singleVideoPlan: single
          ? {
              title: String(single.title || "Untitled Episode").slice(0, 140),
              prompt: String(single.prompt || "").slice(0, 1500),
              style: normalizeStyle(single.style),
              aspectRatio: normalizeAspectRatio(single.aspectRatio),
              durationSec: Math.max(5, Math.min(600, Number(single.durationSec) || 30)),
              ...(single.episodeNumber ? { episodeNumber: Number(single.episodeNumber) } : {}),
            }
          : undefined,
        hasSeriesPlan: Boolean(parsed.hasSeriesPlan && series),
        seriesPlan: series
          ? {
              title: String(series.title || "Untitled Series").slice(0, 160),
              premise: String(series.premise || "").slice(0, 1500),
              style: normalizeStyle(series.style),
              aspectRatio: normalizeAspectRatio(series.aspectRatio),
              cadence: ["daily", "3x_week", "weekly"].includes(String(series.cadence))
                ? String(series.cadence)
                : "3x_week",
              targetPlatforms: Array.isArray(series.targetPlatforms)
                ? series.targetPlatforms.slice(0, 5).map(String)
                : ["youtube", "tiktok"],
              episodes: Array.isArray(series.episodes)
                ? series.episodes.slice(0, 20).map((ep: Record<string, unknown>, idx: number) => ({
                    episodeNumber: Number(ep.episodeNumber) || idx + 1,
                    title: String(ep.title || `Episode ${idx + 1}`).slice(0, 120),
                    hook: String(ep.hook || "").slice(0, 240),
                    prompt: String(ep.prompt || "").slice(0, 1500),
                    durationSec: Math.max(5, Math.min(600, Number(ep.durationSec) || 30)),
                    platform: ["youtube", "tiktok", "instagram"].includes(String(ep.platform))
                      ? String(ep.platform)
                      : "youtube",
                  }))
                : [],
            }
          : undefined,
      });
    } catch (err) {
      const { status, message } = getErrorStatus(err);
      return res.status(status).json({ error: message });
    }
  });

  // Ensure /api routes always respond with valid JSON even on malformed payloads or unexpected errors
  app.use("/api", (err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    const { status, message } = getErrorStatus(err);
    res.status(status).json({ error: message });
  });

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
      },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`videomaker server running at http://localhost:${PORT}`);
  });
}

startServer();
