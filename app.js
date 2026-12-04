/*
  YOURBRAND DASHBOARD — BEGINNER-FRIENDLY VERSION
  ===============================================

  This file makes the dashboard work. It is the JavaScript behind
  the Overview, Calendar, Updates, Resources, Saved items, Profile,
  Settings, Messages and Help pages.

  If you have done a little DOM practice, you already know the main
  ingredients used here:

    document.querySelector(...)   find something on the page
    element.textContent = "..."   change its text
    element.innerHTML = "..."     put new HTML inside it
    element.classList.add(...)    add a CSS class
    element.addEventListener()    react to a click or another event

  The dashboard uses those same ingredients. The one extra idea is
  that the middle of the page (the #pageContent element) is rebuilt
  every time you choose a page in the menu. Each page has its own
  "render" function that returns a big string of HTML, and
  renderPage() puts that HTML on the screen.

  QUICK GUIDE
  -----------
  1.  Settings and current data
  2.  Starter data, loading and saving
  3.  Small helpers
  4.  Reusable HTML pieces
  5.  The individual pages
  6.  The calendar popup (add / edit / delete an event)
  7.  Wiring up buttons after a page is drawn
  8.  Buttons that live outside the page content
  9.  Starting the dashboard

  IMPORTANT: this is a front-end demo. Everything is stored in this
  browser with localStorage. There is no server and no shared
  database, so the data does not follow you to another device.
*/


/* ==========================================================================
   1. SETTINGS AND CURRENT DATA
   ========================================================================== */

/* The name of the "drawer" in localStorage that holds the dashboard.
   A key is just a label. Use the same key to read the data back. */
const STORE_KEY = "yourbrand-dashboard-v1";

/* auth.js saves the signed-in person under this key.
   The sign-out button removes it. */
const SESSION_KEY = "yourbrand-demo-session";

/* "let" is used for values that change while the page is open. */
let data;                 // the whole dashboard: profile, events, saved items...
let currentPage = "overview";
let calendarDate = new Date();  // which month the calendar is showing
let toastTimer = null;          // remembers the timer that hides the toast


/* ==========================================================================
   2. STARTER DATA, LOADING AND SAVING
   ========================================================================== */

/* Turn a Date object into the text format the calendar uses: YYYY-MM-DD.
   Example: December 4, 2026 becomes "2026-12-04". */
function dateToISO(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return year + "-" + month + "-" + day;
}

/* Today's date in that same YYYY-MM-DD format. */
function todayISO() {
  return dateToISO(new Date());
}

/* A fresh copy of the example content.
   This is a FUNCTION instead of one shared object so that pressing
   "Reset demo data" can call it and get a clean, independent copy. */
function createDefaultData() {
  return {
    profile: {
      name: "Alex Morgan",
      email: "alex@example.com",
      bio: "Welcome to my workspace.",
      location: "Phoenix, AZ"
    },
    events: [
      {
        id: "e1",
        title: "Project planning",
        date: todayISO(),
        time: "10:00",
        notes: "Review the next steps."
      },
      {
        id: "e2",
        title: "Team check-in",
        date: todayISO(),
        time: "14:30",
        notes: "Weekly progress meeting."
      }
    ],
    saved: [
      {
        id: "s1",
        title: "Getting started guide",
        description: "A quick introduction to the workspace.",
        category: "Guide"
      },
      {
        id: "s2",
        title: "Keyboard shortcuts",
        description: "Helpful shortcuts to work faster.",
        category: "Tip"
      }
    ],
    completedTasks: [],
    theme: "light",
    notifications: true,
    /* No work group until one is created on the Co-workers page. */
    group: null
  };
}

/* Read the saved dashboard from localStorage.
   If there is nothing saved yet, or the saved text is damaged,
   start from the example data instead. */
function loadData() {
  const savedText = localStorage.getItem(STORE_KEY);

  if (!savedText) {
    return createDefaultData();
  }

  try {
    const saved = JSON.parse(savedText);
    const result = createDefaultData();

    if (!saved) {
      return result;
    }

    /* Merge the saved profile one field at a time. This way, a profile
       saved before a new field existed still gets sensible defaults. */
    if (saved.profile) {
      if (saved.profile.name !== undefined) result.profile.name = saved.profile.name;
      if (saved.profile.email !== undefined) result.profile.email = saved.profile.email;
      if (saved.profile.bio !== undefined) result.profile.bio = saved.profile.bio;
      if (saved.profile.location !== undefined) result.profile.location = saved.profile.location;
    }

    /* The original saved lists win over the example lists. */
    if (saved.events) {
      result.events = saved.events;
    } else {
      result.events = [];
    }

    if (saved.saved) {
      result.saved = saved.saved;
    } else {
      result.saved = [];
    }

    if (saved.completedTasks !== undefined) {
      result.completedTasks = saved.completedTasks;
    }

    if (saved.theme !== undefined) {
      result.theme = saved.theme;
    }

    if (saved.notifications !== undefined) {
      result.notifications = saved.notifications;
    }

    /* The saved work group wins when one exists. */
    if (saved.group !== undefined) {
      result.group = saved.group;
    }

    return result;
  } catch (error) {
    /* JSON.parse throws an error when the text is not valid JSON.
       Treat damaged data as "no saved data" instead of crashing. */
    return createDefaultData();
  }
}

/* Save the current data and refresh the name shown in the top bar. */
function saveData() {
  localStorage.setItem(STORE_KEY, JSON.stringify(data));
  updateUserLabels();
}

/* Load the saved data before anything else uses it. */
data = loadData();


/* ==========================================================================
   3. SMALL HELPERS
   ========================================================================== */

/* Make text safe to put inside HTML.
   Without this, an event title like <b>Hello</b> would be treated as a
   real tag, and a title containing a quote could break an attribute.
   The five replacements cover the characters that matter in HTML. */
function escapeHtml(value) {
  let text = String(value === undefined || value === null ? "" : value);

  text = text.replace(/&/g, "&amp;");
  text = text.replace(/</g, "&lt;");
  text = text.replace(/>/g, "&gt;");
  text = text.replace(/"/g, "&quot;");
  text = text.replace(/'/g, "&#39;");

  return text;
}

/* Change the text of an element found by its id.
   The "if" check means a missing element cannot crash the page. */
function setText(elementId, text) {
  const element = document.getElementById(elementId);
  if (element) {
    element.textContent = text;
  }
}

/* Show the little message near the bottom of the screen for 2.6 seconds.
   Each new toast restarts the timer so the newest message stays visible. */
function showToast(message) {
  const toastElement = document.getElementById("toast");
  if (!toastElement) return;

  toastElement.textContent = message;
  toastElement.classList.add("show");

  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () {
    toastElement.classList.remove("show");
  }, 2600);
}

/* The first letter of a name, for the round avatar bubbles.
   "Alex Morgan" becomes "A". An empty name becomes "U". */
function getInitial(name) {
  const cleanName = String(name || "").trim();
  if (!cleanName) return "U";
  return cleanName.charAt(0).toUpperCase();
}

/* The first word of a name, used for "Hello, Alex!" */
function getFirstName(name) {
  return String(name || "").trim().split(" ")[0];
}

/* Make the first letter of a page name uppercase for the browser tab:
   "calendar" becomes "Calendar". */
function capitalize(text) {
  if (!text) return "";
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/* Fill in the name, avatar and event count in the top bar and sidebar. */
function updateUserLabels() {
  const name = data.profile.name || "User";
  const initial = getInitial(name);

  setText("topUserName", name);
  setText("sideUserName", name);
  setText("topAvatar", initial);
  setText("sideAvatar", initial);
  setText("eventCount", data.events.length);
}

/* Find one event by its id. Returns null when no event matches. */
function findEventById(eventId) {
  for (let i = 0; i < data.events.length; i++) {
    if (data.events[i].id === eventId) {
      return data.events[i];
    }
  }
  return null;
}

/* Find one resource by its id. Returns null when no resource matches. */
function findResourceById(resourceId) {
  for (let i = 0; i < resourceData.length; i++) {
    if (resourceData[i].id === resourceId) {
      return resourceData[i];
    }
  }
  return null;
}

/* Ask: is this resource already in the saved list? */
function isResourceSaved(resourceId) {
  for (let i = 0; i < data.saved.length; i++) {
    if (data.saved[i].id === resourceId) {
      return true;
    }
  }
  return false;
}

/* Remove an event from data.events without changing the original array
   while it is being read. */
function removeEventById(eventId) {
  const remaining = [];

  for (let i = 0; i < data.events.length; i++) {
    if (data.events[i].id !== eventId) {
      remaining.push(data.events[i]);
    }
  }

  data.events = remaining;
}

/* Remove a saved item in the same careful way. */
function removeSavedById(itemId) {
  const remaining = [];

  for (let i = 0; i < data.saved.length; i++) {
    if (data.saved[i].id !== itemId) {
      remaining.push(data.saved[i]);
    }
  }

  data.saved = remaining;
}

/* All events on one calendar day, in the order they were saved. */
function getEventsForDate(isoDate) {
  const matches = [];

  for (let i = 0; i < data.events.length; i++) {
    if (data.events[i].date === isoDate) {
      matches.push(data.events[i]);
    }
  }

  return matches;
}

/* A simple unique id for a new event. Date.now() gives the current time
   in milliseconds, and the random number lowers the chance of a clash. */
function createEventId() {
  return "event-" + Date.now() + "-" + Math.floor(Math.random() * 1000);
}


/* ==========================================================================
   4. REUSABLE HTML PIECES
   ========================================================================== */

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

  /* Copy the array before sorting so the saved order is not changed. */
  const sortedEvents = data.events.slice().sort(function (a, b) {
    const firstKey = a.date + a.time;
    const secondKey = b.date + b.time;
    return firstKey.localeCompare(secondKey);
  });

  const eventsToShow = sortedEvents.slice(0, limit);

  if (eventsToShow.length === 0) {
    return emptyState("No calendar events yet. Add one to get started.");
  }

  let html = '<div class="list">';

  for (let i = 0; i < eventsToShow.length; i++) {
    const event = eventsToShow[i];
    const time = event.time || "All day";
    const notes = event.notes || "No notes";

    html += `
      <div class="list-row">
        <span class="pill blue">${escapeHtml(event.date)}</span>
        <div class="list-row-main">
          <strong>${escapeHtml(event.title)}</strong>
          <small>${escapeHtml(time)} · ${escapeHtml(notes)}</small>
        </div>
        <button class="icon-button" data-edit-event="${escapeHtml(event.id)}" title="Edit event">✎</button>
      </div>
    `;
  }

  html += "</div>";
  return html;
}

/* A short list of saved resources. */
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
        <span class="pill">☆ ${escapeHtml(item.category)}</span>
        <div class="list-row-main">
          <strong>${escapeHtml(item.title)}</strong>
          <small>${escapeHtml(item.description)}</small>
        </div>
        <button class="icon-button" data-remove-saved="${escapeHtml(item.id)}" title="Remove saved item">×</button>
      </div>
    `;
  }

  html += "</div>";
  return html;
}


/* ==========================================================================
   5. THE INDIVIDUAL PAGES
   ========================================================================== */

/* ---------- Overview ---------- */

function renderOverview() {
  const addEventButton = `<button class="button" data-action="add-event">＋ Add event</button>`;

  const statsHtml = `
    <div class="stats-grid">
      <div class="stat-card">
        <span>Calendar events</span>
        <strong>${data.events.length}</strong>
      </div>
      <div class="stat-card">
        <span>Saved items</span>
        <strong>${data.saved.length}</strong>
      </div>
      <div class="stat-card">
        <span>Workspace status</span>
        <strong style="font-size:1.2rem;color:var(--color-success)">Active</strong>
      </div>
    </div>
  `;

  const welcomeCard = contentCard(`
    <div class="welcome-panel">
      <p class="eyebrow">Welcome back</p>
      <h2>Hello, ${escapeHtml(getFirstName(data.profile.name))}!</h2>
      <p>Use your workspace to organize events, follow updates, save useful resources, and manage your profile.</p>
      <div class="toolbar">
        <button class="button" data-page="calendar">Open calendar</button>
        <button class="button button--secondary" data-page="resources">Browse resources</button>
      </div>
    </div>
  `);

  const upcomingCard = contentCard(`
    <h2>Upcoming events</h2>
    ${eventList(4)}
  `);

  const quickLinksCard = contentCard(`
    <h2>Quick links</h2>
    <div class="list">
      <div class="list-row">
        <div class="list-row-main">
          <strong>Calendar</strong>
          <small>Plan and manage your events</small>
        </div>
        <button class="button button--secondary" data-page="calendar">Open</button>
      </div>
      <div class="list-row">
        <div class="list-row-main">
          <strong>Updates</strong>
          <small>See the latest workspace news</small>
        </div>
        <button class="button button--secondary" data-page="updates">Open</button>
      </div>
      <div class="list-row">
        <div class="list-row-main">
          <strong>Saved items</strong>
          <small>Return to useful content</small>
        </div>
        <button class="button button--secondary" data-page="saved">Open</button>
      </div>
    </div>
  `);

  const savedCard = contentCard(`
    <h2>Saved items</h2>
    ${savedList(3)}
  `);

  return pageHeading("Overview", "Your workspace at a glance.", addEventButton)
    + statsHtml
    + `<div class="grid-two">
         <div>${welcomeCard}${upcomingCard}</div>
         <div>${quickLinksCard}${savedCard}</div>
       </div>`;
}

/* ---------- Calendar ---------- */

function renderCalendar() {
  const year = calendarDate.getFullYear();
  const month = calendarDate.getMonth();

  /* new Date(year, month, 1) is the first day of this month.
     first.getDay() gives its weekday (0 = Sunday).
     Subtracting that many days moves the grid back to Sunday. */
  const firstDayOfMonth = new Date(year, month, 1);
  const gridStart = new Date(year, month, 1 - firstDayOfMonth.getDay());

  const monthName = calendarDate.toLocaleDateString(undefined, {
    month: "long",
    year: "numeric"
  });

  /* Build the seven weekday labels. */
  const weekdayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  let weekdayHtml = "";

  for (let i = 0; i < weekdayNames.length; i++) {
    weekdayHtml += `<div class="calendar-weekday">${weekdayNames[i]}</div>`;
  }

  /* Build 42 day buttons (six full weeks).
     The grid starts on a Sunday and always has the same size, so the
     page does not jump around when you move between months. */
  let daysHtml = "";

  for (let i = 0; i < 42; i++) {
    const day = new Date(gridStart);
    day.setDate(gridStart.getDate() + i);

    const iso = dateToISO(day);
    const isOutsideMonth = day.getMonth() !== month;
    const isToday = iso === todayISO();
    const todaysEvents = getEventsForDate(iso);

    let dayClasses = "calendar-day";
    if (isOutsideMonth) dayClasses += " outside";
    if (isToday) dayClasses += " today";

    /* Show at most two event chips inside the day, then a "+N more" note. */
    let chipsHtml = "";

    for (let j = 0; j < todaysEvents.length && j < 2; j++) {
      const event = todaysEvents[j];
      chipsHtml += `
        <span class="event-chip" data-edit-event="${escapeHtml(event.id)}">
          ${escapeHtml(event.time || "")} ${escapeHtml(event.title)}
        </span>
      `;
    }

    if (todaysEvents.length > 2) {
      chipsHtml += `<small>+${todaysEvents.length - 2} more</small>`;
    }

    daysHtml += `
      <button class="${dayClasses}" data-calendar-date="${iso}">
        <span class="day-number">${day.getDate()}</span>
        ${chipsHtml}
      </button>
    `;
  }

  const addEventButton = `<button class="button" data-action="add-event">＋ Add event</button>`;

  const calendarCard = contentCard(`
    <div class="calendar-top">
      <div class="toolbar">
        <button class="button button--secondary" data-calendar="prev">←</button>
        <button class="button button--secondary" data-calendar="today">Today</button>
        <button class="button button--secondary" data-calendar="next">→</button>
      </div>
      <h2>${monthName}</h2>
    </div>
    <div class="calendar-grid">
      ${weekdayHtml}
      ${daysHtml}
    </div>
    <p class="muted small" style="margin:12px 0 0">
      Select a day to add an event. Select an event to edit it.
    </p>
  `);

  const allEventsCard = contentCard(`
    <h2>All upcoming events</h2>
    ${eventList(30)}
  `);

  return pageHeading(
    "Calendar",
    "Create events and keep track of important dates.",
    addEventButton
  ) + calendarCard + allEventsCard;
}

/* ---------- Updates ---------- */

function renderUpdates() {
  const updates = [
    {
      tag: "New",
      tagColor: "blue",
      title: "New workspace calendar",
      text: "You can now add, edit, and remove events in your calendar.",
      when: "Today"
    },
    {
      tag: "Tip",
      tagColor: "green",
      title: "Saved items are available",
      text: "Save useful resources and find them again in the Saved items tab.",
      when: "Yesterday"
    },
    {
      tag: "Guide",
      tagColor: "green",
      title: "Profile settings",
      text: "Update your name, email, and profile details from the Profile page.",
      when: "This week"
    }
  ];

  let rowsHtml = "";

  for (let i = 0; i < updates.length; i++) {
    const update = updates[i];

    rowsHtml += `
      <article class="list-row">
        <span class="pill ${update.tagColor}">${update.tag}</span>
        <div class="list-row-main">
          <strong>${update.title}</strong>
          <small>${update.text}</small>
          <small>${update.when}</small>
        </div>
        <button class="button button--secondary" data-dismiss-update="${i}">Mark read</button>
      </article>
    `;
  }

  return pageHeading("Updates", "Announcements, tips, and workspace changes.")
    + contentCard(`
        <div class="list">${rowsHtml}</div>
        <p class="muted small" id="updatesHint">
          These sample announcements are local demo content.
        </p>
      `);
}

/* ---------- Resources ---------- */

/* The resource cards never change, so they can live in one simple list. */
const resourceData = [
  {
    id: "r1",
    icon: "📘",
    title: "Getting started guide",
    category: "Guide",
    description: "Learn the basics and set up your workspace."
  },
  {
    id: "r2",
    icon: "⌨️",
    title: "Keyboard shortcuts",
    category: "Tip",
    description: "A quick list of shortcuts to help you work faster."
  },
  {
    id: "r3",
    icon: "🗓️",
    title: "Planning your week",
    category: "Guide",
    description: "Simple ways to organize your calendar and priorities."
  },
  {
    id: "r4",
    icon: "🔒",
    title: "Account safety",
    category: "Security",
    description: "Good practices for keeping your account secure."
  }
];

function renderResources() {
  let cardsHtml = "";

  for (let i = 0; i < resourceData.length; i++) {
    const resource = resourceData[i];
    const alreadySaved = isResourceSaved(resource.id);

    let buttonClasses = "button";
    let buttonText = "☆ Save item";

    if (alreadySaved) {
      buttonClasses = "button button--secondary";
      buttonText = "★ Saved";
    }

    cardsHtml += `
      <article class="resource-card" data-resource="${resource.id}">
        <span class="pill">${resource.category}</span>
        <h3>${resource.icon} ${resource.title}</h3>
        <p>${resource.description}</p>
        <button class="${buttonClasses}" data-save-resource="${resource.id}">
          ${buttonText}
        </button>
      </article>
    `;
  }

  return pageHeading("Resources", "Guides and useful information for your workspace.")
    + `
      <div class="toolbar">
        <input class="input" style="max-width:330px" id="resourceSearch" placeholder="Filter resources...">
        <span class="muted small">Save resources to keep them handy.</span>
      </div>
      <div class="resource-grid" id="resourceGrid">${cardsHtml}</div>
    `;
}

/* ---------- Saved items ---------- */

function renderSaved() {
  return pageHeading("Saved items", "Your bookmarked guides and useful content.")
    + contentCard(`
        <div class="toolbar">
          <span class="muted small">${data.saved.length} saved item(s)</span>
          <span class="spacer"></span>
          <button class="button button--secondary" data-page="resources">Browse resources</button>
        </div>
        ${savedList(100)}
      `);
}

/* ---------- Profile ---------- */

function renderProfile() {
  const name = escapeHtml(data.profile.name);
  const email = escapeHtml(data.profile.email);
  const location = escapeHtml(data.profile.location);
  const bio = escapeHtml(data.profile.bio);

  const profileForm = `
    <form id="profileForm">
      <div class="profile-layout">
        <div class="profile-preview">
          <div class="profile-avatar">${escapeHtml(getInitial(data.profile.name))}</div>
          <strong>${name}</strong>
          <p class="muted small">${email}</p>
        </div>
        <div>
          <div class="field">
            <label for="profileName">Full name</label>
            <input class="input" id="profileName" name="name" required value="${name}">
          </div>
          <div class="field">
            <label for="profileEmail">Email address</label>
            <input class="input" id="profileEmail" name="email" type="email" required value="${email}">
          </div>
          <div class="field">
            <label for="profileLocation">Location</label>
            <input class="input" id="profileLocation" name="location" value="${location}">
          </div>
          <div class="field">
            <label for="profileBio">About me</label>
            <textarea class="textarea" id="profileBio" name="bio">${bio}</textarea>
          </div>
          <button class="button" type="submit">Save profile</button>
        </div>
      </div>
    </form>
  `;

  return pageHeading("Profile", "Manage the information shown in your workspace.")
    + contentCard(profileForm);
}

/* ---------- Settings ---------- */

function renderSettings() {
  let darkModeChecked = "";
  if (data.theme === "dark") {
    darkModeChecked = " checked";
  }

  let notificationsChecked = "";
  if (data.notifications) {
    notificationsChecked = " checked";
  }

  const appearanceCard = contentCard(`
    <h2>Appearance</h2>
    <div class="setting-row">
      <div>
        <strong>Dark mode</strong>
        <div class="muted small">Use a darker color scheme for this browser.</div>
      </div>
      <input class="switch" type="checkbox" id="darkMode"${darkModeChecked}>
    </div>
    <div class="setting-row">
      <div>
        <strong>Notifications</strong>
        <div class="muted small">Show in-app notification messages.</div>
      </div>
      <input class="switch" type="checkbox" id="notificationsToggle"${notificationsChecked}>
    </div>
  `);

  const dataCard = contentCard(`
    <h2>Local data</h2>
    <p class="muted">
      Your demo profile, events, and saved items are stored in this browser only.
    </p>
    <button class="button button--danger" id="resetData">Reset demo data</button>
  `);

  return pageHeading("Settings", "Customize how your workspace looks and behaves.")
    + appearanceCard
    + dataCard;
}

/* ---------- Messages ---------- */

function renderMessages() {
  return pageHeading("Messages", "A simple local message-center layout.")
    + contentCard(`
        <div class="message-layout">
          <div class="message-list">
            <button class="message-person active" data-message="welcome">
              <strong>Workspace team</strong><br>
              <small class="muted">Welcome to your workspace</small>
            </button>
            <button class="message-person" data-message="tips">
              <strong>Helpful tips</strong><br>
              <small class="muted">A few ways to get started</small>
            </button>
          </div>
          <div class="message-thread" id="messageThread">
            <p class="eyebrow">Message</p>
            <h2>Welcome to YourBrand</h2>
            <p class="muted">
              This is your message area. Choose a message from the list to read it.
              You can connect this UI to a messaging API later.
            </p>
          </div>
        </div>
      `);
}

/* ---------- Help & support ---------- */

function renderHelp() {
  const faqHtml = `
    <h2>Frequently asked questions</h2>
    <details open>
      <summary>Where is my data saved?</summary>
      <p class="muted">
        This demo saves changes in your browser's local storage.
        It does not sync between devices.
      </p>
    </details>
    <hr>
    <details>
      <summary>How do I add a calendar event?</summary>
      <p class="muted">
        Open Calendar and select Add event, or click any day in the calendar grid.
      </p>
    </details>
    <hr>
    <details>
      <summary>How do I save a resource?</summary>
      <p class="muted">
        Open Resources and press Save item. It will appear in Saved items.
      </p>
    </details>
    <hr>
    <details>
      <summary>Can I use this for real user accounts?</summary>
      <p class="muted">
        The front end is ready to connect, but authentication and shared storage
        require a backend.
      </p>
    </details>
  `;

  return pageHeading("Help & support", "Quick answers for using this workspace.")
    + contentCard(faqHtml);
}

/* ---------- Drawing whichever page was requested ---------- */

/* This is the heart of the page switching.
   1. Remember which page is open.
   2. Put that page's HTML inside #pageContent.
   3. Highlight the matching sidebar link.
   4. Update the browser tab title.
   5. Close the mobile menu.
   6. Connect listeners to the new buttons.
   7. Scroll back to the top. */
function renderPage(page) {
  currentPage = page;

  const renderers = {
    overview: renderOverview,
    calendar: renderCalendar,
    updates: renderUpdates,
    saved: renderSaved,
    resources: renderResources,
    group: renderWorkgroup,
    profile: renderProfile,
    settings: renderSettings,
    messages: renderMessages,
    help: renderHelp
  };

  const pageContent = document.getElementById("pageContent");
  if (!pageContent) return;

  const renderer = renderers[page];
  if (renderer) {
    pageContent.innerHTML = renderer();
  } else {
    pageContent.innerHTML = renderOverview();
  }

  /* Only sidebar links get the active style. */
  const sidebarLinks = document.querySelectorAll(".sidebar-link");

  sidebarLinks.forEach(function (link) {
    if (link.getAttribute("data-page") === page) {
      link.classList.add("is-active");
    } else {
      link.classList.remove("is-active");
    }
  });

  document.title = capitalize(page) + " | YourBrand";

  const sidebar = document.getElementById("sidebar");
  if (sidebar) {
    sidebar.classList.remove("open");
  }

  bindPageEvents();

  window.scrollTo({ top: 0, behavior: "smooth" });
}


/* ==========================================================================
   6. THE CALENDAR POPUP
   ========================================================================== */

/* Open the <dialog> for a new event, or for an existing one.
   - date: which day the form should start on
   - eventId: the event to edit, or null for a new event */
function openEventModal(date, eventId) {
  if (date === undefined || date === null) {
    date = todayISO();
  }

  const eventToEdit = eventId ? findEventById(eventId) : null;

  const modalEyebrow = document.getElementById("modalEyebrow");
  const modalTitle = document.getElementById("modalTitle");
  const modalBody = document.getElementById("modalBody");
  const modalSave = document.getElementById("modalSave");
  const dialog = document.getElementById("appModal");

  /* If the dashboard page is incomplete, stop quietly instead of
     throwing errors all over the console. */
  if (!modalEyebrow || !modalTitle || !modalBody || !modalSave || !dialog) {
    return;
  }

  const isEditing = eventToEdit !== null;

  modalEyebrow.textContent = isEditing ? "EDIT EVENT" : "CALENDAR";
  modalTitle.textContent = isEditing ? "Edit event" : "Add calendar event";

  /* The Save button is reused by other popups (such as joining a work group),
     so its label is set again every time this one opens. */
  modalSave.textContent = isEditing ? "Save changes" : "Save event";

  const titleValue = isEditing ? eventToEdit.title : "";
  const dateValue = isEditing ? eventToEdit.date : date;
  const timeValue = isEditing ? eventToEdit.time : "09:00";
  const notesValue = isEditing ? eventToEdit.notes : "";

  let deleteButtonHtml = "";
  if (isEditing) {
    deleteButtonHtml = `
      <button type="button" class="button button--danger" id="deleteEvent">
        Delete event
      </button>
    `;
  }

  modalBody.innerHTML = `
    <div class="field">
      <label for="eventTitle">Event title</label>
      <input class="input" id="eventTitle" required
             value="${escapeHtml(titleValue)}" placeholder="e.g. Project meeting">
    </div>
    <div class="field">
      <label for="eventDate">Date</label>
      <input class="input" id="eventDate" type="date" required
             value="${escapeHtml(dateValue)}">
    </div>
    <div class="field">
      <label for="eventTime">Time</label>
      <input class="input" id="eventTime" type="time"
             value="${escapeHtml(timeValue)}">
    </div>
    <div class="field">
      <label for="eventNotes">Notes</label>
      <textarea class="textarea" id="eventNotes"
                placeholder="Optional details">${escapeHtml(notesValue)}</textarea>
    </div>
    ${deleteButtonHtml}
  `;

  dialog.showModal();

  /* The Save button already exists in the HTML, so it is reused each time
     the dialog opens. Assigning .onclick replaces the previous handler
     rather than stacking up another copy of it. */
  modalSave.onclick = function (clickEvent) {
    clickEvent.preventDefault();

    const titleInput = document.getElementById("eventTitle");
    const dateInput = document.getElementById("eventDate");
    const timeInput = document.getElementById("eventTime");
    const notesInput = document.getElementById("eventNotes");

    const title = titleInput.value.trim();
    const chosenDate = dateInput.value;
    const time = timeInput.value;
    const notes = notesInput.value.trim();

    if (!title || !chosenDate) {
      showToast("Please enter an event title and date.");
      return;
    }

    const nextEvent = {
      id: isEditing ? eventToEdit.id : createEventId(),
      title: title,
      date: chosenDate,
      time: time,
      notes: notes
    };

    if (isEditing) {
      for (let i = 0; i < data.events.length; i++) {
        if (data.events[i].id === eventToEdit.id) {
          data.events[i] = nextEvent;
        }
      }
    } else {
      data.events.push(nextEvent);
    }

    saveData();
    dialog.close();
    renderPage("calendar");
    showToast(isEditing ? "Event updated." : "Event added.");
  };

  const deleteButton = document.getElementById("deleteEvent");

  if (deleteButton) {
    deleteButton.onclick = function () {
      removeEventById(eventToEdit.id);
      saveData();
      dialog.close();
      renderPage("calendar");
      showToast("Event deleted.");
    };
  }
}


/* ==========================================================================
   7. WIRING UP BUTTONS AFTER A PAGE IS DRAWN
   ========================================================================== */

/* renderPage() replaces the page HTML, so any button inside that HTML
   needs a fresh listener every time. This function does that job. */
function bindPageEvents() {
  /* Every "＋ Add event" button on the current page. */
  document.querySelectorAll("[data-action='add-event']").forEach(function (button) {
    button.addEventListener("click", function () {
      openEventModal();
    });
  });

  /* Clicking a day opens a new event on that day.
     Clicking a chip inside the day edits that event instead. */
  document.querySelectorAll("[data-calendar-date]").forEach(function (dayButton) {
    dayButton.addEventListener("click", function (event) {
      const chip = event.target.closest("[data-edit-event]");

      if (chip) {
        openEventModal(todayISO(), chip.getAttribute("data-edit-event"));
        return;
      }

      openEventModal(dayButton.getAttribute("data-calendar-date"));
    });
  });

  /* Edit pencils in the event lists, and the chips inside the calendar. */
  document.querySelectorAll("[data-edit-event]").forEach(function (button) {
    button.addEventListener("click", function (event) {
      /* Stop the click from also reaching the day button underneath. */
      event.stopPropagation();
      openEventModal(todayISO(), button.getAttribute("data-edit-event"));
    });
  });

  /* Remove an item from the Saved items list. */
  document.querySelectorAll("[data-remove-saved]").forEach(function (button) {
    button.addEventListener("click", function () {
      removeSavedById(button.getAttribute("data-remove-saved"));
      saveData();
      renderPage("saved");
      showToast("Removed from saved items.");
    });
  });

  /* Save or un-save a resource. */
  document.querySelectorAll("[data-save-resource]").forEach(function (button) {
    button.addEventListener("click", function () {
      const resourceId = button.getAttribute("data-save-resource");
      const resource = findResourceById(resourceId);

      if (!resource) return;

      if (isResourceSaved(resourceId)) {
        removeSavedById(resourceId);
        saveData();
        renderPage("resources");
        showToast("Removed from saved items.");
      } else {
        data.saved.push({
          id: resource.id,
          title: resource.title,
          description: resource.description,
          category: resource.category
        });
        saveData();
        renderPage("resources");
        showToast("Resource saved.");
      }
    });
  });

  /* Previous month / Today / Next month. */
  document.querySelectorAll("[data-calendar]").forEach(function (button) {
    button.addEventListener("click", function () {
      const direction = button.getAttribute("data-calendar");

      if (direction === "prev") {
        calendarDate.setMonth(calendarDate.getMonth() - 1);
      }

      if (direction === "next") {
        calendarDate.setMonth(calendarDate.getMonth() + 1);
      }

      if (direction === "today") {
        calendarDate = new Date();
      }

      renderPage("calendar");
    });
  });

  /* "Mark read" on an announcement removes that row from the screen.
     This is a display-only action and is not saved. */
  document.querySelectorAll("[data-dismiss-update]").forEach(function (button) {
    button.addEventListener("click", function () {
      const row = button.closest(".list-row");
      if (row) row.remove();
      showToast("Announcement marked as read.");
    });
  });

  /* Save the profile form. */
  const profileForm = document.getElementById("profileForm");

  if (profileForm) {
    profileForm.addEventListener("submit", function (event) {
      event.preventDefault();

      const nameInput = document.getElementById("profileName");
      const emailInput = document.getElementById("profileEmail");
      const locationInput = document.getElementById("profileLocation");
      const bioInput = document.getElementById("profileBio");

      data.profile = {
        name: nameInput.value.trim(),
        email: emailInput.value.trim(),
        location: locationInput.value.trim(),
        bio: bioInput.value.trim()
      };

      saveData();
      renderPage("profile");
      showToast("Profile saved.");
    });
  }

  /* Dark mode switch. */
  const darkModeToggle = document.getElementById("darkMode");

  if (darkModeToggle) {
    darkModeToggle.addEventListener("change", function () {
      if (darkModeToggle.checked) {
        data.theme = "dark";
      } else {
        data.theme = "light";
      }

      saveData();
      applyTheme();
      showToast("Appearance updated.");
    });
  }

  /* Notifications switch. */
  const notificationsToggle = document.getElementById("notificationsToggle");

  if (notificationsToggle) {
    notificationsToggle.addEventListener("change", function () {
      data.notifications = notificationsToggle.checked;
      saveData();
      showToast("Notification setting updated.");
    });
  }

  /* Reset everything back to the example data. */
  const resetButton = document.getElementById("resetData");

  if (resetButton) {
    resetButton.addEventListener("click", function () {
      const shouldReset = confirm("Reset all local demo data? This cannot be undone.");
      if (!shouldReset) return;

      data = createDefaultData();
      saveData();
      applyTheme();
      renderPage("overview");
      showToast("Demo data reset.");
    });
  }

  /* Filter the resource cards as the person types. */
  const resourceSearch = document.getElementById("resourceSearch");

  if (resourceSearch) {
    resourceSearch.addEventListener("input", function () {
      const query = resourceSearch.value.toLowerCase();
      const cards = document.querySelectorAll("[data-resource]");

      cards.forEach(function (card) {
        const cardText = card.textContent.toLowerCase();

        if (cardText.includes(query)) {
          card.classList.remove("hidden");
        } else {
          card.classList.add("hidden");
        }
      });
    });
  }

  /* Switch between the two sample messages. */
  document.querySelectorAll("[data-message]").forEach(function (button) {
    button.addEventListener("click", function () {
      document.querySelectorAll("[data-message]").forEach(function (otherButton) {
        otherButton.classList.remove("active");
      });

      button.classList.add("active");

      const thread = document.getElementById("messageThread");
      if (!thread) return;

      const isTips = button.getAttribute("data-message") === "tips";

      if (isTips) {
        thread.innerHTML = `
          <p class="eyebrow">Message</p>
          <h2>Helpful tips</h2>
          <p class="muted">
            Try adding a calendar event, saving a resource, and updating your
            profile to explore the dashboard features.
          </p>
        `;
      } else {
        thread.innerHTML = `
          <p class="eyebrow">Message</p>
          <h2>Welcome to YourBrand</h2>
          <p class="muted">
            Your workspace is ready. Use the navigation to explore your calendar,
            updates, resources, and personal settings.
          </p>
        `;
      }
    });
  });
}


/* ==========================================================================
   8. BUTTONS THAT LIVE OUTSIDE THE PAGE CONTENT
   ========================================================================== */

/* These elements stay on the screen all the time, so they only need
   one listener each. They are connected once at the bottom of the file. */

/* Apply the saved theme to the whole document.
   The CSS looks for [data-theme="dark"] on the <html> element. */
function applyTheme() {
  const theme = data.theme || "light";
  document.documentElement.setAttribute("data-theme", theme);
}

/* Any element with data-page opens that page. This one listener handles
   sidebar links, quick links and buttons, even after the page is redrawn. */
function setupPageLinks() {
  document.addEventListener("click", function (event) {
    const pageLink = event.target.closest("[data-page]");
    if (!pageLink) return;

    event.preventDefault();
    renderPage(pageLink.getAttribute("data-page"));
  });
}

function setupGlobalButtons() {
  /* Open and close the sidebar menu on a narrow screen. */
  const mobileMenu = document.getElementById("mobileMenu");
  if (mobileMenu) {
    mobileMenu.addEventListener("click", function () {
      const sidebar = document.getElementById("sidebar");
      if (sidebar) sidebar.classList.toggle("open");
    });
  }

  /* The "+" button opens a new event from any page. */
  const quickAddButton = document.getElementById("quickAddButton");
  if (quickAddButton) {
    quickAddButton.addEventListener("click", function () {
      openEventModal();
    });
  }

  /* Back to the top of the page. */
  const backToTop = document.getElementById("backToTop");
  if (backToTop) {
    backToTop.addEventListener("click", function () {
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }

  /* The bell: if notifications are off, say so. Otherwise show Updates. */
  const notificationsButton = document.getElementById("notificationsButton");
  if (notificationsButton) {
    notificationsButton.addEventListener("click", function () {
      if (!data.notifications) {
        showToast("Notifications are turned off in Settings.");
        return;
      }

      renderPage("updates");
    });
  }

  /* Sign out and return to the sign-in page. */
  const signOutButton = document.getElementById("signOutButton");
  if (signOutButton) {
    signOutButton.addEventListener("click", function () {
      const shouldSignOut = confirm("Sign out and return to the sign-in page?");
      if (!shouldSignOut) return;

      localStorage.removeItem(SESSION_KEY);
      window.location.href = "01-get-started.html";
    });
  }

  /* Search the resources with the box in the top bar.
     Pressing Enter jumps to Resources and reuses the filter box there. */
  const globalSearch = document.getElementById("globalSearch");

  if (globalSearch) {
    globalSearch.addEventListener("keydown", function (event) {
      if (event.key !== "Enter") return;

      const query = globalSearch.value.trim().toLowerCase();

      if (!query) {
        renderPage("overview");
        return;
      }

      const matches = [];

      for (let i = 0; i < resourceData.length; i++) {
        const resource = resourceData[i];
        const searchableText =
          (resource.title + " " + resource.description + " " + resource.category).toLowerCase();

        if (searchableText.includes(query)) {
          matches.push(resource);
        }
      }

      renderPage("resources");

      const resourceSearch = document.getElementById("resourceSearch");
      if (resourceSearch) {
        resourceSearch.value = query;
        resourceSearch.dispatchEvent(new Event("input"));
      }

      if (matches.length === 0) {
        showToast("No matching resources found. Try another search.");
      }
    });
  }
}


/* ==========================================================================
   9. STARTING THE DASHBOARD
   ========================================================================== */

/* Connect the controls that never get redrawn. */
setupPageLinks();
setupGlobalButtons();

/* Apply the saved theme, save the loaded data once, and draw the
   Overview page. */
applyTheme();
saveData();
renderPage("overview");

/* Helpful check: open the browser's developer tools and look at the
   console to see the data this page is using. */
console.log("Dashboard started with this data:", data);
