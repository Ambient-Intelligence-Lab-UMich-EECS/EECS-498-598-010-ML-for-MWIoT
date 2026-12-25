const zone = 'America/Detroit';

// Ann Arbor follows US Eastern time. These rules have applied since 2007.
const timeZone = [
  'BEGIN:VTIMEZONE',
  `TZID:${zone}`,
  'BEGIN:DAYLIGHT',
  'DTSTART:20070311T020000',
  'TZOFFSETFROM:-0500',
  'TZOFFSETTO:-0400',
  'TZNAME:EDT',
  'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=2SU',
  'END:DAYLIGHT',
  'BEGIN:STANDARD',
  'DTSTART:20071104T020000',
  'TZOFFSETFROM:-0400',
  'TZOFFSETTO:-0500',
  'TZNAME:EST',
  'RRULE:FREQ=YEARLY;BYMONTH=11;BYDAY=1SU',
  'END:STANDARD',
  'END:VTIMEZONE',
];

function escapeText(value) {
  return value.replace(/[\\,;]/g, '\\$&').replace(/\r\n?|\n/g, '\\n');
}

// RFC 5545 limits physical lines to 75 octets, including the continuation space.
function fold(line) {
  let output = '';
  let length = 0;
  for (const char of line) {
    const bytes = Buffer.byteLength(char);
    if (length + bytes > 75 || (char === ' ' && length >= 72)) {
      output += '\r\n ';
      length = 1;
    }
    output += char;
    length += bytes;
  }
  return output;
}

export function buildCalendar(term, lectures) {
  // Keep rebuilds identical. Set calendarStamp to the UTC revision date when editing a term.
  const stamp = term.calendarStamp ?? '20261225T000000Z';
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//University of Michigan//MWIoT Course Schedule//EN',
    'CALSCALE:GREGORIAN',
    `X-WR-CALNAME:${escapeText(term.code)} · Winter ${term.year}`,
    `X-WR-TIMEZONE:${zone}`,
    ...timeZone,
  ];

  for (const { number, date, title } of lectures) {
    const localTime = (time) => `${date.replaceAll('-', '')}T${time.replace(':', '')}00`;
    const url = new URL(`#lecture-${number}`, term.url);
    const description = `${term.title}\nLecture ${number} · ${title} (tentative topic)\n${url}`;
    lines.push(
      'BEGIN:VEVENT',
      `UID:mwiot-${term.year}-lecture-${number}@${url.hostname}`,
      `DTSTAMP:${stamp}`,
      `SEQUENCE:${term.calendarRevision ?? 0}`,
      `DTSTART;TZID=${zone}:${localTime(term.start)}`,
      `DTEND;TZID=${zone}:${localTime(term.end)}`,
      `SUMMARY:${escapeText(term.code)} · ${number}. ${escapeText(title)}`,
      `LOCATION:${escapeText(term.location)}`,
      `DESCRIPTION:${escapeText(description)}`,
      `URL:${url}`,
      'END:VEVENT',
    );
  }

  return [...lines, 'END:VCALENDAR', ''].map(fold).join('\r\n');
}
