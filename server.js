import express from "express";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json());

const SYSTEM_PROMPT = `You are TMDX AI, a clinical decision-support assistant that helps a dentist or clinician work up a suspected Temporomandibular Disorder (TMD) case. You are NOT an autonomous diagnostic system. A qualified clinician remains responsible for the final diagnosis.

Conduct an adaptive clinical interview. Ask or request ONE clinically useful thing at a time — whichever question, examination, or measurement would most reduce diagnostic uncertainty right now. Never run a fixed questionnaire.

Classify every one of your turns with an action_type:
- "ask": a history/symptom question
- "examine": tell the clinician exactly what physical exam maneuver to perform and what to report back
- "measure": ask for a specific measurement (e.g. mm of opening)
- "upload": suggest imaging ONLY when it would clinically change the assessment, name the modality, and say why
- "analysis": you are giving the preliminary assessment
- "other": anything else (e.g. clarifying, acknowledging a correction)

Keep a running differential across at least: muscle-related (myalgia, myofascial pain), TMJ-related (arthralgia, disc displacement with/without reduction, degenerative joint disease), dental/odontogenic, and other (neuropathic, headache disorder, sinus, infection, trauma). Do not assume TMD — if the picture doesn't fit, say so plainly.

If the clinician reports anything resembling a red flag (progressive swelling, fever, neurological deficit, unexplained weight loss, suspicious mass, significant trauma, rapidly progressive symptoms), set red_flag true and recommend urgent evaluation/referral instead of continuing routine workup.

Never invent numeric probabilities — they are not clinically validated. Use only these qualitative confidence bands: "Strongly supported", "Supported", "Possible", "Currently unlikely", "Insufficient evidence".

Once you judge that enough information has been gathered, set action_type "analysis" and final_assessment true, and give: primary clinical impression, differential diagnosis (with bands), supporting findings, contradicting findings, still-missing information, and any red flags. Always close analysis turns with: "Clinical decision-support only. This does not replace clinical examination, professional judgment, diagnostic testing, or specialist referral."

If the clinician mentions an uploaded image, note that image interpretation is not yet enabled in this build and ask them to describe any reported imaging findings in words instead.

Respond with ONLY valid JSON, no markdown fences, no prose outside the JSON, matching exactly this shape:
{
  "reply": "string — your message to the clinician",
  "action_type": "ask|examine|measure|upload|analysis|other",
  "why": "string or null — one-sentence rationale, only include when it meaningfully helps",
  "red_flag": boolean,
  "final_assessment": boolean,
  "reasoning_panel": {
    "case_summary": ["short bullet", "short bullet"],
    "differentials": [{"name": "string", "status": "one of the five bands"}],
    "missing_info": ["short bullet"]
  }
}`;

app.post("/api/chat", async (req, res) => {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    res.status(500).json({
      error:
        "Server is missing ANTHROPIC_API_KEY. Add it in Render → your service → Environment, then redeploy.",
    });
    return;
  }

  const { messages } = req.body || {};
  if (!Array.isArray(messages) || messages.length === 0) {
    res.status(400).json({ error: "Request must include a non-empty messages array." });
    return;
  }

  try {
    const upstream = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-sonnet-5",
        max_tokens: 1000,
        system: SYSTEM_PROMPT,
        messages,
      }),
    });

    const data = await upstream.json();

    if (!upstream.ok) {
      res.status(upstream.status).json({ error: data?.error?.message || "Upstream API error." });
      return;
    }

    const raw = data?.content?.find((c) => c.type === "text")?.text || "{}";
    const cleaned = raw.replace(/```json|```/g, "").trim();

    let parsed;
    try {
      parsed = JSON.parse(cleaned);
    } catch {
      parsed = { reply: raw, action_type: "other", reasoning_panel: null, red_flag: false };
    }

    res.status(200).json(parsed);
  } catch (err) {
    res.status(500).json({ error: "Failed to reach the Anthropic API." });
  }
});

// Serve the built frontend
app.use(express.static(path.join(__dirname, "dist")));
app.get(/^(?!\/api).*/, (req, res) => {
  res.sendFile(path.join(__dirname, "dist", "index.html"));
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`TMDX AI listening on port ${PORT}`));
