/* page-users.js — the admin-only Users page.

   Admins invite people, set roles and give each person a workspace title. */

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

    const memberTitle = member.title || "Team member";

    rows += `
      <div class="list-row user-row">
        <span class="avatar" aria-hidden="true">${escapeHtml(getInitial(member.name))}</span>
        <div class="list-row-main">
          <strong>${escapeHtml(member.name)}${isYou ? " (you)" : ""}</strong>
          <small>${escapeHtml(member.email || "No email")}</small>
          <div class="title-edit">
            <label class="sr-only" for="title-${escapeHtml(member.id)}">Title for ${escapeHtml(member.name)}</label>
            <input class="input" id="title-${escapeHtml(member.id)}" maxlength="40"
                   data-team-title="${escapeHtml(member.id)}"
                   value="${escapeHtml(memberTitle)}" placeholder="e.g. Designer">
            <button class="button button--secondary" type="button"
                    data-save-title="${escapeHtml(member.id)}"
                    aria-label="Save title for ${escapeHtml(member.name)}">Save title</button>
          </div>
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
        <p class="muted small">Change a role in the dropdown. Type a title and press Save title to update it.</p>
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

