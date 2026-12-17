/*
  COVA DASHBOARD — BEGINNER-FRIENDLY VERSION
  ==========================================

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
const STORE_KEY = "cova-dashboard-v1";

/* Data saved before the rename to COVA lives under this older key. It is read
   once so an existing demo is not wiped by the rebrand. */
const LEGACY_STORE_KEY = "yourbrand-dashboard-v1";

/* auth.js saves the signed-in person under this key.
   The sign-out button removes it. */
const SESSION_KEY = "cova-demo-session";
const LEGACY_SESSION_KEY = "yourbrand-demo-session";

/* "let" is used for values that change while the page is open. */
let data;                 // the whole dashboard: profile, events, saved items...
let currentPage = "overview";
let currentSearch = "";         // the words shown on the Search results page

/* Resource page filters. Kept outside the render function so saving a
   resource or searching from the topbar does not throw the choice away. */
let resourceQuery = "";
let resourceCategory = "All";
let resourceSort = "title-asc";

/* Requests page filters. "mine" is the safe default for every role; reviewers
   can switch the same page to the whole team. */
let requestScope = "mine";
let requestStatusFilter = "all";
let calendarDate = new Date();  // which month the calendar is showing
let toastTimer = null;          // remembers the timer that hides the toast
let announceTimer = null;       // remembers the timer that fills the live region
let searchTimer = null;         // waits a moment before live search runs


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
    /* Ids of the announcements that have been read. Saved with the rest of
       the dashboard so read/unread survives closing the browser. */
    readUpdates: [],
    /* No work group until one is created on the Co-workers page. */
    group: null,

    /* The signed-in person's account role. Admin can manage users and review
       requests, manager can review requests, member can send and follow their
       own requests. */
    role: "admin",

    /* The people who share this demo workspace. The "you" entry always shows
       the signed-in profile, so its name and email are filled in by getTeam()
       instead of being stored twice. */
    team: [
      { id: "you", name: "Alex Morgan", email: "alex@example.com", role: "admin", status: "active" },
      { id: "t2", name: "Priya Shah", email: "priya@example.com", role: "manager", status: "active" },
      { id: "t3", name: "Marcus Lee", email: "marcus@example.com", role: "member", status: "active" },
      { id: "t4", name: "Dana Ortiz", email: "dana@example.com", role: "member", status: "invited" }
    ],

    /* Resource requests. A member asks for something; a manager or admin
       moves it from pending to approved or rejected, and approved to complete.
       requesterId "you" means the signed-in person, so the match keeps working
       even if their profile email changes. */
    requests: [
      {
        id: "req1",
        title: "Brand style guide",
        category: "Guide",
        note: "The latest logo files and colour rules for a client deck.",
        requesterId: "you",
        requesterName: "Alex Morgan",
        requesterEmail: "alex@example.com",
        status: "pending",
        createdAt: new Date(Date.now() - 2 * 86400000).toISOString()
      },
      {
        id: "req2",
        title: "Expense report template",
        category: "Template",
        note: "A spreadsheet the whole team can reuse each month.",
        requesterId: "t2",
        requesterName: "Priya Shah",
        requesterEmail: "priya@example.com",
        status: "approved",
        createdAt: new Date(Date.now() - 4 * 86400000).toISOString()
      },
      {
        id: "req3",
        title: "Design system tokens",
        category: "Tool",
        note: "Spacing and colour tokens for the new component library.",
        requesterId: "t3",
        requesterName: "Marcus Lee",
        requesterEmail: "marcus@example.com",
        status: "complete",
        createdAt: new Date(Date.now() - 9 * 86400000).toISOString()
      },
      {
        id: "req4",
        title: "Vendor security checklist",
        category: "Security",
        note: "A checklist we can send to new vendors during onboarding.",
        requesterId: "t4",
        requesterName: "Dana Ortiz",
        requesterEmail: "dana@example.com",
        status: "rejected",
        createdAt: new Date(Date.now() - 12 * 86400000).toISOString()
      }
    ]
  };
}

/* Read the saved dashboard from localStorage.
   If there is nothing saved yet, or the saved text is damaged,
   start from the example data instead. */
function loadData() {
  const savedText = localStorage.getItem(STORE_KEY) || localStorage.getItem(LEGACY_STORE_KEY);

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

    if (Array.isArray(saved.readUpdates)) {
      result.readUpdates = saved.readUpdates;
    }

    /* The saved work group wins when one exists. */
    if (saved.group !== undefined) {
      result.group = saved.group;
    }

    /* Role, team directory and resource requests, added in the COVA version.
       Old dashboards simply keep the starter lists. */
    if (typeof saved.role === "string") {
      result.role = saved.role;
    }

    if (Array.isArray(saved.team)) {
      result.team = saved.team;
    }

    if (Array.isArray(saved.requests)) {
      result.requests = saved.requests;
    }

    return result;
  } catch (error) {
    /* JSON.parse throws an error when the text is not valid JSON.
       Treat damaged data as "no saved data" instead of crashing. */
    return createDefaultData();
  }
}

/* Save the current data and refresh the name shown in the top bar.
   localStorage can refuse to write (storage full, private browsing), so the
   failure is caught and shown instead of breaking the whole page. Returns
   true when the data really was saved. */
function saveData() {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(data));
  } catch (error) {
    showToast("Could not save your changes. Browser storage may be full.", "error");
    return false;
  }

  updateUserLabels();
  return true;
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
   Each new toast restarts the timer so the newest message stays visible.
   The optional tone is "success", "error" or "info" (the default). Errors
   are announced assertively because they usually mean an action failed. */
function showToast(message, tone) {
  const toastElement = document.getElementById("toast");
  if (!toastElement) return;

  const kind = tone || "info";

  toastElement.textContent = message;
  toastElement.classList.remove("is-success", "is-error");

  if (kind === "success") toastElement.classList.add("is-success");
  if (kind === "error") toastElement.classList.add("is-error");

  toastElement.setAttribute("role", kind === "error" ? "alert" : "status");
  toastElement.setAttribute("aria-live", kind === "error" ? "assertive" : "polite");
  toastElement.classList.add("show");

  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () {
    toastElement.classList.remove("show");
  }, 3200);
}

/* Put a button into a short "working" state while an action saves. The
   original label is remembered so it can be put back even after a failure. */
function setBusy(button, label) {
  if (!button || button.disabled) return;

  button.dataset.originalLabel = button.textContent;
  button.textContent = label;
  button.disabled = true;
  button.setAttribute("aria-busy", "true");
}

/* Remove the working state and restore the button's own label. */
function clearBusy(button) {
  if (!button) return;

  if (button.dataset.originalLabel) {
    button.textContent = button.dataset.originalLabel;
    delete button.dataset.originalLabel;
  }

  button.disabled = false;
  button.removeAttribute("aria-busy");
}

/* Run a saving action behind a short busy state, so quick local writes still
   give clear feedback. The action returns false to mean "stop here" (it has
   already shown its own error). */
function runBusy(button, workingLabel, action) {
  setBusy(button, workingLabel);

  window.setTimeout(function () {
    try {
      action();
    } catch (error) {
      showToast("Something went wrong. Please try again.", "error");
    }

    /* Always restore the button: a failed save usually leaves the dialog open
       and the person needs to be able to press it again. */
    clearBusy(button);
  }, 320);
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

  /* Only events this person can see are counted. */
  const visibleCount = visibleEvents().length;
  setText("eventCount", visibleCount);

  /* The count next to "Calendar" is only visual, so the link itself carries
     a label that includes it for screen-reader users. */
  const calendarLink = document.getElementById("calendarNavLink");
  if (calendarLink) {
    calendarLink.setAttribute(
      "aria-label",
      "Calendar, " + visibleCount + (visibleCount === 1 ? " event" : " events")
    );
  }

  /* Unread announcements feed the Updates menu count and the top-bar
     notification badge. The badge is hidden when there is nothing new or
     when notifications are turned off in Settings. */
  const unread = unreadUpdatesCount();
  const updatesLink = document.getElementById("updatesNavLink");
  const updatesCount = document.getElementById("updatesCount");

  if (updatesCount) {
    updatesCount.textContent = unread > 9 ? "9+" : String(unread);
    updatesCount.hidden = unread === 0;
  }

  if (updatesLink) {
    if (unread === 0) {
      updatesLink.removeAttribute("aria-label");
    } else {
      updatesLink.setAttribute(
        "aria-label",
        "Updates, " + unread + (unread === 1 ? " unread announcement" : " unread announcements")
      );
    }
  }

  const notificationBadge = document.getElementById("notificationBadge");
  const notificationButton = document.getElementById("notificationButton");
  const showBadge = data.notifications !== false && unread > 0;

  if (notificationBadge) {
    notificationBadge.textContent = unread > 9 ? "9+" : String(unread);
    notificationBadge.hidden = !showBadge;
  }

  if (notificationButton) {
    notificationButton.setAttribute(
      "aria-label",
      showBadge
        ? "Notifications, " + unread + (unread === 1 ? " unread announcement" : " unread announcements")
        : "Notifications"
    );
  }

  /* Keep the role label and the request badge in step too. */
  updateRoleUI();
  updateRequestBadges();
}


/* ==========================================================================
   3b. ACCOUNT ROLES, TEAM AND RESOURCE REQUESTS
   ========================================================================== */

/* The three account roles and what each one is allowed to do. Written as one
   list so the Users page and the permission checks can never disagree. */
const ROLE_DEFS = {
  admin: {
    label: "Admin",
    summary: "Manages people, roles and every request."
  },
  manager: {
    label: "Manager",
    summary: "Reviews and completes team requests."
  },
  member: {
    label: "Member",
    summary: "Sends requests and follows their own status."
  }
};

const REQUEST_STATUSES = ["pending", "approved", "rejected", "complete"];

/* The signed-in person's role, with a safe fallback for older saved data. */
function currentRole() {
  return ROLE_DEFS[data.role] ? data.role : "admin";
}

function roleLabel(role) {
  return ROLE_DEFS[role] ? ROLE_DEFS[role].label : "Member";
}

/* Only an admin sees the Users page and can change roles. */
function canManageUsers() {
  return currentRole() === "admin";
}

/* Admins and managers can move a request through its statuses. */
function canReviewRequests() {
  const role = currentRole();
  return role === "admin" || role === "manager";
}

/* The signed-in person's email, lowercased so comparisons are reliable. */
function signedInEmail() {
  return String(data.profile.email || "").trim().toLowerCase();
}

/* Admins and group admins can choose who sees a calendar event. */
function canChooseEventAudience() {
  if (currentRole() === "admin") return true;
  if (typeof isGroupAdmin === "function" && isGroupAdmin()) return true;
  return false;
}

/* Should this event show up for the signed-in person? Events without an
   audience are for everybody. A "selected" event shows only for the people
   on its visibleTo list, the person who created it, and admins. */
function eventVisibleToMe(event) {
  if (!event) return false;
  if (!event.audience || event.audience === "everyone") return true;
  if (currentRole() === "admin") return true;

  const myEmail = signedInEmail();

  if (event.createdBy && String(event.createdBy).trim().toLowerCase() === myEmail) {
    return true;
  }

  if (Array.isArray(event.visibleTo)) {
    for (let i = 0; i < event.visibleTo.length; i++) {
      if (String(event.visibleTo[i]).trim().toLowerCase() === myEmail) {
        return true;
      }
    }
  }

  return false;
}

/* The events the signed-in person is allowed to see. */
function visibleEvents() {
  return data.events.filter(eventVisibleToMe);
}

/* People an admin can pick for a specific event: the team directory plus the
   work group members, with the signed-in person left out. */
function getAudiencePeople() {
  const myEmail = signedInEmail();
  const people = [];
  const seen = {};

  function addPerson(name, email) {
    const cleanEmail = String(email || "").trim().toLowerCase();
    if (!cleanEmail || cleanEmail === myEmail || seen[cleanEmail]) return;
    seen[cleanEmail] = true;
    people.push({ name: name || cleanEmail, email: cleanEmail });
  }

  const team = getTeam();
  for (let i = 0; i < team.length; i++) {
    addPerson(team[i].name, team[i].email);
  }

  const group = typeof getGroup === "function" ? getGroup() : null;
  if (group) {
    for (let i = 0; i < group.members.length; i++) {
      addPerson(group.members[i].name, group.members[i].email);
    }
  }

  return people;
}

/* A coloured label for an account role. */
function accountRolePill(role) {
  const name = role || currentRole();
  return `<span class="role-pill is-account-${name}">${roleLabel(name)}</span>`;
}

/* The team directory, repaired for older saved data. The signed-in person is
   always the "you" row, and its name, email and role are read from the live
   profile, so the two can never drift apart. */
function getTeam() {
  if (!Array.isArray(data.team)) data.team = [];

  let you = null;

  for (let i = 0; i < data.team.length; i++) {
    if (data.team[i].id === "you") you = data.team[i];
  }

  if (!you) {
    you = { id: "you" };
    data.team.unshift(you);
  }

  you.name = data.profile.name || "You";
  you.email = data.profile.email || "";
  you.role = currentRole();
  you.status = "active";

  return data.team;
}

/* The team row that belongs to the signed-in person. */
function currentTeamMember() {
  return getTeam()[0];
}

/* Add a person to the local directory. Their account is not real: this demo
   has no server, so the invite is only recorded in this browser. */
function inviteTeamMember(name, email, role) {
  const team = getTeam();
  const newMember = {
    id: "t" + Date.now(),
    name: name,
    email: email,
    role: role,
    status: "invited"
  };

  team.push(newMember);
  return newMember;
}

/* Remove a team member, but never the signed-in person. */
function removeTeamMember(memberId) {
  const team = getTeam();
  const remaining = [];

  for (let i = 0; i < team.length; i++) {
    if (team[i].id !== memberId) remaining.push(team[i]);
  }

  data.team = remaining;
}

/* The request list, repaired for older saved data. */
function getRequests() {
  if (!Array.isArray(data.requests)) data.requests = [];
  return data.requests;
}

/* Requests sent by the signed-in person. */
function myRequests() {
  return getRequests().filter(function (request) {
    return request.requesterId === "you";
  });
}

/* How many requests have a given status. Pass "all" for every request, and
   "mine" as the scope to count only the signed-in person's requests. */
function countRequests(status, scope) {
  const list = scope === "mine" ? myRequests() : getRequests();

  if (status === "all") return list.length;

  return list.filter(function (request) {
    return request.status === status;
  }).length;
}

/* A short uppercase word for a status. */
function requestStatusLabel(status) {
  if (status === "pending") return "Pending";
  if (status === "approved") return "Approved";
  if (status === "rejected") return "Rejected";
  if (status === "complete") return "Complete";
  return "Pending";
}

/* The coloured status chip. Each status gets its own class so global.css can
   colour it without repeating style rules in this file. */
function requestStatusPill(status) {
  const safeStatus = REQUEST_STATUSES.indexOf(status) === -1 ? "pending" : status;

  return `<span class="status-pill is-${safeStatus}">${requestStatusLabel(safeStatus)}</span>`;
}

/* "2 days ago" for a request row. Falls back to an empty string when the
   saved date is missing or damaged. */
function requestAge(isoText) {
  const when = new Date(isoText);
  if (isNaN(when.getTime())) return "";

  const days = Math.floor((Date.now() - when.getTime()) / 86400000);

  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return days + " days ago";

  return formatShortDate(dateToISO(when));
}

/* Hide the Users link for everyone except admins, and show the current role in
   the sidebar and the top bar's accessible label. */
function updateRoleUI() {
  const role = currentRole();
  const usersLink = document.getElementById("usersNavLink");

  if (usersLink) {
    usersLink.hidden = !canManageUsers();
  }

  setText("sideUserRole", roleLabel(role) + " · Signed in");

  const profileChip = document.querySelector(".profile-chip");
  if (profileChip) {
    profileChip.setAttribute(
      "aria-label",
      "Open profile. Signed in as " + (data.profile.name || "User") + ", " + roleLabel(role)
    );
  }
}

/* The badge beside "Requests". Reviewers see every pending request; members
   see how many of their own are still waiting. */
function updateRequestBadges() {
  const link = document.getElementById("requestsNavLink");
  const badge = document.getElementById("requestsPendingCount");
  if (!link || !badge) return;

  const count = canReviewRequests() ? countRequests("pending", "all") : countRequests("pending", "mine");

  badge.textContent = String(count);
  badge.hidden = count === 0;

  if (count === 0) {
    link.removeAttribute("aria-label");
  } else {
    link.setAttribute(
      "aria-label",
      "Requests, " + count + " pending " + (count === 1 ? "request" : "requests")
    );
  }
}

/* Find one request by its id. Returns null when none matches. */
function findRequestById(requestId) {
  const requests = getRequests();

  for (let i = 0; i < requests.length; i++) {
    if (requests[i].id === requestId) return requests[i];
  }

  return null;
}

/* A new id for a request. Date.now() is enough for a single-browser demo. */
function createRequestId() {
  return "req-" + Date.now() + "-" + Math.floor(Math.random() * 1000);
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

/* Turn "2026-12-04" back into a Date at local midnight. Returns null when the
   text is not a usable date, so malformed saved data cannot crash a page. */
function parseISODate(isoDate) {
  const parts = String(isoDate || "").split("-");
  if (parts.length !== 3) return null;

  const date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (isNaN(date.getTime())) return null;

  return date;
}

/* "Fri, 4 Dec" for compact date labels. */
function formatShortDate(isoDate) {
  const date = parseISODate(isoDate);
  if (!date) return String(isoDate || "");

  return date.toLocaleDateString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short"
  });
}

/* "Friday, 4 December 2026" for screen-reader labels, where the weekday and
   the year matter even though they are too long for a pill. */
function formatLongDate(isoDate) {
  const date = parseISODate(isoDate);
  if (!date) return String(isoDate || "");

  return date.toLocaleDateString(undefined, {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric"
  });
}

/* Move the calendar to the month that contains a YYYY-MM-DD date. This is how
   an event added on a "next month" cell still ends up visible after saving. */
function showMonthOf(isoDate) {
  const date = parseISODate(isoDate);
  if (!date) return;

  calendarDate = new Date(date.getFullYear(), date.getMonth(), 1);
}

/* Read a short message aloud through the live region outside #pageContent.
   The brief pause lets repeated messages be announced again. */
function announce(message) {
  const region = document.getElementById("pageStatus");
  if (!region) return;

  region.textContent = "";

  /* A newer announcement replaces an older one that has not been spoken yet. */
  clearTimeout(announceTimer);
  announceTimer = setTimeout(function () {
    region.textContent = message;
  }, 50);
}

/* Scroll to the top, unless the person asked their system to reduce motion. */
function scrollToTop() {
  const prefersStill = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.scrollTo({ top: 0, behavior: prefersStill ? "auto" : "smooth" });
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
    const audienceNote = event.audience === "selected" ? " · Only selected people" : "";

    html += `
      <div class="list-row">
        <span class="pill blue">${escapeHtml(formatShortDate(event.date))}</span>
        <div class="list-row-main">
          <strong>${escapeHtml(event.title)}</strong>
          <small>${escapeHtml(time)} · ${escapeHtml(notes)}${audienceNote}</small>
        </div>
        <button class="button button--secondary" type="button" data-edit-event="${escapeHtml(event.id)}"
                aria-label="Edit event ${escapeHtml(event.title)}" title="Edit event">Edit</button>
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


/* ==========================================================================
   5. THE INDIVIDUAL PAGES
   ========================================================================== */

/* ---------- Overview ---------- */

function renderOverview() {
  const addEventButton = `<button class="button" data-action="add-event">Add event</button>`;

  /* My requests that are still in play: waiting for a decision or approved
     but not yet handed over. */
  const myOpenRequests = myRequests().filter(function (request) {
    return request.status === "pending" || request.status === "approved";
  }).length;

  /* Everyone uses the same dashboard, so the cards below adapt to the role:
     members see their own request queue, reviewers also see what is waiting
     for them. */
  const statsHtml = `
    <div class="stats-grid is-four-up">
      <div class="stat-card">
        <span>Calendar events</span>
        <strong>${visibleEvents().length}</strong>
      </div>
      <div class="stat-card">
        <span>My open requests</span>
        <strong>${myOpenRequests}</strong>
      </div>
      <div class="stat-card">
        <span>Saved items</span>
        <strong>${data.saved.length}</strong>
      </div>
      <div class="stat-card">
        <span>Team members</span>
        <strong>${getTeam().length}</strong>
      </div>
    </div>
  `;

  const reviewLine = canReviewRequests()
    ? `<p class="muted small">${countRequests("pending", "all")} team ${countRequests("pending", "all") === 1 ? "request is" : "requests are"} waiting for review.</p>`
    : "";

  const welcomeCard = contentCard(`
    <div class="welcome-panel">
      <p class="eyebrow">Welcome back</p>
      <h2>Hello, ${escapeHtml(getFirstName(data.profile.name))}!</h2>
      <p class="toolbar" style="margin:0">
        ${accountRolePill()}
        <span class="muted small">${escapeHtml(ROLE_DEFS[currentRole()].summary)}</span>
      </p>
      <p>Organize events, request resources, follow updates, and keep your workspace up to date.</p>
      <div class="toolbar" style="margin-bottom:0">
        <button class="button" data-page="calendar">Open calendar</button>
        <button class="button button--secondary" data-page="resources">Browse resources</button>
      </div>
    </div>
  `);

  const upcomingCard = contentCard(`
    <h2>Upcoming events</h2>
    ${eventList(4)}
  `);

  /* The three newest requests, so the status is visible without leaving the
     overview page. */
  const recent = myRequests().slice(-3).reverse();
  let recentRows = "";

  if (recent.length === 0) {
    recentRows = emptyState("No requests yet. Ask for a resource to get started.");
  } else {
    recentRows = '<div class="list">';

    for (let i = 0; i < recent.length; i++) {
      const request = recent[i];

      recentRows += `
        <div class="list-row">
          <div class="list-row-main">
            <strong>${escapeHtml(request.title)}</strong>
            <small>${escapeHtml(request.category)} · ${escapeHtml(requestAge(request.createdAt))}</small>
          </div>
          ${requestStatusPill(request.status)}
        </div>
      `;
    }

    recentRows += "</div>";
  }

  const requestsCard = contentCard(`
    <div class="toolbar" style="margin-bottom:8px">
      <h2 style="margin:0">My requests</h2>
      <span class="spacer"></span>
      <button class="button button--secondary" data-page="requests">View all</button>
    </div>
    ${reviewLine}
    ${recentRows}
  `);

  const quickLinksCard = contentCard(`
    <h2>Quick links</h2>
    <div class="list">
      <div class="list-row">
        <div class="list-row-main">
          <strong>Resource requests</strong>
          <small>Ask for a guide, template, tool or document</small>
        </div>
        <button class="button button--secondary" data-page="requests">Open</button>
      </div>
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
         <div>${welcomeCard}${upcomingCard}${requestsCard}</div>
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
    /* Each day button's label already names its weekday, so the column
       headers are only a visual aid here. */
    weekdayHtml += `<div class="calendar-weekday" aria-hidden="true">${weekdayNames[i]}</div>`;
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

    /* Show at most two event chips inside the day, then a "+N more" note.
       The day and its events are separate buttons, so every event can be
       reached with Tab and read by a screen reader. */
    let chipsHtml = "";

    for (let j = 0; j < todaysEvents.length && j < 2; j++) {
      const event = todaysEvents[j];
      const chipLabel = "Edit " + event.title + (event.time ? " at " + event.time : "");

      chipsHtml += `
        <button class="event-chip" type="button"
                data-edit-event="${escapeHtml(event.id)}"
                aria-label="${escapeHtml(chipLabel)}">
          <span aria-hidden="true">${escapeHtml(event.time || "")} ${escapeHtml(event.title)}</span>
        </button>
      `;
    }

    if (todaysEvents.length > 2) {
      chipsHtml += `<small aria-hidden="true">+${todaysEvents.length - 2} more</small>`;
    }

    /* One sentence that says the full date, how busy the day is, and what
       activating the day button does. */
    let dayLabel = (isToday ? "Today, " : "") + formatLongDate(iso) + ".";
    if (todaysEvents.length === 0) {
      dayLabel += " No events.";
    } else if (todaysEvents.length === 1) {
      dayLabel += " 1 event.";
    } else {
      dayLabel += " " + todaysEvents.length + " events.";
    }
    dayLabel += " Add an event.";

    daysHtml += `
      <div class="${dayClasses}">
        <button class="calendar-day-add" type="button" data-calendar-date="${iso}"
                aria-label="${escapeHtml(dayLabel)}">
          <span class="day-number" aria-hidden="true">${day.getDate()}</span>
        </button>
        <div class="day-events">${chipsHtml}</div>
      </div>
    `;
  }

  const addEventButton = `<button class="button" data-action="add-event">Add event</button>`;

  const calendarCard = contentCard(`
    <div class="calendar-top">
      <div class="toolbar">
        <button class="button button--secondary" type="button" data-calendar="prev"
                aria-label="Previous month">Previous</button>
        <button class="button button--secondary" type="button" data-calendar="today">Today</button>
        <button class="button button--secondary" type="button" data-calendar="next"
                aria-label="Next month">Next</button>
      </div>
      <h2 class="calendar-month" id="calendarMonthHeading" tabindex="-1">${monthName}</h2>
    </div>
    <div class="calendar-grid" role="group" aria-label="Calendar for ${monthName}">
      ${weekdayHtml}
      ${daysHtml}
    </div>
    <p class="muted small" style="margin:12px 0 0">
      Select a day to add an event. Select an event chip to edit it.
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
    text: "Save useful resources and find them again in the Saved items tab.",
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

/* ---------- Resources ---------- */

/* The resource cards never change, so they can live in one simple list. */
const resourceData = [
  {
    id: "r1",
    title: "Getting started guide",
    category: "Guide",
    description: "Learn the basics and set up your workspace."
  },
  {
    id: "r2",
    title: "Keyboard shortcuts",
    category: "Tip",
    description: "A quick list of shortcuts to help you work faster."
  },
  {
    id: "r3",
    title: "Planning your week",
    category: "Guide",
    description: "Simple ways to organize your calendar and priorities."
  },
  {
    id: "r4",
    title: "Account safety",
    category: "Security",
    description: "Good practices for keeping your account secure."
  }
];

/* The categories that actually exist in the resource list. */
const resourceCategories = ["All"];
for (let i = 0; i < resourceData.length; i++) {
  if (resourceCategories.indexOf(resourceData[i].category) === -1) {
    resourceCategories.push(resourceData[i].category);
  }
}

/* Filter by the search box and category, then sort by the chosen order. */
function getVisibleResources() {
  const query = resourceQuery.trim().toLowerCase();
  const filtered = [];

  for (let i = 0; i < resourceData.length; i++) {
    const resource = resourceData[i];

    if (resourceCategory !== "All" && resource.category !== resourceCategory) continue;

    const haystack = (resource.title + " " + resource.description + " " + resource.category).toLowerCase();
    if (query && !haystack.includes(query)) continue;

    filtered.push(resource);
  }

  return filtered.sort(function (a, b) {
    if (resourceSort === "title-desc") {
      return b.title.localeCompare(a.title);
    }

    if (resourceSort === "category") {
      const byCategory = a.category.localeCompare(b.category);
      return byCategory !== 0 ? byCategory : a.title.localeCompare(b.title);
    }

    if (resourceSort === "saved") {
      const aSaved = isResourceSaved(a.id) ? 0 : 1;
      const bSaved = isResourceSaved(b.id) ? 0 : 1;
      return aSaved !== bSaved ? aSaved - bSaved : a.title.localeCompare(b.title);
    }

    return a.title.localeCompare(b.title);
  });
}

/* The cards for a filtered list. */
function renderResourceCards(resources) {
  let cardsHtml = "";

  for (let i = 0; i < resources.length; i++) {
    const resource = resources[i];
    const alreadySaved = isResourceSaved(resource.id);

    let buttonClasses = "button";
    let buttonText = "Save item";

    if (alreadySaved) {
      buttonClasses = "button button--secondary";
      buttonText = "Saved";
    }

    cardsHtml += `
      <article class="resource-card" data-resource="${resource.id}">
        <span class="pill">${resource.category}</span>
        <h3>${resource.title}</h3>
        <p>${resource.description}</p>
        <button class="${buttonClasses}" type="button" data-save-resource="${resource.id}"
                aria-pressed="${alreadySaved}">
          ${buttonText}
        </button>
      </article>
    `;
  }

  if (resources.length === 0) {
    return emptyState("No resources match these filters. Try another category or clear the search box.");
  }

  return cardsHtml;
}

/* Redraw only the cards and the count, so the filter controls keep focus. */
function updateResourceResults() {
  const resources = getVisibleResources();
  const grid = document.getElementById("resourceGrid");
  const count = document.getElementById("resourceCount");

  if (grid) grid.innerHTML = renderResourceCards(resources);

  if (count) {
    count.textContent = "Showing " + resources.length + " of " + resourceData.length + " resources";
  }
}

function renderResources() {
  let categoryOptions = "";

  for (let i = 0; i < resourceCategories.length; i++) {
    const category = resourceCategories[i];
    const selected = category === resourceCategory ? " selected" : "";
    const label = category === "All" ? "All categories" : category;

    categoryOptions += `<option value="${category}"${selected}>${label}</option>`;
  }

  /* Sort choices, matched against resourceSort when the page is drawn. */
  const sortOptions = [
    { value: "title-asc", label: "Title A–Z" },
    { value: "title-desc", label: "Title Z–A" },
    { value: "category", label: "Category" },
    { value: "saved", label: "Saved first" }
  ];

  let sortHtml = "";

  for (let i = 0; i < sortOptions.length; i++) {
    const selected = sortOptions[i].value === resourceSort ? " selected" : "";
    sortHtml += `<option value="${sortOptions[i].value}"${selected}>${sortOptions[i].label}</option>`;
  }

  const resources = getVisibleResources();

  const requestButton = `<button class="button" data-action="new-request">Request a resource</button>`;

  return pageHeading("Resources", "Guides and useful information for your workspace.", requestButton)
    + `
      <div class="toolbar" role="search">
        <label class="sr-only" for="resourceSearch">Filter resources</label>
        <input class="input" style="max-width:300px" id="resourceSearch" type="search"
               value="${escapeHtml(resourceQuery)}" placeholder="Filter resources...">
        <label class="sr-only" for="resourceCategory">Filter by category</label>
        <select class="select" id="resourceCategory">${categoryOptions}</select>
        <label class="sr-only" for="resourceSort">Sort resources</label>
        <select class="select" id="resourceSort">${sortHtml}</select>
      </div>
      <p class="muted small" id="resourceCount">
        Showing ${resources.length} of ${resourceData.length} resources
      </p>
      <div class="resource-grid" id="resourceGrid">${renderResourceCards(resources)}</div>
    `;
}

/* ---------- Resource requests ---------- */

function renderRequests() {
  /* Members only ever see their own requests, even if the page was opened with
     a stale "all" choice. Reviewers may switch between the two views. */
  const scope = canReviewRequests() ? requestScope : "mine";
  const scopedRequests = scope === "all" ? getRequests() : myRequests();

  const visible = scopedRequests.filter(function (request) {
    return requestStatusFilter === "all" || request.status === requestStatusFilter;
  });

  const countsHtml = REQUEST_STATUSES.map(function (status) {
    return `
      <div class="stat-card">
        <span>${requestStatusLabel(status)}</span>
        <strong>${countRequests(status, scope)}</strong>
      </div>
    `;
  }).join("");

  let scopeHtml = "";

  if (canReviewRequests()) {
    scopeHtml = `
      <div class="toolbar" role="group" aria-label="Whose requests to show">
        <button class="chip${scope === "mine" ? " is-active" : ""}" type="button"
                data-request-scope="mine" aria-pressed="${scope === "mine"}">My requests</button>
        <button class="chip${scope === "all" ? " is-active" : ""}" type="button"
                data-request-scope="all" aria-pressed="${scope === "all"}">All requests</button>
      </div>
    `;
  }

  let statusHtml = `<div class="toolbar" role="group" aria-label="Filter requests by status">
    <button class="chip${requestStatusFilter === "all" ? " is-active" : ""}" type="button"
            data-request-status="all" aria-pressed="${requestStatusFilter === "all"}">
      All (${countRequests("all", scope)})
    </button>`;

  for (let i = 0; i < REQUEST_STATUSES.length; i++) {
    const status = REQUEST_STATUSES[i];

    statusHtml += `
      <button class="chip${requestStatusFilter === status ? " is-active" : ""}" type="button"
              data-request-status="${status}" aria-pressed="${requestStatusFilter === status}">
        ${requestStatusLabel(status)} (${countRequests(status, scope)})
      </button>
    `;
  }

  statusHtml += "</div>";

  let rows = "";

  for (let i = 0; i < visible.length; i++) {
    const request = visible[i];
    const reviewer = canReviewRequests();

    let actions = "";

    if (reviewer && request.status === "pending") {
      actions = `
        <div class="request-actions">
          <button class="button" type="button" data-approve-resource-request="${escapeHtml(request.id)}"
                  aria-label="Approve request for ${escapeHtml(request.title)}">Approve</button>
          <button class="button button--danger" type="button" data-reject-resource-request="${escapeHtml(request.id)}"
                  aria-label="Reject request for ${escapeHtml(request.title)}">Reject</button>
        </div>
      `;
    }

    if (reviewer && request.status === "approved") {
      actions = `
        <div class="request-actions">
          <button class="button" type="button" data-complete-resource-request="${escapeHtml(request.id)}"
                  aria-label="Mark request for ${escapeHtml(request.title)} as complete">Mark complete</button>
        </div>
      `;
    }

    rows += `
      <div class="list-row request-row">
        <div class="list-row-main">
          <strong>${escapeHtml(request.title)}</strong>
          <small>
            ${escapeHtml(request.category)} · ${escapeHtml(request.requesterName || "You")} ·
            ${escapeHtml(requestAge(request.createdAt))}
          </small>
          ${request.note ? `<small class="request-note">${escapeHtml(request.note)}</small>` : ""}
        </div>
        <div class="request-row-side">
          ${requestStatusPill(request.status)}
          ${actions}
        </div>
      </div>
    `;
  }

  if (visible.length === 0) {
    const reason = requestStatusFilter === "all"
      ? (scope === "mine" ? "You have not requested anything yet." : "Nobody has requested a resource yet.")
      : "No requests have this status.";

    rows = emptyState(reason + " Use \u201cRequest a resource\u201d to send one.");
  }

  const newRequestButton = `<button class="button" data-action="new-request">New request</button>`;

  const scopeNote = canReviewRequests()
    ? "<p class=\"muted small\">You can review requests across the team. Approve or reject a pending request, then mark it complete when the resource is delivered.</p>"
    : "<p class=\"muted small\">A manager or admin reviews your requests. Watch the status here: pending, approved, rejected or complete.</p>";

  return pageHeading("Requests", "Ask for a resource and follow its status.", newRequestButton)
    + `<div class="stats-grid is-four-up">${countsHtml}</div>`
    + contentCard(`
        ${scopeNote}
        ${scopeHtml}
        ${statusHtml}
        <div class="list" role="list">${rows}</div>
      `);
}

/* The popup used to send a new resource request. It reuses the shared dialog
   and gives the Save button its own handler, just like the event popup. */
function openRequestModal() {
  const modalEyebrow = document.getElementById("modalEyebrow");
  const modalTitle = document.getElementById("modalTitle");
  const modalBody = document.getElementById("modalBody");
  const modalSave = document.getElementById("modalSave");
  const dialog = document.getElementById("appModal");

  if (!modalEyebrow || !modalTitle || !modalBody || !modalSave || !dialog) return;

  modalEyebrow.textContent = "RESOURCE REQUEST";
  modalTitle.textContent = "Request a resource";
  modalSave.textContent = "Submit request";

  modalBody.innerHTML = `
    <div class="field">
      <label for="requestTitle">What do you need?</label>
      <input class="input" id="requestTitle" required aria-required="true"
             placeholder="e.g. Brand style guide">
    </div>
    <div class="field">
      <label for="requestCategory">Category</label>
      <select class="select" id="requestCategory">
        <option>Guide</option>
        <option>Template</option>
        <option>Tool</option>
        <option>Security</option>
        <option>Other</option>
      </select>
    </div>
    <div class="field">
      <label for="requestNote">Why do you need it? (optional)</label>
      <textarea class="textarea" id="requestNote"
                placeholder="A sentence helps the reviewer decide"></textarea>
    </div>
    <p class="muted small">Your request starts as <strong>Pending</strong>. A manager or admin can approve or reject it.</p>
  `;

  dialog.showModal();

  modalSave.onclick = function (clickEvent) {
    clickEvent.preventDefault();

    const titleInput = document.getElementById("requestTitle");
    const categoryInput = document.getElementById("requestCategory");
    const noteInput = document.getElementById("requestNote");

    const title = titleInput.value.trim();

    if (title.length < 3) {
      titleInput.setAttribute("aria-invalid", "true");
      titleInput.focus();
      showToast("Describe the resource with at least 3 characters.", "error");
      return;
    }

    runBusy(modalSave, "Submitting...", function () {
      getRequests().push({
        id: createRequestId(),
        title: title,
        category: categoryInput.value,
        note: noteInput.value.trim(),
        requesterId: "you",
        requesterName: data.profile.name || "You",
        requesterEmail: data.profile.email || "",
        status: "pending",
        createdAt: new Date().toISOString()
      });

      if (!saveData()) return false;

      dialog.close();
      requestScope = "mine";
      requestStatusFilter = "all";
      renderPage("requests");
      showToast("Request submitted. Status: Pending.", "success");
    });
  };
}

/* ---------- Users (user management) ---------- */

function renderUsers() {
  /* The page is admin-only. A member or manager who reaches it by typing or
     by a stale link sees a clear explanation instead of the controls. */
  if (!canManageUsers()) {
    return pageHeading("Users", "Manage the people in this workspace.")
      + contentCard(`
          <h2>Admin access required</h2>
          <p class="muted">
            You are signed in as ${accountRolePill()}. Only an Admin can invite
            people or change roles.
          </p>
          <button class="button button--secondary" data-page="settings">Open settings</button>
        `);
  }

  const team = getTeam();
  const counts = { admin: 0, manager: 0, member: 0, invited: 0 };

  for (let i = 0; i < team.length; i++) {
    if (team[i].role === "admin") counts.admin++;
    if (team[i].role === "manager") counts.manager++;
    if (team[i].role === "member") counts.member++;
    if (team[i].status === "invited") counts.invited++;
  }

  let roleOptions = "";

  for (const key in ROLE_DEFS) {
    roleOptions += `<option value="${key}">${ROLE_DEFS[key].label}</option>`;
  }

  let rows = "";

  for (let i = 0; i < team.length; i++) {
    const member = team[i];
    const isYou = member.id === "you";

    let options = "";

    for (const key in ROLE_DEFS) {
      const selected = member.role === key ? " selected" : "";
      options += `<option value="${key}"${selected}>${ROLE_DEFS[key].label}</option>`;
    }

    rows += `
      <div class="list-row user-row">
        <span class="avatar" aria-hidden="true">${escapeHtml(getInitial(member.name))}</span>
        <div class="list-row-main">
          <strong>${escapeHtml(member.name)}${isYou ? " (you)" : ""}</strong>
          <small>${escapeHtml(member.email || "No email")}</small>
        </div>
        <span class="pill${member.status === "invited" ? "" : " green"}">
          ${member.status === "invited" ? "Invited" : "Active"}
        </span>
        <label class="sr-only" for="role-${escapeHtml(member.id)}">Role for ${escapeHtml(member.name)}</label>
        <select class="select role-select" id="role-${escapeHtml(member.id)}"
                data-team-role="${escapeHtml(member.id)}">${options}</select>
        ${isYou
          ? "<span class=\"muted small\">Your account</span>"
          : `<button class="button button--secondary" type="button" data-remove-user="${escapeHtml(member.id)}"
                     aria-label="Remove ${escapeHtml(member.name)}" title="Remove user">Remove</button>`}
      </div>
    `;
  }

  let roleInfo = `<div class="list">`;

  for (const key in ROLE_DEFS) {
    roleInfo += `
      <div class="list-row">
        <span class="role-pill is-account-${key}">${ROLE_DEFS[key].label}</span>
        <div class="list-row-main"><small>${ROLE_DEFS[key].summary}</small></div>
      </div>
    `;
  }

  roleInfo += "</div>";

  return pageHeading("Users", "Invite people and choose what each person can do.")
    + `<div class="stats-grid is-four-up">
        <div class="stat-card"><span>Admins</span><strong>${counts.admin}</strong></div>
        <div class="stat-card"><span>Managers</span><strong>${counts.manager}</strong></div>
        <div class="stat-card"><span>Members</span><strong>${counts.member}</strong></div>
        <div class="stat-card"><span>Invited</span><strong>${counts.invited}</strong></div>
      </div>`
    + contentCard(`
        <h2>Invite a user</h2>
        <p class="muted small">
          This demo records the invitation in this browser only. In a real
          product this step would send an email through a server.
        </p>
        <form id="inviteUserForm">
          <div class="user-form-grid">
            <div class="field">
              <label for="inviteName">Full name</label>
              <input class="input" id="inviteName" name="name" required>
            </div>
            <div class="field">
              <label for="inviteEmail">Email</label>
              <input class="input" id="inviteEmail" name="email" type="email" required>
            </div>
            <div class="field">
              <label for="inviteRole">Role</label>
              <select class="select" id="inviteRole" name="role">${roleOptions}</select>
            </div>
            <div class="field user-form-submit">
              <button class="button" type="submit">Send invite</button>
            </div>
          </div>
        </form>
      `)
    + contentCard(`
        <h2>Team members <span class="muted small">(${team.length})</span></h2>
        <div class="list">${rows}</div>
      `)
    + contentCard(`
        <h2>Roles and permissions</h2>
        ${roleInfo}
        <p class="muted small" style="margin-bottom:0">
          Changing your own role takes effect immediately. If you remove your
          admin access, the demo role switch in Settings can restore it.
        </p>
      `);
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
          <p>${accountRolePill()}</p>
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
  let roleOptions = "";

  for (const key in ROLE_DEFS) {
    const selected = currentRole() === key ? " selected" : "";
    roleOptions += `<option value="${key}"${selected}>${ROLE_DEFS[key].label}</option>`;
  }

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

  const roleCard = contentCard(`
    <h2>Demo role</h2>
    <p class="muted small">
      This is a testing aid for the front-end demo: switch the signed-in
      person's role to see how the workspace changes. A real product would
      assign roles on a server, not from the page they control.
    </p>
    <div class="field" style="max-width:280px">
      <label for="demoRole">Your role</label>
      <select class="select" id="demoRole">${roleOptions}</select>
    </div>
    <p class="muted small" id="demoRoleHint" style="margin-bottom:0">
      ${escapeHtml(ROLE_DEFS[currentRole()].summary)}
    </p>
  `);

  const dataCard = contentCard(`
    <h2>Local data</h2>
    <p class="muted">
      Your COVA profile, events, requests and team list are stored in this browser only.
    </p>
    <button class="button button--danger" id="resetData">Reset demo data</button>
  `);

  return pageHeading("Settings", "Customize how your workspace looks and behaves.")
    + appearanceCard
    + roleCard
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
            <h2>Welcome to COVA</h2>
            <p class="muted">
              This is your message area. Choose a message from the list to read it.
              You can connect this UI to a messaging API later.
            </p>
          </div>
        </div>
      `);
}

/* ---------- Help & support ---------- */

/* The Help answers live in one list so the page and global search can both
   read them, instead of search only finding the "Help" page title. */
const helpFaqs = [
  {
    question: "Where is my data saved?",
    answer: "This demo saves changes in your browser's local storage. It does not sync between devices."
  },
  {
    question: "How do I add a calendar event?",
    answer: "Open Calendar and select Add event, or click any day in the calendar grid. Admins can choose whether everybody or only selected people see the event."
  },
  {
    question: "How do I save a resource?",
    answer: "Open Resources and press Save item. It will appear in Saved items."
  },
  {
    question: "Can I use this for real user accounts?",
    answer: "The front end is ready to connect, but authentication and shared storage require a backend."
  }
];

function renderHelp() {
  let faqHtml = `<h2>Frequently asked questions</h2>`;

  for (let i = 0; i < helpFaqs.length; i++) {
    faqHtml += `
      <details${i === 0 ? " open" : ""}>
        <summary>${escapeHtml(helpFaqs[i].question)}</summary>
        <p class="muted">${escapeHtml(helpFaqs[i].answer)}</p>
      </details>
      ${i < helpFaqs.length - 1 ? "<hr>" : ""}
    `;
  }

  return pageHeading("Help & support", "Quick answers for using this workspace.")
    + contentCard(faqHtml);
}

/* ---------- Global search ---------- */

/* What each page is about. Global search looks through these as well as the
   real events, saved items, resources and announcements, so a search finds
   the workspace itself and not just the Resources page. */
const searchPages = [
  { title: "Overview", page: "overview", text: "Your dashboard summary: events, saved items, announcements and quick links.", keywords: "home dashboard start summary" },
  { title: "Calendar", page: "calendar", text: "Month grid, event list, add and edit events.", keywords: "dates schedule month meetings agenda" },
  { title: "Updates", page: "updates", text: "Announcements, tips and workspace changes, with saved read status.", keywords: "notifications news announcements" },
  { title: "Co-workers", page: "group", text: "Work group members with positions and status, admin join requests, invite links and shared calendar.", keywords: "team group work workspace coworkers admin position status" },
  { title: "Group messages", page: "group-messages", text: "One shared message thread for your work group.", keywords: "team group work chat messages conversation" },
  { title: "Saved items", page: "saved", text: "Bookmarked resources and guides.", keywords: "bookmarks favorites saved" },
  { title: "Resources", page: "resources", text: "Guides, tips and security documents with category filters, sorting and resource requests.", keywords: "guides documents help library request" },
  { title: "Requests", page: "requests", text: "Ask for a resource and follow it through pending, approved, rejected and complete.", keywords: "request status pending approved rejected complete resource" },
  { title: "Users", page: "users", text: "Admin user management: invite people, assign roles and review permissions.", keywords: "team people accounts roles invite admin members managers" },
  { title: "Messages", page: "messages", text: "Your workspace messages and conversations.", keywords: "chat inbox messages" },
  { title: "Profile", page: "profile", text: "Name, email, location and bio.", keywords: "account details bio personal" },
  { title: "Settings", page: "settings", text: "Dark mode, notifications and local demo data.", keywords: "preferences theme reset appearance" },
  { title: "Help & support", page: "help", text: "Frequently asked questions about using the workspace.", keywords: "faq support help questions" }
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

    let detail = formatShortDate(event.date) + " · " + (event.time || "All day");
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

  /* Resource library. */
  for (let i = 0; i < resourceData.length; i++) {
    const resource = resourceData[i];

    if (matches(resource.title + " " + resource.description + " " + resource.category)) {
      add("Resource", resource.title, resource.category + " · " + resource.description, "resources");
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

  /* The team directory, so a search can find a coworker's role. */
  for (let i = 0; i < getTeam().length; i++) {
    const member = data.team[i];

    if (matches(member.name + " " + member.email + " " + roleLabel(member.role) + " " + member.status)) {
      add("User", member.name, member.email + " · " + roleLabel(member.role) + " · " + (member.status === "invited" ? "Invited" : "Active"), "users");
    }
  }

  /* The signed-in profile. */
  const profileText = data.profile.name + " " + data.profile.email + " " + data.profile.location + " " + data.profile.bio + " " + roleLabel(currentRole());
  if (matches(profileText)) {
    add("Profile", data.profile.name, data.profile.email + " · " + data.profile.location, "profile");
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
    list.innerHTML = `<p class="muted small" style="margin:0">Try a page name, an event title, a resource or a coworker.</p>`;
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
             value="${escapeHtml(query)}" placeholder="Search pages, events, resources...">
      <button class="button" type="submit">Search</button>
    </form>
  `;

  const body = results.length === 0
    ? emptyState("No matches. Try a page name, an event, a resource, or part of a coworker's name.")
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
    requests: renderRequests,
    users: renderUsers,
    group: renderWorkgroup,
    "group-messages": renderGroupMessagesPage,
    search: renderSearchResults,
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

  /* Only sidebar links get the active style. aria-current tells a screen
     reader which page it is on, not just which link looks highlighted. */
  const sidebarLinks = document.querySelectorAll(".sidebar-link");

  sidebarLinks.forEach(function (link) {
    if (link.getAttribute("data-page") === page) {
      link.classList.add("is-active");
      link.setAttribute("aria-current", "page");
    } else {
      link.classList.remove("is-active");
      link.removeAttribute("aria-current");
    }
  });

  const pageTitles = { "group-messages": "Group messages" };
  document.title = (pageTitles[page] || capitalize(page)) + " | COVA";

  const sidebar = document.getElementById("sidebar");
  if (sidebar) {
    sidebar.classList.remove("open");
  }

  const mobileMenu = document.getElementById("mobileMenu");
  if (mobileMenu) {
    mobileMenu.setAttribute("aria-expanded", "false");
  }

  bindPageEvents();

  /* Move focus to the new page's heading so a keyboard or screen-reader user
     starts at the content instead of at the top of the whole app again. */
  const pageTitle = pageContent.querySelector("h1");
  if (pageTitle) {
    pageTitle.setAttribute("tabindex", "-1");
    pageTitle.focus({ preventScroll: true });
  }

  announce(capitalize(page) + " page loaded.");
  scrollToTop();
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

  /* Only admins and group admins can choose who sees an event. Everyone else
     adds events for the whole workspace. */
  const canTarget = canChooseEventAudience();
  let audienceHtml = "";

  if (canTarget) {
    const audienceValue = isEditing && eventToEdit.audience === "selected" ? "selected" : "everyone";
    const selectedEmails = isEditing && Array.isArray(eventToEdit.visibleTo)
      ? eventToEdit.visibleTo.map(function (email) { return String(email).trim().toLowerCase(); })
      : [];
    const people = getAudiencePeople();
    let peopleHtml = "";

    for (let i = 0; i < people.length; i++) {
      const person = people[i];
      const checked = selectedEmails.indexOf(person.email) !== -1 ? " checked" : "";

      peopleHtml += `
        <label class="check-row">
          <input type="checkbox" name="eventPerson" value="${escapeHtml(person.email)}"${checked}>
          <span>
            <strong>${escapeHtml(person.name)}</strong>
            <small class="muted">${escapeHtml(person.email)}</small>
          </span>
        </label>
      `;
    }

    if (people.length === 0) {
      peopleHtml = `<p class="muted small" style="margin:0">No other people are in the workspace yet. Add people on the Users page or Co-workers page first.</p>`;
    }

    audienceHtml = `
      <div class="field">
        <label for="eventAudience">Who can see this event?</label>
        <select class="select" id="eventAudience">
          <option value="everyone"${audienceValue === "everyone" ? " selected" : ""}>Everybody in the workspace</option>
          <option value="selected"${audienceValue === "selected" ? " selected" : ""}>Specific people</option>
        </select>
      </div>
      <div class="field" id="eventPeopleField"${audienceValue === "selected" ? "" : " hidden"}>
        <label>Choose people</label>
        <div class="check-list" id="eventPeopleList">${peopleHtml}</div>
      </div>
    `;
  }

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
      <input class="input" id="eventTitle" required aria-required="true"
             value="${escapeHtml(titleValue)}" placeholder="e.g. Project meeting">
    </div>
    <div class="field">
      <label for="eventDate">Date</label>
      <input class="input" id="eventDate" type="date" required aria-required="true"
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
    ${audienceHtml}
    ${deleteButtonHtml}
  `;

  dialog.showModal();

  /* Show or hide the people list when the audience choice changes. */
  const audienceSelect = document.getElementById("eventAudience");
  const peopleField = document.getElementById("eventPeopleField");

  if (audienceSelect && peopleField) {
    audienceSelect.addEventListener("change", function () {
      peopleField.hidden = audienceSelect.value !== "selected";
    });
  }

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

    /* Point at whichever field is wrong and move focus there, so the message
       is not the only clue. aria-invalid is read out with the field. */
    if (!title) {
      titleInput.setAttribute("aria-invalid", "true");
      titleInput.focus();
      showToast("Please enter an event title.", "error");
      return;
    }

    if (!chosenDate) {
      dateInput.setAttribute("aria-invalid", "true");
      dateInput.focus();
      showToast("Please choose a date for the event.", "error");
      return;
    }

    /* Work out who can see the event. Non-admins keep the existing audience
       when editing, and new events from them are for everybody. */
    let audience = "everyone";
    let visibleTo = [];

    if (canTarget) {
      const audienceChoice = document.getElementById("eventAudience");
      audience = audienceChoice ? audienceChoice.value : "everyone";

      if (audience === "selected") {
        const checkedBoxes = document.querySelectorAll("input[name='eventPerson']:checked");

        for (let i = 0; i < checkedBoxes.length; i++) {
          visibleTo.push(checkedBoxes[i].value);
        }

        if (visibleTo.length === 0) {
          showToast("Choose at least one person, or pick Everybody in the workspace.", "error");
          const firstBox = document.querySelector("input[name='eventPerson']");
          if (firstBox) firstBox.focus();
          return;
        }
      }
    } else if (isEditing) {
      audience = eventToEdit.audience === "selected" ? "selected" : "everyone";
      visibleTo = Array.isArray(eventToEdit.visibleTo) ? eventToEdit.visibleTo.slice() : [];
    }

    const nextEvent = {
      id: isEditing ? eventToEdit.id : createEventId(),
      title: title,
      date: chosenDate,
      time: time,
      notes: notes,
      audience: audience,
      visibleTo: visibleTo,
      createdBy: isEditing && eventToEdit.createdBy ? eventToEdit.createdBy : signedInEmail()
    };

    runBusy(modalSave, "Saving...", function () {
      if (isEditing) {
        for (let i = 0; i < data.events.length; i++) {
          if (data.events[i].id === eventToEdit.id) {
            data.events[i] = nextEvent;
          }
        }
      } else {
        data.events.push(nextEvent);
      }

      if (!saveData()) return false;

      dialog.close();

      /* Jump the calendar to the month the event belongs to and refresh the
         page the person was on. Without this, an event added on a greyed-out
         "next month" day would be saved where it could not be seen. */
      showMonthOf(nextEvent.date);
      renderPage(currentPage);
      showToast(isEditing ? "Event updated." : "Event added.", "success");
    });
  };

  const deleteButton = document.getElementById("deleteEvent");

  if (deleteButton) {
    deleteButton.onclick = function () {
      runBusy(deleteButton, "Deleting...", function () {
        removeEventById(eventToEdit.id);
        if (!saveData()) return false;

        dialog.close();
        renderPage(currentPage);
        showToast("Event deleted.", "success");
      });
    };
  }
}


/* ==========================================================================
   7. WIRING UP BUTTONS AFTER A PAGE IS DRAWN
   ========================================================================== */

/* renderPage() replaces the page HTML, so any button inside that HTML
   needs a fresh listener every time. This function does that job. */
function bindPageEvents() {
  /* Every "Add event" button on the current page. */
  document.querySelectorAll("[data-action='add-event']").forEach(function (button) {
    button.addEventListener("click", function () {
      openEventModal();
    });
  });

  /* The day button adds a new event on that day. */
  document.querySelectorAll("[data-calendar-date]").forEach(function (dayButton) {
    dayButton.addEventListener("click", function () {
      openEventModal(dayButton.getAttribute("data-calendar-date"));
    });
  });

  /* Edit buttons in the event lists and the chips inside the calendar. */
  document.querySelectorAll("[data-edit-event]").forEach(function (button) {
    button.addEventListener("click", function () {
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

  /* Resource filters: typing narrows the list, and the two dropdowns choose a
     category and an order. Only the grid and the count are redrawn, so the
     field keeps focus while typing. */
  const resourceSearch = document.getElementById("resourceSearch");

  if (resourceSearch) {
    resourceSearch.addEventListener("input", function () {
      resourceQuery = resourceSearch.value;
      updateResourceResults();
    });
  }

  const resourceCategorySelect = document.getElementById("resourceCategory");

  if (resourceCategorySelect) {
    resourceCategorySelect.addEventListener("change", function () {
      resourceCategory = resourceCategorySelect.value;
      updateResourceResults();
    });
  }

  const resourceSortSelect = document.getElementById("resourceSort");

  if (resourceSortSelect) {
    resourceSortSelect.addEventListener("change", function () {
      resourceSort = resourceSortSelect.value;
      updateResourceResults();
    });
  }

  /* Search form on the full Search results page. */
  const searchPageForm = document.getElementById("searchPageForm");

  if (searchPageForm) {
    searchPageForm.addEventListener("submit", function (event) {
      event.preventDefault();

      const input = document.getElementById("searchPageInput");
      if (!input) return;

      const query = input.value.trim();
      if (!query) {
        showToast("Type something to search for.", "error");
        input.focus();
        return;
      }

      currentSearch = query;
      renderPage("search");
    });
  }

  /* Previous month / Today / Next month. */
  document.querySelectorAll("[data-calendar]").forEach(function (button) {
    button.addEventListener("click", function () {
      const direction = button.getAttribute("data-calendar");

      const year = calendarDate.getFullYear();
      const month = calendarDate.getMonth();

      /* Always land on the 1st of the month. Using the current day of the
         month would make Jan 31 + 1 month skip February. */
      if (direction === "prev") {
        calendarDate = new Date(year, month - 1, 1);
      }

      if (direction === "next") {
        calendarDate = new Date(year, month + 1, 1);
      }

      if (direction === "today") {
        calendarDate = new Date();
      }

      renderPage("calendar");

      /* renderPage focuses the page heading; the month is the useful context
         after changing months, so focus and announce that instead. */
      const monthHeading = document.getElementById("calendarMonthHeading");
      if (monthHeading) {
        monthHeading.focus();
        announce(monthHeading.textContent + " calendar.");
      }
    });
  });

  /* "Mark read" is saved in localStorage, so the read/unread state is still
     there after closing the browser. "Mark all as read" does the same for
     every announcement at once. */
  document.querySelectorAll("[data-read-update]").forEach(function (button) {
    button.addEventListener("click", function () {
      const updateId = button.getAttribute("data-read-update");
      if (!updateId) return;

      if (!Array.isArray(data.readUpdates)) data.readUpdates = [];
      if (data.readUpdates.indexOf(updateId) === -1) data.readUpdates.push(updateId);

      if (!saveData()) return;

      renderPage("updates");
      showToast("Announcement marked as read.", "success");
    });
  });

  const readAllButton = document.querySelector("[data-read-all-updates]");

  if (readAllButton) {
    readAllButton.addEventListener("click", function () {
      runBusy(readAllButton, "Marking...", function () {
        const readIds = [];

        for (let i = 0; i < updatesData.length; i++) {
          readIds.push(updatesData[i].id);
        }

        data.readUpdates = readIds;

        if (!saveData()) return false;

        renderPage("updates");
        showToast("All announcements marked as read.", "success");
      });
    });
  }

  /* Save the profile form. */
  const profileForm = document.getElementById("profileForm");

  if (profileForm) {
    profileForm.addEventListener("submit", function (event) {
      event.preventDefault();

      const nameInput = document.getElementById("profileName");
      const emailInput = document.getElementById("profileEmail");
      const locationInput = document.getElementById("profileLocation");
      const bioInput = document.getElementById("profileBio");
      const saveButton = profileForm.querySelector("button[type='submit']");

      runBusy(saveButton, "Saving...", function () {
        data.profile = {
          name: nameInput.value.trim(),
          email: emailInput.value.trim(),
          location: locationInput.value.trim(),
          bio: bioInput.value.trim()
        };

        if (!saveData()) return false;

        renderPage("profile");
        showToast("Profile saved.", "success");
      });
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
      showToast("Appearance updated.", "success");
    });
  }

  /* Notifications switch. */
  const notificationsToggle = document.getElementById("notificationsToggle");

  if (notificationsToggle) {
    notificationsToggle.addEventListener("change", function () {
      data.notifications = notificationsToggle.checked;
      saveData();
      showToast("Notification setting updated.", "success");
    });
  }

  /* Reset everything back to the example data. */
  const resetButton = document.getElementById("resetData");

  if (resetButton) {
    resetButton.addEventListener("click", function () {
      const shouldReset = confirm("Reset all local demo data? This cannot be undone.");
      if (!shouldReset) return;

      runBusy(resetButton, "Resetting...", function () {
        data = createDefaultData();
        if (!saveData()) return false;

        applyTheme();
        renderPage("overview");
        showToast("Demo data reset.", "success");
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
          <h2>Welcome to COVA</h2>
          <p class="muted">
            Your workspace is ready. Use the navigation to explore your calendar,
            updates, resources, and personal settings.
          </p>
        `;
      }
    });
  });

  /* "Request a resource" appears on both Resources and Requests. */
  document.querySelectorAll("[data-action='new-request']").forEach(function (button) {
    button.addEventListener("click", function () {
      openRequestModal();
    });
  });

  /* The two request views. Reviewers only; the member view is forced in
     renderRequests even if one of these buttons is somehow activated. */
  document.querySelectorAll("[data-request-scope]").forEach(function (button) {
    button.addEventListener("click", function () {
      requestScope = button.getAttribute("data-request-scope");
      renderPage("requests");
    });
  });

  /* Status filter chips. */
  document.querySelectorAll("[data-request-status]").forEach(function (button) {
    button.addEventListener("click", function () {
      requestStatusFilter = button.getAttribute("data-request-status");
      renderPage("requests");
    });
  });

  /* Approve, reject and complete buttons. One tiny helper wires all three,
     because they differ only in the value they store. */
  function wireRequestDecision(attribute, nextStatus, busyLabel, successMessage) {
    document.querySelectorAll("[" + attribute + "]").forEach(function (button) {
      button.addEventListener("click", function () {
        const requestId = button.getAttribute(attribute);

        runBusy(button, busyLabel, function () {
          const request = findRequestById(requestId);

          if (!request) {
            showToast("That request could not be found.", "error");
            return false;
          }

          request.status = nextStatus;
          request.updatedAt = new Date().toISOString();

          if (!saveData()) return false;

          renderPage("requests");
          showToast(successMessage, "success");
        });
      });
    });
  }

  wireRequestDecision("data-approve-resource-request", "approved", "Approving...", "Request approved.");
  wireRequestDecision("data-reject-resource-request", "rejected", "Rejecting...", "Request rejected.");
  wireRequestDecision("data-complete-resource-request", "complete", "Completing...", "Request marked complete.");

  /* Invite form on the Users page. */
  const inviteForm = document.getElementById("inviteUserForm");

  if (inviteForm) {
    inviteForm.addEventListener("submit", function (event) {
      event.preventDefault();

      const nameInput = document.getElementById("inviteName");
      const emailInput = document.getElementById("inviteEmail");
      const roleInput = document.getElementById("inviteRole");
      const submitButton = inviteForm.querySelector("button[type='submit']");

      const name = nameInput.value.trim();
      const email = emailInput.value.trim().toLowerCase();
      const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

      if (name.length < 2) {
        nameInput.setAttribute("aria-invalid", "true");
        nameInput.focus();
        showToast("Enter the person's name.", "error");
        return;
      }

      if (!emailPattern.test(email)) {
        emailInput.setAttribute("aria-invalid", "true");
        emailInput.focus();
        showToast("Enter a valid email address.", "error");
        return;
      }

      const duplicate = getTeam().some(function (member) {
        return (member.email || "").toLowerCase() === email;
      });

      if (duplicate) {
        emailInput.setAttribute("aria-invalid", "true");
        emailInput.focus();
        showToast("Someone with that email is already on the team.", "error");
        return;
      }

      runBusy(submitButton, "Inviting...", function () {
        inviteTeamMember(name, email, roleInput.value);

        if (!saveData()) return false;

        renderPage("users");
        showToast(name + " was added as " + roleLabel(roleInput.value) + ".", "success");
      });
    });
  }

  /* Role dropdowns in the team list. Changing your own role is allowed so the
     three roles can be tested; Settings can always restore admin. */
  document.querySelectorAll("[data-team-role]").forEach(function (select) {
    select.addEventListener("change", function () {
      const memberId = select.getAttribute("data-team-role");
      const newRole = select.value;
      const team = getTeam();

      let member = null;
      for (let i = 0; i < team.length; i++) {
        if (team[i].id === memberId) member = team[i];
      }

      if (!member) return;

      if (memberId === "you") {
        if (newRole === currentRole()) return;

        const confirmed = confirm(
          "Change your own role to " + roleLabel(newRole) + "? " +
          (newRole === "member"
            ? "You will lose the Users page and request review tools. You can restore Admin from Settings > Demo role."
            : "The visible tools will update immediately.")
        );

        if (!confirmed) {
          renderPage("users");
          return;
        }

        data.role = newRole;
      } else {
        member.role = newRole;
      }

      if (!saveData()) return;

      updateUserLabels();
      renderPage("users");
      showToast(member.name + " is now a " + roleLabel(newRole) + ".", "success");
    });
  });

  /* Remove a teammate. The signed-in row has no remove button. */
  document.querySelectorAll("[data-remove-user]").forEach(function (button) {
    button.addEventListener("click", function () {
      const memberId = button.getAttribute("data-remove-user");

      let memberName = "This user";
      getTeam().forEach(function (member) {
        if (member.id === memberId) memberName = member.name;
      });

      const confirmed = confirm("Remove " + memberName + " from this workspace?");
      if (!confirmed) return;

      runBusy(button, "Removing...", function () {
        removeTeamMember(memberId);

        if (!saveData()) return false;

        updateUserLabels();
        renderPage("users");
        showToast(memberName + " was removed.", "success");
      });
    });
  });

  /* The demo role switch in Settings. */
  const demoRole = document.getElementById("demoRole");

  if (demoRole) {
    demoRole.addEventListener("change", function () {
      data.role = demoRole.value;

      if (!saveData()) return;

      updateUserLabels();
      renderPage("settings");
      showToast("Demo role changed to " + roleLabel(demoRole.value) + ".", "success");
    });
  }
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
    hideSearchPanel();
    renderPage(pageLink.getAttribute("data-page"));
  });
}

/* The Workspace and Account side menus fold away when their heading is pressed.
   The heading button carries aria-controls, which names the list it opens. */
function setupSidebarToggles() {
  const toggles = document.querySelectorAll(".sidebar-toggle");

  toggles.forEach(function (toggle) {
    toggle.addEventListener("click", function () {
      const nav = document.getElementById(toggle.getAttribute("aria-controls"));
      if (!nav) return;

      const willOpen = nav.hidden;
      nav.hidden = !willOpen;
      toggle.setAttribute("aria-expanded", willOpen ? "true" : "false");

      const state = toggle.querySelector(".sidebar-toggle-state");
      if (state) state.textContent = willOpen ? "Hide" : "Show";

      const section = toggle.closest(".sidebar-section");
      if (section) section.classList.toggle("is-collapsed", !willOpen);
    });
  });
}

function setupGlobalButtons() {
  /* Open and close the sidebar menu on a narrow screen. */
  const mobileMenu = document.getElementById("mobileMenu");
  if (mobileMenu) {
    mobileMenu.addEventListener("click", function () {
      const sidebar = document.getElementById("sidebar");
      if (!sidebar) return;

      const isOpen = sidebar.classList.toggle("open");
      mobileMenu.setAttribute("aria-expanded", isOpen ? "true" : "false");
    });
  }

  /* Sign out and return to the sign-in page. */
  const signOutButton = document.getElementById("signOutButton");
  if (signOutButton) {
    signOutButton.addEventListener("click", function () {
      const shouldSignOut = confirm("Sign out and return to the sign-in page?");
      if (!shouldSignOut) return;

      localStorage.removeItem(SESSION_KEY);
      localStorage.removeItem(LEGACY_SESSION_KEY);
      window.location.href = "01-get-started.html";
    });
  }

  /* Global search. Typing opens a panel with matches from the actual pages
     (events, saved items, resources, announcements, coworkers), and Enter
     opens the full Search results page. */
  const globalSearch = document.getElementById("globalSearch");
  const searchPanel = document.getElementById("searchPanel");

  if (globalSearch) {
    globalSearch.addEventListener("input", function () {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(function () {
        fillSearchPanel(globalSearch.value);
      }, 150);
    });

    globalSearch.addEventListener("keydown", function (event) {
      if (event.key === "Escape") {
        hideSearchPanel();
        return;
      }

      if (event.key !== "Enter") return;

      event.preventDefault();

      const query = globalSearch.value.trim();
      if (!query) {
        hideSearchPanel();
        return;
      }

      currentSearch = query;
      hideSearchPanel();
      renderPage("search");
    });

    /* Coming back to the box reopens the last results. */
    globalSearch.addEventListener("focus", function () {
      if (globalSearch.value.trim()) fillSearchPanel(globalSearch.value);
    });
  }

  const searchAllButton = document.getElementById("searchAllButton");

  if (searchAllButton) {
    searchAllButton.addEventListener("click", function () {
      const query = globalSearch ? globalSearch.value.trim() : "";
      if (!query) return;

      currentSearch = query;
      hideSearchPanel();
      renderPage("search");
    });
  }

  /* Clicking anywhere outside the search box closes the results panel. */
  if (searchPanel) {
    document.addEventListener("click", function (event) {
      if (!searchPanel.hidden && !event.target.closest(".topbar-search")) {
        hideSearchPanel();
      }
    });
  }

  /* Save or un-save a resource. One listener on the document keeps working
     after the filtered grid is redrawn, which replaces every card button. */
  document.addEventListener("click", function (event) {
    const button = event.target.closest("[data-save-resource]");
    if (!button) return;

    const resourceId = button.getAttribute("data-save-resource");
    const resource = findResourceById(resourceId);

    if (!resource) return;

    const wasSaved = isResourceSaved(resourceId);

    runBusy(button, wasSaved ? "Removing..." : "Saving...", function () {
      if (wasSaved) {
        removeSavedById(resourceId);
        if (!saveData()) return false;
        updateResourceResults();
        showToast("Removed from saved items.", "success");
      } else {
        data.saved.push({
          id: resource.id,
          title: resource.title,
          description: resource.description,
          category: resource.category
        });
        if (!saveData()) return false;
        updateResourceResults();
        showToast("Resource saved to Saved items.", "success");
      }
    });
  });

  /* Escape closes the mobile menu from anywhere on the page. */
  document.addEventListener("keydown", function (event) {
    if (event.key !== "Escape") return;

    const sidebar = document.getElementById("sidebar");
    if (!sidebar || !sidebar.classList.contains("open")) return;

    sidebar.classList.remove("open");

    const menuButton = document.getElementById("mobileMenu");
    if (menuButton) {
      menuButton.setAttribute("aria-expanded", "false");
      menuButton.focus();
    }
  });
}


/* ==========================================================================
   9. STARTING THE DASHBOARD
   ========================================================================== */

/* Connect the controls that never get redrawn. */
setupPageLinks();
setupSidebarToggles();
setupGlobalButtons();

/* Apply the saved theme, save the loaded data once, and draw the
   Overview page. */
applyTheme();
saveData();
renderPage("overview");

/* Helpful check: open the browser's developer tools and look at the
   console to see the data this page is using. */
console.log("Dashboard started with this data:", data);
