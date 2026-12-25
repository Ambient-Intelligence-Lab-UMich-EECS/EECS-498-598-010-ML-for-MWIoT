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

## Film preview

[One home, seven senses](https://ambient-intelligence-lab-umich-eecs.github.io/EECS-498-598-010-ML-for-MWIoT/2027/preview.html) is a separate preview of the Winter 2027 opening. The main page keeps its interactive watch. To use this preview as the main page for that year, set `openingOnHome` to `true` in `term.json` and rebuild. The URL and schedule stay the same. Open the [large player](https://ambient-intelligence-lab-umich-eecs.github.io/EECS-498-598-010-ML-for-MWIoT/2027/preview.html?view=cinema) for a presentation or [explore the instruments](https://ambient-intelligence-lab-umich-eecs.github.io/EECS-498-598-010-ML-for-MWIoT/2027/preview.html?view=3d) to rotate them. Add `&module=magnetic` to either URL to start at a particular module.

The Blender film has seven consecutive eight-second chapters at 24 fps. Synchronization uses the video's playback position during seeks, pauses and loops. Playback starts muted. Use the speaker control for music, the arrow keys to change chapters, and Escape to exit the large view. Reduced-motion users start on a still. Each module also has an interactive model, an application, the original sensing principle, a new use and an ML experiment. See the [3D asset credits](docs/assets/credits.txt).

### Optical demo

The [robot vacuum chapter](https://ambient-intelligence-lab-umich-eecs.github.io/EECS-498-598-010-ML-for-MWIoT/2027/preview.html?view=cinema&module=optical) runs from 00:08 to 00:16. The [optical lab](https://ambient-intelligence-lab-umich-eecs.github.io/EECS-498-598-010-ML-for-MWIoT/2027/optical.html#lidar) also offers a [16-second comparison](docs/assets/lidar-2027.mp4) and a [downloadable PLY](docs/assets/apartment.ply). Switch from Full 3D to Height slice, then raise the slice from 11.5 cm to about 72 cm to find the tabletop. Drag to orbit, use the arrow keys or zoom buttons, and press Home to reset the view.

The film and viewer use the same 86,282 simulated first returns from a moving multi-elevation LiDAR in a cutaway Blender apartment. The virtual robot uses its known pose to align measurements. Color encodes height. Open boundaries and occlusions leave gaps. The six-centimetre slice is a filter on those returns. The result illustrates what is missing when measuring at one height.

The PLY stores binary little-endian records of three float32 coordinates in metres (Z up), three sRGB bytes and a uint16 capture time in milliseconds. [lidar.js](src/lidar.js) converts to Y up, animates the scanner and filters the points. [scan-lab.js](src/scan-lab.js) handles playback and view controls. Update the pose function and tests alongside the data if the simulated drive changes.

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
- Page titles use Oxanium and a staggered reveal. On the schedule page, the dial shows the watch’s rotation in degrees. Pausing the model also pauses the recurring highlight on the course title. Reduced motion, print and forced colors use static headings.
- The navigation takes its cues from [CSE 596](https://www.eecs.umich.edu/courses/eecs596/). The interactive watch uses original Three.js geometry, procedural textures and shaders in [instrument.js](src/instrument.js). Drag or use the arrow keys to rotate, press Home to reset and use the layer button to assemble the watch. The animation respects reduced motion. A [static illustration](docs/assets/sensor.webp) provides a fallback when WebGL is unavailable.
- The maize Block M comes from the [University of Michigan Library Design System](https://design-system.lib.umich.edu/) and remains a university mark. [Oxanium](https://sev.dev/fonts/oxanium/), Inter, IBM Plex Mono and Three.js are served locally with their licenses in [docs/assets](docs/assets). Papers and course slides remain with their original hosts.
