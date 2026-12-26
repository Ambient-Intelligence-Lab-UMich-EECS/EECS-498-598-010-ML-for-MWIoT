# EECS 498/598-010 · Machine Learning for Computational Sensors on Mobile, Wearable and IoT

[Winter 2027 website](https://ambient-intelligence-lab-umich-eecs.github.io/EECS-498-598-010-ML-for-MWIoT/2027/) · [Syllabus](https://ambient-intelligence-lab-umich-eecs.github.io/EECS-498-598-010-ML-for-MWIoT/2027/syllabus.html) · [Schedule source](terms/2027/schedule.json)

GitHub Pages serves the checked-in `docs/` directory on `main`. The root forwards to the latest year. Each offering has a permanent URL and an independent set of course materials. The header shows the current term and becomes a year menu when multiple offerings are available.

## Course updates

| What to change | Source |
| --- | --- |
| Instructor, classroom, meeting times, office hours, Piazza | [term.json](terms/2027/term.json) |
| Seven module questions, devices, applications and ML concepts | [modules.json](terms/2027/modules.json) |
| Meetings, breaks, coursework, slide links | [schedule.json](terms/2027/schedule.json) |
| Assigned and supplementary readings by lecture number | [readings.json](terms/2027/readings.json) |
| Policies, grading, project and assignment descriptions | [content.mjs](terms/2027/content.mjs) |

Set `piazza` to the new HTTPS URL when it is available. A null value displays TBD in the header and syllabus. Milestones with null dates also display TBD. Use YYYY-MM-DD for dates. Keep the schedule in display order. Lecture numbers identify the corresponding readings, links and calendar entries.

The calendar includes numbered class meetings only and uses America/Detroit local time. When changing a meeting, increment `calendarRevision` and set `calendarStamp` in the term file to the latest UTC revision time, for example `20270105T180000Z`. The downloadable file is a snapshot.

For a new slide deck, replace the corresponding `"slides": null` in the schedule with its HTTPS URL. For papers, replace the empty list for the same lecture number in `readings.json` with a list of items such as `{"title":"Paper title","url":"https://example.org/paper","extra":false}`. Set `extra` to true for supplementary reading. The timetable, reading list and module pages all read these same fields.

## Course film

The [2027 homepage](https://ambient-intelligence-lab-umich-eecs.github.io/EECS-498-598-010-ML-for-MWIoT/2027/) opens with the full course title. The seven Sense2Sim instruments break into particles that flow through a five-layer neural network and form a map of the apartment. The camera visits seven sensing applications before the closing title, **Ambient Intelligence**, returns to the opening pose. See the [asset credits](docs/assets/credits.txt).

Use **Watch film** for the [large player](https://ambient-intelligence-lab-umich-eecs.github.io/EECS-498-598-010-ML-for-MWIoT/2027/preview.html?view=cinema), or [open the 16:9 MP4](https://ambient-intelligence-lab-umich-eecs.github.io/EECS-498-598-010-ML-for-MWIoT/assets/ambient-intelligence-2027.mp4) for projection. [English WebVTT captions](docs/assets/ambient-intelligence-2027.en.vtt) contain the unit questions and key observations. Choose [3D](https://ambient-intelligence-lab-umich-eecs.github.io/EECS-498-598-010-ML-for-MWIoT/2027/preview.html?view=3d) to rotate an instrument. Add `&module=magnetic` to a player link to start at a particular module or `&part=closing` to see the sign-off.

Playback requests audio by default. If the browser blocks sound, the film plays silently and shows a yellow **Unmute** button. Tap the picture, choose a chapter or press **M** to enable music. The first tap on the picture keeps the current position. Choose **Play from start with sound** on a title card to hear the full score. A deliberate mute persists across chapters and replay. Arrow keys change chapters and Escape exits presentation view. Reduced motion starts on a still. Playback pauses offscreen and in hidden tabs.

The film lasts 72 seconds at 60 fps. The opening, seven modules and closing each last eight seconds. The seven applications begin at 00:08, 00:16, 00:24, 00:32, 00:40, 00:48 and 00:56. The soundtrack, captions and progress bars follow the video clock through pauses, seeks and loops.

The homepage uses a 4:3 video with responsive HTML titles. The regular and compact files share a timeline. Screens up to 540 CSS pixels wide, data-saving clients and slow connections start with the smaller stream. A screen rotation keeps the current video. Change `opening` and the optional `compactOpening` together when replacing the streams. The `presentation` name sets the 16:9 MP4 download in the footer. Set `openingOnHome` to false to use the interactive watch on the course homepage while keeping the separate film page.

### Optical demo

The [robot vacuum chapter](https://ambient-intelligence-lab-umich-eecs.github.io/EECS-498-598-010-ML-for-MWIoT/2027/preview.html?view=cinema&module=optical) runs from 00:16 to 00:24. The [optical lab](https://ambient-intelligence-lab-umich-eecs.github.io/EECS-498-598-010-ML-for-MWIoT/2027/optical.html#lidar) also offers a [16-second comparison](docs/assets/lidar-2027.mp4) and a [downloadable PLY](docs/assets/apartment.ply). Switch from Full 3D to Height slice, then raise the slice from 11.5 cm to about 72 cm to find the tabletop. Drag to orbit, use the arrow keys or zoom buttons, and press Home to reset the view.

The film and viewer use the same 84,450 simulated first returns from a moving multi-elevation LiDAR in a cutaway Blender apartment. The virtual robot uses its known pose to align measurements. Color encodes height. Open boundaries and occlusions leave gaps. The six-centimetre slice is a filter on those returns. The result illustrates what is missing when measuring at one height.

The PLY stores binary little-endian records of three float32 coordinates in metres (Z up), three sRGB bytes and a uint16 capture time in milliseconds. [lidar.js](src/lidar.js) converts to Y up, animates the scanner and filters the points. [scan-lab.js](src/scan-lab.js) handles playback and view controls. Update the pose function and tests alongside the data if the simulated drive changes.

### Three more classroom demonstrations

Each player has three cue buttons. Scrub the eight-second clip with the slider, use the arrow keys to step through individual frames or select half speed. Music is optional. The film plays without access to a camera or microphone.

| Chapter | Try it in class | Source data |
| --- | --- | --- |
| [03 · Mechanical](https://ambient-intelligence-lab-umich-eecs.github.io/EECS-498-598-010-ML-for-MWIoT/2027/mechanical.html#vibration) | Switch from position to acceleration as the washer spins up. At 240 rpm, count six cycles in the 1.5-second window. | [240 Hz vibration samples](docs/assets/spin-cycle.csv) |
| [04 · Radio frequency](https://ambient-intelligence-lab-umich-eecs.github.io/EECS-498-598-010-ML-for-MWIoT/2027/radio.html#posture) | Inspect the 4 m setup. Pause during the squat and compare sparse echoes with reference joints. | [3D returns and poses](docs/assets/radar-motion.json) |
| [07 · Multimodal AI](https://ambient-intelligence-lab-umich-eecs.github.io/EECS-498-598-010-ML-for-MWIoT/2027/multimodal.html#memory) | Replay the voice query, recalled view and last sighting of the key ring. Ask what would make the location stale. | [Smart glasses clip](docs/assets/keys-2027.mp4) |

The frame references for the three interactive labs use the 24 fps classroom clips. The 60 fps course film shows the same motion at the same speed. The washer CSV records time in seconds from the start of the ramp, drum speed in rpm, phase in radians, cabinet motion in mm and x-axis acceleration in g. Time zero is local frame 66, counting from zero. The video magnifies displacement by 2.7 for visibility. The plots use unscaled samples.

The radar JSON covers Blender frames 673–753 in the chapter starting at 577. Each detection contains x, y, z, range in meters and radial velocity in meters per second. The coordinates are Z up. The detections simulate reflections around the moving body. The skeleton and interior knee angle come from the animation rig. No trained pose estimator or live radar is involved.

Edit the prompts, poster frames and cue points in [study-pages.mjs](src/study-pages.mjs). [chapter-study.js](src/chapter-study.js) synchronizes the two data displays and the three visual memory steps to the films. Replace each 192-frame film, its WebP poster and any related dataset together. Run the tests after rebuilding to check the timebase, data and asset revisions.

## Build and publish

Use Node.js 22 or newer with npm. The local server supports the byte ranges used for jumping between film chapters.

```sh
npm ci
npm run build
npm run check
npm start
```

Preview at [localhost](http://127.0.0.1:8743/). Commit the source changes and the rebuilt `docs/` together and push to `main`. Pages publishes the static files directly. No production server, API key or external script service is required.

For another winter, copy the folder under `terms/` to a new four-digit year. Update the year, URL, meeting dates, course details and content for that offering. Reset slide URLs and reading lists for the new term. The `opening` field refers to matching `.mp4` and `.webp` files in `docs/assets/`. Reuse the same film, change the basename for a new cut, or set it to `null` for a 3D-only preview. Rebuild to add the new year to the menu and switch the default URL. Keep earlier term folders for archival access.

## Winter 2027 source notes

- The meeting pattern, instructor and room follow the [Winter 2027 departmental listing, pages 2 and 23](https://drive.google.com/file/d/1ML2ZedFtGdkJU-Vi2UB76OBozTCm3yBr/view?usp=drive_open). The [Ann Arbor calendar](https://ro.umich.edu/sites/default/files/calendar/pdfs/Cal_2026-2027.pdf) yields 27 Monday and Wednesday meetings from January 13 through April 26.
- The previous offering informed the draft schedule and policies. Lecture topics, readings, assignment weights and project format remain provisional. Prior logistics slides, enrollment forms, submission portals and discussion links are excluded.
- Page titles use Oxanium and a staggered reveal. The optional watch layout shows the rotation in degrees. Pausing that model also pauses the recurring highlight on the course title. Reduced motion, print and forced colors use static headings.
- The navigation takes its cues from [CSE 596](https://www.eecs.umich.edu/courses/eecs596/). The interactive watch uses original Three.js geometry, procedural textures and shaders in [instrument.js](src/instrument.js). Drag or use the arrow keys to rotate, press Home to reset and use the layer button to assemble the watch. The animation respects reduced motion. A [static illustration](docs/assets/sensor.webp) provides a fallback when WebGL is unavailable.
- The maize Block M comes from the [University of Michigan Library Design System](https://design-system.lib.umich.edu/) and remains a university mark. [Oxanium](https://sev.dev/fonts/oxanium/), Inter, IBM Plex Mono and Three.js are served locally with their licenses in [docs/assets](docs/assets). Papers and course slides remain with their original hosts.
