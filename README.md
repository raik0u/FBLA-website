# COVA — a front-end workspace dashboard

COVA is a small, front-end-only workspace dashboard built with plain HTML, CSS
and JavaScript. It has no build step, no framework and no server: everything
you see runs in the browser, and all data is saved in `localStorage`.

It is a learning project and a UI prototype, not a production product. It shows
what a workspace dashboard can feel like — people, roles, resource requests,
events, updates, a shared work group and a searchable help section — while
staying readable for someone learning web development.

## What you can do

- **Sign in or create a local account.** The two account screens validate the
  form, hash the password with SHA-256 in the browser, and open the dashboard.
- **Overview.** Summary cards, upcoming events, recent resource requests and
  quick links. The cards adapt to the signed-in person's role.
- **Calendar.** Month view, add/edit/delete events, and an upcoming list. Days
  outside the current month move to that month when clicked.
- **Updates.** Workspace announcements with a persisted read/unread state, a
  notification bell and sidebar badge.
- **Co-workers.** Create a work group, invite people with a link, approve or
  reject join requests, and use a shared calendar and message thread.
- **Requests.** Ask for a resource, then follow it through four statuses:
  **Pending → Approved / Rejected**, and **Approved → Complete**. Members see
  their own requests; managers and admins can view the whole team and move
  requests forward.
- **Users (admin only).** Invite people, change their role, give each person a
  workspace title, remove them, and read a short explanation of each role.
- **Saved items, Messages, Profile, Settings and Help.** Personal tools,
  appearance settings, a reset button, a short FAQ and a report form.
- **Global search.** Searches pages, events, updates, requests, saved items,
  team members, messages and help answers from the top bar.

## Roles and permissions

| Action | Member | Manager | Admin |
| --- | --- | --- | --- |
| Send a resource request | Yes | Yes | Yes |
| See own requests and statuses | Yes | Yes | Yes |
| See every team request | No | Yes | Yes |
| Approve, reject or complete requests | No | Yes | Yes |
| Open the Users page | No | No | Yes |
| Invite, remove or re-role users | No | No | Yes |

The signed-in person starts as **Admin** so the first visit can show every
screen. Use **Settings → Demo role** to switch between Admin, Manager and
Member. This switch exists because the demo has no server to assign roles;
it is deliberately available to every role so you cannot lock yourself out of
the admin tools.

## Setup

No installation or build step is needed.

### Option 1 — a local static server (recommended)

Browsers only allow the account screens to hash passwords on a secure context
(`localhost` or HTTPS). A tiny static server gives you that.

```bash
# from the project folder
python3 -m http.server 8000
```

Then open <http://localhost:8000/sign-in/index.html>.

Any equivalent server works, for example:

```bash
npx serve .
```

### Option 2 — open the files directly

Double-click `sign-in/index.html` or open it with `file://`. The dashboard
works, but creating an account may fail because `crypto.subtle` is unavailable
on `file://` in some browsers. If you see the "Secure browser features are
unavailable" message, use Option 1.

### First run

1. Open `sign-in/index.html`.
2. Choose **Create an account** and fill in the form (password: 8+ characters).
3. You land on the dashboard as an **Admin** with seeded demo data: a team,
   four sample requests covering every status, events and updates.
4. To start over, use **Settings → Reset demo data** or clear this site's
   storage in your browser's developer tools.

There is no seeded login. The account is whatever you create on that device.

## Trying the request workflow

1. Open **Requests**. The four summary cards count Pending, Approved, Rejected
   and Complete.
2. Select **＋ New request**, describe what you need, pick a category and submit.
   The new request appears with the **Pending** badge.
3. Still as Admin, use **All requests** and press **Approve** or **Reject** on a
   pending row. Approved rows then offer **Mark complete**.
4. Use the status chips to filter, and **My requests / All requests** to switch
   between your own queue and the team's.
5. To see the member view, go to **Settings → Demo role → Member**. The Requests
   page now shows only your own requests, with no review buttons; the Users page
   becomes unavailable and the sidebar hides its link.

## Project structure

```text
.
├── index.html                Dashboard page (top bar, sidebar, page area)
├── sign-in/
│   └── index.html            Sign-in page
├── register/
│   └── index.html            Create-account page
├── css/
│   └── global.css            All styles
├── js/
│   ├── app.js                Start-up calls (load this file last)
│   ├── data.js               Saved data, starter data, load and save
│   ├── helpers.js            Small shared tools (toasts, dates, safe text)
│   ├── events.js             Event colors, clean-up and today banner
│   ├── components.js         Small HTML builders
│   ├── team.js               Roles, team, titles and requests
│   ├── search.js             Top bar search and results page
│   ├── router.js             renderPage() page switching
│   ├── page-buttons.js       Button and form handlers for page content
│   ├── topbar.js             Theme, sidebar and top bar controls
│   ├── workgroup.js          Work groups: invites, members, chat, calendar
│   ├── auth.js               Account creation, sign-in, password hashing
│   ├── supabase-config.js    Supabase URL and public key
│   └── pages/                One file per page
│       ├── page-overview.js
│       ├── page-calendar.js
│       ├── page-updates.js
│       ├── page-requests.js
│       ├── page-users.js
│       ├── page-saved.js
│       ├── page-profile.js
│       ├── page-settings.js
│       ├── page-messages.js
│       └── page-help.js
├── Images/                   Old sample images
└── README.md                 This file
```

The root `index.html` provides the dashboard frame (top bar, sidebar,
`#pageContent`, modal and toast). Scripts load in order: shared data and
helpers first, then one file per page in `js/pages/`, then the router and
fixed controls. `js/app.js` runs last and starts the dashboard.

## How data is stored

Everything is local to the browser and the origin you use. Opening the project
through `localhost` and through `file://` gives you two separate stores.

| Key | What it holds |
| --- | --- |
| `cova-demo-account` | The local account: name, email, salt and password hash |
| `cova-demo-session` | Who is signed in (email and time) |
| `cova-dashboard-v1` | Dashboard data: profile, role, team, requests, events, saved items, updates, work group, settings |

Data saved by an earlier "YourBrand" build is read once from the matching
`yourbrand-*` keys, so the rename does not erase an existing demo.

`localStorage` is per browser and per device. Nothing is uploaded, and there is
no sync between browsers. Clearing site data removes the account and the
dashboard together.

## Accessibility

The prototype includes a skip link, labelled form fields, visible focus rings,
`aria-current` on the active sidebar link, `aria-pressed` on filter chips,
live-region announcements for page changes and actions, labelled calendar
cells, a `role="log"` message thread, a focus-managed modal with
`aria-labelledby`, and support for `prefers-reduced-motion`. Status is always
written as text as well as colour.

## Known limitations

- This is **not secure authentication**. Passwords are hashed in the browser
  and the account lives in `localStorage`; anyone with access to the browser can
  read or change it. A real product needs a server, a database and server-side
  password hashing (Argon2 or bcrypt).
- There is no backend, email delivery, real-time sync or multi-user testing.
  "Inviting" a person only adds a row in this browser; they cannot sign in.
- Only one local account can be signed in at a time, and the team directory is a
  demo list rather than real accounts.
- The account role (Admin/Manager/Member) is separate from a work group's role
  (group admin/worker). Group membership is managed on the Co-workers page.
- Demo data is stored per origin, so use one URL consistently.

## Next steps

A natural next version would move accounts, roles and requests to a backend,
add real invitations and email, and let reviewers leave a note when rejecting a
request. None of that is required to explore the current prototype.
