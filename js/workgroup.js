/*
  WORK GROUPS — WHAT THIS FILE DOES, IN PLAIN ENGLISH
  ---------------------------------------------------
  A work group is a small team: the person who creates it becomes the
  "group admin", and everyone who joins through an invite link becomes a
  "worker". The group page lets the team:

    1. see who is in the group and which role each person has,
    2. send invitation links (the group admin only),
    3. read a shared calendar made of every member's events, and
    4. exchange messages in one group thread.

  Joining is a request, not an instant membership. Opening a valid invite
  link adds the person to the group's pending `requests` list; the admin
  dashboard on the same page then approves or rejects each request. Only the
  person who created the group (ownerEmail) can do that.

  The group is saved as `group` inside the dashboard's own local data, so it
  reloads with the rest of the dashboard.

  IMPORTANT LIMITS OF THIS DEMO
  -----------------------------
  Everything lives in this browser's localStorage. Opening an invite link on
  another computer cannot see this group, because there is no server to share
  it. The link, the roles and the permission check below are real, so this is
  the exact shape a backend would need to support.
*/

/* Which member's calendar the group page is showing.
   "all" means every member's events combined. */
let groupCalendarFilter = "all";

/* The three status choices a group member can show to the rest of the team. */
const MEMBER_STATUSES = {
  available: { label: "Available" },
  busy: { label: "Busy" },
  away: { label: "Away" }
};

/* The readable label for a member's status. */
function memberStatusLabel(status) {
  return MEMBER_STATUSES[status] ? MEMBER_STATUSES[status].label : "Available";
}

/* The coloured status pill shown beside a coworker's position. */
function memberStatusPill(status) {
  const safeStatus = MEMBER_STATUSES[status] ? status : "available";
  return `<span class="status-pill is-member-${safeStatus}">${MEMBER_STATUSES[safeStatus].label}</span>`;
}


/* ==========================================================================
   1. SMALL HELPERS FOR THE GROUP
   ========================================================================== */

/* The signed-in person's email, lowercased so comparisons are reliable. */
function currentEmail() {
  return String(data.profile.email || "").trim().toLowerCase();
}

/* The saved group, repaired so that an older or hand-edited record cannot
   crash the page. Returns null when no group has been created. */
function getGroup() {
  if (!data.group) return null;

  if (!Array.isArray(data.group.members)) data.group.members = [];
  if (!Array.isArray(data.group.messages)) data.group.messages = [];

  /* Groups created before the approval feature have no requests list yet. */
  if (!Array.isArray(data.group.requests)) data.group.requests = [];

  /* Older members have no position or status yet, so give them safe defaults. */
  for (let i = 0; i < data.group.members.length; i++) {
    const member = data.group.members[i];

    if (!member.position) {
      member.position = member.role === "admin" ? "Group admin" : "Team member";
    }

    if (!MEMBER_STATUSES[member.status]) {
      member.status = "available";
    }
  }

  return data.group;
}

/* A pending join request, found by email. Returns null when none matches. */
function findGroupRequest(email) {
  const group = getGroup();
  if (!group) return null;

  for (let i = 0; i < group.requests.length; i++) {
    if (group.requests[i].email === email) {
      return group.requests[i];
    }
  }

  return null;
}

/* Take one request off the pending list after it is approved or rejected. */
function removeGroupRequest(email) {
  const group = getGroup();
  if (!group) return;

  const remaining = [];

  for (let i = 0; i < group.requests.length; i++) {
    if (group.requests[i].email !== email) {
      remaining.push(group.requests[i]);
    }
  }

  group.requests = remaining;
}

/* One member of the group, found by email. Returns null when no one matches. */
function findGroupMember(email) {
  const group = getGroup();
  if (!group) return null;

  for (let i = 0; i < group.members.length; i++) {
    if (group.members[i].email === email) {
      return group.members[i];
    }
  }

  return null;
}

/* Is the signed-in person the person who created the group?
   This is the check that decides who may invite people. */
function isGroupAdmin() {
  const group = getGroup();
  if (!group) return false;
  return group.ownerEmail === currentEmail();
}

/* Is the signed-in person a member at all (the admin counts as a member)? */
function isGroupMember() {
  return findGroupMember(currentEmail()) !== null;
}

/* A short code that goes into the invite link. The letters I, O, 0 and 1 are
   left out because they are easy to confuse when read aloud. */
function createGroupCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = new Uint8Array(6);
  window.crypto.getRandomValues(bytes);

  let code = "";
  for (let i = 0; i < bytes.length; i++) {
    code += alphabet.charAt(bytes[i] % alphabet.length);
  }

  return code;
}

/* The full address an invited coworker opens. It keeps the current page name
   (index.html) and adds ?join=CODE to the end. */
function buildInviteLink(code) {
  const url = new URL(window.location.href);
  url.search = "";
  url.hash = "";
  url.searchParams.set("join", code);
  return url.toString();
}

/* Remove ?join=CODE from the address bar once the link has been handled, so a
   refresh does not try to join a second time. */
function clearInviteParam() {
  try {
    const url = new URL(window.location.href);
    url.searchParams.delete("join");
    window.history.replaceState({}, "", url.toString());
  } catch (error) {
    /* Some browsers refuse this on file:// addresses; it is only tidying. */
  }
}

/* Copy text to the clipboard, with an older fallback for browsers that do not
   allow the newer clipboard API. */
function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(text).then(function () {
      showToast("Invite link copied.", "success");
    }).catch(function () {
      showToast("Select the link and copy it.", "error");
    });
    return;
  }

  const helper = document.createElement("input");
  helper.value = text;
  document.body.appendChild(helper);
  helper.select();

  try {
    document.execCommand("copy");
    showToast("Invite link copied.", "success");
  } catch (error) {
    showToast("Select the link and copy it.", "error");
  }

  document.body.removeChild(helper);
}

/* "4 Dec, 10:23" for a group message. */
function formatChatTime(isoText) {
  const when = new Date(isoText);
  if (isNaN(when.getTime())) return "";

  return when.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit"
  });
}


/* ==========================================================================
   2. THE GROUP PAGE
   ========================================================================== */

/* The page shown when no group exists yet: a small form to start one. */
function renderCreateGroupPage() {
  return pageHeading("Co-workers", "Work together in a shared group with one calendar and one message thread.")
    + contentCard(`
        <h2>Start a work group</h2>
        <p class="muted">
          Name your group to create it. You will be its group admin, the only
          person who can invite coworkers.
        </p>
        <form id="createGroupForm">
          <div class="field" style="max-width:420px">
            <label for="groupName">Group name</label>
            <input class="input" id="groupName" maxlength="40"
                   placeholder="e.g. Acme design studio" required>
          </div>
          <div class="field" style="max-width:420px">
            <label for="groupPosition">Your position (optional)</label>
            <input class="input" id="groupPosition" maxlength="40"
                   placeholder="e.g. Team lead">
          </div>
          <button class="button" type="submit">Create work group</button>
        </form>
        <hr>
        <p class="muted small">
          Already invited? Open the invite link your group admin sent you while
          signed in, and you will join as a worker.
        </p>
      `);
}

/* The page shown to someone who is signed in but not part of the group that
   lives in this browser. They can only ask to join with an invite link. */
function renderNotAMemberPage(group) {
  const pending = findGroupRequest(currentEmail());

  let message = `
    <p class="muted">
      This work group belongs to ${escapeHtml(group.ownerName)}. Membership is
      by invitation, so ask the group admin for an invite link.
    </p>
  `;

  if (pending) {
    message = `
      <p class="muted">
        Your request to join is waiting for ${escapeHtml(group.ownerName)} to
        approve it. This page changes as soon as you are approved.
      </p>
      <p class="muted small" style="margin-bottom:0">
        Request sent ${escapeHtml(formatChatTime(pending.requestedAt))}.
      </p>
    `;
  }

  return pageHeading("Co-workers", "Work together in a shared group with one calendar and one message thread.")
    + contentCard(`
        <h2>${escapeHtml(group.name)}</h2>
        ${message}
      `);
}

/* The coloured label that says Admin or Worker. */
function rolePill(role) {
  if (role === "admin") {
    return `<span class="role-pill is-admin">Group admin</span>`;
  }
  return `<span class="role-pill is-worker">Worker</span>`;
}

/* The group's name, member count and the visitor's own role. */
function renderGroupBanner(group) {
  const count = group.members.length;
  const memberWord = count === 1 ? "member" : "members";

  return contentCard(`
      <div class="group-banner">
        <div>
          <p class="eyebrow">Work group</p>
          <h2>${escapeHtml(group.name)}</h2>
          <p class="muted small">
            ${count} ${memberWord} · Created by ${escapeHtml(group.ownerName)}
          </p>
        </div>
        ${rolePill(isGroupAdmin() ? "admin" : "worker")}
      </div>
    `);
}

/* The badge beside "Co-workers" in the sidebar, showing the admin how many
   people are waiting to be let in. Hidden for workers and when it is zero. */
function updateGroupNavBadge() {
  const link = document.getElementById("groupNavLink");
  const badge = document.getElementById("groupRequestCount");
  if (!link || !badge) return;

  const group = getGroup();
  const count = group && isGroupAdmin() ? group.requests.length : 0;

  badge.textContent = String(count);
  badge.hidden = count === 0;

  /* The number alone would be read as "Co-workers 2", which is unclear, so
     the link gets a full label while something is pending. */
  if (count === 0) {
    link.removeAttribute("aria-label");
  } else {
    link.setAttribute(
      "aria-label",
      "Co-workers, " + count + " pending join " + (count === 1 ? "request" : "requests")
    );
  }
}

/* The admin dashboard: a small summary plus the approve/reject queue.
   Only the group admin ever sees this card. */
function renderAdminDashboard(group) {
  const requestCount = group.requests.length;
  const pendingLabel = requestCount === 1 ? "1 person" : requestCount + " people";

  let rows = "";

  if (requestCount === 0) {
    rows = `<p class="muted small" style="margin:0">
      No join requests right now. When someone opens your invite link, their
      request appears here for you to approve or reject.
    </p>`;
  } else {
    for (let i = 0; i < requestCount; i++) {
      const request = group.requests[i];

      rows += `
        <div class="list-row">
          <span class="avatar" aria-hidden="true">${escapeHtml(getInitial(request.name))}</span>
          <div class="list-row-main">
            <strong>${escapeHtml(request.name)}</strong>
            <small>${escapeHtml(request.email)}</small>
            <small>Requested ${escapeHtml(formatChatTime(request.requestedAt))}</small>
          </div>
          <div class="request-actions">
            <button class="button" type="button"
                    data-approve-request="${escapeHtml(request.email)}"
                    aria-label="Approve ${escapeHtml(request.name)}">Approve</button>
            <button class="button button--danger" type="button"
                    data-reject-request="${escapeHtml(request.email)}"
                    aria-label="Reject ${escapeHtml(request.name)}">Reject</button>
          </div>
        </div>
      `;
    }
  }

  return contentCard(`
      <p class="eyebrow">Group admin</p>
      <h2 id="adminDashboardTitle">Admin dashboard</h2>
      <div class="stats-grid is-two-up" style="margin-bottom:18px">
        <div class="stat-card">
          <span>Group members</span>
          <strong>${group.members.length}</strong>
        </div>
        <div class="stat-card">
          <span>Pending requests</span>
          <strong>${requestCount}</strong>
        </div>
      </div>
      <h3>Join requests</h3>
      <p class="muted small">
        ${requestCount === 0
          ? "Nobody is waiting to join."
          : pendingLabel + (requestCount === 1 ? " is" : " are") + " waiting to join your group. Approving adds them as a worker; rejecting removes the request."}
      </p>
      <div class="list">${rows}</div>
    `);
}

/* Everyone in the group, with their position, status and role. */
function renderGroupMembers(group) {
  let rows = "";

  for (let i = 0; i < group.members.length; i++) {
    const member = group.members[i];
    const isYou = member.email === currentEmail();
    const youTag = isYou ? ' <span class="muted small">(you)</span>' : "";
    const position = member.position || (member.role === "admin" ? "Group admin" : "Team member");
    const status = member.status || "available";

    rows += `
      <div class="list-row">
        <span class="avatar">${escapeHtml(getInitial(member.name))}</span>
        <div class="list-row-main">
          <strong>${escapeHtml(member.name)}${youTag}</strong>
          <small>${escapeHtml(member.email)}</small>
          <small>${escapeHtml(position)}</small>
        </div>
        <div class="member-tags">
          ${memberStatusPill(status)}
          ${rolePill(member.role)}
        </div>
      </div>
    `;
  }

  return contentCard(`
      <h2>Members, positions &amp; status</h2>
      <p class="muted small">Each person sets their own position and status below. The group admin approves new workers and is the only person who can invite them.</p>
      <div class="list">${rows}</div>
    `);
}

/* The small card where the signed-in member sets their own position and
   status. Everyone in the group can see these details on the members list. */
function renderMyStatusCard(group) {
  const me = findGroupMember(currentEmail());
  if (!me) return "";

  const position = me.position || "Team member";
  const status = me.status || "available";
  let options = "";

  for (const key in MEMBER_STATUSES) {
    const selected = key === status ? " selected" : "";
    options += `<option value="${key}"${selected}>${MEMBER_STATUSES[key].label}</option>`;
  }

  return contentCard(`
      <h2>Your status</h2>
      <p class="muted small">Your position and status are shown to the rest of the group on the Co-workers page.</p>
      <form id="myStatusForm">
        <div class="status-form-grid">
          <div class="field">
            <label for="myPosition">Position</label>
            <input class="input" id="myPosition" maxlength="40"
                   value="${escapeHtml(position)}" placeholder="e.g. Designer">
          </div>
          <div class="field">
            <label for="myStatus">Status</label>
            <select class="select" id="myStatus">${options}</select>
          </div>
          <div class="field user-form-submit">
            <button class="button" type="submit">Save status</button>
          </div>
        </div>
      </form>
    `);
}

/* The invite link box. Only the group admin ever sees this. */
function renderInviteCard(group) {
  const link = buildInviteLink(group.code);

  return contentCard(`
      <h2>Invite a coworker</h2>
      <p class="muted">
        Share this link with someone you work with. Whoever opens it sends a
        request to join ${escapeHtml(group.name)}, and you approve or reject it
        in the admin dashboard above. As the group admin, you are the only
        person who can send invitations.
      </p>
      <div class="invite-row">
        <label class="sr-only" for="inviteLink">Invite link</label>
        <input class="input" id="inviteLink" readonly
               value="${escapeHtml(link)}">
        <button class="button" type="button" data-copy-invite>Copy link</button>
      </div>
      <div class="toolbar" style="margin:12px 0 0">
        <button class="button button--secondary" type="button" data-new-invite>
          Generate new link
        </button>
      </div>
      <p class="muted small" style="margin:10px 0 0">
        Demo note: this prototype keeps everything in one browser, so the link
        works there. Real invitations across devices need a server.
      </p>
    `);
}

/* What a worker sees instead of the invite box. */
function renderWorkerNote(group) {
  return contentCard(`
      <h2>Invitations</h2>
      <p class="muted" style="margin-bottom:0">
        Only ${escapeHtml(group.ownerName)}, the group admin, can invite new
        coworkers. Ask them to send you a link if someone else should join.
      </p>
    `);
}

/* One member's events, or every member's events when the filter is "all". */
function renderGroupCalendarList(group) {
  const rows = [];
  const seenEventIds = {};

  for (let i = 0; i < group.members.length; i++) {
    const member = group.members[i];

    if (groupCalendarFilter !== "all" && member.email !== groupCalendarFilter) {
      continue;
    }

    /* Your own events come from the live calendar, so a new event appears
       straight away. Other members' events come from the copy saved with
       their membership. */
    let events = [];
    if (member.email === currentEmail()) {
      events = data.events;
    } else if (Array.isArray(member.calendar)) {
      events = member.calendar;
    }

    for (let j = 0; j < events.length; j++) {
      const event = events[j];

      /* Specific events only show for the people allowed to see them. */
      if (typeof eventVisibleToMe === "function" && !eventVisibleToMe(event)) {
        continue;
      }

      /* The same event can sit in more than one member's copy, so show it
         only once. */
      const eventKey = event.id || (event.title + "|" + event.date + "|" + (event.time || ""));
      if (seenEventIds[eventKey]) continue;
      seenEventIds[eventKey] = true;

      rows.push({ event: event, owner: member.name });
    }
  }

  if (rows.length === 0) {
    return emptyState("No shared events yet. Add one from the Calendar page and it appears here.");
  }

  /* An event with no time sorts like an all-day event instead of building a
     key that contains the word "undefined". */
  rows.sort(function (a, b) {
    const firstKey = a.event.date + (a.event.time || "");
    const secondKey = b.event.date + (b.event.time || "");
    return firstKey.localeCompare(secondKey);
  });

  let html = '<div class="list">';

  for (let i = 0; i < rows.length; i++) {
    const event = rows[i].event;
    const time = event.time || "All day";
    const colorKey = eventColorKey(event);

    html += `
      <div class="list-row">
        <span class="pill event-pill is-color-${colorKey}">${escapeHtml(formatShortDate(event.date))}</span>
        <div class="list-row-main">
          <strong>${escapeHtml(event.title)}</strong>
          <small>${escapeHtml(EVENT_COLORS[colorKey].label)} · ${escapeHtml(time)} · ${escapeHtml(rows[i].owner)}</small>
        </div>
      </div>
    `;
  }

  html += "</div>";
  return html;
}

/* The shared calendar card with a chip per member. */
function renderGroupCalendarCard(group) {
  /* If the chosen member has left the group, fall back to "Everyone". */
  if (groupCalendarFilter !== "all" && !findGroupMember(groupCalendarFilter)) {
    groupCalendarFilter = "all";
  }

  let chips = `
    <button class="chip ${groupCalendarFilter === "all" ? "is-active" : ""}"
            type="button" data-group-calendar="all"
            aria-pressed="${groupCalendarFilter === "all"}">Everyone</button>
  `;

  for (let i = 0; i < group.members.length; i++) {
    const member = group.members[i];
    const active = groupCalendarFilter === member.email;

    chips += `
      <button class="chip ${active ? "is-active" : ""}" type="button"
              data-group-calendar="${escapeHtml(member.email)}"
              aria-pressed="${active}"
              aria-label="Show ${escapeHtml(member.name)}'s events">
        ${escapeHtml(getFirstName(member.name))}
      </button>
    `;
  }

  return contentCard(`
      <h2>Shared calendar</h2>
      <p class="muted small">Pick a member to see only their events, or keep Everyone selected to combine the whole group.</p>
      <div class="member-chips" role="group" aria-label="Filter shared calendar by member">${chips}</div>
      <div id="groupCalendarList">${renderGroupCalendarList(group)}</div>
    `);
}

/* One message row. Kept separate so a new message can be added to the end of
   the thread without redrawing (and re-announcing) every older message. */
function renderGroupMessageRow(message) {
  const isMine = message.email === currentEmail();
  const youTag = isMine ? ' <span class="sr-only">(you)</span>' : "";

  return `
    <div class="chat-row ${isMine ? "is-mine" : ""}">
      <div class="chat-meta">
        <span class="avatar" aria-hidden="true">${escapeHtml(getInitial(message.name))}</span>
        <strong>${escapeHtml(message.name)}${youTag}</strong>
        <time datetime="${escapeHtml(message.at)}">${escapeHtml(formatChatTime(message.at))}</time>
      </div>
      <div class="chat-bubble">${escapeHtml(message.text)}</div>
    </div>
  `;
}

/* The message rows inside the group thread. */
function renderGroupMessages(group) {
  if (group.messages.length === 0) {
    return `<p class="muted small chat-empty">No messages yet. Send the first one to your group.</p>`;
  }

  let html = "";

  for (let i = 0; i < group.messages.length; i++) {
    html += renderGroupMessageRow(group.messages[i]);
  }

  return html;
}

/* The group chat card: the thread plus the box for a new message. Pass true
   for showOpenLink when the card sits on the Co-workers page, so people can
   jump to the full Group messages page. */
function renderGroupMessagesCard(group, showOpenLink) {
  const header = showOpenLink
    ? `<div class="toolbar" style="margin-bottom:8px">
         <h2 style="margin:0">Group messages</h2>
         <span class="spacer"></span>
         <button class="button button--secondary" type="button" data-page="group-messages">Open group messages</button>
       </div>`
    : `<h2>Group messages</h2>`;

  return contentCard(`
      ${header}
      <div class="group-chat" id="groupMessages" role="log"
           aria-label="Group messages" aria-live="polite" aria-relevant="additions">
        ${renderGroupMessages(group)}
      </div>
      <form class="chat-form" id="groupMessageForm">
        <label class="sr-only" for="groupMessageInput">Message your work group</label>
        <input class="input" id="groupMessageInput" type="text" maxlength="500"
               placeholder="Message your group..." autocomplete="off" enterkeyhint="send">
        <button class="button" type="submit" aria-label="Send message">Send</button>
      </form>
    `);
}

/* The full Group messages page, opened from the Workspace section of the
   sidebar. It shows the same shared thread on a page of its own. */
function renderGroupMessagesPage() {
  const group = getGroup();

  if (!group) {
    return pageHeading("Group messages", "One shared message thread for your work group.")
      + contentCard(`
          <h2>No work group yet</h2>
          <p class="muted">Create or join a work group on the Co-workers page to start group messages.</p>
          <button class="button" type="button" data-page="group">Open Co-workers</button>
        `);
  }

  if (!isGroupMember()) {
    return pageHeading("Group messages", "One shared message thread for your work group.")
      + contentCard(`
          <h2>${escapeHtml(group.name)}</h2>
          <p class="muted">Only group members can read and send group messages. Ask ${escapeHtml(group.ownerName)} for an invite link, or open the Co-workers page to check your join request.</p>
          <button class="button" type="button" data-page="group">Open Co-workers</button>
        `);
  }

  return pageHeading("Group messages", "One shared message thread for " + escapeHtml(group.name) + ".")
    + renderGroupBanner(group)
    + renderGroupMessagesCard(group, false);
}

/* Copy the current calendar into this member's saved membership, so coworkers
   can see the events on the shared calendar. */
function syncMyCalendar() {
  const group = getGroup();
  if (!group) return;

  const member = findGroupMember(currentEmail());
  if (!member) return;

  if (JSON.stringify(member.calendar || []) === JSON.stringify(data.events)) {
    return;
  }

  member.calendar = data.events.map(function (event) {
    return Object.assign({}, event);
  });

  saveData();
}

/* The main page, chosen from the sidebar. */
function renderWorkgroup() {
  const group = getGroup();

  /* Keep the sidebar badge in step with this page, whatever it shows. */
  updateGroupNavBadge();

  if (!group) {
    return renderCreateGroupPage();
  }

  if (!isGroupMember()) {
    return renderNotAMemberPage(group);
  }

  syncMyCalendar();

  return pageHeading("Co-workers", "Your work group, its shared calendar and messages.")
    + renderGroupBanner(group)
    + (isGroupAdmin() ? renderAdminDashboard(group) : "")
    + renderMyStatusCard(group)
    + renderGroupMembers(group)
    + (isGroupAdmin() ? renderInviteCard(group) : renderWorkerNote(group))
    + renderGroupCalendarCard(group)
    + renderGroupMessagesCard(group, true);
}


/* ==========================================================================
   3. CREATING A GROUP, JOINING AND INVITES
   ========================================================================== */

/* Called when the "Create work group" form is submitted. The creator becomes
   the group admin. */
function createGroup(button) {
  const nameInput = document.getElementById("groupName");
  if (!nameInput) return;

  const name = nameInput.value.trim();
  if (name.length < 3) {
    nameInput.setAttribute("aria-invalid", "true");
    nameInput.focus();
    showToast("Choose a group name with at least 3 characters.", "error");
    return;
  }

  const email = currentEmail();
  const personName = data.profile.name || "Workspace owner";
  const now = new Date().toISOString();
  const positionInput = document.getElementById("groupPosition");
  const position = positionInput && positionInput.value.trim() ? positionInput.value.trim() : "Group admin";

  runBusy(button, "Creating...", function () {
    data.group = {
      id: "group-" + Date.now(),
      code: createGroupCode(),
      name: name,
      ownerEmail: email,
      ownerName: personName,
      createdAt: now,
      members: [
        {
          email: email,
          name: personName,
          role: "admin",
          position: position,
          status: "available",
          joinedAt: now,
          calendar: data.events.map(function (event) {
            return Object.assign({}, event);
          })
        }
      ],
      requests: [],
      messages: []
    };

    if (!saveData()) return false;

    groupCalendarFilter = "all";
    renderPage("group");
    showToast("Work group created. You are the group admin.", "success");
  });
}

/* Ask to join the group. The request waits until the group admin approves it. */
function requestToJoinGroup(group) {
  const email = currentEmail();

  if (!email) {
    showToast("Sign in before requesting to join a work group.", "error");
    return;
  }

  if (group.ownerEmail === email) {
    showToast("You are the group admin of this work group.", "error");
    return;
  }

  if (findGroupMember(email)) {
    showToast("You are already a member of this work group.", "error");
    return;
  }

  if (findGroupRequest(email)) {
    showToast("Your request is already waiting for the group admin.", "error");
    return;
  }

  const modalSave = document.getElementById("modalSave");

  const finishRequest = function () {
    const positionInput = document.getElementById("joinPosition");
    const position = positionInput && positionInput.value.trim() ? positionInput.value.trim() : "Team member";

    group.requests.push({
      email: email,
      name: data.profile.name || email,
      position: position,
      requestedAt: new Date().toISOString()
    });

    if (!saveData()) return false;

    const dialog = document.getElementById("appModal");
    if (dialog) dialog.close();

    groupCalendarFilter = "all";
    renderPage("group");
    showToast("Request sent. " + group.ownerName + " must approve it before you can join.", "success");
    return true;
  };

  /* The dialog's Save button is the thing the person just pressed, so it is
     the right place for the short "Sending..." state. */
  if (modalSave && document.getElementById("appModal").open) {
    runBusy(modalSave, "Sending...", finishRequest);
  } else {
    finishRequest();
  }
}

/* Admin action: turn a pending request into a worker membership. */
function approveGroupRequest(email, button) {
  const group = getGroup();

  if (!group || !isGroupAdmin()) {
    showToast("Only the group admin can approve join requests.", "error");
    return;
  }

  const request = findGroupRequest(email);
  if (!request) return;

  runBusy(button, "Approving...", function () {
    removeGroupRequest(email);

    group.members.push({
      email: request.email,
      name: request.name,
      role: "worker",
      position: request.position || "Team member",
      status: "available",
      joinedAt: new Date().toISOString(),
      calendar: []
    });

    if (!saveData()) return false;

    renderPage("group");
    showToast(request.name + " joined the group as a worker.", "success");
    announce(request.name + " approved and added to the group.");
  });
}

/* Admin action: throw away a pending request without adding the person. */
function rejectGroupRequest(email, button) {
  const group = getGroup();

  if (!group || !isGroupAdmin()) {
    showToast("Only the group admin can reject join requests.", "error");
    return;
  }

  const request = findGroupRequest(email);
  if (!request) return;

  runBusy(button, "Rejecting...", function () {
    removeGroupRequest(email);
    if (!saveData()) return false;

    renderPage("group");
    showToast("Join request from " + request.name + " rejected.", "success");
    announce("Join request from " + request.name + " rejected.");
  });
}

/* Ask the visitor to accept the invitation, using the same popup the rest of
   the dashboard uses. */
function openJoinGroupModal(group) {
  const dialog = document.getElementById("appModal");
  const modalEyebrow = document.getElementById("modalEyebrow");
  const modalTitle = document.getElementById("modalTitle");
  const modalBody = document.getElementById("modalBody");
  const modalSave = document.getElementById("modalSave");

  if (!dialog || !modalEyebrow || !modalTitle || !modalBody || !modalSave) {
    return;
  }

  modalEyebrow.textContent = "WORK GROUP";
  modalTitle.textContent = "Request to join " + group.name;

  modalBody.innerHTML = `
    <p class="muted">
      ${escapeHtml(group.ownerName)} invited you to this work group. Send a
      request and the group admin will approve or reject it. Once approved you
      become a worker and share the group calendar and messages.
    </p>
    <div class="field">
      <label for="joinName">Your name</label>
      <input class="input" id="joinName" readonly
             value="${escapeHtml(data.profile.name || "")}">
    </div>
    <div class="field">
      <label for="joinEmail">Your email</label>
      <input class="input" id="joinEmail" readonly
             value="${escapeHtml(data.profile.email || "")}">
    </div>
    <div class="field" style="margin-bottom:0">
      <label for="joinPosition">Your position (optional)</label>
      <input class="input" id="joinPosition" maxlength="40"
             placeholder="e.g. Designer">
    </div>
  `;

  modalSave.textContent = "Send join request";
  dialog.showModal();

  modalSave.onclick = function (clickEvent) {
    clickEvent.preventDefault();
    requestToJoinGroup(group);
  };
}

/* Look at the address bar for ?join=CODE after the dashboard has started. */
function handleInviteLink() {
  const params = new URLSearchParams(window.location.search);
  const code = params.get("join");
  if (!code) return;

  clearInviteParam();

  const group = getGroup();

  if (!group || group.code !== code) {
    showToast("That invite link is not valid. Ask your group admin for a new one.", "error");
    return;
  }

  if (group.ownerEmail === currentEmail()) {
    showToast("You are the group admin of this work group.", "error");
    return;
  }

  if (findGroupMember(currentEmail())) {
    showToast("You are already a member of this work group.", "error");
    return;
  }

  if (findGroupRequest(currentEmail())) {
    showToast("Your request is already waiting for the group admin to approve it.", "error");
    renderPage("group");
    return;
  }

  openJoinGroupModal(group);
}


/* ==========================================================================
   4. WIRING UP THE GROUP BUTTONS
   ========================================================================== */

/* A message sent in the group thread. */
document.addEventListener("submit", function (event) {
  if (event.target.id === "myStatusForm") {
    event.preventDefault();

    const group = getGroup();
    if (!group || !isGroupMember()) {
      showToast("Only group members can change their status.", "error");
      return;
    }

    const member = findGroupMember(currentEmail());
    const positionInput = document.getElementById("myPosition");
    const statusInput = document.getElementById("myStatus");
    const saveButton = event.target.querySelector("button[type='submit']");

    if (!member) return;

    const position = positionInput ? positionInput.value.trim() : "";
    const status = statusInput && MEMBER_STATUSES[statusInput.value] ? statusInput.value : "available";

    runBusy(saveButton, "Saving...", function () {
      member.position = position || "Team member";
      member.status = status;

      if (!saveData()) return false;

      renderPage("group");
      showToast("Your position and status were saved.", "success");
    });
    return;
  }

  if (event.target.id === "groupMessageForm") {
    event.preventDefault();

    const group = getGroup();
    const input = document.getElementById("groupMessageInput");

    if (!group || !input) return;

    if (!isGroupMember()) {
      showToast("Only group members can send messages.", "error");
      return;
    }

    const text = input.value.trim();
    if (!text) return;

    const sendButton = event.target.querySelector("button[type='submit']");

    runBusy(sendButton, "Sending...", function () {
      group.messages.push({
        id: "message-" + Date.now() + "-" + Math.floor(Math.random() * 1000),
        email: currentEmail(),
        name: data.profile.name || "Member",
        text: text,
        at: new Date().toISOString()
      });

      if (!saveData()) return false;

      /* Add just the new message. The thread is a live log, so redrawing
         every older message would announce the whole conversation again. */
      const thread = document.getElementById("groupMessages");
      if (thread) {
        const emptyNote = thread.querySelector(".chat-empty");
        if (emptyNote) emptyNote.remove();

        thread.insertAdjacentHTML(
          "beforeend",
          renderGroupMessageRow(group.messages[group.messages.length - 1])
        );
        thread.scrollTop = thread.scrollHeight;
      }

      input.value = "";
      input.focus();
    });
    return;
  }

  if (event.target.id === "createGroupForm") {
    event.preventDefault();
    createGroup(event.target.querySelector("button[type='submit']"));
  }
});

/* Clicks for the admin queue, invite link, a fresh link, and the calendar
   chips. Every admin action checks isGroupAdmin() again, so hiding the card
   is not the only thing stopping a worker from approving people. */
document.addEventListener("click", function (event) {
  const approveButton = event.target.closest("[data-approve-request]");

  if (approveButton) {
    approveGroupRequest(approveButton.getAttribute("data-approve-request"), approveButton);
    return;
  }

  const rejectButton = event.target.closest("[data-reject-request]");

  if (rejectButton) {
    rejectGroupRequest(rejectButton.getAttribute("data-reject-request"), rejectButton);
    return;
  }

  const copyButton = event.target.closest("[data-copy-invite]");

  if (copyButton) {
    if (!isGroupAdmin()) {
      showToast("Only the group admin can share the invite link.", "error");
      return;
    }

    const linkInput = document.getElementById("inviteLink");
    if (linkInput) copyText(linkInput.value);
    return;
  }

  const newInviteButton = event.target.closest("[data-new-invite]");

  if (newInviteButton) {
    if (!isGroupAdmin()) {
      showToast("Only the group admin can invite coworkers.", "error");
      return;
    }

    const shouldReplace = confirm("Generate a new invite link? The old link will stop working.");
    if (!shouldReplace) return;

    const group = getGroup();
    if (!group) return;

    runBusy(newInviteButton, "Generating...", function () {
      group.code = createGroupCode();
      if (!saveData()) return false;

      renderPage("group");
      showToast("New invite link ready.", "success");
    });
    return;
  }

  const calendarChip = event.target.closest("[data-group-calendar]");

  if (calendarChip) {
    const group = getGroup();
    if (!group) return;

    groupCalendarFilter = calendarChip.getAttribute("data-group-calendar");

    document.querySelectorAll("[data-group-calendar]").forEach(function (chip) {
      const isChosen = chip === calendarChip;
      chip.classList.toggle("is-active", isChosen);
      chip.setAttribute("aria-pressed", isChosen ? "true" : "false");
    });

    const list = document.getElementById("groupCalendarList");
    if (list) {
      list.innerHTML = renderGroupCalendarList(group);
    }
  }
});

/* Invite links are handled after every script has started,
   so the dashboard is already on screen when the join popup opens. The badge
   is filled at the same moment, before the Co-workers page is first opened. */
window.addEventListener("load", function () {
  handleInviteLink();
  updateGroupNavBadge();
});
