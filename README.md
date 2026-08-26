# TMDX AI

AI-guided clinical reasoning workspace for TMD. React (Vite) frontend, served
by a small Express server that also handles /api/chat — keeping the Anthropic
API key server-side only, deployed as a single Render web service.

Clinical decision-support only — not a validated diagnostic device. A qualified
clinician remains responsible for the diagnosis.

## 1. Get an Anthropic API key

1. Go to https://console.anthropic.com and create an account.
2. Verify email + phone. New accounts get a small one-time trial credit
   (currently around $5) — no credit card needed to claim it.
3. Go to **Settings → API Keys → Create Key** and copy it (starts with `sk-ant-...`).
4. After the trial credit, the API is pay-as-you-go per token — see
   https://platform.claude.com/docs/en/about-claude/pricing for current rates.

Never commit this key to your repo. It only ever lives in Render's
Environment settings and is read by `server.js` at runtime.

## 2. Push this folder to GitHub

```bash
cd tmdx-app
git init
git add .
git commit -m "TMDX AI"
gh repo create tmdx-ai --public --source=. --push
# no gh CLI? create an empty repo on github.com, then:
# git remote add origin https://github.com/<you>/tmdx-ai.git
# git branch -M main
# git push -u origin main
```

## 3. Deploy on Render

Give Claude the repo URL and it can create the web service directly via the
Render connector. Or do it manually:

1. https://dashboard.render.com → **New → Web Service** → connect the repo.
2. Runtime: **Node**
3. Build command: `npm install && npm run build`
4. Start command: `node server.js`
5. Plan: **Free**
6. Environment → add `ANTHROPIC_API_KEY` = your key from step 1.
7. Create Web Service. You'll get a live URL like `tmdx-ai.onrender.com`.

Render's free web services spin down after periods of inactivity and take
~30–60s to wake back up on the next request — fine for testing, worth knowing
about before a live demo.

## Local dev

```bash
npm install
npm run build
ANTHROPIC_API_KEY=sk-ant-... npm start
# open http://localhost:3000
```

## What's real vs. placeholder

- **Real**: adaptive interview, action typing (ask/examine/measure/analysis),
  live differential-reasoning panel, red-flag detection, qualitative-confidence
  final assessment.
- **Placeholder**: imaging upload doesn't analyze images yet — the model only
  reasons from findings described in words. Real radiographic interpretation
  (MRI/CBCT) needs its own validated pipeline as a separate, higher-stakes
  phase.
