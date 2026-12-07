---
status: approved
---

# Design brief: Cuff at heart level (working title)

<!-- Filled in by plan-lens from the learner's interview. Uses the learner's words. Values the learner didn't choose are marked (default). -->

## The one spatial moment
I'm beside Dad in the living room. He sits in a chair next to a small table, his cuffed arm on a small pillow. I grab his forearm and drag it until the cuff meets a fixed heart-level line drawn on him. While it's off, the Lens says what to do and why: "Raise Dad's arm slightly. Cuff is approximately 6 cm below heart level. This could make the reading appear about 5 mmHg higher than it really is." At heart level it turns green: "Perfect! Dad's arm is now at heart level."

## Why it belongs on glasses
- Uses: draws in the world (the heart line and cuff outline sit on Dad at real size) and leaves your body free (both hands stay on Dad's arm and the cuff).
- Why it's better than the phone or laptop version: heart level is a height on a real body. A phone can't show it on Dad while your hands are busy positioning his arm, and the Lens shows the cost of getting it wrong (mmHg) as you move.

## Product or overlay
- Type: overlay. It responds to a real person and a real cuff.
- What the real version would sense: Dad's heart level (mid-sternum) and the height of the cuff on his upper arm. The real version reads the values from the monitor, which the user would type in or the monitor would send.
- Stand-in for the preview:
  - Dad is a simple, friendly 3D model of an older man, seated in a chair beside a small table, with a pillow under his arm.
  - His upper arm, forearm and blood pressure cuff are separate parts, so the arm moves cleanly. Simple and friendly matters more than realistic.
  - Readings are hard-coded sample values, always labelled "Sample reading", e.g. 128/78 pulse 72, then 124/76 pulse 70 (default values).

## Where things live
- Where the user is looking during the main task: down at Dad's arm, the cuff and the table, about 60–90 cm away, standing or sitting beside him.
- Dad, chair, table, pillow: real size, on the floor, in front of the user at start, about 90 cm away and a little to one side (default).
- Heart-level line: a horizontal line fixed at Dad's mid-sternum (the AHA reference point). It stays fixed while the arm moves, and is about 60 cm long, reaching from his chest across to the cuff (default).
- Cuff outline: a subtle outline around the upper arm showing where the cuff should sit.
- Alignment indicator and coach card: beside the cuff, at cuff height, about 10 cm out from the arm (default). The main instruction is large; the supporting feedback is smaller and secondary. Card about 24 × 12 cm (default).
- Countdown, results and report: on a card above the table next to Dad, slightly below eye level, about 70 cm from the user, about 30 × 20 cm (default).
- Demo-mode label: small, at the top of whichever card is showing.

## Hands and input
- Move Dad's arm: grab the forearm and drag it up or down. Vertical only; the pillow stays visible underneath.
- Pinch buttons: "Position confirmed", "Start measurement", "Take second reading", "Restart".
- Targets are big and highlight when aimed at.
- Voice: none.

## When things show
- Heart line, cuff outline, alignment indicator, coach card: show from the start until "Position confirmed", then hide.
- Main instruction and supporting feedback: while the cuff is off heart level. Too low: "Raise Dad's arm slightly." Too high: "Lower Dad's arm slightly." The distance in cm and the estimated mmHg error update as the arm moves.
- At heart level: green check, "Perfect! Dad's arm is now at heart level.", and the error text goes away. "Position confirmed" shows only while the cuff is at heart level.
- After "Position confirmed": the green checkmark shows briefly with "Great! The arm is at heart level.", then fades.
- Preparation: a short checklist (the AHA 2019 home protocol, Table 9). It stays long enough to read, then fades.
  - "Make sure Dad is relaxed and seated comfortably:"
  - "Back supported by the chair"
  - "Both feet flat on the floor, legs uncrossed"
  - "Cuff on his bare upper arm, not over a sleeve"
  - "Arm resting on the pillow"
  - "No talking from now until both readings are done"
- Quiet rest: a countdown before the first reading, 5 minutes in real use, titled "Quiet rest: no talking". It can't be skipped by accident. "Start measurement" appears only when the countdown ends.
- Measuring: a simple animated countdown stands in for the monitor. The cuff stays visible and the alignment guides are gone.
- First reading: systolic, diastolic and pulse, labelled as sample readings.
- Wait: a countdown, "Please wait at least one minute before taking the second reading." Real use: 60 s. "Take second reading" appears only when the countdown ends.
- Review: both readings side by side, labelled as sample values, then a confirmation that both readings were recorded.
- Report ("Blood Pressure Reading Report"):
  - "Dad" and the date and time, filled in automatically (default; no name entry);
  - first reading, second reading, the average of the two, and both pulses;
  - "These are home measurements to be reviewed by a healthcare professional."
- Final screen: "You've completed both readings. Keep this report and share it with your healthcare professional." Plus "Restart" to take another set of measurements. The report stays until the user chooses.
- Demo mode: the rest is shortened to about 5 s and the wait to about 3 s, with the label "Demo mode: waiting periods shortened." on screen the whole time. Instructions and countdowns are otherwise the same. Demo mode is a setting on the main script in the Inspector, off by default (default). The Lens never suggests that a short wait is enough.
- If something needs attention out of view: none. Everything stays around Dad.

## Done criteria
Each one can be checked in Lens Studio's preview.
1. At start: Dad, chair, table and pillow show at real size, along with the fixed heart line and the cuff outline. The arm starts below heart level (default: cuff 8 cm low), and the coach card shows "Raise Dad's arm slightly." with the distance and the mmHg estimate.
2. Dragging the forearm updates the distance and the estimate as it moves. The estimate is the distance × 0.78 mmHg/cm, rounded (6 cm → about 5). It reads "higher" when the cuff is below the line and "lower" when it's above.
3. Heart level is within ±2.5 cm of the line (about 2 mmHg; a design choice, not an AHA number). There the indicator turns green, "Perfect! Dad's arm is now at heart level." shows, the error text hides, and "Position confirmed" appears. Outside that range there is no "Position confirmed".
4. Pinching "Position confirmed" hides the alignment guides and shows the confirmation, then the preparation checklist (all six lines), then the rest countdown. "Start measurement" can't be pressed before the countdown ends, in either mode.
5. "Start measurement" runs the measuring countdown and shows the first sample reading (systolic, diastolic, pulse), labelled as sample. "Take second reading" stays hidden until the wait countdown ends.
6. After the second reading: the two readings side by side; the report with both readings, the average, both pulses, the date and time, and the home-measurement note; then the final message. "Restart" returns to the start with the arm below heart level again.
7. Every number from the monitor is labelled as a sample reading. No screen calls a reading high, low or normal, and none suggests medicine changes. With demo mode on, its label is visible on every screen with a countdown.

## Out of scope
- Recognising a real person, finding the real heart level, or reading a real monitor.
- Saving or sending the report. It lives in the Lens; at the clinic you show or copy it.
- Typing Dad's name.
- Interpreting readings: no diagnosis, no categories, no medicine advice.
- Hand-pose gestures (raise hand, lower hand, open palm) and voice.

## Risks and open questions
- Hand-pose gestures were the first idea; grab-and-drag replaced them because the preview can't show hand poses.
- Feel unproven: whether the line and outline stay readable on a real person, and how a real arm and cuff hold up under hand tracking.
- The mmHg estimate is hydrostatics (ρgh, 0.78 mmHg per cm). In the 2024 ARMS trial it matched the measured change in the top number. The bottom number changed less than physics predicts, so the copy says "about" and "could".
- The 5-minute rest relies on the user keeping Dad quiet. The Lens can't check that he's resting or not talking.

## Build notes for CLAD
- Build for SPECS so it runs and can be demonstrated in Lens Studio's preview. No SPECS device is available.
- Use Spectacles Interaction Kit (SIK) and UI Kit for all interactions, so they work with the mouse in Interactive Preview and with LEAF.
- Build any stand-in exactly as described above, and keep it obvious in the scene.
- Use real-world scale in centimeters. Keep content inside the user's view during the main task.
- The display is additive: black renders as transparent. Don't rely on black or very dark content to be seen; keep text light and readable from where the user stands.
- Get the basic flow working first, then add detail.
- Use the existing logic in `Assets/Scripts/Core/bp-core.ts` for the offset maths, the ±2.5 cm tolerance, the rest and wait times, and the two-reading average. Don't re-derive them in scene scripts. Pulse isn't in it yet: add a field with a test first.
- Write LEAF scenarios for each done criterion, run them in preview, and report which pass. Say which criteria have no test.
- Don't record, identify, or follow people.

## After the build: judge it
This part is for you, after CLAD finishes.

1. **Does it work?** Ask your agent which LEAF tests passed and which done criteria have no test.
2. **Walk around it.** Open the preview in Interactive Preview. Use WASD to move, Q and E to go down and up, and right-drag (or hold Shift) to look around. Clicking acts as a pinch. Stand where a user would and look at the task.
3. **Ask the three questions.**
   - Does it use what I'm looking at?
   - Does it put something in my space, where it belongs?
   - Does it free my hands or let me keep my eyes up?
   - Would it be just as good on a phone? If so, what would make it need the glasses?
4. **Check comfort.**
   - Everything I need is in view while I do the task. Nothing sits at the edges, behind me, or stuck to my face.
   - Every control is within reach of someone standing there.
   - Text reads easily from where I stand. No dark UI disappearing.
   - Things show when needed and get out of the way.
5. **Label what you know.** Write "logic proven" next to anything the tests and preview show working, and "feel unproven" next to anything only real glasses could tell you (comfort over time, real hand tracking, real recognition).
6. **Fix with design notes, not code.** Tell your agent what to change in design terms, for example: "Move the step card 15 cm lower and next to the pan. Make the Next button twice as big. Re-run the tests." If a fix takes under a minute, like nudging a panel, do it yourself in the scene.
7. **Submit.** Record a video under 3 minutes of your Lens in the preview, public on YouTube. Make your repo public with your Lens Studio project and this `devpost/` folder. Details are on the hackathon site: https://learn-specs.devpost.com/resources
