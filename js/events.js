/* events.js — event colors, clean-up, reminders and the today banner.

   An event is just a small object with a title, date, time and color. This
   file keeps that list tidy and builds the "you have events today" note. */

/* Colors an event can use. Each color has a purpose so the calendar is easy
   to read at a glance. */
const EVENT_COLORS = {
  blue: { label: "Work" },
  green: { label: "Personal" },
  purple: { label: "Meeting" },
  orange: { label: "Urgent" },
  pink: { label: "Social" }
};

/* The safe color key for an event, with blue as the fallback. */
function eventColorKey(event) {
  const key = event && event.color;
  return EVENT_COLORS[key] ? key : "blue";
}

/* How long an event stays in the calendar after it has passed. */
const EVENT_KEEP_HOURS = 6;

/* The time an event ends, in milliseconds. All-day events end at the end of
   their day. Returns null when the date is damaged. */
function eventEndTime(event) {
  const date = parseISODate(event && event.date);
  if (!date) return null;

  if (event.time) {
    const parts = String(event.time).split(":");
    const hours = Number(parts[0]);
    const minutes = Number(parts[1]);

    if (!isNaN(hours) && !isNaN(minutes)) {
      date.setHours(hours, minutes, 0, 0);
      return date.getTime();
    }
  }

  date.setHours(23, 59, 59, 999);
  return date.getTime();
}

/* Delete events that ended more than EVENT_KEEP_HOURS ago. The saved copies
   on the shared group calendar are cleaned too. Returns how many own events
   were removed. */
function removeExpiredEvents() {
  const cutoff = Date.now() - EVENT_KEEP_HOURS * 3600000;
  let removed = 0;
  let changed = false;

  if (!Array.isArray(data.events)) data.events = [];

  const keptEvents = [];

  for (let i = 0; i < data.events.length; i++) {
    const event = data.events[i];
    const end = eventEndTime(event);

    if (end !== null && end < cutoff) {
      removed++;
      changed = true;
    } else {
      keptEvents.push(event);
    }
  }

  data.events = keptEvents;

  if (data.group && Array.isArray(data.group.members)) {
    for (let i = 0; i < data.group.members.length; i++) {
      const member = data.group.members[i];
      if (!Array.isArray(member.calendar)) continue;

      const keptCopies = member.calendar.filter(function (event) {
        const end = eventEndTime(event);
        return end === null || end >= cutoff;
      });

      if (keptCopies.length !== member.calendar.length) {
        member.calendar = keptCopies;
        changed = true;
      }
    }
  }

  if (changed) saveData();
  return removed;
}

/* The events today, in time order. */
function todayEvents() {
  const today = todayISO();

  return visibleEvents()
    .filter(function (event) { return event.date === today; })
    .sort(function (a, b) {
      return (a.time || "").localeCompare(b.time || "");
    });
}

/* Short note about events today. Empty when there is nothing on. */
function todayEventsBanner() {
  const events = todayEvents();
  if (events.length === 0) return "";

  // One small label per event, with the same color as the calendar chip.
  let eventsHtml = "";

  for (let i = 0; i < events.length; i++) {
    const event = events[i];
    const colorKey = eventColorKey(event);

    eventsHtml += `
      <span class="today-event is-color-${colorKey}">
        ${event.time ? `<span class="today-event-time">${escapeHtml(event.time)}</span>` : ""}
        <span>${escapeHtml(event.title)}</span>
      </span>
    `;
  }

  return `
    <section class="today-banner" role="status">
      <div>
        <strong>You have ${events.length === 1 ? "1 event" : events.length + " events"} today</strong>
        <div class="today-event-list">${eventsHtml}</div>
      </div>
      <button class="button button--secondary" type="button" data-page="calendar">Open calendar</button>
    </section>
  `;
}

/* A startup reminder when the person has events today. The Settings switch
   turns this off together with the other notification messages. */
function notifyTodayEvents() {
  if (data.notifications === false) return;
  const events = todayEvents();
  if (events.length === 0) return;

  if (events.length === 1) {
    showToast("You have 1 event today: " + events[0].title + (events[0].time ? " at " + events[0].time : "") + ".", "info");
  } else {
    showToast("You have " + events.length + " events today.", "info");
  }
}

/* All events on one calendar day, in the order they were saved. */
function getEventsForDate(isoDate) {
  const matches = [];
  const events = visibleEvents();

  for (let i = 0; i < events.length; i++) {
    if (events[i].date === isoDate) {
      matches.push(events[i]);
    }
  }

  return matches;
}

/* A simple unique id for a new event. Date.now() gives the current time
   in milliseconds, and the random number lowers the chance of a clash. */
function createEventId() {
  return "event-" + Date.now() + "-" + Math.floor(Math.random() * 1000);
}


/* ---------- Finding and removing events ---------- */


/* Find one event by its id. Returns null when no event matches. */
function findEventById(eventId) {
  for (let i = 0; i < data.events.length; i++) {
    if (data.events[i].id === eventId) {
      return data.events[i];
    }
  }
  return null;
}

/* Remove an event by id. */
function removeEventById(eventId) {
  data.events = data.events.filter(function (event) {
    return event.id !== eventId;
  });
}

/* Move the calendar to the month that contains a YYYY-MM-DD date. This is how
   an event added on a "next month" cell still ends up visible after saving. */
function showMonthOf(isoDate) {
  const date = parseISODate(isoDate);
  if (!date) return;

  calendarDate = new Date(date.getFullYear(), date.getMonth(), 1);
}
