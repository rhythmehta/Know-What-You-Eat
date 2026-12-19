# Prototype verification

## Quest feedback revision · 19 December 2026

The revision adds caption-first guidance, natural serving and position phrases, calorie labels, a unified meal draft and a separate demo menu. The [interaction review](design-review.md) explains the design decisions.

**Automated checks passed.** On macOS arm64, `KWYE_VOICE_WAV=1 npm test` passed 64 Node tests and 14 production browser scenarios. These include 25 synthetic spoken turns and a stereo Quest 3 emulation. The speech test uses the local decoder with generated audio and a stubbed prompt output. `npm run build` also passed. Vite reported large chunks for the 3D framework and on-demand decoder.

### Physical Quest 3S study

**Pending.** No first-time wearer or physical headset was available for this revision. Give the wearer the task “Find a dinner that fits your day, adjust it, then log it.” Do not teach commands. Record the headset and Browser version, date, and test conditions.

| Observation | Result |
| --- | --- |
| Answer first prompt with audio muted | Pending |
| Retries and coaching needed | Pending |
| Read dish calories seated and standing | Pending |
| Adjust and save without logging | Pending |
| Confirm once and undo the log | Pending |
| Find Restart demo and reconnect | Pending |
| Comfort, clipping or missed speech | Pending |

Use the observations to fix friction before dispatching **Publish Quest demo**. The emulator and synthetic speech checks cannot establish physical readability, comfort or live microphone performance.

## Earlier verification record

16 December 2026 · macOS arm64 · Node.js 23.10.0 · npm 10.9.2 · A-Frame 1.8.0

[Start the demo](../README.md#run-locally) · [See the interaction review](design-review.md) · [Compare the previous and current versions](comparison.html)

## What was checked

The suite includes **60 Node tests** and **13 production browser scenarios**. The walkthrough starts with the optional profile, corrects the white cubes in the fridge, compares dinner options and saves a meal. It exercises both logging the saved meal in one action and changing the actual portion. All captures come from the working app. Headset comfort and live speech accuracy still need a wearer study.

The on-plate micronutrient update passed all 60 Node tests and five targeted production scenarios covering pointer input, resizing, keyboard navigation, generated speech and stereo Quest 3 emulation. The earlier full run passed all 13 scenarios before the change to the rims.

| Check                         | Coverage                                                                                                                                                                                                                                                                                                                                                  |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 60 Node tests                 | Profile import, ranking, progress before and after logging, undo, older profiles, ingredients, meal identity, corrections, missing values, local dates, shared arc scales, split colors, rim visibility and texture reuse, orb alignment, speech and recovery.                                                                                            |
| 11 Chromium desktop scenarios | Production build over local HTTPS with software WebGL. Pointer tests project real geometry to the canvas and wait for a ray hit before pressing. They check the shelf, meal bodies, a ceramic rim, showing and hiding estimates, health setup, quantities, persistence, backtracking, keyboard focus, reset, undo and fallback when voice is unavailable. |
| 1 synthetic speech scenario   | The optional macOS check injects 23 spoken replies from the Samantha voice. The audio worklet, local decoder, dialogue, scene updates and persistence run in Chromium. Speech synthesis output is stubbed so no sound is played.                                                                                                                          |
| 1 emulated Quest 3 scenario   | IWER 2.9.2 runs a stereo WebXR session with simulated controller aim and trigger events. Both hands participate in scanning, correction, planning and logging. The test checks both eyes, aiming markers, meal identity, micros and restoration after exit.                                                                                               |

Run `KWYE_VOICE_WAV=1 npm test` on macOS to include the generated speech scenario. The regular suite skips the macOS speech generator. The browser test server builds a production preview on port 4173. Vite reports large chunks for the 3D framework and the on-demand decoder. The 39 MiB model is loaded separately when voice is first activated.

A separate clean copy installed all dependencies using the local npm cache. All 60 Node tests passed there, the production build succeeded and the bundled English model matched the original file byte for byte. On a new machine, use the online installation in the [Quest setup guide](../README.md#run-locally).

## Dish previews

The [default comparison](dishes.png) starts at 84 g protein. Under the default profile, the tofu bowl adds 32 g and the skillet adds 21 g. The projected totals are 116 g and 105 g against 120 g. The [micronutrient comparison](dish-micros.png) includes 844 mg and 754 mg of potassium. The browser checks that the two dishes keep their positions and the saved state stays unchanged. A keyboard user can open Micros with Space and select a dish directly.

At 879 × 655 with Maya’s profile, the [two feta dishes](feta-preview.png) show 14 g and 18 g of added protein. In [Micros](feta-micros.png), the bowl would take calcium to 1,090 mg. Both tracks show a white mark at 1,000 mg, so the extra 90 mg stays visible.

- A scene test saves the tofu bowl, returns to the choices, logs it and returns again. The baseline stays at 84 g while planned and becomes 116 g once logged. Undo restores the original two previews.
- A separate calculation check covered 32 comparisons using both profiles, tofu or feta, spinach or broccoli and zero to three logged meals. All 640 estimates matched the portion and daily totals. Both sides shared a scale for each nutrient, including 280 cases where the starting intake had reached the target.
- The renderer test inspects the widths and opacity of both segments on the actual rim canvas. It checks five bars in the overview, six in Micros and one when asking about iron. The iron and calcium tracks keep their coordinates between the overview and Micros. Both views reuse the same texture, and hovering leaves the artwork untouched.
- With an explicitly missing iron value in a logged meal, the preview keeps the known serving amount, marks the daily intake as partial and omits the projected total.

## Voice walkthrough

The test starts on the [connection question](voice-health.png) and activates the microphone control once. “Connect demo app” starts the import. The test rejects any microphone request while the profile loads. The [recap](voice-scan.png) names Maya, reports 24 g of protein remaining and asks about the fridge.

The test supplies **scan ingredients**, **tofu** and **see dishes**. It asks to [show micros](voice-micros.png) on both dishes, then requests [compare protein](voice-protein.png). It checks that the guide gives the skillet’s 21 g and the bowl’s 32 g in display order. It chooses the right dish and proceeds to plan.

At the [greens question](voice-greens.png), the only control is the voice orb. The two vegetables are 3D references. “Show details” reveals [765 kcal and 48 g protein](voice-details.png) for the current 1½ servings with spinach. “Hide details” removes the slip. The test checks that the current turn and portion are unchanged and exact amounts are absent again. “Broccoli” changes the meal and leads to [confirmation](voice-confirm.png).

“Do not save plan” leaves storage untouched. “Save plan” creates the [planned serving](voice-planned.png). “Do not log” leaves that plan intact. A single “Log as eaten” records the saved 1½ servings with broccoli and preserves the nutrient snapshot. The [logged plate](voice-quick-log.png) gets a checkmark. The voice acknowledgment mentions undo and asks no question.

“Undo log” restores the plan. “Adjust meal” opens the saved portion. “Half” changes just the quantity and retains the broccoli. “Spinach” changes only the greens. The [readback](voice-log.png) reflects both edits. “Do not confirm log” keeps the original plan unchanged. “Confirm log” updates the same ID. “Stop listening” ends the conversation. The test checks that all input tracks ended.

A separate decoder check reproduced ten generated replies exactly, including “connect”, “skip”, “no thanks”, “do not connect”, “disconnect” and “scan ingredients”. All ten input tracks ended. Only synthetic audio was tested. Recognition in a busy kitchen, physical microphone permission prompts, actual prompt playback and speaker echo remain open.

## Spatial and interaction checks

- An earlier [stereo check](voice-stereo.png), before the onboarding change, combined simulated triggers and generated voice input. Both rims and the orb projected inside both eye views. The controller beam disappeared while resting and returned when voice stopped. The current suite checks the new connection separately with stereo controllers and with generated voice input.
- In the [previous version](rings-before/voice-dishes.png), the question and two sets of gauges were above the food. The new [comparison](voice-dishes.png) places the macro arcs on the ceramic rims. The browser test opens the [right-hand recipe](right-recipe.png) through its curved rim, doubles the serving and verifies the group's exact position, visibility, rim parent and new portion.
- The [geometry test](../tests/spatial.test.js) covers 56 projections. It combines two target profiles and four information states with three desktop aspect ratios and two eye offsets at each of two headset heights. For each view it casts five rays per rim across the split bars and five more across the lower micronutrient line. It checks that the rays reach the correct glaze first, the points stay in the frame and the plates stay in order. Text readability through the lenses needs a physical test.
- The orb and its target now scale together in narrow views. At each entry pose the test checks that their centers match. The resize scenario also samples nine points per manual setup control at 1440 × 900, 1024 × 768 and 390 × 844. Small windows use the compact layout for manual controls. Voice mode fits both place settings within the viewport. Type remains small on phones.
- At 390 × 844 a separate development check clicked the projected center of the visible orb after a negative spoken answer. Voice stopped and the unconfirmed meal stayed out of storage. The [recipe card](voice-steps.png) now sits in a small wooden holder so the worktop clears the bottom line of text.
- In the emulator, 1.26 m eye height anchored the detail surface at 1.20 m. It stayed there after eye height changed to 1.58 m, then returned to 1.55 m on exit. The place settings use the same fixed reference. The headset view keeps the kitchen level.
- A double click on **Log as eaten** records one entry directly from the kitchen or Today. A double click on **Undo log** restores the original serving, substitution, nutrients, date and ID after reload. A new plan prevents undo from overwriting that plan.
- A scene test checks both plate positions before and after a log. The meal stays put, the rim updates from “Planned” to “Logged” and Undo stays outside the previous trigger target. In voice mode only the orb remains interactive. Optional follow-up timeouts and stale microphone callbacks are tested with a controlled clock.
- In the [stereo dish comparison](dishes-stereo.png), the left controller opens [Micros](micros-stereo.png) and the right selects the bowl directly. The log stays empty until the saved broccoli bowl is logged in one trigger press. The test checks the original meal ID and nutrition snapshot, a daily total of 1,984 kcal and 118 g protein, and 2,724 mg potassium. The emulator renders at 400 × 450 per eye with the head raised from its initial seated position.
- The comparison covers seven moments at 1280 × 720. The additional [caption](voice-captions.png) and [recipe](voice-steps.png) captures use scripted replies injected after speech recognition. The main voice captures use generated audio.

## Optional connection and tracking

- The [first visit](health.png) offers one optional simulated import. No goal selection is required. Skipping opens the fridge with balanced suggestions. Canceling before completion leaves the prior save untouched. The [progress capture](profile-loading.png) used a longer delay to hold the scene for a screenshot. The app advances every 900 ms for three steps.
- The [connected kitchen](connected.png) shows a 35-minute ride and 24 g of protein remaining. Reloading keeps the profile and skips the introductory recap. With the same corrected ingredients, the skillet moves ahead of the bowl. A separate ranking test holds the goal and remaining targets constant and varies only the ride.
- Connecting from Today and then disconnecting preserves the meal ID, portion and greens. Disconnecting restores the previous goal, including goals chosen in an older version. The progress calculation handles incomplete protein values and distinguishes planned from eaten quantities.
- The [meal breakdown](recipe-micros.png) shows the contribution of the chosen recipe, portion and greens to each daily target. The [daily breakdown](micros.png) excludes planned meals.
- A saved profile from the earlier prototype opens directly in the kitchen. The compatibility check covers adding the four new estimates, retaining an explicitly unknown calcium value and showing a partial aggregate.

## Example checked end to end

The [saved meal](planned.png) is 1½ servings of the tofu rice bowl with broccoli, estimated at 786 kcal. [Logging it as planned](quick-log.png) brings the day to 2,246 kcal. **Undo log** restores the 1,460 kcal starting total. The following table shows the [adjusted log](logged.png) for half a serving with spinach. The seed values stay separate.

| Measure       | Before and after saving | Added at confirmation | Total after reload |
| ------------- | ----------------------: | --------------------: | -----------------: |
| Energy        |              1,460 kcal |              255 kcal |         1,715 kcal |
| Protein       |                    84 g |                  16 g |              100 g |
| Carbohydrates |                   180 g |                27.5 g |            207.5 g |
| Fat           |                    48 g |                   9 g |               57 g |
| Iron          |                   10 mg |                1.5 mg |            11.5 mg |
| Calcium       |                  610 mg |                100 mg |             710 mg |
| Magnesium     |                  210 mg |                 80 mg |             290 mg |
| Potassium     |                2,020 mg |                422 mg |           2,442 mg |
| Vitamin C     |                   46 mg |                 14 mg |              60 mg |
| Zinc          |                    7 mg |                  2 mg |               9 mg |

## Physical Quest check still pending

No physical headset was available during the automated run. Follow the [connection instructions](../README.md#run-locally) and the [short Quest 3S test](../README.md#quest-3s-test) before the checks below. Record the date, headset and OS, Browser version, connection method, input used and any friction you encounter.

- [ ] Enter VR seated, then re-enter standing. Check that you can distinguish the intake, serving and target mark from both sides. Read the grams and milligrams with each eye. Compare one nutrient on both dishes and check that the orb stays easy to locate.
- [ ] Activate voice, allow the microphone and listen to each prompt. Test interruption, silence, a negative answer and switching to a controller. Record model startup, time to respond, missed words, screen or speaker overlap and unexpected actions.
- [ ] Point with each controller. Check that hovering highlights a target and only the trigger selects it. Read the overview and all six bars in **Micros** without leaning in. Confirm that iron and calcium stay in place as you switch.
- [ ] Try skipping, canceling and connecting the demo health app. Check how easy it is to read each stage, reach Cancel and tell when the microphone resumes. Ask what Maya’s ride changed. Correct the ingredient, compare dishes and adjust the plan. Check whether a green swap and a change to half a serving are clear on the counter.
- [ ] Reload on the same address. Say “Log as eaten” and check that the dish stays in place, the daily rings update, and no new question is asked. Verify that silence closes the microphone without a retry prompt. Check repeated input and reload for duplicates.
- [ ] Try “Undo log” followed by “I had half a serving”. Listen for the original greens in the readback. Change only the greens, confirm the log and compare the totals above.
- [ ] Undo the latest log and verify that the original plan returns. Exit VR and verify that the browser view returns. Record any clipping, input errors, discomfort or dropped frames.
