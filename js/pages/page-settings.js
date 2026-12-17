/* page-settings.js — the Settings page.

   Dark mode, the notification switch, the demo role switch and the reset button. */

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

