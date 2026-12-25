# EECS 498/598-010 · Machine Learning for Computational Sensors on Mobile, Wearable and IoT

[Winter 2027 website](https://ambient-intelligence-lab-umich-eecs.github.io/EECS-498-598-010-ML-for-MWIoT/2027/) · [Syllabus](https://ambient-intelligence-lab-umich-eecs.github.io/EECS-498-598-010-ML-for-MWIoT/2027/syllabus.html) · [Schedule source](terms/2027/schedule.json)

GitHub Pages serves the checked-in `docs/` directory on `main`. The root forwards to the latest year. Each offering has a permanent URL and an independent set of course materials. The year menu also links to the Winter 2026 Notion archive.

## Course updates

| What to change | Source |
| --- | --- |
| Instructor, classroom, meeting times, office hours, Piazza | [term.json](terms/2027/term.json) |
| Meetings, breaks, coursework, slide links | [schedule.json](terms/2027/schedule.json) |
| Assigned and supplementary readings by lecture number | [readings.json](terms/2027/readings.json) |
| Policies, grading, project and assignment descriptions | [content.mjs](terms/2027/content.mjs) |

Set `piazza` to the new HTTPS URL when it is available. A null value displays TBD in the header and syllabus. Milestones with null dates also display TBD. Use YYYY-MM-DD for dates. Keep the schedule in display order. Lecture numbers identify the corresponding readings, links and calendar entries.

The calendar includes numbered class meetings only and uses America/Detroit local time. Set `calendarStamp` in the term file to the latest UTC revision time when changing a meeting, for example `20270105T180000Z`. The downloadable file is a snapshot.

## Build and publish

Use Node.js 22 or newer with npm. The preview command also needs Python 3.

```sh
npm ci
npm run build
npm run check
npm start
```

Preview at [localhost](http://127.0.0.1:8743/). Commit the source changes and the rebuilt `docs/` together and push to `main`. Pages publishes the static files directly. No production server, API key or external script service is required.

For another winter, copy the folder under `terms/` to a new four-digit year. Update the year, URL, meeting dates, course details and content for that offering. Keep the `slidesYear` value for archived decks. Remove that field when replacing a deck with the current term’s slides. Rebuild to add the new year to the menu and switch the default URL. Keep earlier term folders for archival access.

## Winter 2027 source notes

- The meeting pattern, instructor and room follow the [Winter 2027 departmental listing, pages 2 and 23](https://drive.google.com/file/d/1ML2ZedFtGdkJU-Vi2UB76OBozTCm3yBr/view?usp=drive_open). The [Ann Arbor calendar](https://ro.umich.edu/sites/default/files/calendar/pdfs/Cal_2026-2027.pdf) yields 27 Monday and Wednesday meetings from January 13 through April 26.
- The order of topics and reading pairs follows the [Winter 2026 schedule](https://amilabumich.notion.site/cse498598-010-winter26?v=2dc91df3f42a819f92de000c4de826a1&pvs=74). The [syllabus](https://amilabumich.notion.site/course-syllabus-eecs-498-598) and [course materials](https://amilabumich.notion.site/eecs-498-598-010-wi26?pvs=74) inform the draft policies. Lecture topics, readings, assignment weights and project format remain provisional. Prior logistics slides, enrollment forms, submission portals and discussion links are excluded.
- The navigation takes its cues from [CSE 596](https://www.eecs.umich.edu/courses/eecs596/). The interactive watch uses original Three.js geometry, procedural textures and shaders in [instrument.js](src/instrument.js). Drag or use the arrow keys to rotate, press Home to reset and use the layer button to assemble the watch. The animation respects reduced motion. A [static illustration](docs/assets/sensor.webp) provides a fallback when WebGL is unavailable.
- The maize Block M comes from the [University of Michigan Library Design System](https://design-system.lib.umich.edu/) and remains a university mark. Inter, IBM Plex Mono and Three.js are served locally with their licenses in [docs/assets](docs/assets). Papers and course slides remain with their original hosts.
