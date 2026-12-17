/* page-profile.js — the Profile page.

   Shows your name, role and title, and lets you edit your own details. Only an
   admin can change a title, from the Users page. */

/* ---------- Profile ---------- */

function renderProfile() {
  const name = escapeHtml(data.profile.name);
  const email = escapeHtml(data.profile.email);
  const location = escapeHtml(data.profile.location);
  const bio = escapeHtml(data.profile.bio);
  const title = escapeHtml(data.profile.title || "Team member");

  const profileForm = `
    <form id="profileForm">
      <div class="profile-layout">
        <div class="profile-preview">
          <div class="profile-avatar">${escapeHtml(getInitial(data.profile.name))}</div>
          <strong>${name}</strong>
          <p class="muted small">${email}</p>
          <div class="profile-meta">
            <span class="muted small">Role</span>
            <p>${accountRolePill()}</p>
          </div>
          <div class="profile-meta">
            <span class="muted small">Title</span>
            <p><strong>${title}</strong></p>
          </div>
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
          <div class="field">
            <label>Workspace title</label>
            <p class="readonly-value">${title}</p>
            <p class="muted small" style="margin:0">Only an admin can change a title. Admins set titles on the Users page.</p>
          </div>
          <button class="button" type="submit">Save profile</button>
        </div>
      </div>
    </form>
  `;

  return pageHeading("Profile", "Manage the information shown in your workspace.")
    + contentCard(profileForm);
}

