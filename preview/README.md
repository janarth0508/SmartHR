# NexaHR browser preview

Open `index.html` directly in Chrome or Edge (Ctrl+O). No server, build step, npm or network connection is required.

- **First visit:** empty workspace. Use **Data Center → Load Demo Data** to add 3 tagged demo companies, 15 employees, departments, attendance, salary structures and payroll history.
- **Workspace selector:** top bar switches between companies (Super Admin). The "View as" selector previews the seven roles.
- **Data:** stored only in this browser under `localStorage` key `nexahr_saas_preview_v1`.
- **Backup / restore:** Data Center → Export JSON Backup / Restore JSON Backup. Restore validates schema, references and amounts; nothing is overwritten without confirmation.
- **Self-test:** open `index.html?selftest=1`. The suite restores your data afterwards.

The PDF writer, charts and icons are dependency-free and run entirely in the page. Statutory values are demo assumptions and are labelled as such.
