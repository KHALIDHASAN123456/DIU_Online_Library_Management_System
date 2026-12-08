# DIU Online Library Management System

> Built for a Capstone Project Lab (Software Engineering, Daffodil International University). Seed data is sample data.

A MERN-stack web app (MongoDB, Express, React, Node) with three roles: **Student**, **Librarian**, **Administrator**.

## 1. What you need
- **Node.js 18 or newer** (https://nodejs.org)
- **MongoDB**, either:
  - *Local*: install MongoDB Community Server and start it (default `mongodb://127.0.0.1:27017`), **or**
  - *Cloud (free)*: create a cluster on MongoDB Atlas, add a database user, allow your IP, and copy the connection string.

## 2. Setup (two terminals)

### Backend
```bash
cd server
npm install
cp .env.example .env        # Windows: copy .env.example .env
# open .env and set MONGO_URI and JWT_SECRET
npm run seed                # loads demo data (WARNING: erases existing data in that database)
npm run dev                 # API on http://localhost:5000
```

### Frontend
```bash
cd client
npm install
npm run dev                 # opens on http://localhost:5173
```
The frontend talks to the API through a Vite proxy, so no extra config is needed.

### DIU logo
Download the official logo from https://daffodilvarsity.edu.bd/ and save it as `client/public/diu-logo.png`. Until then a "DIU" badge is shown.

## 3. Login accounts (created by `npm run seed`)

| Role | Email | Student ID | Password |
|---|---|---|---|
| Administrator | admin@diu-library.test | - | `Admin@123` |
| Librarian 1 | librarian1@diu-library.test | - | `Lib@1234` |
| Librarian 2 | librarian2@diu-library.test | - | `Lib@1234` |
| Student 1 (Rahim Uddin) | student1@diu-library.test | 221-35-1001 | `Student@123` |
| Student 2 (Nusrat Jahan) | student2@diu-library.test | 221-35-1002 | `Student@123` |
| Student 3 (Tanvir Ahmed) | student3@diu-library.test | 221-15-2003 | `Student@123` |
| Student 4 (Sadia Islam) | student4@diu-library.test | 222-35-1004 | `Student@123` |
| Student 5 (Mehedi Hasan) | student5@diu-library.test | 222-15-2005 | `Student@123` |

Login accepts **email or Student ID**. 

Seeded situations: Student 2 and Student 3 each have **overdue** books (fines show), Student 3 has a book **due soon**, Student 4 returned a book **late** (fine recorded).

### New in this version
- **Renewals**: students renew from *My Borrowed Books* (limit and days set by admin; blocked if overdue or another student reserved the book).
- **Reservations**: reserve a book with no free copy; queue order, a held copy on return, hold expiry, staff queue page.
- **Fines**: fines are tracked as unpaid/paid/waived; *Fines Desk* for staff, pay-now when returning a book, admin waive with a reason, new loans blocked while fines are unpaid (setting).
- **Security**: account lock for 15 min after 5 wrong passwords, sign-out-everywhere (token versioning), 8-character passwords with letter+number, rate limiting on auth, NoSQL-injection sanitising, security headers.
- **Audit log** (admin): sign-ins, loans, returns, fines, reservations, book/user/settings changes.
- Demo data: Student 4 has an unpaid fine (Tk 30) so you can try the Fines Desk; all copies of *Hamlet* are out and Student 1 is waiting in the queue.

### New in version 1.1
- **Email codes**: new students confirm their email with a 6-digit code; **Forgot password?** on the login page emails a reset code (15 minutes, 5 tries, one use). Needs SMTP in `server/.env`. With no SMTP the emails are printed in the server console, and verification stays off unless `REQUIRE_EMAIL_VERIFICATION=true`.
- **Online fine payment** (student > My fines > *Pay online*): bKash, Nagad or card. It runs in **sandbox mode** (no real money): bKash/Nagad OTP is `123456`; card `4242 4242 4242 4242` works, `4000 0000 0000 0002` is declined. Receipts go by notification and email. The payment method is shown on paid fines and in the Fines report.
- **Background jobs** (start with the server): hold expiry every 5 minutes, due-soon/overdue reminders (notification + email) every hour. Settings: `ENABLE_JOBS`, `HOLD_JOB_MINUTES`, `REMINDER_JOB_MINUTES`.
- **New admin reports** with CSV export: Most borrowed books (top 20), Fines, Reservations.
- **CSV import**: books (librarian/admin, *Manage books > Import CSV*) and students (admin, *Manage users > Import students*). Use *Check file* first; nothing is saved until you press *Import*.
- **Reserve** button on book cards in Browse for students (books with no free copy).
- **Automated tests** against a real MongoDB: set `MONGO_URI_TEST` (database name must contain "test", it is erased), then `cd server && npm install && npm test`.

### New in version 1.2
- **Colours**: blue theme kept. Status badges are green (Available, Returned, Paid, Ready), amber (Issued, Waiting) and red (Overdue, Unpaid, Unavailable). The accent button (Export CSV, Confirm issue) is amber. `StatCard` tones are now named by colour: `brand`, `sky`, `indigo`, `green`, `amber`, `red`.
- **Admin sidebar** is grouped: Overview, Library work, Administration. Student and librarian menus are unchanged, except librarians get one new *Reports* link.
- **Search and pagination in MongoDB** for the transactions list (`/api/transactions`) and the fines list (`/api/fines`): `?q=&page=&limit=` (default 20, max 100). Responses include `total`, `page`, `pages`. The overdue list also returns `summary.totalFine`, and the fines list `totalUnpaid`, across all pages.
- **Reports for librarians**: Fines, Reservations and Most borrowed (table and CSV). All other reports stay admin-only. Librarians open them at `/librarian/reports`.
- **Date range on every report**: `?from=YYYY-MM-DD&to=YYYY-MM-DD` (both optional). Each report says which date it uses (issue date, return date, due date, reserved on, date added). The monthly report shows the months in the range (max 36, default last 12). The CSV honours the range.
- **Book cover upload** (Add/Edit book): JPG, PNG or WebP up to 1 MB, saved in `server/uploads/covers` (change with `UPLOAD_DIR`). The real file type is checked on the server from the file's first bytes. The cover URL box still works. Replaced or deleted covers are removed from disk. On hosts that wipe the app folder at every deploy, point `UPLOAD_DIR` to a persistent disk.

## 4. Folder structure
```
server/  config/db.js  models/  middleware/ (auth, error)  routes/  utils/  server.js  seed.js
client/  src/ api/  context/  components/  pages/{public,student,librarian,admin}  App.jsx
```

## 5. API summary
| Area | Endpoints | Access |
|---|---|---|
| Auth | POST `/api/auth/register`, `/login`; GET/PUT `/me` | public / logged in |
| Books | GET `/api/books`, `/:id` | public |
| | POST, PUT `/:id`, DELETE `/:id` | librarian, admin |
| Categories | GET | public; POST/PUT/DELETE: librarian, admin |
| Transactions | GET `/my` | student (own records only) |
| | GET `/`, POST `/issue`, POST `/:id/return` | librarian, admin |
| Users | GET (librarian sees students only) | librarian, admin |
| | POST, PUT, DELETE | admin |
| Settings | GET public; PUT | admin |
| Reports | GET `/stats` | librarian, admin |
| | GET `/:type`, `/:type/csv` (`?from=&to=`) | admin; librarian for `fines`, `reservations`, `popular` only |
| Notifications | GET `/my`, PUT `/read-all`, `/:id/read` | logged in |
| Auth (email codes) | POST `/api/auth/verify-email`, `/resend-verification`, `/forgot-password`, `/reset-password` | public |
| Payments | POST `/api/payments/initiate`, `/:id/confirm`; GET `/my`; DELETE `/:id` | student |
| | GET `/api/payments` | librarian, admin |
| Import | POST `/api/books/import` | librarian, admin |
| | POST `/api/users/import` | admin |
| Uploads | POST `/api/uploads/cover` (raw image body) | librarian, admin |

## 6. How the important rules work
- **Passwords** are hashed with bcrypt (`bcryptjs`). Login returns a **JWT**; the server checks it and the user's role on every protected route.
- **Issue**: checks student exists and is active, borrowing limit, no duplicate loan of the same title, no overdue books, and that a copy is available. The copy count is decremented with one atomic database update, so two librarians can't issue the last copy twice.
- **Return**: only works while the transaction is `issued` (blocks duplicate returns), stores the return date and final fine, and adds the copy back.
- **Overdue and fines** are calculated from real dates: `days late = ceil((now or return date - due date) / 1 day)`, `fine = days late x fine per day`. Admins change the rate in *System Settings*.
- **Deleting a book**: blocked if copies are issued; books with history are *archived* (hidden, history kept); books with no history are deleted.
- **Duplicate ISBNs** are blocked by a unique database index.
- **Students** only ever receive their own transactions (`/transactions/my` uses the logged-in user's id).

## 7. Test checklist (run through this before your demo)
1. Register a new student, log out, log in with the Student ID.
2. As a student: search "clean", filter by category, filter "Available", open a book.
3. Log in as admin: view dashboard and charts.
4. Add a book, edit it (change copies), try adding the same ISBN again (error expected).
5. Log in as librarian: issue a book to `221-35-1001`. Check copies went down by 1.
6. Return it from *Return Book*. Check copies went up by 1; try returning again (not possible, it is no longer listed).
7. Open *Overdue Books*: Student 2 and 3 appear with days and fines.
8. Admin > System Settings: change fine to 10, reopen overdue list: fines update.
9. Student 1: check Borrowed, History, Notifications (login as student1).
10. As a student, try opening `/librarian` or `/admin` in the address bar (redirected). As a librarian try `/admin/reports` (redirected); `/librarian/reports` shows only Fines, Reservations and Most borrowed.
11. Admin > Reports: export a CSV.

## 8. Suggested demo flow for your teacher (about 8 minutes)
1. **Landing + search** (public, no login): show the DIU-themed design and the catalogue filters.
2. **Student**: register or log in as Student 3, show dashboard, overdue banner, fines, notifications.
3. **Librarian**: issue a book to Student 1, show the eligibility check and copy count; return a book; show *Overdue Management*.
4. **Admin**: dashboard charts, add a user, change fine rule, export a CSV report.
5. **Security**: show that a student cannot open staff pages. Mention hashed passwords, JWT and role checks on the API.
6. **Database**: open MongoDB Compass and show the `users`, `books`, `borrowtransactions` collections changing live.

## 9. Completed features
All 24 pages listed in the brief, student/librarian/admin dashboards with Recharts charts, full book CRUD with search/filter/pagination, issue and return with automatic availability updates, borrowing limit, overdue tracking and configurable fines, notifications (issue, return, due soon, overdue), six reports with CSV export, role-based access on both frontend and backend, demo seed data.

## 10. Known limitations
- Book covers can be uploaded (stored on the server disk) or given as a URL. A cover uploaded but never saved with the book stays on disk as an unused file. Books without a cover get a generated one.
- Student registration is **standalone**: no DIU portal integration (email verification works once SMTP is set).
- Reminders go by in-app notification and email only (no SMS). The background jobs run inside the API process, so they need the server to be running.
- Admin cannot edit or delete individual transactions (history is kept for integrity).
- Online payment is a **sandbox simulation**. A live bKash/Nagad/card integration needs merchant credentials from the provider (see `server/utils/gateway.js`).
- Seed ISBNs/publication details are for demo; verify before treating as bibliographic data.
- The automated tests cover the main flows (auth codes, loans, fines, payments, reservations, jobs, reports, imports), not every endpoint. The manual checklist above is still useful before a demo.
