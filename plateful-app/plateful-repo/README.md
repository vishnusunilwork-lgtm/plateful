# Plateful — Personal Diet Planner

A free diet-planner app that installs on your phone's home screen, updates itself, and sends reminders even when it's closed.

**What runs automatically after setup**

| When | What happens |
|---|---|
| You change any app file on GitHub | The site rebuilds in about 1 minute, your phone gets a "Plateful was updated" notification, and the app shows an **Update now** button |
| Every 30 minutes | GitHub checks `reminders.json` and sends any meal, water, log or weigh-in reminders that are due |
| Once a month | A tiny automatic commit keeps the reminders from being paused by GitHub |

---

## Setup (about 15 minutes, once)

### 1. Create the repository
1. Sign in at github.com and tap **+ → New repository**.
2. Name it `plateful`, choose **Public** (free GitHub Pages needs a public repo; your personal data never goes there), and create it.
3. Tap **uploading an existing file**, then drag in **everything inside the `plateful-repo` folder**, including the `.github` folder. Commit.

> On a Mac the `.github` folder is hidden. Press **Cmd + Shift + .** in Finder to show it. On Windows, turn on *View → Hidden items*.
> If the `.github` folder didn't upload, use **Add file → Create new file**, type `.github/workflows/deploy.yml` as the name, and paste the file's contents. Repeat for `reminders.yml` and `keepalive.yml`.

### 2. Turn on GitHub Pages
**Settings → Pages → Build and deployment → Source: GitHub Actions.**

### 3. Add the secret keys
**Settings → Secrets and variables → Actions → New repository secret.** Add these three, copying the values from `KEEP-PRIVATE-push-keys.txt`:

| Name | Value |
|---|---|
| `VAPID_PUBLIC_KEY` | the public key |
| `VAPID_PRIVATE_KEY` | the private key |
| `VAPID_SUBJECT` | `mailto:` followed by your email |

**Never upload `KEEP-PRIVATE-push-keys.txt` to the repository.** Delete it once the secrets are saved.

### 4. Publish
Open the **Actions** tab, enable workflows if asked, then open **Deploy Plateful → Run workflow**. In about a minute your app is live at:

`https://YOUR-USERNAME.github.io/plateful/`

### 5. Install it on your phone
- **iPhone (Safari):** Share → **Add to Home Screen**. Open Plateful from the new icon (needed for notifications, iOS 16.4+).
- **Android (Chrome):** ⋮ → **Install app** or **Add to Home screen**.

### 6. Turn on automatic reminders
1. In the app: **Profile → Reminders & notifications → Turn on notifications**.
2. Open **Automatic push reminders from GitHub → Copy my device code**.
3. In GitHub, add a secret named `PUSH_SUBSCRIPTION` and paste the code.
4. In the app, tap **Copy reminder schedule**. In GitHub open `reminders.json`, tap the ✏️ pencil, replace everything with what you copied, and commit.
5. Test it: **Actions → Send reminders → Run workflow**. A test notification should arrive within a minute.

Using more than one phone? Put the device codes in a list: `[ {first code}, {second code} ]`.

---

## Updating the app
Edit any file on GitHub (for example `index.html`) and commit. The commit message becomes the update note shown in the notification and inside the app. Add `[no notify]` to the message to update silently.

## Good to know
- GitHub's timer can run 5–20 minutes late at busy times, so reminders may arrive a little after the set time.
- Change reminder times any time by editing `reminders.json`. Times use the `timezone` in that file (for example `Asia/Kolkata`, `Europe/London`, `America/New_York`).
- If notifications stop after reinstalling the app or clearing data, copy your device code again and update the `PUSH_SUBSCRIPTION` secret.
- No GitHub setup at all? **Profile → Add reminders to my calendar** saves the same reminders to your phone's calendar and works offline.
- Your profile, food log and weights are stored only on your phone.

Plateful gives general nutrition guidance and doesn't replace a doctor or registered dietitian.
