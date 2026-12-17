/*
  COVA AUTHENTICATION DEMO — WHAT THIS FILE DOES, IN PLAIN ENGLISH
  -----------------------------------------------------------
  This is the script behind the two account screens. It does four jobs:

    1. Waits for someone to press "Sign in" or "Create account".
    2. Checks the entries are sensible: a long enough name, matching passwords,
       an email that is not already taken, and so on. Anything wrong is shown
       as a sentence in the strip at the top of the card.
    3. Saves the new account in the browser's local storage — a small store of
       key/value pairs that belongs to this device and this site only.
    4. Opens the dashboard once the visitor is signed in.

  It is a demonstration, not real security. Nothing leaves the computer and
  there is no server to check anything, so the account lives entirely in this
  browser and anyone with access to the machine can read it. Passwords are
  scrambled into a fingerprint (a "hash") rather than stored in plain text,
  which is better than nothing but still not a login system. A live product
  must check credentials on a server and keep passwords in a database with
  server-side hashing (Argon2 or bcrypt).
*/

/* The names used to file things away in local storage. Keeping them in one
   place means a typo cannot quietly read from a different, empty slot. */

const ACCOUNT_STORAGE_KEY = "cova-demo-account";
const DASHBOARD_STORAGE_KEY = "cova-dashboard-v1";
const SESSION_STORAGE_KEY = "cova-demo-session";

/* Keys used before the rebrand. They are read once so a demo account made
   before the rename still signs in and keeps its data. */
const LEGACY_ACCOUNT_STORAGE_KEY = "yourbrand-demo-account";
const LEGACY_DASHBOARD_STORAGE_KEY = "yourbrand-dashboard-v1";

/* The three elements this file works with. A page that is not one of the auth
   pages simply has none of them, which is why every check below guards with
   "if (element) { ... }" before using it. */
const loginForm = document.querySelector("#loginForm");
const registerForm = document.querySelector("#registerForm");
const messageBox = document.querySelector("#authMessage");

/* Put a sentence in the message strip and make it visible. */
function showMessage(message) {
  if (!messageBox) return;
  messageBox.textContent = message;
  messageBox.classList.add("is-visible");
}

/* Empty the strip and hide it again, so an old error never lingers under a
   fresh attempt. */
function clearMessage() {
  if (!messageBox) return;
  messageBox.textContent = "";
  messageBox.classList.remove("is-visible");
}

/* Read back the saved account, or null if nobody has registered on this
   device yet. The try/catch means damaged or hand-edited storage data cannot
   crash the page: it simply behaves as though there is no account. */
function readAccount() {
  try {
    return JSON.parse(
      localStorage.getItem(ACCOUNT_STORAGE_KEY) || localStorage.getItem(LEGACY_ACCOUNT_STORAGE_KEY)
    );
  } catch {
    return null;
  }
}

/* Remember who is signed in and when, so the dashboard can greet them. */
function saveSession(account) {
  localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify({
    email: account.email,
    signedInAt: new Date().toISOString()
  }));
}

/*
  Turn the password into a fixed-length fingerprint. A fingerprint cannot be
  turned back into the password, so the saved copy does not reveal it. Mixing
  in the salt first means two people who choose the same password still end up
  with different fingerprints.

  This is a speed bump, not a lock: it runs in the browser, where the password
  is necessarily visible for a moment. A production site must do this on the
  server (Argon2/bcrypt) and use real sessions and a database.
*/
async function hashPassword(password, salt) {
  if (!window.crypto?.subtle) {
    throw new Error("Secure browser features are unavailable. Open the project through localhost to continue.");
  }

  const encoder = new TextEncoder();
  const passwordBytes = encoder.encode(`${salt}:${password}`);
  const digest = await window.crypto.subtle.digest("SHA-256", passwordBytes);

  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

/* A random string mixed into the password before hashing, so identical
   passwords do not produce identical fingerprints. */
function createSalt() {
  const bytes = window.crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes)
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

/* Write the person's name and email into the dashboard's own saved data, so it
   can greet them instead of showing its sample profile. This is a nicety, so
   if it fails the sign-in still goes ahead. */
function updateDashboardProfile(name, email) {
  try {
    const dashboard = JSON.parse(
      localStorage.getItem(DASHBOARD_STORAGE_KEY) || localStorage.getItem(LEGACY_DASHBOARD_STORAGE_KEY)
    ) || {};
    dashboard.profile = {
      ...(dashboard.profile || {}),
      name,
      email
    };
    localStorage.setItem(DASHBOARD_STORAGE_KEY, JSON.stringify(dashboard));
  } catch {
    // The dashboard can still open with its starter profile.
  }
}

/* ---- Create account ------------------------------------------------------
   Runs when the create-account form is submitted. Each check reports the first
   problem it finds and stops there, so the vis`itor fixes one thing at a time
   instead of facing a wall of red. */
if (registerForm) {
  registerForm.addEventListener("submit", async (event) => {
    /* Stop the browser's default "reload the page and post the form", and wipe
       any message left over from the previous attempt. */
    event.preventDefault();
    clearMessage();

    const formData = new FormData(registerForm);
    const name = String(formData.get("name") || "").trim();
    const email = String(formData.get("email") || "").trim().toLowerCase();
    const username = String(formData.get("username") || "").trim();
    const password = String(formData.get("password") || "");
    const confirmPassword = String(formData.get("confirmPassword") || "");

    if (name.length < 2) return showMessage("Please enter your full name.");
    if (username.length < 3) return showMessage("Your username needs at least 3 characters.");
    if (password.length < 8) return showMessage("Choose a password with at least 8 characters.");
    if (password !== confirmPassword) return showMessage("Those passwords don't match yet. Please check them.");

    const existingAccount = readAccount();
    if (existingAccount?.email === email) {
      return showMessage("An account with that email already exists. Try signing in instead.");
    }

    try {
      const salt = createSalt();
      const passwordHash = await hashPassword(password, salt);
      const account = {
        name,
        email,
        username,
        salt,
        passwordHash,
        createdAt: new Date().toISOString()
      };

      localStorage.setItem(ACCOUNT_STORAGE_KEY, JSON.stringify(account));
      updateDashboardProfile(name, email);
      saveSession(account);
      showMessage("Your account is ready. Taking you to your workspace...");

      window.setTimeout(() => {
        window.location.href = "../index.html";
      }, 650);
    } catch (error) {
      showMessage(error.message || "We couldn't create your account. Please try again.");
    }
  });
}

/* ---- Sign in -------------------------------------------------------------
   Runs when the sign-in form is submitted. The email must match the saved
   account and the password must produce the same fingerprint as the one saved
   when that account was created. */
if (loginForm) {
  loginForm.addEventListener("submit", async (event) => {
    /* Stop the browser's default "reload the page and post the form", and wipe
       any message left over from the previous attempt. */
    event.preventDefault();
    clearMessage();

    const formData = new FormData(loginForm);
    const email = String(formData.get("email") || "").trim().toLowerCase();
    const password = String(formData.get("password") || "");
    const account = readAccount();

    if (!email || !password) return showMessage("Enter your email address and password to sign in.");

    if (!account || account.email !== email) {
      return showMessage("We couldn't find an account with those details. Check them or create an account.");
    }

    try {
      const enteredHash = await hashPassword(password, account.salt);

      if (enteredHash !== account.passwordHash) {
        return showMessage("That password doesn't look right. Please try again.");
      }

      saveSession(account);
      updateDashboardProfile(account.name, account.email);
      showMessage("You're signed in. Opening your workspace...");

      window.setTimeout(() => {
        window.location.href = "../index.html";
      }, 500);
    } catch (error) {
      showMessage(error.message || "We couldn't sign you in. Please try again.");
    }
  });
}
