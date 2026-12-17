/* components.js — reusable HTML pieces.

   Small builders like a page heading, a card, an empty note and a saved list.
   The page files use these, so every screen looks the same. */

/* ---------- Small HTML builders ---------- */

/* The heading at the top of every dashboard page. */
function pageHeading(title, subtitle, actionHtml) {
  if (actionHtml === undefined) actionHtml = "";

  return `
    <div class="page-heading">
      <div>
        <p class="eyebrow">Workspace</p>
        <h1>${title}</h1>
        <p>${subtitle}</p>
      </div>
      ${actionHtml}
    </div>
  `;
}

/* A white box for page content. */
function contentCard(content) {
  return `<section class="content-card">${content}</section>`;
}

/* The message shown when a list has nothing in it yet. */
function emptyState(text) {
  return `<div class="empty-state">${text}</div>`;
}

/* A short list of upcoming events.
   "limit" is the maximum number of rows to show. */
function eventList(limit) {
  if (limit === undefined) limit = 5;

  /* Only today and later belong in an "upcoming" list. Copy the array before
     sorting so the saved order is not changed. A missing time sorts like an
     all-day event instead of turning the sort key into "undefined". */
  const today = todayISO();
  const sortedEvents = visibleEvents()
    .filter(function (event) { return event.date >= today; })
    .sort(function (a, b) {
      const firstKey = a.date + (a.time || "");
      const secondKey = b.date + (b.time || "");
      return firstKey.localeCompare(secondKey);
    });

  const eventsToShow = sortedEvents.slice(0, limit);

  if (eventsToShow.length === 0) {
    return emptyState("No upcoming events. Add one to get started.");
  }

  let html = '<div class="list">';

  for (let i = 0; i < eventsToShow.length; i++) {
    const event = eventsToShow[i];
    const time = event.time || "All day";
    const notes = event.notes || "No notes";
    const colorKey = eventColorKey(event);
    const purpose = EVENT_COLORS[colorKey].label;
    const audienceNote = event.audience === "selected" ? " · Only selected people" : "";

    html += `
      <div class="list-row">
        <span class="pill event-pill is-color-${colorKey}">${escapeHtml(formatShortDate(event.date))}</span>
        <div class="list-row-main">
          <strong>${escapeHtml(event.title)}</strong>
          <small>${escapeHtml(purpose)} · ${escapeHtml(time)} · ${escapeHtml(notes)}${audienceNote}</small>
        </div>
        <button class="button button--secondary" type="button" data-edit-event="${escapeHtml(event.id)}"
                aria-label="Edit event ${escapeHtml(event.title)}" title="Edit event">Edit</button>
      </div>
    `;
  }

  html += "</div>";
  return html;
}

/* A short list of saved items. */
function savedList(limit) {
  if (limit === undefined) limit = 4;

  const itemsToShow = data.saved.slice(0, limit);

  if (itemsToShow.length === 0) {
    return emptyState("Nothing saved yet. Save a resource to see it here.");
  }

  let html = '<div class="list">';

  for (let i = 0; i < itemsToShow.length; i++) {
    const item = itemsToShow[i];

    html += `
      <div class="list-row">
        <span class="pill">${escapeHtml(item.category)}</span>
        <div class="list-row-main">
          <strong>${escapeHtml(item.title)}</strong>
          <small>${escapeHtml(item.description)}</small>
        </div>
        <button class="button button--secondary" type="button" data-remove-saved="${escapeHtml(item.id)}" title="Remove saved item">Remove</button>
      </div>
    `;
  }

  html += "</div>";
  return html;
}


