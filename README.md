# Vyuooha Tattoo Studio CRM

Login, Dashboard, Leads, Follow-ups, Bookings, Billing, Posts, Clients and Reports with fake data. There is no backend yet:
leads, bills and users are saved in that browser only, so other devices do not see them. Clearing the
browser's data deletes them.

    npm install
    npm run dev        # then open the address it prints
    npm test
    npm run build

After login, staff of both branches choose Coimbatore or Ramanathapuram, and every page then shows only that
branch. "Change" in the top bar goes back to the choice. Users kept to one branch, and artists, skip it.

Every lead goes through the same order, and `settle` in `src/leads/workflow.ts` works out its status:

1. Calls: New, Contacted, Follow-up 1 to 3
2. Appointment Booked: only once an advance is on the bill
3. Post Pending: the work is done and the bill is fully paid, so the booking is Completed
4. Completed: the post is finished on the Posts page, so it is uploaded and shared, or the client wants no post. The customer is now in Clients

The MD and manager have their own passwords, kept in the code only as hashes. Until the MD sets the others on the
Users page, they work with any password of 6 or more characters:

| Login | Role | Opens |
|---|---|---|
| `vyuooha.ceo` | MD | Everything |
| `vyuooha.manager` | Manager | Everything except Users |
| `admin1` | Lead Admin | Calls, entries, bookings, billing, removal sets, clients |
| `admin2` | Lead & Post Admin | The same, and Posts |
| `vetri`, `pranav`, `dinesh`, `munish` | Artist | Only customers booked with them, to fill in the tattoo details |

Roles only change what the screens show: the backend must enforce them.

- `src/theme/theme.css`: all colours and fonts
- `src/motion/`: smooth scrolling and animations, all off when the device asks for reduced motion
- `src/types/lead.ts`: the Lead type and its allowed values
- `src/reports/report.ts`: how every report figure is counted
- `src/leads/workflow.ts`: how calls, bookings and posts move a lead along
- `src/billing/ledger.ts`: what is still to collect, and the payments in a period
- `src/billing/bill.ts`: bill totals, the redeem offer and when a bill replaces an earlier one
- `src/target/target.ts`: the sales target and what is carried into the next month
- `src/removals/sittings.ts`: removal sets kept on one lead
- `src/clients/people.ts`: which leads belong to one customer, and how visits are counted
- `src/leads/leadForm.ts`: what the lead form checks, shows and saves
- `src/data/staff.ts`: the first admin and artist names
- `src/auth/access.ts`: what each role can open
- `src/data/mockLeads.ts`: fake leads, dated relative to today
- `src/utils/leads.ts`: how each dashboard number is counted

## Reminders and backup

`src/reminders/reminders.ts` decides the one thing to do next for each lead. The bell, the dashboard and the
highlighted rows all use it.

The Backup page saves an Excel file every day, to a chosen folder (Chrome and Edge on a computer) or to
Downloads. It runs in the browser, so only while the CRM is open. A folder inside Google Drive or OneDrive
also keeps each file online. The file never has full Aadhaar numbers or passwords. `src/backup/xlsx.ts` writes
the file and `src/backup/schedule.ts` decides when.

## Hosting

Cloudflare builds and publishes every push to `main`. Build command `npm run build`, deploy command
`npx wrangler deploy`; `wrangler.jsonc` holds the rest. Until there is a backend the site is a demo:
anyone with the address can log in, so enter no real customer details.
