# Know What You Eat · Quest interaction review

The current design addresses feedback from the demo. Earlier screenshots and the [comparison](comparison.html) document previous iterations. The [verification record](verification.md) distinguishes automated checks from the pending wearer study.

## Voice and discoverability

The question appears by default beside the voice orb. While listening, a short line shows acceptable replies. The serving question names all four supported sizes. “I'd like one and a half portions”, “make it half” and “the one on the left” are accepted in the relevant step. The recognizer and dialogue share a limited vocabulary. Whole-answer matching keeps negations and mixed requests from committing a meal.

After one unrecognized reply the question stays active and examples reappear. A second miss stops voice and returns the wearer to the controls with **Retry voice**. Captions can be toggled. Examples remain visible during listening, including when prompt audio is muted. The [bundled voice recordings](recorded-prompts.md) start on the wearer’s gesture and play before the microphone opens. Captions support recovery when playback is unavailable.

[Voice prompt](quest-feedback/voice-prompt.png)

## Comparing food

Each dish’s front rim shows its calorie estimate and protein, carbs and fat. One **Today** line uses the active profile and logged intake. A partial intake is labeled as such. The known serving estimate remains visible. **Micros** opens all six micronutrients and preserves the plate positions.

The same nutrient scale on both plates supports comparison. The muted segment represents intake so far and the bright segment represents the proposed serving. A target mark appears when an option exceeds the target. Choosing or planning a dish leaves intake unchanged.

[Dish comparison](quest-feedback/dishes.png) · [Micronutrients](quest-feedback/micros.png)

## Adjusting and logging

**Log as eaten** records the saved meal in one action. **Adjust meal** opens a single draft with the saved serving and greens. **Save changes** updates the plan only. **Confirm & log** records the edited meal once. A green absent from the original plan can be recorded as eaten, and the draft explains why it cannot be saved to that plan. **Back** discards the draft. **Undo log** restores the original saved portion and greens when no newer plan would be overwritten.

The explicit distinction between saving and logging gives the wearer control over the effect of an action. A visual readback precedes a spoken confirmation. The recorded voice asks the wearer to review the current serving and greens.

[Meal adjustment](quest-feedback/adjust.png)

## Navigation and comfort

**Demo options** stays in a secondary position in the forward view. **Return to kitchen** opens the fridge and preserves the profile, plan and log. The menu warns when returning will discard unsaved edits. **Restart demo** asks for confirmation before clearing the demo data in this browser. Cancel returns to the previous view. Contextual **Back** remains available for recipe and comparison navigation.

[Demo options](quest-feedback/demo-options.png) · [Restart confirmation](quest-feedback/restart-confirm.png)

The design follows recognition, visibility of system status, error recovery and user control from [Nielsen’s heuristics](https://www.nngroup.com/articles/ten-usability-heuristics/). Stable placement and limited head movement follow [Meta’s comfort guidance](https://developers.meta.com/vr/design/comfort/). Both controller and desktop paths use the same labels.

## Wearer study

Give a first-time wearer the dinner task without teaching commands. Record first-turn success with audio muted, retries, coaching, seated and standing calorie readability, accidental commits, and whether the wearer can find restart and reconnect. Ask the wearer to adjust without logging, then confirm and undo. Physical Quest 3S observations remain pending. The automated stereo emulator cannot establish lens readability, live recognition or comfort.
