function escapeText(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function clock(time) {
  const [hour, minutes] = time.split(':');
  return `${Number(hour) % 12 || 12}${minutes === '00' ? '' : ':' + minutes} ${Number(hour) < 12 ? 'AM' : 'PM'}`;
}

export function getSections(term,modules) {
  const start = clock(term.start);
  const end = clock(term.end);
  const hours = (start.slice(-2) === end.slice(-2) ? start.slice(0, -3) : start) + '–' + end;
  const piazza = term.piazza ? `<a href="${escapeText(term.piazza)}">Open Piazza</a>` : 'TBD';

  return {
    syllabus: [
      {
        id: 'overview',
        title: 'Course overview',
        html: `
          <p>Suppose you want to turn a recipe page without touching your laptop. The speaker can play a chirp. The microphone can pick up its echo. Can a model tell your swipe from someone walking past?</p>
          <p>Each module starts with a problem like this one. We’ll examine what a device normally measures or produces, find a new use for the signal, then compare a machine learning model with a simple baseline. What changes when we move to another room, another device or another wearer?</p>
          <p>We’ll work across mobile, wearable and Internet of Things (MWIoT) devices. In the team project you’ll build a prototype and evaluate it under realistic constraints on energy, privacy and response time.</p>`,
      },
      {
        id:'modules',
        title:'Seven modules',
        html:`<p>After one introductory class, the first three modules lead to the midterm elevator pitch. Four more modules follow spring break. The final three classes are reserved for project presentations.</p>
        <ol class="syllabus-modules">${modules.map(m=>`<li><a href="${m.id}.html">${escapeText(m.name)}</a> &middot; ${m.classes.length} lectures<br>${escapeText(m.question)}</li>`).join('')}</ol>`,
      },
      {
        id: 'logistics',
        title: 'Class meetings',
        html: `
          <dl>
            <dt>Course</dt><dd>${escapeText(term.code)} · Winter ${escapeText(term.year)} · 3 credits</dd>
            <dt>Lectures</dt><dd>Mondays and Wednesdays, ${escapeText(hours)} · ${escapeText(term.location)}</dd>
            <dt>Instructor</dt><dd><a href="${escapeText(term.profile)}">${escapeText(term.instructor)}</a></dd>
            <dt>Office hours</dt><dd>${escapeText(term.officeHours)}</dd>
            <dt>Piazza</dt><dd>${piazza}</dd>
          </dl>
          <p>Check the <a href="./#schedule">course schedule</a> for lecture topics, breaks, and project presentations.</p>`,
      },
      {
        id: 'prerequisites',
        title: 'Prerequisites',
        html: `
          <p><strong>EECS 281 or graduate standing.</strong> You should be comfortable writing Python and familiar with basic machine learning and signal processing.</p>
          <p>EECS 301, 351, or 453 can help you prepare. Prior experience with embedded systems is useful, but you don’t need EECS 373.</p>`,
      },
      {
        id: 'grading',
        title: 'Grading',
        html: `
          <dl>
            <dt>45%</dt><dd><a href="assignments.html">Programming assignments</a> · Ultrasound sensing (20%) and ESP32-S3 Sense (25%)</dd>
            <dt>15%</dt><dd><a href="assignments.html#reviews">Paper reviews and presentations</a></dd>
            <dt>40%</dt><dd><a href="project.html">Team project</a></dd>
          </dl>`,
      },
      {
        id: 'references',
        title: 'Readings and slides',
        html: `
          <p>Lecture materials will appear in the <a href="./#schedule">course schedule</a>. Check the <a href="readings.html">reading list</a> for assigned papers and the <a href="assignments.html#reviews">review guidelines</a> before each discussion.</p>`,
      },
    ],
    assignments: [
      {
        id: 'pa1',
        title: 'PA1 · Active ultrasound sensing',
        html: `
          <p>Use a loudspeaker and microphone to recognize hand gestures in midair. This assignment counts for <strong>20% of your course grade</strong>.</p>
          <dl>
            <dt>PA 1.1 · 5%</dt><dd>Record and play back sound on a laptop or smartphone.</dd>
            <dt>PA 1.2 · 5%</dt><dd>Play ultrasound and track relative hand motion in real time.</dd>
            <dt>PA 1.3 · 10%</dt><dd>Combine your recordings with the provided dataset. Train a model to recognize gestures in real time.</dd>
          </dl>
          <p><strong>Release and due dates</strong> · TBD</p>`,
      },
      {
        id: 'pa2',
        title: 'PA2 · ESP32-S3 Sense',
        html: `
          <p>Process speech on an embedded device, then design your own sensing application. This assignment counts for <strong>25% of your course grade</strong>.</p>
          <dl>
            <dt>PA 2.1 · 5%</dt><dd>Complete the ESP32-S3 Sense prelab.</dd>
            <dt>PA 2.2 · 5%</dt><dd>Implement the speech processing task on the board.</dd>
            <dt>PA 2.3 · 15%</dt><dd>Build an original application. The motivation and novelty of your idea, your use of sensors, and your machine learning implementation each count for 5%.</dd>
          </dl>
          <p><strong>Release and due dates</strong> · TBD</p>`,
      },
      {
        id: 'late-work',
        title: 'Late programming assignments',
        html: `
          <p>Late submissions lose 10% for each 24-hour period after the deadline. For example, an assignment submitted 30 hours late loses 20%.</p>`,
      },
      {
        id: 'reviews',
        title: 'Paper reviews and presentations',
        html: `
          <p>Reviews and presentations count for <strong>15% of your course grade</strong>.</p>
          <h3>Before class</h3>
          <p>Read both <a href="readings.html">assigned papers</a> when possible. Submit a review of at least one by the day before the scheduled discussion. HotCRP closes submissions at 12:01 AM on the day of the discussion.</p>
          <p><strong>HotCRP and presentation sign-up links</strong> · TBD</p>
          <h3>When you present</h3>
          <ol>
            <li>Work in pairs to give a <strong>15-minute presentation</strong>. Explain the research question, how the system works, what the authors tested, and how well the results support their conclusions.</li>
            <li>Prepare at least three questions. Ask about a strength, a weakness, and an idea that goes beyond the paper.</li>
            <li>Lead a <strong>10-minute discussion</strong>. Clarify anything the class found confusing, then invite classmates to discuss your questions.</li>
          </ol>
          <p>When another pair presents, come prepared to ask questions and contribute to the discussion.</p>`,
      },
    ],
    project: [
      {
        id: 'brief',
        title: 'Project brief',
        html: `
          <p>Form a team of <strong>4–6 students</strong> and build a working system for a mobile, wearable, or IoT device. Use on-device machine learning to interpret sensor data or improve how the system runs. The project counts for <strong>40% of your course grade</strong>.</p>
          <p>Start with a problem you can demonstrate. Decide what the device will sense, what the model will infer, and how you’ll test whether it works. PhD students can connect the project to ongoing research with the instructor’s approval.</p>`,
      },
      {
        id: 'milestones',
        title: 'Project milestones',
        html: `
          <p><strong>Team sign-up and milestone deadlines</strong> · TBD</p>
          <ol>
            <li><strong>Team formation and proposal.</strong> Identify who will use the system, what you’ll build, and how you’ll evaluate it.</li>
            <li><strong>Midterm pitch.</strong> Explain the problem and your proposed approach in a short talk.</li>
            <li><strong>Progress update.</strong> Show what you’ve tried, what you’ve learned, and what still needs work.</li>
            <li><strong>Final milestone check.</strong> Test the complete prototype and address issues before the demo.</li>
            <li><strong>Demo and presentation.</strong> Show the system in action and explain your results. The proposed format is five teams per session, with 10 minutes to present and 5 minutes for questions per team.</li>
            <li><strong>Final report.</strong> Document the design, evaluation, findings, and limitations.</li>
          </ol>`,
      },
      {
        id: 'ideas',
        title: 'Project ideas',
        html: `
          <p>These questions are starting points. You can also develop an idea from a lecture or a paper you find.</p>
          <ul>
            <li><strong>Interaction.</strong> Can a phone recognize a swipe in the air using only its speaker and microphone?</li>
            <li><strong>Navigation.</strong> How accurately can a wearable count turns and estimate distance indoors without GPS?</li>
            <li><strong>Mobile health.</strong> Can a watch distinguish walking from climbing stairs when people wear it on different wrists?</li>
            <li><strong>Privacy.</strong> Can a device detect a doorbell without storing recordings of nearby conversations?</li>
          </ul>`,
      },
    ],
  };
}
