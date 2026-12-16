# Know What You Eat · A voice-guided kitchen

16 December 2026 · Heuristic review, desktop captures and stereo Quest 3 emulation

[Compare the designs](comparison.html) · [See the test record](verification.md) · [Run the prototype](../README.md#run-locally)

## Where to look

The dinner decision happens at the counter. In the [previous version](rings-before/voice-dishes.png), the wearer had to match two elevated labels to the dishes below them. A question bar repeated the spoken prompt above both meals. Even with fewer buttons, the information sat in a different place from the food.

The kitchen puts the nutrient bars on each plate. A small voice orb stays in one place above the counter. There is one question per turn. The wearer can look at the food while listening, ask for a single figure or request a written breakdown.

![The listening orb above two dishes with three macro bars and two micronutrient bars on each front rim.](voice-dishes.png)

## One decision before the fridge

The [first view](health.png) puts a phone between a market bike and a bowl of food. The guide asks whether to use the demo health app or skip. The two props show what connects a day’s activity to a meal. Neither is a goal the wearer has to select. Skipping goes straight to the fridge, and the same connection remains available from Today.

After “Connect”, the [phone’s progress ring](profile-loading.png) follows the goal, activity and nutrition targets as they load. It advances in steps when reduced motion is enabled. The voice orb stays in place and the microphone pauses. A single Cancel control returns to the choice. The app saves the connection only when all three steps finish.

The [bike takes the phone’s place](connected.png) while the guide introduces Maya. The rim pairs her 35-minute ride with the 24 g of protein left in her sample day. The next question is whether to scan the fridge. This leaves time to consider the recap without requiring a separate confirmation or a tour of the nutrient targets.

The two dishes stay available. With the default profile, the tofu bowl comes first. With Maya’s strength goal and ride, the skillet comes closer to her remaining protein and carbohydrate targets. This ranking illustrates how the prototype uses a fictional profile. It makes no claim about what someone needs after a workout.

## Why the arcs face forward

A bowl obscures the back of a horizontal ring from a low viewing angle. The plate has a sloping dark rim with three equal tracks facing the wearer. Protein, carbs and fat keep the same positions, names and colors. The lettering curves with the ceramic and stays fixed when the wearer leans.

The [first version of the rim](portion-before/voice-dishes.png) showed the serving in isolation. The wearer had to remember the day’s intake and do the addition. The [updated rim](voice-dishes.png) starts both dishes at the same intake. A narrow divider separates what has counted today from the bright addition. The plus sign and amount let someone compare servings without relying on color. The [separate key](micros-before/dishes.png) is gone. The guide explains the bright section when asked for help.

Each nutrient has its own daily target. Both dishes use the same scale for that nutrient. When either would pass the target, a white mark shows where the target falls on both tracks and leaves room to show the full addition. An incomplete history gets a dashed track. A known serving amount remains visible even when the new daily total cannot be calculated.

Iron and calcium have their own progress bars below the macros. Saying [“Show micros”](voice-micros.png) or choosing [Micros](dish-micros.png) keeps these two bars fixed. Four more take the place of the macros. Two columns leave space for the longer names and the milligram amounts. The [earlier tables](micros-before/voice-micros.png) required looking away from the plates. Now the wearer can keep looking at one dish, ask about a single nutrient for its projected total, or choose either dish immediately. No comparison changes the meal log.

| Intent                                 | Response                                                                                                                                                                                   |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [Compare protein](voice-protein.png)   | One arc spans each front rim. Both amounts stay visible together, and the guide reads them from left to right. This gives another way to compare small differences.                        |
| [Choose a green](voice-greens.png)     | Spinach and broccoli appear in separate bowls. The chosen dish stays on its side of the counter. Its serving and nutrition update together.                                                |
| [Check a serving](voice-details.png)   | “Show details” brings out a slip for calories and macros. “Show micros” changes the [plate rims](voice-micros.png) during comparison. The wearer can answer the pending question directly. |
| [Read the recipe](voice-steps.png)     | A wooden stand holds the recipe beside the meal. Ingredient weights reflect the portion and green chosen so far.                                                                           |
| [Check what counted](voice-logged.png) | The sunrise marks daily progress including sample intake. The other plate shows the saved or eaten meal. “Show totals” gives consumed and remaining amounts. Only logging changes intake.  |

## Logging a saved meal

The earlier voice walkthrough took four replies to log a meal. After “Log as eaten”, the wearer still had to recall the serving, name the greens and confirm the log. This created two opportunities to change something they had already chosen.

Now the [saved dish](voice-planned.png) shows its portion and greens on the rim. **“Log as eaten”** records exactly that meal in one turn. [The same dish](voice-quick-log.png) stays in place. A checkmark and the word “Logged” confirm the change alongside the updated daily arcs. The guide acknowledges the log and makes undo available. Silence ends the conversation quietly.

If something changed, the wearer can say **“I had half a serving”**. The saved greens carry over. A [short readback](voice-log.png) lets the wearer check the change before recording it. **“Undo log”** puts the original plan back immediately. The controller places Undo away from the previous Log target to protect against a second press.

## Keeping the wearer in control

- Selecting the microphone activates voice. The orb shows preparation, speech and listening through different glyphs and a short state label. The waveform indicates when to speak. It does not show measured sound levels. The orb honors reduced motion. Select it again at any point to stop. A hidden tab or 15 seconds of silence pauses voice.
- “Show captions” reveals the [current question](voice-captions.png) without changing the open comparison. “Hide captions” clears it when speech output is available. If synthesis is missing or reports an error, a question appears automatically. “Help” gives examples. “Repeat” asks again.
- The [optional connection](voice-health.png) is independent of microphone permission. The wearer can ask to hear the sample targets before connecting. During [ingredient correction](voice-ingredients.png) the uncertain tray is highlighted. Saying “tofu” resolves it in one reply.
- A lookup preserves the pending choice. “Go back” closes open details first. The guide reads back the serving and greens before asking to [save a plan](voice-confirm.png). “Later” keeps the plan and leaves intake unchanged. [Undo log](undo.png) restores the original plan when no newer plan would be overwritten.
- Controller rays, the desktop pointer and the keyboard remain available. Aiming highlights the dish or rim. A press selects it. During a spoken turn, a stationary beam disappears after 1.2 seconds so it won't cross the meal. Moving the controller brings it back. Stopping voice restores manual controls. Secondary dialogs and narrow desktop layouts keep a reading surface. The app decodes English locally and saves no audio or transcript.

## Spatial choices to check in a headset

Each place setting sits 39 cm from center and 1.38 m ahead. The orb is 1.36 m ahead and about 11 degrees above the level entry gaze. The worktop is roughly 55 cm below initial eye height. The headset supplies the view. Entry height is sampled once, so turning and leaning do not drag the kitchen around. No walking or dwell selection is needed. The desktop preview tilts the worktop and room slightly to show the food.

The review used [Meta's hit target guidance](https://developers.meta.com/vr/design/styles_inputs_hit_targets/), [Meta's typography guidance](https://developers.meta.com/vr/design/styles_typography/) and the [W3C XR accessibility user requirements](https://www.w3.org/TR/xaur/#various-input-modalities) to consider aiming, reading and alternative inputs. The design has not undergone a platform compliance or accessibility audit.

## Wearer study

Give first-time users a dinner task without teaching the commands. Include seated and standing participants, different English accents and a quiet room followed by ordinary kitchen noise. Let people stop immediately if they feel uncomfortable. Observe the task before asking how it felt.

On the first visit, check whether people understand whose data they are seeing, what happens if they skip and how to cancel. Once they see the dishes, ask why the skillet or bowl appears first and whether they feel free to choose either.

1. Can they tell when to answer, whether the microphone is on and how to stop it? Record first-turn delays, interruptions, missed answers, repetitions and any need for help. Ask which part of the arc has already counted and what the bright section would add. Can they compare magnesium, find the projected total and choose a dish without losing their place?
2. Can they correct the cubes, compare protein and choose the skillet after a ranking change? Check the readability of the curved words and endpoints from both sides while leaning. Can they find captions and stop the guide without coaching?
3. Can they log 1½ servings with broccoli in one reply, undo it and change just the serving? Ask what counted toward the day and which ingredient stayed the same. Include a negative answer and record unintended commits separately from recognition errors.
4. Ask how it felt to make a change, whether any language felt judgmental and which moment was easiest to understand. Check fatigue, frame pacing, echo and comfort through real lenses.

No participant or physical headset results are claimed.
