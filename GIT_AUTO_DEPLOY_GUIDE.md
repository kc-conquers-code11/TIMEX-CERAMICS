# Timex Ceramic — Client Git & Auto-Deploy Workflow Guide

**Repository:** `https://github.com/kc-conquers-code11/TIMEX-CERAMICS.git`  
**Production Branch:** `kc/dev-cicd2`  
**Auto-Deploy:** Every `git push origin kc/dev-cicd2` automatically builds and deploys to the live VPS (`timexceramic.com`) via GitHub Actions (`.github/workflows/deploy.yml`).

---

## 1. First-Time Setup (One-Time Only)

If you don't already have the `kc/dev-cicd2` branch cloned locally:

```bash
git clone -b kc/dev-cicd2 https://github.com/kc-conquers-code11/TIMEX-CERAMICS.git
cd TIMEX-CERAMICS
npm install
```

If you already have a local repo folder, switch it to `kc/dev-cicd2` and point `origin` to `TIMEX-CERAMICS`:

```bash
git remote set-url origin https://github.com/kc-conquers-code11/TIMEX-CERAMICS.git
git fetch origin
git checkout kc/dev-cicd2
git pull origin kc/dev-cicd2
```

---

## 2. Daily Workflow (Before Making Any Changes)

**Always pull the latest code first** so you don't overwrite someone else's fixes:

```bash
git checkout kc/dev-cicd2
git pull origin kc/dev-cicd2
```

Now make your UI / content / code edits and test locally:

```bash
npm run dev
```

*(Optional type check before pushing)*:
```bash
npx tsc --noEmit
```

---

## 3. Pushing Changes (Triggers Live Auto-Deploy)

### Step A: Check Modified Files
```bash
git status
```

### Step B: Strict Safety Rules (NEVER Commit These)
Before running `git add`, make sure you **DO NOT** stage or commit:
- `.env`, `.env.local`, `.env.production`
- `server/data/store.json` (live database fallback — preserved automatically on VPS)
- `node_modules/`, `.next/`, `dist/`
- `.tmp_chrome_profile*` or browser cache folders
- `public/uploads/` or `server/uploads/`

> If `server/data/store.json` appears in `git status`, reset it before committing:
> ```bash
> git reset HEAD -- server/data/store.json
> ```

### Step C: Stage, Commit & Push
Stage only your intended code/asset files (or `src/`, `server/`, `public/`):

```bash
git add src/ server/ public/
git reset HEAD -- server/data/store.json
git commit -m "feat: describe your change clearly"
git push origin kc/dev-cicd2
```

> **Note:** If `git push` says `rejected (fetch first)` because new commits were pushed while you were working:
> ```bash
> git pull --rebase origin kc/dev-cicd2
> git push origin kc/dev-cicd2
> ```

---

## 4. Verifying Live Deployment

1. Open **GitHub → `TIMEX-CERAMICS` → Actions** tab.
2. Wait ~2–3 minutes for **Auto Build & Deploy to VPS** to show a **Green Checkmark (✓)**.
3. Hard-refresh the live website (`Ctrl + Shift + R` on Windows / `Cmd + Shift + R` on Mac) to bypass browser cache.

---

## 5. Emergency / Manual Rollback Note

If a build fails inside GitHub Actions (`npx next build --webpack`), **the deployment stops automatically before restarting PM2**, so the live website stays online on the previous working build. Fix the build error locally and push again.

