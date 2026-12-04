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

  return data.group;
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
      showToast("Invite link copied.");
    }).catch(function () {
      showToast("Select the link and copy it.");
    });
    return;
  }

  const helper = document.createElement("input");
  helper.value = text;
  document.body.appendChild(helper);
  helper.select();

  try {
    document.execCommand("copy");
    showToast("Invite link copied.");
  } catch (error) {
    showToast("Select the link and copy it.");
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
   lives in this browser. They can only join with an invite link. */
function renderNotAMemberPage(group) {
  return pageHeading("Co-workers", "Work together in a shared group with one calendar and one message thread.")
    + contentCard(`
        <h2>${escapeHtml(group.name)}</h2>
        <p class="muted">
          This work group belongs to ${escapeHtml(group.ownerName)}. Membership
          is by invitation, so ask the group admin for an invite link.
        </p>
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

/* Everyone in the group, with their role. */
function renderGroupMembers(group) {
  let rows = "";

  for (let i = 0; i < group.members.length; i++) {
    const member = group.members[i];
    const isYou = member.email === currentEmail();
    const youTag = isYou ? ' <span class="muted small">(you)</span>' : "";

    rows += `
      <div class="list-row">
        <span class="avatar">${escapeHtml(getInitial(member.name))}</span>
        <div class="list-row-main">
          <strong>${escapeHtml(member.name)}${youTag}</strong>
          <small>${escapeHtml(member.email)}</small>
        </div>
        ${rolePill(member.role)}
      </div>
    `;
  }

  return contentCard(`
      <h2>Members &amp; roles</h2>
      <div class="list">${rows}</div>
    `);
}

/* The invite link box. Only the group admin ever sees this. */
function renderInviteCard(group) {
  const link = buildInviteLink(group.code);

  return contentCard(`
      <h2>Invite a coworker</h2>
      <p class="muted">
        Share this link with someone you work with. Whoever opens it joins
        ${escapeHtml(group.name)} as a worker. As the group admin, you are the
        only person who can send invitations.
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
      rows.push({ event: events[j], owner: member.name });
    }
  }

  if (rows.length === 0) {
    return emptyState("No shared events yet. Add one from the Calendar page and it appears here.");
  }

  rows.sort(function (a, b) {
    return (a.event.date + a.event.time).localeCompare(b.event.date + b.event.time);
  });

  let html = '<div class="list">';

  for (let i = 0; i < rows.length; i++) {
    const event = rows[i].event;
    const time = event.time || "All day";

    html += `
      <div class="list-row">
        <span class="pill blue">${escapeHtml(event.date)}</span>
        <div class="list-row-main">
          <strong>${escapeHtml(event.title)}</strong>
          <small>${escapeHtml(time)} · ${escapeHtml(rows[i].owner)}</small>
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
            type="button" data-group-calendar="all">Everyone</button>
  `;

  for (let i = 0; i < group.members.length; i++) {
    const member = group.members[i];
    const active = groupCalendarFilter === member.email ? "is-active" : "";

    chips += `
      <button class="chip ${active}" type="button"
              data-group-calendar="${escapeHtml(member.email)}">
        ${escapeHtml(getFirstName(member.name))}
      </button>
    `;
  }

  return contentCard(`
      <h2>Shared calendar</h2>
      <div class="member-chips">${chips}</div>
      <div id="groupCalendarList">${renderGroupCalendarList(group)}</div>
    `);
}

/* The message rows inside the group thread. */
function renderGroupMessages(group) {
  if (group.messages.length === 0) {
    return `<p class="muted small">No messages yet. Send the first one to your group.</p>`;
  }

  let html = "";

  for (let i = 0; i < group.messages.length; i++) {
    const message = group.messages[i];
    const isMine = message.email === currentEmail();

    html += `
      <div class="chat-row ${isMine ? "is-mine" : ""}">
        <div class="chat-meta">
          <span class="avatar">${escapeHtml(getInitial(message.name))}</span>
          <strong>${escapeHtml(message.name)}</strong>
          <span>${escapeHtml(formatChatTime(message.at))}</span>
        </div>
        <div class="chat-bubble">${escapeHtml(message.text)}</div>
      </div>
    `;
  }

  return html;
}

/* The group chat card: the thread plus the box for a new message. */
function renderGroupMessagesCard(group) {
  return contentCard(`
      <h2>Group messages</h2>
      <div class="group-chat" id="groupMessages">${renderGroupMessages(group)}</div>
      <form class="chat-form" id="groupMessageForm">
        <label class="sr-only" for="groupMessageInput">Message your work group</label>
        <input class="input" id="groupMessageInput" type="text" maxlength="500"
               placeholder="Message your group..." autocomplete="off">
        <button class="button" type="submit">Send</button>
      </form>
    `);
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

  if (!group) {
    return renderCreateGroupPage();
  }

  if (!isGroupMember()) {
    return renderNotAMemberPage(group);
  }

  syncMyCalendar();

  return pageHeading("Co-workers", "Your work group, its shared calendar and messages.")
    + renderGroupBanner(group)
    + renderGroupMembers(group)
    + (isGroupAdmin() ? renderInviteCard(group) : renderWorkerNote(group))
    + renderGroupCalendarCard(group)
    + renderGroupMessagesCard(group);
}


/* ==========================================================================
   3. CREATING A GROUP, JOINING AND INVITES
   ========================================================================== */

/* Called when the "Create work group" form is submitted. The creator becomes
   the group admin. */
function createGroup() {
  const nameInput = document.getElementById("groupName");
  if (!nameInput) return;

  const name = nameInput.value.trim();
  if (name.length < 3) {
    showToast("Choose a group name with at least 3 characters.");
    return;
  }

  const email = currentEmail();
  const personName = data.profile.name || "Workspace owner";
  const now = new Date().toISOString();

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
        joinedAt: now,
        calendar: data.events.map(function (event) {
          return Object.assign({}, event);
        })
      }
    ],
    messages: []
  };

  groupCalendarFilter = "all";
  saveData();
  renderPage("group");
  showToast("Work group created. You are the group admin.");
}

/* Add the signed-in person to the group as a worker. */
function joinGroup(group) {
  const email = currentEmail();

  if (!email) {
    showToast("Sign in before joining a work group.");
    return;
  }

  if (group.ownerEmail === email) {
    showToast("You are the group admin of this work group.");
    return;
  }

  if (findGroupMember(email)) {
    showToast("You are already a member of this work group.");
    return;
  }

  group.members.push({
    email: email,
    name: data.profile.name || email,
    role: "worker",
    joinedAt: new Date().toISOString(),
    calendar: []
  });

  saveData();

  const dialog = document.getElementById("appModal");
  if (dialog) dialog.close();

  groupCalendarFilter = "all";
  renderPage("group");
  showToast("You joined " + group.name + " as a worker.");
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
  modalTitle.textContent = "Join " + group.name;

  modalBody.innerHTML = `
    <p class="muted">
      ${escapeHtml(group.ownerName)} invited you to join this work group. You
      will join as a worker and share the group calendar and messages.
    </p>
    <div class="field">
      <label for="joinName">Your name</label>
      <input class="input" id="joinName" readonly
             value="${escapeHtml(data.profile.name || "")}">
    </div>
    <div class="field" style="margin-bottom:0">
      <label for="joinEmail">Your email</label>
      <input class="input" id="joinEmail" readonly
             value="${escapeHtml(data.profile.email || "")}">
    </div>
  `;

  modalSave.textContent = "Join as worker";
  dialog.showModal();

  modalSave.onclick = function (clickEvent) {
    clickEvent.preventDefault();
    joinGroup(group);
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
    showToast("That invite link is not valid. Ask your group admin for a new one.");
    return;
  }

  if (group.ownerEmail === currentEmail()) {
    showToast("You are the group admin of this work group.");
    return;
  }

  if (findGroupMember(currentEmail())) {
    showToast("You are already a member of this work group.");
    return;
  }

  openJoinGroupModal(group);
}


/* ==========================================================================
   4. WIRING UP THE GROUP BUTTONS
   ========================================================================== */

/* A message sent in the group thread. */
document.addEventListener("submit", function (event) {
  if (event.target.id === "groupMessageForm") {
    event.preventDefault();

    const group = getGroup();
    const input = document.getElementById("groupMessageInput");

    if (!group || !input) return;

    if (!isGroupMember()) {
      showToast("Only group members can send messages.");
      return;
    }

    const text = input.value.trim();
    if (!text) return;

    group.messages.push({
      id: "message-" + Date.now() + "-" + Math.floor(Math.random() * 1000),
      email: currentEmail(),
      name: data.profile.name || "Member",
      text: text,
      at: new Date().toISOString()
    });

    saveData();

    const thread = document.getElementById("groupMessages");
    if (thread) {
      thread.innerHTML = renderGroupMessages(group);
      thread.scrollTop = thread.scrollHeight;
    }

    input.value = "";
    input.focus();
    return;
  }

  if (event.target.id === "createGroupForm") {
    event.preventDefault();
    createGroup();
  }
});

/* Clicks for the invite link, a fresh link, and the calendar chips. */
document.addEventListener("click", function (event) {
  const copyButton = event.target.closest("[data-copy-invite]");

  if (copyButton) {
    if (!isGroupAdmin()) {
      showToast("Only the group admin can share the invite link.");
      return;
    }

    const linkInput = document.getElementById("inviteLink");
    if (linkInput) copyText(linkInput.value);
    return;
  }

  const newInviteButton = event.target.closest("[data-new-invite]");

  if (newInviteButton) {
    if (!isGroupAdmin()) {
      showToast("Only the group admin can invite coworkers.");
      return;
    }

    const shouldReplace = confirm("Generate a new invite link? The old link will stop working.");
    if (!shouldReplace) return;

    const group = getGroup();
    if (!group) return;

    group.code = createGroupCode();
    saveData();
    renderPage("group");
    showToast("New invite link ready.");
    return;
  }

  const calendarChip = event.target.closest("[data-group-calendar]");

  if (calendarChip) {
    const group = getGroup();
    if (!group) return;

    groupCalendarFilter = calendarChip.getAttribute("data-group-calendar");

    document.querySelectorAll("[data-group-calendar]").forEach(function (chip) {
      if (chip === calendarChip) {
        chip.classList.add("is-active");
      } else {
        chip.classList.remove("is-active");
      }
    });

    const list = document.getElementById("groupCalendarList");
    if (list) {
      list.innerHTML = renderGroupCalendarList(group);
    }
  }
});

/* Invite links are handled after every script (including app.js) has started,
   so the dashboard is already on screen when the join popup opens. */
window.addEventListener("load", handleInviteLink);
