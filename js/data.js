/* data.js — the saved data and the values the app remembers while it runs.

   Everything is stored in this browser with localStorage. There is no server,
   so the data stays on this computer. */

/* ---------- Settings and current data ---------- */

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

/* Requests page filters. "mine" is the safe default for every role; reviewers
   can switch the same page to the whole team. */
let requestScope = "mine";
let requestStatusFilter = "all";
let calendarDate = new Date();  // which month the calendar is showing
let helpReportSent = false;     // shows the "report sent" note once after sending
let toastTimer = null;          // remembers the timer that hides the toast
let announceTimer = null;       // remembers the timer that fills the live region
let searchTimer = null;         // waits a moment before live search runs


/* ---------- Starter data, loading and saving ---------- */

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
      title: "Workspace owner",
      bio: "Welcome to my workspace.",
      location: "Phoenix, AZ"
    },
    events: [
      {
        id: "e1",
        title: "Project planning",
        date: todayISO(),
        time: "10:00",
        notes: "Review the next steps.",
        color: "blue"
      },
      {
        id: "e2",
        title: "Team check-in",
        date: todayISO(),
        time: "14:30",
        notes: "Weekly progress meeting.",
        color: "green"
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
      { id: "you", name: "Alex Morgan", email: "alex@example.com", role: "admin", status: "active", title: "Workspace owner" },
      { id: "t2", name: "Priya Shah", email: "priya@example.com", role: "manager", status: "active", title: "Operations manager" },
      { id: "t3", name: "Marcus Lee", email: "marcus@example.com", role: "member", status: "active", title: "Support specialist" },
      { id: "t4", name: "Dana Ortiz", email: "dana@example.com", role: "member", status: "invited", title: "Designer" }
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
    ],

    /* Help and support reports sent from the Help page. */
    feedback: []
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
      if (saved.profile.title !== undefined) result.profile.title = saved.profile.title;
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

    if (Array.isArray(saved.feedback)) {
      result.feedback = saved.feedback;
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


