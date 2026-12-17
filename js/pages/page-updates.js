/* page-updates.js — the Updates page with workspace announcements.

   Read status is saved in this browser, so the tiny unread count survives a reload. */

/* ---------- Updates ---------- */

/* The announcements. They get stable ids so the read/unread choice can be
   saved in localStorage and remembered the next time the browser opens. */
const updatesData = [
  {
    id: "u1",
    tag: "New",
    tagColor: "blue",
    title: "New workspace calendar",
    text: "You can now add, edit, and remove events in your calendar.",
    when: "Today"
  },
  {
    id: "u2",
    tag: "Tip",
    tagColor: "green",
    title: "Saved items are available",
    text: "Your bookmarked guides stay in one place on the Saved items page.",
    when: "Yesterday"
  },
  {
    id: "u3",
    tag: "Guide",
    tagColor: "green",
    title: "Profile settings",
    text: "Update your name, email, and profile details from the Profile page.",
    when: "This week"
  }
];

/* Is this announcement already read? */
function isUpdateRead(updateId) {
  return Array.isArray(data.readUpdates) && data.readUpdates.indexOf(updateId) !== -1;
}

/* How many announcements are still unread, for the Updates menu badge. */
function unreadUpdatesCount() {
  let count = 0;

  for (let i = 0; i < updatesData.length; i++) {
    if (!isUpdateRead(updatesData[i].id)) count++;
  }

  return count;
}

function renderUpdates() {
  const unread = unreadUpdatesCount();

  let rowsHtml = "";

  for (let i = 0; i < updatesData.length; i++) {
    const update = updatesData[i];
    const isRead = isUpdateRead(update.id);

    rowsHtml += `
      <article class="list-row${isRead ? " is-read" : ""}" data-update-row="${update.id}">
        <span class="pill ${update.tagColor}">${update.tag}</span>
        <div class="list-row-main">
          <strong>${update.title}</strong>
          <small>${update.text}</small>
          <small>${update.when}</small>
        </div>
        <div class="update-actions">
          <span class="pill${isRead ? "" : " blue"}">${isRead ? "Read" : "Unread"}</span>
          ${isRead
            ? ""
            : `<button class="button button--secondary" type="button"
                       data-read-update="${update.id}"
                       aria-label="Mark ${escapeHtml(update.title)} as read">Mark read</button>`}
        </div>
      </article>
    `;
  }

  const markAll = `<button class="button button--secondary" type="button"
                           data-read-all-updates ${unread === 0 ? "disabled" : ""}>
                     Mark all as read
                   </button>`;

  return pageHeading("Updates", "Announcements, tips, and workspace changes.", markAll)
    + contentCard(`
        <p class="muted small" role="status">
          ${unread === 0 ? "You are all caught up." : unread + (unread === 1 ? " unread announcement." : " unread announcements.")}
        </p>
        <div class="list">${rowsHtml}</div>
        <p class="muted small" id="updatesHint">
          These sample announcements are local demo content. Read status is
          saved in this browser, so it is still here after a reload.
        </p>
      `);
}

