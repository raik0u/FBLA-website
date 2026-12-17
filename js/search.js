/* search.js — the top bar search and the full Search results page.

   It looks through pages, events, requests, saved items, people and messages. */

/* ---------- Global search ---------- */

/* What each page is about. Global search also looks through real events,
   saved items, requests, people and announcements. */
const searchPages = [
  { title: "Overview", page: "overview", text: "Your dashboard summary: events, saved items, announcements and quick links.", keywords: "home dashboard start summary" },
  { title: "Calendar", page: "calendar", text: "Month grid, event list, add and edit events.", keywords: "dates schedule month meetings agenda" },
  { title: "Updates", page: "updates", text: "Announcements, tips and workspace changes, with saved read status.", keywords: "notifications news announcements" },
  { title: "Co-workers", page: "group", text: "Work group members with positions and status, admin join requests, invite links and shared calendar.", keywords: "team group work workspace coworkers admin position status" },
  { title: "Group messages", page: "group-messages", text: "One shared message thread for your work group.", keywords: "team group work chat messages conversation" },
  { title: "Saved items", page: "saved", text: "Bookmarked guides and useful content.", keywords: "bookmarks favorites saved" },
  { title: "Requests", page: "requests", text: "Ask for a resource and follow it through pending, approved, rejected and complete.", keywords: "request status pending approved rejected complete resource" },
  { title: "Users", page: "users", text: "Admin user management: invite people, assign roles and titles and review permissions.", keywords: "team people accounts roles titles invite admin members managers" },
  { title: "Messages", page: "messages", text: "Your workspace messages and conversations.", keywords: "chat inbox messages" },
  { title: "Profile", page: "profile", text: "Name, email, role, title, location and bio.", keywords: "account details bio personal role title" },
  { title: "Settings", page: "settings", text: "Dark mode, notifications and local demo data.", keywords: "preferences theme reset appearance" },
  { title: "Help & support", page: "help", text: "Frequently asked questions and a report form for problems, ideas and feedback.", keywords: "faq support help questions feedback report" }
];

/* Look through every page and every saved piece of content for the words the
   person typed. All words must appear somewhere in an item to match it. */
function getSearchResults(query) {
  const results = [];
  const terms = String(query || "").toLowerCase().split(/\s+/).filter(Boolean);

  if (terms.length === 0) return results;

  function matches(text) {
    const haystack = String(text || "").toLowerCase();

    for (let i = 0; i < terms.length; i++) {
      if (!haystack.includes(terms[i])) return false;
    }

    return true;
  }

  function add(kind, title, detail, page) {
    results.push({ kind: kind, title: title, detail: detail, page: page });
  }

  /* The pages themselves. */
  for (let i = 0; i < searchPages.length; i++) {
    const page = searchPages[i];

    if (matches(page.title + " " + page.text + " " + page.keywords)) {
      add("Page", page.title, page.text, page.page);
    }
  }

  /* Calendar events this person can see, including their notes. */
  const events = visibleEvents();
  for (let i = 0; i < events.length; i++) {
    const event = events[i];
    const dateText = formatShortDate(event.date) + " " + formatLongDate(event.date);
    const haystack = event.title + " " + (event.notes || "") + " " + dateText + " " + (event.time || "");

    if (!matches(haystack)) continue;

    let detail = EVENT_COLORS[eventColorKey(event)].label + " · " + formatShortDate(event.date) + " · " + (event.time || "All day");
    if (event.notes) detail += " · " + event.notes;
    if (event.audience === "selected") detail += " · Only selected people";
    add("Event", event.title, detail, "calendar");
  }

  /* Resource requests, including the requester and current status. */
  for (let i = 0; i < getRequests().length; i++) {
    const request = data.requests[i];
    const haystack = request.title + " " + request.category + " " + (request.note || "") +
      " " + (request.requesterName || "") + " " + requestStatusLabel(request.status) + " request";

    if (matches(haystack)) {
      let detail = requestStatusLabel(request.status) + " · " + request.category;
      if (request.requesterName) detail += " · " + request.requesterName;
      add("Request", request.title, detail, "requests");
    }
  }

  /* Saved items. */
  for (let i = 0; i < data.saved.length; i++) {
    const item = data.saved[i];

    if (matches(item.title + " " + item.description + " " + item.category)) {
      add("Saved", item.title, item.category + " · " + item.description, "saved");
    }
  }

  /* Help answers, so searching "data saved" finds the FAQ itself. */
  for (let i = 0; i < helpFaqs.length; i++) {
    const faq = helpFaqs[i];

    if (matches(faq.question + " " + faq.answer)) {
      add("Help", faq.question, faq.answer, "help");
    }
  }

  /* Announcements. */
  for (let i = 0; i < updatesData.length; i++) {
    const update = updatesData[i];

    if (matches(update.title + " " + update.text + " " + update.tag + " " + update.when)) {
      add("Update", update.title, update.text, "updates");
    }
  }

  /* The team directory, so a search can find a coworker's role or title. */
  for (let i = 0; i < getTeam().length; i++) {
    const member = data.team[i];
    const memberTitle = member.title || "Team member";

    if (matches(member.name + " " + member.email + " " + roleLabel(member.role) + " " + memberTitle + " " + member.status)) {
      add("User", member.name, member.email + " · " + roleLabel(member.role) + " · " + memberTitle + " · " + (member.status === "invited" ? "Invited" : "Active"), "users");
    }
  }

  /* The signed-in profile. */
  const profileTitle = data.profile.title || "Team member";
  const profileText = data.profile.name + " " + data.profile.email + " " + data.profile.location + " " + data.profile.bio + " " + profileTitle + " " + roleLabel(currentRole());
  if (matches(profileText)) {
    add("Profile", data.profile.name, data.profile.email + " · " + roleLabel(currentRole()) + " · " + profileTitle, "profile");
  }

  /* Group members and group messages, when a group exists. */
  const group = data.group;

  if (group) {
    if (matches(group.name + " work group team coworker")) {
      add("Group", group.name, group.members.length + " members · shared calendar and messages", "group");
    }

    for (let i = 0; i < group.members.length; i++) {
      const member = group.members[i];
      const position = member.position || (member.role === "admin" ? "Group admin" : "Team member");
      const status = typeof memberStatusLabel === "function" ? memberStatusLabel(member.status) : "Available";

      if (matches(member.name + " " + member.email + " " + member.role + " " + position + " " + status)) {
        add("Coworker", member.name, member.email + " · " + position + " · " + status + " · " + (member.role === "admin" ? "Group admin" : "Worker"), "group");
      }
    }

    for (let i = 0; i < group.messages.length; i++) {
      const message = group.messages[i];

      if (matches(message.name + " " + message.text)) {
        add("Message", message.name, message.text, "group-messages");
      }
    }
  }

  return results.slice(0, 60);
}

/* One compact result row used by the search panel under the topbar. */
function searchResultButton(result) {
  return `
    <button class="search-result" type="button" data-page="${result.page}">
      <span class="pill">${escapeHtml(result.kind)}</span>
      <span class="search-result-main">
        <strong>${escapeHtml(result.title)}</strong>
        <small>${escapeHtml(result.detail)}</small>
      </span>
    </button>
  `;
}

/* Fill the panel that drops down under the topbar search box. */
function fillSearchPanel(query) {
  const panel = document.getElementById("searchPanel");
  const title = document.getElementById("searchPanelTitle");
  const list = document.getElementById("searchPanelResults");
  const allButton = document.getElementById("searchAllButton");

  if (!panel || !title || !list || !allButton) return;

  const words = String(query || "").trim();

  if (!words) {
    panel.hidden = true;
    return;
  }

  const matches = getSearchResults(words);
  const shown = matches.slice(0, 6);

  panel.hidden = false;
  title.textContent = matches.length === 0
    ? "No matches for “" + words + "”"
    : matches.length + (matches.length === 1 ? " result" : " results") + " for “" + words + "”";

  if (shown.length === 0) {
    list.innerHTML = `<p class="muted small" style="margin:0">Try a page name, an event title, a message or a coworker.</p>`;
  } else {
    list.innerHTML = shown.map(searchResultButton).join("");
  }

  allButton.hidden = matches.length <= shown.length;
  allButton.textContent = "View all " + matches.length + " results";
}

/* Hide the dropdown without clearing the typed words. */
function hideSearchPanel() {
  const panel = document.getElementById("searchPanel");
  if (panel) panel.hidden = true;
}

/* The full page shown after pressing Enter in the topbar search box. */
function renderSearchResults() {
  const query = currentSearch;
  const results = getSearchResults(query);

  let rows = "";

  for (let i = 0; i < results.length; i++) {
    const result = results[i];

    rows += `
      <div class="list-row">
        <span class="pill">${escapeHtml(result.kind)}</span>
        <div class="list-row-main">
          <strong>${escapeHtml(result.title)}</strong>
          <small>${escapeHtml(result.detail)}</small>
        </div>
        <button class="button button--secondary" type="button" data-page="${result.page}">
          Open
        </button>
      </div>
    `;
  }

  const form = `
    <form class="toolbar" id="searchPageForm" role="search">
      <label class="sr-only" for="searchPageInput">Search the whole workspace</label>
      <input class="input" id="searchPageInput" type="search" style="max-width:420px"
             value="${escapeHtml(query)}" placeholder="Search pages, events, messages...">
      <button class="button" type="submit">Search</button>
    </form>
  `;

  const body = results.length === 0
    ? emptyState("No matches. Try a page name, an event, a message, or part of a coworker's name.")
    : `<div class="list">${rows}</div>`;

  return pageHeading("Search", "Results from every page in your workspace.")
    + contentCard(`
        ${form}
        <p class="muted small" role="status">
          ${results.length === 0 ? "No results" : results.length + (results.length === 1 ? " result" : " results")}
          for “${escapeHtml(query)}”
        </p>
        ${body}
      `);
}

