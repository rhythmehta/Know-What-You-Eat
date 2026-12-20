# Know What You Eat

**A voice-guided WebXR kitchen for Meta Quest 3S** · Group R · TU Berlin HCI

Compare two dishes on the counter, plan one and log the saved meal in one step. The ingredient scan, health connection and nutrition estimates use fictional data. You can use the controllers for the entire demo.

**Have a published demo link?** Open the HTTPS link in the Quest 3S **Browser** app, select **Enter VR**, then [test the kitchen](#quest-3s-test). A GitHub repository or ZIP download link gives you the source files. For those, follow the computer setup below.

[Wi-Fi setup](#run-locally) · [USB fallback](#connect-over-usb) · [Troubleshooting](#troubleshooting) · [GitHub sharing](#share-on-github) · [Voice commands](#try-it-by-voice)

## Run locally

Use this route to test on your own Quest 3S without publishing anything. The computer serves the kitchen over Wi-Fi. The headset runs it in Browser. You don’t need an APK, Quest Link, Developer Mode or an API key for this route.

### On the computer

1. Connect the computer and headset to the same trusted Wi-Fi. Have the two Quest controllers ready. If a campus or guest network isolates devices, use the [USB route](#connect-over-usb) or a [hosted link](#publish-a-playable-link).
2. Install [Node.js 24 LTS with npm](https://nodejs.org/en/download) and [Git](https://git-scm.com/downloads/). The first installation needs access to npm and GitHub.
3. Extract the whole ZIP or clone the repository. Open a terminal in the folder containing `package.json`, `package-lock.json` and the hidden `.npmrc`. On macOS, type `cd` followed by a space, drag that folder into Terminal and press Return. On Windows, open that folder in File Explorer, type `cmd` in the address bar and press Enter.
4. Run these commands. Keep the computer awake and the terminal open while testing.

```sh
npm ci --include=dev
npm run dev
```

On subsequent runs use `npm run dev`. Read the addresses printed by Vite.

| Where               | Which address to use                                                               |
| ------------------- | ---------------------------------------------------------------------------------- |
| Computer            | **Local** · `https://localhost:5173/`                                              |
| Quest 3S over Wi-Fi | **Network** · your computer’s actual address, such as `https://192.168.1.42:5173/` |

### In the Quest 3S

1. Open **Browser** from the app library. Type the **Network** URL from the terminal, including `https://` and `:5173`. If multiple URLs appear, choose the computer’s Wi-Fi IPv4 address. On the headset, `localhost` points to the headset itself unless you set up USB forwarding.
2. Vite uses a [self-signed development certificate](https://github.com/vitejs/vite-plugin-basic-ssl). If there’s a warning, check the exact address against your own terminal. Only proceed for your own server on a trusted network if Browser offers that option. If blocked, use the [USB localhost fallback](#usb-fallback-without-a-certificate) or [GitHub Pages](#publish-a-playable-link).
3. Look for **Browser mode** and the green **Enter VR** button. Sit or stand as you plan to test, face forward and select **Enter VR** with the controller trigger. Allow immersive access if prompted. The counter should stay in place as you turn your head.

See [Meta’s headset testing guide](https://developers.meta.com/vr/documentation/iwsdk/guides/02-testing-experience/) for the Wi-Fi and USB connection methods. Use the commands above for this project.

## Quest 3S test

Start with a fresh browser session. Aim at **Enable voice** and press the trigger once, or choose **Stop voice** to use the controllers. Allow microphone access if prompted. The first use loads a 39.2 MiB English model. Wait for **Listening** and the waveform before each reply. If voice is unavailable, follow the [controller walkthrough](#try-the-journey-with-controls).

| Say one reply at a time                                                  | Check in the headset                                                                            |
| ------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------- |
| “Connect demo app”                                                       | The phone loads Maya’s sample profile. Her 35-minute ride and 24 g of remaining protein appear. |
| “Scan ingredients” → “Tofu” → “See dishes”                               | The skillet is on the left and the bowl on the right. Check calories and macros on each rim.   |
| “Show micros”                                                            | Six micronutrients appear on each plate without moving the dishes.                             |
| “Compare protein”                                                        | The skillet adds 21 g and the bowl adds 32 g. Both start from 84 g.                             |
| “Right” → “Plan this meal” → “One and a half” → “Broccoli” → “Save plan” | The saved bowl has 1½ servings with broccoli. Daily intake stays unchanged.                     |
| “Log as eaten” → “Undo log”                                              | The meal counts once without another portion question. Undo restores the saved plan.            |

![A bowl and a skillet with calories and three macro bars on each rim.](docs/quest-feedback/dishes.png)

**Between tests**, say “Stop listening” or select the orb again. Use **Demo options → Return to kitchen** to keep saved data. Use **Demo options → Restart demo → Restart demo** to clear this browser’s demo profile, plan and logs.

**When finished**, leave immersive mode using the headset’s system controls. Close the tab and press **Ctrl+C** in the terminal if you started a local server.

**Physical Quest 3S testing is pending.** The automated WebXR checks use a stereo Quest 3 emulator. Record lens readability, controller aim, microphone permission and live recognition in the [headset checklist](docs/verification.md#physical-quest-check-still-pending).

## Connect over USB

Use this route if the computer and Quest cannot communicate over Wi-Fi. You need a USB-C data cable, [Developer Mode and USB debugging](https://developers.meta.com/vr/documentation/native/android/mobile-device-setup/) and [Android SDK Platform Tools](https://developer.android.com/tools/releases/platform-tools) on the computer. Make sure `adb` is on your PATH.

1. Connect the headset. Put it on and approve **Allow USB debugging** for your computer.
2. Leave `npm run dev` running. Open a **second terminal** in the project folder and run `adb devices`. Look for a single headset with status `device`. If it says `unauthorized`, check the headset for the prompt.
3. Run `npm run quest:usb` in the second terminal. This [forwards port 5173](https://developers.meta.com/vr/documentation/web/browser-remote-debugging/) through the cable.
4. In Quest Browser, open **`https://localhost:5173/`** and select **Enter VR**. Keep the cable connected. Run the forwarding command again after reconnecting.
5. To finish, run `adb reverse --remove tcp:5173` in the second terminal before disconnecting. Stop Vite with **Ctrl+C**.

### USB fallback without a certificate

If the headset blocks the development certificate, connect the USB cable and check that `adb devices` shows `device` as described above. You can stop Vite with **Ctrl+C**. Use [Python 3](https://www.python.org/downloads/) on the computer to serve the built app on a separate [loopback address](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Secure_Contexts).

From the project folder, run the following. On Windows, replace `python3` with `py -3`.

```sh
npm run build
adb reverse tcp:8080 tcp:8080
python3 -m http.server 8080 --bind 127.0.0.1 --directory dist
```

In Quest Browser, open **`http://localhost:8080/`** and select **Enter VR**. This specific USB route uses `http` on localhost. Leave the server running during the session. Press **Ctrl+C** and run `adb reverse --remove tcp:8080` when done. Rebuild after source changes.

## Troubleshooting

| Symptom                                     | What to check                                                                                                                                                                                                             |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm` or `git` is missing                   | Reopen the terminal after installation. Check `node --version`, `npm --version` and `git --version`.                                                                                                                      |
| Installation fails                          | Check that `package.json`, `package-lock.json` and the hidden `.npmrc` are together. A-Frame pulls a dependency from GitHub. Verify access to GitHub and the npm registry, then rerun `npm ci --include=dev`.             |
| Port 5173 is busy                           | Check whether the kitchen is already running. Reuse its terminal or stop that server with **Ctrl+C** before restarting it.                                                                                                |
| Quest cannot open the page                  | Check the computer’s **Local** URL first. On Quest, use the current **Network** URL. Check private-network firewall access for Node on TCP 5173. Try USB if peer connections are blocked.                                 |
| Only **Desktop mode** or fullscreen appears | Use Quest Browser directly. Check that the address is HTTPS or the USB localhost fallback. Reload the tab and look for **Enter VR**. The square-corners icon only toggles fullscreen.                                     |
| The counter is too high or low              | Exit VR, settle into your intended posture and enter again. The app samples eye height at entry.                                                                                                                          |
| Voice pauses, fails or stays silent         | Check the headset microphone, Browser’s microphone permission for this address and the bundled model in `public/voice/`. Select **Retry voice**. Say “Show captions” when listening, or use the controllers.              |
| The connection prompt is missing            | Returning profiles open in the kitchen. Select **Today → Health app** or **Health profile**. To try the first visit without changing your save, open a fresh private window. Each browser and address has separate saves. |

## Share on GitHub

Choose the route that fits the recipient. The voice model alone is 39.2 MiB. GitHub’s repository file uploader has a **25 MiB per-file limit**, so use a [Release](#share-the-zip) for the intact ZIP or [Git](#publish-the-source) for the extracted project. The largest source file fits within [GitHub’s regular Git limits](https://docs.github.com/en/repositories/working-with-files/managing-large-files/about-large-files-on-github).

### Share the ZIP

For an existing repository, go to **Releases → Draft a new release**. Choose a tag and target commit. Attach the complete handoff ZIP in the release assets area, then publish when ready. Share the release link with people who have repository access. They should download the named handoff asset and extract it on a computer. [GitHub’s release instructions](https://docs.github.com/en/repositories/releasing-projects-on-github/managing-releases-in-a-repository) cover tags and attachments.

### Publish the source

1. Create an empty GitHub repository and choose who should have access. Leave the README, license and gitignore options blank. For an existing repository with commits, copy the extracted files into a working clone and use your usual branch and review process.
2. For a new repository, open a terminal in the **extracted project root**. Keep the hidden files, including `.github/`, `.gitignore` and `.npmrc`. Verify that the list includes `public/voice/english-0.15.tar.gz` and excludes local credentials, build output and dependencies.

```sh
git init -b main
git add .
git status --short
```

3. After reviewing the staged files, replace `OWNER` and `REPOSITORY` with your GitHub account or organization and repository name. Sign in to GitHub when prompted.

```sh
git commit -m "Add Know What You Eat Quest 3S prototype"
git remote add origin https://github.com/OWNER/REPOSITORY.git
git push -u origin main
```

[GitHub’s import guide](https://docs.github.com/en/migrations/importing-source-code/using-the-command-line-to-import-source-code/adding-locally-hosted-code-to-github) also covers GitHub Desktop. Recipients can clone the repository or use **Code → Download ZIP**, then follow [Run locally](#run-locally).

### Publish a playable link

This route lets someone open the demo on Quest 3S without running a computer. The included [Pages workflow](.github/workflows/pages.yml) runs only when manually requested. For the Quest feedback revision, complete the [physical wearer check](docs/verification.md#physical-quest-3s-study) and address observed friction before publishing.

1. Publish the extracted source first. Check that the repository supports Pages and Actions. **Treat the demo URL as public**, even for a private repository. Review [GitHub’s Pages visibility guidance](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site) before enabling it.
2. In the repository, select **Settings → Pages → Build and deployment → Source → GitHub Actions**.
3. Open **Actions → Publish Quest demo → Run workflow**. Choose the default branch and run it. The [manual workflow](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/manually-run-a-workflow) must be on that branch. It installs dependencies, runs the unit tests, builds the kitchen, verifies the voice model and publishes only `dist/`.
4. Copy the HTTPS address from the completed deployment. Use the full path, including the final slash, such as `https://OWNER.github.io/REPOSITORY/`. Open that link in Quest Browser and follow the [Quest 3S test](#quest-3s-test). Rerun the workflow to publish later changes.

## Hand off the folder

The source handoff contains the app, tests, documentation, lockfile, project settings and the compressed English model with its [provenance](public/voice/README.txt) and [license](public/voice/LICENSE.txt). Keep the model compressed. Local installs, test output, generated certificates, saved meals and Git history stay out of the archive.

For a fresh ZIP from a reviewed commit, run this from the repository root.

```sh
git archive --format=zip --prefix=Know-What-You-Eat/ --output=../Know-What-You-Eat-Quest-3S.zip HEAD
```

For a desktop walkthrough, open the **Local** URL in a WebGL 2 browser and use the mouse or Tab and Enter. Open [the comparison file](docs/comparison.html) locally to switch between the designs, or read the [XR design review](docs/design-review.md).

## Try it by voice

Choose **Enable voice** on startup and allow microphone access when prompted. If access is blocked, allow it in browser settings and choose **Retry microphone**, or choose **Stop voice** to continue with the controls. The first turn loads an English model from this app (about 39 MiB). The orb shows dots while preparing, a speaker while asking a question and a waveform when it is your turn. Wait for **Listening** before each answer. The current question appears by default and examples stay visible while listening. Say **Help** for more guidance. If a reply is missed, **Try again** appears while the microphone stays open. Select the orb again at any time or say **Stop listening** on your turn to return to manual controls.

While choosing a dish, read calories per serving and the protein, carbs and fat on each rim. The shared **Today** line uses the active profile and logged intake. The muted section of a bar shows intake so far and the bright section shows the serving’s addition. Say **“Help”** for examples.

**“Show micros”** displays iron, calcium, vitamin C, zinc, magnesium and potassium. Ask for one nutrient, such as **“Compare calcium”**, to see its projected total and daily target. The plates stay in place and you can say **“Left”** or **“Right”** at any point in the comparison.

Compare the same nutrient across plates. Both start from the same amount and use the same scale. The track ends at the daily target unless either option would go past it. Then a white tick marks the target and both tracks extend to fit. A dashed track means the total is incomplete. Only logging changes the sunrise on **Today**. Choosing or saving a dish leaves intake unchanged.

| Say                                         | What changes                                                                                                                                                       |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| “Compare protein” or “Which has more iron?” | [One arc per plate](docs/voice-protein.png) shows the addition and the resulting total against the daily target. The guide tells you where to compare the values. |
| “Show captions” or “Hide captions”          | Toggle the question. Examples remain visible while listening. If speech output is unavailable, the question appears automatically.                               |
| “Show details”                              | See [calories and macros](docs/voice-details.png) for the current portion, or daily totals on Today.                                                               |
| “Show micros”                               | Compare [six micronutrients](docs/voice-micros.png) side by side. Say “Compare iron” to focus on one or “Hide micros” to close.                                    |
| “Show recipe”                               | After choosing a dish, see the [ingredients and steps](docs/voice-steps.png) for the selected portion.                                                             |
| “Hide details”                              | Return to the same question. You can also answer directly while the details are open.                                                                              |

Try this sequence with a fresh profile. Give each quoted answer on its own turn.

| Moment                                            | Example replies                                                 |
| ------------------------------------------------- | --------------------------------------------------------------- |
| Try the [sample profile](docs/connected.png)      | “Connect demo app”                                              |
| Identify what is in the fridge                    | “Scan ingredients” → “Tofu” → “See dishes”                      |
| Compare and choose                                | “Compare protein” → “Right” → “Plan this meal”                  |
| Set a [portion and greens](docs/voice-greens.png) | “One and a half” → “Show details” → “Hide details” → “Broccoli” |
| Check the [readback](docs/voice-confirm.png)      | “Save plan”                                                     |
| Log the [saved meal](docs/voice-quick-log.png)    | “Log as eaten”                                                  |
| Check progress                                    | “View micros” → “Hide details” → “Stop listening”               |

### Log a meal in one reply

When the [planned dish](docs/voice-planned.png) is in front of you, say **“Log as eaten”** or **“Log it”**. The app uses the saved portion and ingredients. A checkmark appears on the plate and the sunrise shows updated daily totals. You can finish there. The guide listens for an optional follow-up and closes quietly after 15 seconds if you do not reply.

| What you need           | What to say                                                                                               |
| ----------------------- | --------------------------------------------------------------------------------------------------------- |
| Keep the plan for later | “Later” leaves your intake unchanged.                                                                     |
| Change just the serving | “I had half a serving” keeps the saved greens. Listen to the revised meal, then say “Confirm log”.        |
| Change just the greens  | “I had spinach” keeps the serving. Say “Confirm log” after the readback.                                  |
| Change both             | “I had half with spinach” → “Confirm log”. You can also say “Adjust meal” and describe what changed.      |
| Fix an accidental log   | “Undo log” on Today restores the original plan immediately. You can then change it or leave it for later. |

Use short English answers. **Bowl** and **skillet** work even when ranking changes which dish is on the left. Portions can be half, one, one and a half or two servings. Say **Repeat** to hear a question again. **Go back** closes open details first, then lets you revise a choice. Check the readback when changing a meal because speech recognition can make mistakes. The stop control works even during preparation or speech. Retry voice or use the controls if permission or playback fails.

Microphone input is decoded in a local worker with the [Vosk small English model](https://alphacephei.com/vosk/models). The browser may cache the model. The app does not save audio or transcripts. The app plays [bundled ElevenLabs recordings](docs/recorded-prompts.md). It shows live nutrition figures and meal quantities on screen. If a clip cannot play, the captions and microphone still work. A health app connection is simulated separately. The controller and keyboard flows work with the microphone off.

## Try the journey with controls

1. Select **Stop voice** on startup. On the [welcome screen](docs/health.png), choose **Skip for now** to try the default meal suggestions. To try Maya’s personalized suggestions instead, choose **Connect demo app**. The kitchen opens automatically either way.
2. Select the [fridge](docs/scan.png) or **Scan ingredients**. Look at the white blocks on the lower shelf. Select that tray or the matching **Feta?** card and [choose Tofu](docs/correct.png). **See dishes** offers a [bowl and a skillet](docs/quest-feedback/dishes.png) with calories and macros on each rim. **Details** expands the estimates. [**Micros**](docs/quest-feedback/micros.png) shows all six micronutrients. Select either dish directly.
3. Open [Tofu rice bowl](docs/recipe.png) and choose **Plan this meal**. Try changing the portion or swapping spinach for broccoli. The [3D preview](docs/review.png) responds to each change. **Back** discards the draft. **Save plan** keeps one editable meal and leaves daily intake unchanged.
4. Reload. Select **Log as eaten** on [your saved meal](docs/resume.png) or in **Today**. The [checkmark on the dish](docs/quick-log.png) confirms it counted. If you saved 1½ servings with broccoli, **Today → Details** shows 2,246 kcal including the sample intake.
5. To correct today's latest log, select **Undo log** to [restore the plan](docs/undo.png). Choose **Adjust meal** and [change what you ate differently](docs/quest-feedback/adjust.png). **Save changes** updates the plan without changing intake. **Confirm & log** records the edited meal. **Back** discards the draft. A green absent from the original plan can be logged as eaten but cannot be saved to that plan. Undo is available while there is no other outstanding plan.
6. **Today** lets you manage the health connection and browse earlier meals. Use [**Demo options → Return to kitchen**](docs/quest-feedback/demo-options.png) to return to the fridge while keeping saved data. [**Restart demo**](docs/quest-feedback/restart-confirm.png) requires confirmation and clears this prototype’s saved data in the browser.

## Health app and micronutrients

The [connection](docs/voice-health.png) uses a fictional profile bundled with the app. No health account, real health data or health permissions are involved. The voice orb requests microphone access separately.

1. Say **“Connect”** or select **Connect demo app**. A [ring on the phone](docs/profile-loading.png) fills as the demo loads a goal, recent activity and daily targets. The microphone pauses. **Cancel** returns to the choice without saving the connection.
2. The [bike on the counter](docs/connected.png) represents Maya’s 35-minute ride. Her goal is to build strength. The day starts with 600 kcal and **24 g of protein** remaining after sample meals. The default profile has 640 kcal and 36 g remaining.
3. Correct the white cubes to tofu. The demo gives protein more weight for the strength goal and carbohydrates more weight for the ride. **Crispy tofu rice** moves ahead of the **tofu rice bowl**. Both stay available. The ride adds no calories to the budget or food to the log.

After skipping, use **Today → Health app** to connect later. Say **“My profile”** on Today to manage the connection by voice. **Today → Health profile → Disconnect demo app** restores the original goal and targets. Your planned and logged meals stay intact.

**View micros** shows iron, calcium, magnesium, potassium, vitamin C and zinc. Open **Health profile → Micros** to [compare targets](docs/health-micros.png). On a recipe, meal review or log, inspect the [portion's contribution](docs/recipe-micros.png) to each daily target. On **Today**, see [consumed, target and remaining amounts](docs/micros.png). Older saved meals get estimates for the four new nutrients from their original portions and ingredient choices. Existing values and explicit missing values are preserved.

To try recovery, mark the uncertain ingredient **Not present** and look for dishes. Use **Edit ingredients** to restore it. A new scan always starts with the original fixture.

## Data and limits

- All food amounts, nutrient values and prior intake are illustrative. The ingredient scan is scripted. It does not use a camera, account or nutrition API.
- The profile and meals live in `localStorage` under `kwye.v1`. Browsers, devices, hostnames and ports have independent saves. Use a single tab for the demo. If storage is blocked, the panel warns that progress lasts only for this session.
- A new plan replaces the outstanding plan. Logging changes the status of that same ID. Each local day starts with sample intake, plus meals eaten on that day. Earlier unfinished plans stay available. A missing value is marked **Unavailable** and its aggregate is marked **Partial**.
- The virtual kitchen targets desktop and Quest. The 3D portions are illustrative. Ask for the recipe to check ingredient weights. Outside VR, shelf ray targets are available in manual mode at aspect ratios of 1.45 and above. Below 1.30 manual mode uses a compact panel with bars. Voice mode scales the 3D scene to fit. Type is small on phones.

## Build and verify

These are optional developer checks. The Wi-Fi walkthrough above only needs the development server. To preview a production build on the computer, run the following.

```sh
npm run build
npm run preview
```

The static build is in `dist/`. The preview is local to the computer. Press **Ctrl+C** to free port 4173 before running the tests. Playwright starts its own HTTPS production preview on that port. The development server on 5173 may stay running.

```sh
npx playwright install chromium --only-shell
npm test
```

- `npm run test:unit` covers the model, meal state, spoken answers, timing, cancellation and permission handling.
- `KWYE_VOICE_WAV=1 npm test` on macOS adds a 24-reply test that feeds synthetic speech through the real audio worklet, worker and decoder. This uses the Samantha voice, `say` and `afconvert`. No physical microphone or speaker is used.
- `npm run test:ui` runs the Chromium desktop and emulated WebXR checks. Screenshots go to `test-results/`.
- `npx playwright test tests/xr.spec.js` runs just the stereo Quest 3 emulation. The emulator is injected by Playwright and is absent from the shipped app.

See [verification notes](docs/verification.md) for observed issues, reruns and the hardware checklist. See [AI usage](AI.md) for the source and authorship record.

## Implementation

The application adapts [Stage 2 of the HCI course starter](https://github.com/HCI-TUB/hci-intro-a-frame/tree/39973ab5aa1cbb3778e26cec4b61c1f1da1e17ad/stage-2). It keeps the A-Frame rig, raycasting pattern, local HTTPS setup and production browser testing. The original course examples and landing page are replaced by one scene.

The kitchen and food use procedural geometry. Each place setting groups its 3D meal and ceramic plate, with one cylindrical target around the food and rim. The scene adjusts to the initial usable eye height at VR entry and then stays put. On request, nutrition slips appear on brass posts and a recipe card sits in a wooden holder. The same actions drive the controller rays, desktop pointer and keyboard-accessible DOM. DM Sans is bundled through Fontsource.

`src/main.js` wires rendering and input. `src/spatial.js` arranges the scene. `src/serving.js`, `src/greens.js` and `src/props.js` build the objects. `src/plate-rings.js` maps the nutrition arcs onto the plate bevel. `src/nutrition-display.js` derives the arcs, requested amounts and spoken summaries from the same portion. `src/voice-orb.js` renders the voice state and respects reduced motion.

`src/dialogue.js` maps each answer to allowed actions. `src/speech.js` manages turn taking and `src/local-recognition.js` loads the decoder on demand. See the [model provenance](public/voice/README.txt) and [license](public/voice/LICENSE.txt).

`src/fixtures.js` defines Maya’s sample profile and daily targets. `src/health.js` supplies the progress messages and profile summary. `src/session.js` handles navigation and persistence. `src/model.js` calculates recipes, rankings and totals from the fixtures.

The build writes dependency notices to `dist/THIRD-PARTY-NOTICES.md` and copies the [DM Sans](public/licenses/DM-Sans.txt), [uuid](public/licenses/uuid.txt) and [speech model](public/voice/LICENSE.txt) licenses into `dist/`. Keep these files with the deployed app.
