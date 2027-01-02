# Vyuooha Tattoo Studio CRM

Login, Dashboard, Enquiries (with Follow-ups), Appointments, Customers (with Posts), Billing (with the Price calculator), Inventory, Purchases, Staff & Artists, Reports and Settings. There is no backend yet:
leads, bills and users are saved in that browser only, so other devices do not see them. Clearing the
browser's data deletes them. `npm run dev` starts with fake leads, the published site starts empty.

    npm install
    npm run dev        # then open the address it prints
    npm test
    npm run build

`src/reminders/NextStep.tsx` gives each lead one line and one button for what
to do next.

Lead IDs are counted for each branch and service, such as CBE-TAT-0001 or RMD-PIR-0001: TAT for tattoos, PIR piercing, REM removal, ACA academy and BIR birthday
(`SERVICE_CODES` in `src/types/lead.ts`).

Completed work also gets a running number, such as 12, counted for each service in each branch. A removal
counts once, however many sets it takes.
A service added on a bill gets its own number too.
Every count starts at 1, until the MD or manager gives that service another start on Appointments, Service numbers.

Every lead goes through the same order, and `settle` in `src/leads/workflow.ts` works out its status:

1. Calls: New, Contacted, Follow-up 1 to 3
2. Appointment Booked: only once an advance is on the bill
3. Post Pending: the work is done and the bill is fully paid, so the booking is Completed
4. Completed: the post is finished on the Posts page, so it is uploaded and shared, or the client wants no post. The customer is now in Customers

The MD and manager have their own passwords, kept in the code only as hashes. Until someone sets the others on the
Users page, they work with any password of 6 or more characters:

| Login | Role | Opens |
|---|---|---|
| `vyuooha.ceo` | MD | Everything |
| `vyuooha.manager` | Manager | Everything. On Users only the admins and artists |
| `admin1` (Executive Coimbatore) | Lead Admin | Calls, entries, bookings, billing, removal sets, clients |
| `admin2` (Executive Ramnad) | Lead & Post Admin | The same, and Posts |
| `admin3` (Executive Coimbatore SPL) | Lead Admin | The same as `admin1` |
| `vetri`, `pranav`, `dinesh`, `munish` | Artist | Only customers booked with them, with the tattoo details from the lead, and their own performance |

The MD or a manager adds each user with a role, a branch, a username and a password. Admins and artists belong to
one branch and see only its entries; a welcome screen after the login names it. The MD and manager choose a branch on
that screen, and log out to choose the other one. The executive of a lead comes from the login. Leads the MD or
manager adds go to the first executive of the branch.

Roles and branches only change what the screens show: the backend must enforce them. The same goes for attendance: the
backend must check the place and use its own clock, and keep salaries away from the browsers of staff.

- `src/theme/theme.css`: all colours and fonts
- `src/motion/`: smooth scrolling and animations, all off when the device asks for reduced motion
- `src/types/lead.ts`: the Lead type and its allowed values
- `src/dashboard/`: one dashboard for each kind of login: the MD and manager, the admins, the artists
- `src/performance/`: how staff work is counted, and the monthly star ratings from the manager or MD
- `src/attendance/`: login, lunch and logout at the office, shifts, week offs, half days, leave requests, overtime, salaries and payslips. `attendance.ts` has every rule
- `src/stock/`: products, purchases, items used for each work, free aftercare kits, stock counts and the other expenses. `stock.ts` has every rule: the stock is always the sum of its records
- `src/calendar/`: the appointment calendar on Appointments and My bookings, and the one for choosing a day
- `src/reports/report.ts`: how every report figure is counted
- `src/leads/workflow.ts`: how calls, bookings and posts move a lead along
- `src/billing/ledger.ts`: what is still to collect, and the payments in a period
- `src/billing/bill.ts`: bill totals, the redeem offer and when a bill replaces an earlier one
- `src/pricing/prices.ts`: the price list the calculator uses, with its first prices. The MD and managers change them on the Price calculator page
- `src/target/target.ts`: the sales target and what is carried into the next month
- `src/removals/sittings.ts`: removal sets kept on one lead
- `src/clients/people.ts`: which leads belong to one customer, and how visits are counted
- `src/pages/LeadFormPage.tsx`: the lead form. Enquiry follows the order of the studio's Google Form, the rest its lead sheet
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

The MD can empty the CRM there with Delete all data, for testing from the beginning. It works on one browser at a
time and keeps the logins. `src/backup/startFresh.ts` lists what goes; add new storage keys to it.

## Notifications

`src/notifications/` tells the manager and MD about leave requests, and staff about answers, changed week offs and
payslips. The bell, the browser tab and the icon of the installed app show the same number: Windows, Mac and iPhone
as a number, Android as a dot. Each person turns notifications on once in the bell. They work only while the CRM is
open, and only for changes made in the same browser, until a backend stores the data and sends them (Web Push).

## Hosting

Cloudflare builds and publishes every push to `main`. Build command `npm run build`, deploy command
`npx wrangler deploy`; `wrangler.jsonc` holds the rest. Until there is a backend the site is a demo:
anyone with the address can log in, so enter no real customer details.

## Installing on a phone

`public/manifest.webmanifest` lets phones install the site as an app. It needs the https address and an internet
connection to open.

- Android: open the address in Chrome, then the menu, Add to Home screen, Install
- iPhone: open the address in Safari, then Share, Add to Home Screen
