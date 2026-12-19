# AI use record

## Recorded voice prompts

Codex used ElevenLabs V4 through the ElevenLabs connector to record the dialogue in the Sarah voice. See the [recording script and clip inventory](docs/recorded-prompts.md). Playback uses bundled MP3s.

## Quest feedback revision · 19 December 2026

Codex implemented the user-approved voice guidance, calorie display, meal adjustment and demo navigation changes. It updated the tests, walkthrough and interaction review and captured the new screens from the running app. Automated speech used synthetic audio. A physical first-time-wearer study remains pending and is recorded in [verification](docs/verification.md).

- **Project:** Know What You Eat, Group R, TU Berlin HCI
- **Date:** 14–16 December 2026
- **Tool:** OpenAI Codex, GPT-6, including coding subagents

## Inputs and decisions

The supplied document, `Know-What-You-Eat-Prototype-Handoff.md`, identifies itself as drafted with Codex on 14 December 2026. It informed the flow, comparison and correction behavior, example nutrition arithmetic, pilot task and completion checks. The user selected prototype planning, the course starter in the empty workspace, a virtual kitchen, and desktop plus physical Quest 3 or 3S as the target environments.

The implementation prompt was “Please implement the plan.” The approved plan was to implement one WebXR scene with goal setup, simulated scanning, correction, dish ranking, review, local planning and consumption logging, then test it and document limitations. The handoff and original planning conversation contain the full prompt context. The short task descriptions below summarize the delegated work.

## Contributions

- Codex adapted the course starter, implemented the app, and wrote the run guide, tests and verification record. Treat all new project code as AI-authored unless a later human revision is explicitly documented.
- Coding subagents built the procedural kitchen and food props, drew the ingredient, goal and meal illustrations in Canvas 2D, implemented fixture-based recipe and nutrient calculations and wrote model, mouse and emulated-controller tests.
- The primary agent combined those modules, implemented the screen layouts, interaction targets, draft and storage behavior, pointer and controller input, and revised the layout after browser review.
- The starter supplied the original scene and input patterns, npm setup, Vite HTTPS configuration and Playwright scaffold. A-Frame, Three.js, Vite, DM Sans, Playwright and IWER are third-party dependencies. The icon, UI and scene artwork were drawn in code. The PNGs in the verification notes are actual browser captures.
- No presentation, recording or public deployment was produced as part of this prototype.

## Follow-up on 14 December 2026

The user requested an onboarding step to connect a health app for personalization and asked to include micros in tracking. Codex added a simulated connection using sample daily targets, the original phone illustration, comparison and progress views for six micronutrients, and tests for those flows and older snapshots. No external health service or live health data was involved.

## XR design iteration

The user asked for a human-centered review, more visual communication where useful, and implementation. Codex reviewed the browser flow, consulted the XR guidance linked in the [design review](docs/design-review.md), and redesigned the interface and interactions. Coding subagents contributed the shelf targets, artwork, serving geometry, state recovery, unit tests and additional Playwright coverage. The primary agent integrated them, revised the panel and controller behavior, checked the screenshots and assembled the comparison. The observations and recommendations are AI-generated.

## Spatial and voice iteration

The user asked to compare actual 3D dishes with nutrition information anchored to each one, and to ask a single question before waiting for a voice answer. Codex designed and implemented the place settings, labels, progressive questions, readback, local recognition, spoken nutrient comparisons, browser checks and review materials. Coding subagents contributed the procedural dishes and props, turn handling, speech pipeline and tests.

The [Vosk English model](https://alphacephei.com/vosk/models) and vosk-browser are third-party resources. The packaged model was repacked for the browser. Its [source and license](public/voice/README.txt) are included. The audio checks used macOS-generated English speech and silent simulated prompt output. Generated clips are excluded from the source delivery.

## Voice and nutrition refinement on 15 December 2026

The user asked to reduce visible controls and text during voice turns and reveal nutrition details on demand. Codex designed the gauge and comparison views, linked requests to the pending turn, revised feedback and checked the result in Chromium. Coding subagents contributed the intent parser, bowl models, compact fallback and automated checks. The comparison uses captures of the prototype before and after the change.

## Plate and voice iteration on 16 December 2026

The user asked to integrate nutrition into the dishes and replace the question bar with a subtle voice orb. Codex built the sloped ceramic rims, mapped the nutrition display onto them and revised the viewing angles, physical props and interactions. Coding subagents contributed the orb shader, caption commands and speech scenario assertions. The primary agent integrated these changes and checked the visible geometry, interaction targets, spoken lookups and app captures.

## Health onboarding on 16 December 2026

The user asked for a simulated profile import that personalizes meal planning without asking for a goal. Codex designed a fictional profile for Maya, built a 3D market bike and added progress to the phone. Coding subagents contributed the profile state, recommendation weights, speech commands, compact interface and tests. The sample targets, activity and ranking choices illustrate the interaction. No health service or personal health records were used.

## Logging a saved meal on 16 December 2026

The user asked to stop repeating serving and ingredient questions when logging meals. Codex updated the voice, controller and keyboard flows, placed the saved portion and logging confirmation on the dish, and made it possible to undo in one action. Coding subagents contributed the session logic, voice grammar, correction handling and automated tests.

## Previewing a serving on 16 December 2026

The user asked to distinguish intake from each dish’s contribution, show the grams added and include micronutrients. Codex updated the ceramic rims, voice guidance, manual controls and comparison views. Coding subagents contributed the shared progress calculation, the compact layout, the detailed estimates and regression tests. Iron and calcium are visible on both rims. All six micronutrients can be compared on request.

## Micronutrients on the plate rims on 16 December 2026

The user asked for micronutrient bars on the plates, removal of the standalone legend and a brief, low-friction interaction. Codex tried two different layouts for six bars, kept iron and calcium anchored across views and moved the explanation to voice help. Coding subagents contributed tests for the rendered tracks and the desktop, speech and controller flows.

## Quest 3S handoff on 16 December 2026

The user requested a shareable ZIP and setup instructions for Quest 3S. Codex updated the README and headset checklist, added a manual GitHub Pages workflow, included dependency notices in the build and prepared the source archive. A coding subagent reviewed the handoff contents.

## Verification and human review

Codex ran the checks described in [the verification record](docs/verification.md). The design iteration was a software-assisted heuristic review. No participant finding, human code review, team-authored revision or physical headset result is claimed here.

Before course submission the team should retain the original prompt conversation and handoff, record any human changes and actual on-device results, and check this disclosure against the course's current requirements.
