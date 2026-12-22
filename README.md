# ManageD

## Team Members

- Daugirdas Pelanis (TL): `VidilistGames`
- Gabrielė Každailytė: `gabriele-kazdailyte`
- Armantas Stanevičius: `Quuacks`
- Joris Unikas: `jorisunikas`
- Edgaras

## Overview

A real-time, collaborative task management application - a shared sheet where a team can edit tasks together, live, the same way people co-edit a Google Doc. It is a manager's dream: especially suitable for task allocation, planning and observing progress.

## Why ManageD?

A **sheet** (board) contains **tasks**. Multiple users can open and edit the same sheet simultaneously - moving tasks, editing fields, adding subtasks - and observing each other's changes propagate live. Every change is tracked, and the system runs its own background logic for recurring work and due dates rather than relying on someone to check in manually.

## End User Description

Project manager Marius is looking for a simple way to create a task allocation plan that multiple people can edit simultaneously. He wants more interactivity than Google Docs offers—specifically, the ability to add to-do lists, flowcharts, etc. During the project, he wants the team to clearly see what has and has not been completed, as well as which tasks are running behind schedule or progressing faster than expected. These inquiries lead him to discover ManageD. With ManageD, project execution runs smoother than ever thanks to the clear visualization of the plan.

## Features

### Alpha Version
The working skeleton: real profiles, shared workspaces, and persisted to-do lists on a canvas.

**Identity & workspaces**
- **Profiles (no auth yet)**: create a profile from a display name and the identity is remembered on the device. Share your user ID with the sidebar's *Copy my ID* so teammates can add you. *(Replaced in Beta by accounts with a password, see below.)*
- **Workspaces**: create a workspace, see the ones you belong to, open one as a canvas, and delete it (with a confirmation dialog).
- **Members**: view a workspace's members and add people by their user ID. *(Changed in Beta to adding by username, see below.)*

**Canvas & to-do lists**
- **Drag-to-create**: drag a *Todo* block from the toolbar onto a workspace canvas to create a to-do list.
- **Starter templates**: create a list pre-filled from a server-defined template (loaded from a bundled file).
- **Delete**: remove a list through an accessible confirmation dialog.

**Persistence**
- Users, workspaces, members, and to-do lists (with their items) are stored in SQLite via EF Core, so everything survives a backend restart.

### Beta Version
Building on the stable core: live collaboration, richer cards, and a real board.

**Live collaboration**
- **Real-time sync**: everyone in a workspace sees cards being created, edited, moved and deleted as it happens.
- **Presence**: an *Online* list shows who else has the workspace open. If the connection drops, a banner says so, and the app reconnects and reloads the workspace on its own.
- **Conflict resolution**: edits made at the same time are merged field by field. Edits to different fields both survive, the last write wins on the same field, and deleting an item beats editing it. The server handles changes to one card one at a time, so none get lost.

**Cards**
- **Editable to-do lists**: add, rename, check off, remove and reorder items (drag an item's handle, or focus it and press ↑ / ↓).
- **Deadlines & calendar**: give an item a due date. A coloured dot shows whether it was done on time, done late, is overdue, or is still pending, and a *Calendar* view shows every deadline by month.
- **Sticky notes**: Markdown notes with an *Edit* / *Preview* toggle. The text saves by itself shortly after you stop typing.

**Board**
- **Infinite board**: pan by dragging the background or scrolling; zoom with Ctrl/Cmd + wheel, a trackpad pinch, Ctrl/Cmd + `=` / `-` / `0`, or the zoom buttons. Shift + 1 fits all cards in view. A minimap is shown, and the board remembers view per workspace.
- **Layout**: move a card by its title bar, and select it to resize it from its edges, the card grabbed comes to the front. New cards appear where they are dropped. Positions, sizes and stacking order are shared with everyone.
- **Selection**: Shift-drag on the background to select several cards, or Shift/Ctrl-click to add one. Selected cards move together. With one card selected, Delete or Backspace opens the delete confirmation.

**Accounts & members**
- **Accounts**: create an account with a username, display name and password, log in from any browser, and log out. Usernames are unique regardless of capitals, passwords are stored as salted hashes, and login and sign-up are rate limited. Logging in starts a session (an HttpOnly cookie, valid for 7 days of inactivity), and every request after that is checked against it on the server, so nobody can act as someone else by sending their ID. If the session ends, for example after logging out in another tab, the app goes back to the login screen. The profile button at the bottom of the sidebar shows display name, `@username` and user ID, and has *Log out*.
- **Workspace access**: only members can open a workspace and see its members. Whoever creates a workspace owns it, and only the owner can add members or delete it; the server refuses anyone else, and the app shows them an *Owner* badge instead of those buttons. To non-members a workspace looks the same as one that doesn't exist.
- **Add members by username**: in a workspace's *Members* panel, type a teammate's username to add them, capitals don't matter. No more copying user IDs around.

**Not in Beta** (moved to the Final version): recurring tasks, an activity feed / audit log, showing *where* in the sheet other people are working, and a background service that changes task statuses by itself. For now, whether an item is overdue is worked out when it is shown.

### Final Version
Tying the system together and extending it beyond the app itself.

- **Notifications**: a background service that watches for due dates and mentions, and delivers in-app or email alerts.
- **Import / export**: bring data in or take it out via CSV, Excel, or JSON.
- **Recurring tasks**: tasks that regenerate on a schedule (weekly, custom), handled by a background service.
- **Automatic status transitions**: tasks flip states (e.g. to overdue) on their own, based on due dates.
- **Activity feed / audit log**: a full, immutable history of every change: who did what, when, and what changed.
- **Presence locations**: see *where* in the sheet other people are viewing or editing, not just that they're online.

## Getting Started

**Requirements:** .NET 10, Node 24

Backend and frontent must be run simultaneously in separate terminals.

### Setup

```bash
cd backend
dotnet restore ManageD.slnx

cd frontend
npm install
```
### Database

The backend uses SQLite through EF Core. The database file (`manageD.db`) is created locally and is not committed, so every team member sets up their own.

**First-time setup** (once per machine):

The backend applies all migrations automatically when it starts, so a fresh clone creates `manageD.db` on the first `dotnet run`, and pulled migrations are applied on the next start.

**Changing the data model** (add or edit an entity or property):

```bash
cd backend/src/ManageD.Api
dotnet ef migrations add DescribeTheChange
```

`dotnet-ef` (`dotnet tool install --global dotnet-ef`) is only needed for creating migrations.

Commit the generated files in `Migrations/` together with the code change. Never edit a migration that is already merged to `main`; add a new one instead.

**Accounts from before login existed** keep a placeholder username and no password after the `AddUserLogin` migration, so they can't log in. Create a new account, or delete the database files (below) to start clean.

**If the backend fails to start** with a "table already exists" error, your local database is out of sync with the migration history. Stop the backend, delete `manageD.db`, `manageD.db-shm` and `manageD.db-wal` from `backend/src/ManageD.Api/`, then start the backend again. It rebuilds the database from the migrations. Deleting is fine during development because the database holds no real data.

### Running

**Backend:**

```bash
cd backend
dotnet run --project src/ManageD.Api
```

**Frontend:**

```bash
cd frontend
npm run dev
```

Frontend runs on `localhost:5173`. The proxy in `frontend/vite.config.ts`
forwards `/api/*` requests to the .NET backend on `http://localhost:5093`,
as configured by the backend's HTTP launch profile.

### Frontend design

The UI is built with [Mantine](https://mantine.dev) (components, popovers, dialogs) and plain CSS next to each component.

- `frontend/src/theme.ts`: the Mantine theme: the teal palette, fonts, and the shape and shadow shared by popovers, menus, dialogs and tooltips.
- `frontend/src/index.css`: the colour variables (`--accent`, `--panel`, `--text-h`, …) and the type scale (`--t-cap`, `--t-body`, `--t-lead`, `--t-title`, `--t-display`). Take sizes from the scale rather than writing new ones.
- `frontend/src/fonts.css` and `main.tsx`: Inter and Bricolage Grotesque, self-hosted through fontsource.
- Tests that render Mantine components use `render` from `frontend/src/test/render.tsx`, which adds the provider and turns off dialog animations. `src/test/setup.ts` stubs the browser features jsdom lacks.

### Monitoring

**Health checks:** with the backend running:
- `http://localhost:5093/health/live` – says `Healthy` while the app is running (no checks).
- `http://localhost:5093/health/ready` – says `Healthy` when the database works, otherwise `Unhealthy` (503).

**Live dashboard:** the backend sends metrics and traces to the Aspire dashboard through OpenTelemetry. The dashboard is optional, the app also works without it.

1. Install the dashboard, once per machine:

   ```bash
   dotnet tool install --global Aspire.Cli --version 17.0.0
   ```

2. Start it in its own terminal, then start the backend:

   ```bash
   aspire dashboard run --allow-anonymous
   ```

3. Open `http://localhost:18888` and use the app. Requests show up under *Traces*, and numbers such as request times under *Metrics*.

`--allow-anonymous` turns off the dashboard's login, so only use it on your own machine.

**Grafana Cloud (optional):** the same metrics can go to a Grafana Cloud dashboard with an alert. Run the commands from the repository root.

1. Create a free account at [grafana.com](https://grafana.com). Under *OpenTelemetry*, open the connection details and create a token.

2. Save the connection details as user secrets. They stay on your computer, outside the repository:

   ```bash
   dotnet user-secrets set OTEL_EXPORTER_OTLP_PROTOCOL "http/protobuf" --project backend/src/ManageD.Api
   dotnet user-secrets set OTEL_EXPORTER_OTLP_ENDPOINT "<your endpoint>" --project backend/src/ManageD.Api
   ```

   Then open `%APPDATA%\Microsoft\UserSecrets\managed-api\secrets.json` (on macOS and Linux: `~/.microsoft/usersecrets/managed-api/secrets.json`) and add `"OTEL_EXPORTER_OTLP_HEADERS": "Authorization=Basic <your value>"`, all on one line. Never commit this value.

3. Start the backend with the `grafana` profile. It replaces the normal one, so stop the backend first if it is already running:

   ```bash
   dotnet run --project backend/src/ManageD.Api --launch-profile grafana
   ```

4. In Grafana, choose *Dashboards → New → Import* and upload `monitoring/grafana-dashboard.json`. It shows whether the app is up, slow or returning errors, and how much it is used.

5. For the alert, create a rule that runs every minute, has a pending period of 1 minute, and fires when this query is below 1:

   ```
   clamp_max(count(count_over_time(dotnet_process_cpu_count{job="ManageD.Api"}[1m])), 1) or vector(0)
   ```

   The query is 1 while the backend sends data and 0 when it has sent nothing for a minute, so the alert fires a few minutes after the backend stops.

If no data arrives, check that your computer's clock is correct. Grafana can reject data with old timestamps.

**Live site:** the deployed app sends to Grafana Cloud too, through the same three `OTEL_` values set as App Service settings (see [docs/deployment.md](docs/deployment.md)). Its logs show up in Grafana as well, for example who created or deleted a workspace, added a member, or joined a board. Don't run the `grafana` profile locally at the same time, or your computer's numbers mix with the live site's.

### Tests and Coverage Report

Run from the repository root. Each command works unchanged in PowerShell, cmd and bash.

1. Restore the report tool, once per machine:

   ```bash
   dotnet tool restore
   ```

2. Run the backend tests with coverage:

   ```bash
   dotnet test backend/ManageD.slnx /p:CollectCoverage=true /p:CoverletOutputFormat=cobertura /p:CoverletOutput=../../../coverage/backend/
   ```

3. Run the frontend tests with coverage. Run `npm install` in `frontend/` first if you haven't.

   ```bash
   npm --prefix frontend run test:coverage
   ```

4. Merge both into one report:

   ```bash
   dotnet reportgenerator "-reports:coverage/backend/coverage.cobertura.xml;frontend/coverage/cobertura-coverage.xml" "-targetdir:coverage/report" "-classfilters:-*Migrations*;-Microsoft.AspNetCore.OpenApi.Generated*;-System.Runtime.CompilerServices*" "-reporttypes:Html;TextSummary"
   ```

Open `coverage/report/index.html` in a browser. `coverage/report/Summary.txt` has the same numbers as text.

- **Excluded:** migrations, generated OpenAPI code, compiler-generated classes, and frontend test files.
- **One side only:** if you skip step 2 or 3, the report contains just the other side.
- The `coverage/` folders are ignored by git.


## Coding Standards

Standards are based on the official Microsoft C# coding conventions (https://learn.microsoft.com/dotnet/csharp/fundamentals/coding-style/coding-conventions):

- **Naming**: `PascalCase` for classes, methods, properties, and public members; `camelCase` for local variables and private fields (prefixed with `_`, e.g. `_taskRepository`).
- **Braces**: Allman style (opening brace on its own line).
- **`var`**: use when the type is obvious from the right-hand side; otherwise use an explicit type.
- **Nullable reference types**: enabled project-wide - avoid `!` suppression unless justified with a comment.
- **Async**: all I/O-bound methods are `async` and suffixed with `Async` (e.g. `GetTaskByIdAsync`).
- **One class per file**, file name matches the class name.
- **Avoid hardcoded values**: use named constants or enums instead of hardcoded strings/numbers.
- **Comments**: explain *why*, not *what*, the code should be self-explanatory for the *what.*


## Branch Naming

- `name/purpose`: the author and the purpose of the branch is clearly stated.

## Continuous Integration

Every pull request targeting `main` runs the **Backend Format Check** GitHub Action (`.github/workflows/backend-format-check.yaml`), which verifies the
backend code is formatted according to `backend/.editorconfig`. PRs with unformatted code will fail this check and cannot be merged.

**Before pushing**, format your code locally:

```bash
cd backend
dotnet format ManageD.slnx
```

To check formatting without modifying files (same check CI runs):

```bash
cd backend
dotnet format ManageD.slnx --verify-no-changes
```
