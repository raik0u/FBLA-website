/* team.js — roles, people, titles and resource requests.

   This file decides what each role can do, keeps the team list in shape and
   updates the name, role and badges around the page. */

/* ---------- Top bar and sidebar labels ---------- */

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


/* ---------- Roles, team and requests ---------- */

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

  /* Older saved members have no title yet, so give them a safe default. */
  for (let i = 0; i < data.team.length; i++) {
    if (!data.team[i].title) data.team[i].title = "Team member";
  }

  you.name = data.profile.name || "You";
  you.email = data.profile.email || "";
  you.role = currentRole();
  you.status = "active";
  you.title = data.profile.title || "Team member";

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
    status: "invited",
    title: "Team member"
  };

  team.push(newMember);
  return newMember;
}

/* Remove a team member, but never the signed-in person. */
function removeTeamMember(memberId) {
  data.team = getTeam().filter(function (member) {
    return member.id !== memberId;
  });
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

