# HairGlambyRuth website

A rebuild of hairglambyruth.com using [Next.js](https://nextjs.org), React and [Tailwind CSS](https://tailwindcss.com). Clients choose a style and an open time on the site, then pay their deposit through Stripe Checkout. Bookings live in the site's own MySQL database, and Ruth manages them at `/admin/schedule/`. Clients and Ruth log in to accounts stored in a MySQL database on the site's host.

## Run it

```bash
npm install
```

```bash
npm run dev
```

The site opens at http://localhost:3000. `npm run package` builds the production site and creates the zip file to upload. See [Going live](#going-live).

## How booking works

1. A client adds one or more styles to the cart from Build your look.
2. At `/cart/` they add any extras and products and choose one time for the whole visit. `/api/checkout/` checks that the time is still free and holds it for 31 minutes, then opens Stripe's payment page. The visit charges its deposit and products charge in full. Prices come from `salon/salon.json` and Ruth's changes in the admin, never the browser. Every calendar change locks one database row first, so two clients can't take the same time.
3. Stripe reports the payment to `/api/stripe/webhook/`, which confirms the booking and emails the client and Ruth. If they leave without paying, the time is released.
4. The client lands on `/cart/confirmed/`.

### Rescheduling and reminders

- Each confirmation email has a private link to `/booking/<id>/`, signed with `BETTER_AUTH_SECRET`, so clients can ask to move their booking without logging in. Signed-in clients get the same Ask to reschedule button on `/account/`.
- A client picks an open time and sends a request. Nothing moves, and no time is held, until Ruth approves it under Reschedule requests at `/admin/schedule/`. If someone else books that time first, approving tells the client to choose again. Requests are allowed up to a week before the appointment, and a booking can be moved once. The deposit moves with it. Cancelling still goes through Ruth. Change the rules with `RESCHEDULE_CUTOFF_HOURS`, `RESCHEDULE_CUTOFF_LABEL` and `MAX_RESCHEDULES` in `src/lib/schedule-time.ts`.
- `/api/reminders/` emails each client about a day before their appointment, and moves the waitlist on (offers that ran out go to the next person). A cPanel cron job calls it every hour with `CRON_SECRET`, as shown in `.env.example`.

Open times come from Ruth's weekly start times, minus bookings and blocked time. Each start time takes one client, however long the style takes. Clients need to book at least 24 hours ahead and at most 60 days ahead. Change these at the top of `src/lib/schedule-time.ts`.

### Test a payment locally

Copy `.env.example` to `.env.local` and add a restricted key from a [Stripe sandbox](https://docs.stripe.com/sandboxes.md). Then forward webhooks to the site, and put the `whsec_` secret it prints in `.env.local`:

```bash
stripe listen --forward-to localhost:3000/api/stripe/webhook/
```

Pay with [Stripe's test card](https://docs.stripe.com/testing.md) `4242 4242 4242 4242`.

### Coupons

- Ruth makes codes at `/admin/coupons/`: a percentage or dollar amount off, for everyone (a sale) or only the clients she ticks (a thank-you). Each can have start and end dates, a total number of uses, and a once-per-client limit.
- A code takes money off appointments and shop products. A dollar amount comes off the visit first. The 30% deposit is worked out from the new visit price, and checkout always checks the code again with the email being paid with.
- A code for everyone can be advertised in a colourful bar floating at the bottom of the screen (bottom-left on a computer). It appears after the first scroll, opens a sheet that applies the code, and stays off the cart, account, admin and legal pages. Linking to `/?offer=CODE`, for example from Instagram, applies it on arrival. A code is only counted as used once its order is paid.
- From a coupon, Ruth can email it to clients she ticks (Email clients). Each email has an unsubscribe link, as Canadian anti-spam law requires, and anyone who unsubscribes is greyed out. Emailed links like `/appointments/?code=LOYAL20` put the code in the cart.
- If a code would leave less than 50 cents to pay, Stripe's minimum, the client is asked to message Ruth instead.

### What Ruth can change herself

- **Styles and prices:** every price, in the admin under Services and prices. Any style or add-on can be hidden from the website (it can still be booked by Ruth herself), and Ruth can add her own styles to the More styles, Natural hair, Locs or Take-out and blow dry groups. Only changed prices are saved, in `price_override`, and the code's prices stay the starting point. Bookings already made keep their price.
- **Page text:** the home headline and intro, and the About intro and story, under Website. Her business details and booking rules are under Settings.
- **Photos:** uploads under Website go first in "A few looks". Her phone shrinks each photo to two sizes before uploading, so the server needs no image tools. Files go in `UPLOAD_DIR`, outside the site's own files, so a new version never wipes them.
- Every page reads these on each visit, so changes show at once. If the database is unreachable, pages show the text and prices written in the code.

## How accounts work

- **Clients** sign up at `/signup/`, confirm their email, and edit their details and hair notes at `/account/`. Signed-in clients have their details filled in on the deposit and scheduler forms.
- **Ruth** logs in on the same `/login/` page and is taken to `/admin/`, where she can search clients and keep private notes on them. Clients can never see those notes, and get a "page not found" if they try to open `/admin/`.
- Clients see their next visit, other upcoming visits, past visits and product orders on `/account/`, and can reschedule from there. Payments stay in Stripe.
- The admin layout checks the signed-in account, and server actions check admin access before changing data. The login code is [Better Auth](https://better-auth.com), set up in `src/lib/auth.ts`.

### Test accounts locally

Create a local MySQL or MariaDB database (XAMPP includes one) and import `db/schema.sql`, then `db/schedule.sql`, `db/shop.sql`, `db/client-tools.sql`, `db/coupons.sql`, `db/undo.sql`, `db/coupon-emails.sql`, `db/admin.sql`, `db/messages.sql`, `db/settings.sql`, `db/content.sql`, `db/styles.sql`, `db/client-account.sql`, `db/client-tags.sql`, `db/style-change.sql`, `db/team.sql`, `db/waitlist.sql`, `db/platform.sql` and `db/terms.sql`. Add `DATABASE_URL` and `BETTER_AUTH_SECRET` to `.env.local`, as described in `.env.example`. Leave `SMTP_HOST` empty, and the confirmation and password reset links are written to the server log instead of being emailed.

To make an account an admin, confirm its email, then run:

```bash
node --env-file=.env.local scripts/make-admin.mjs you@example.com
```

## Where to change things

| To change | Edit |
| --- | --- |
| Starting prices, styles, add-ons and shop products | `salon/salon.json` |
| Weekly start times and time off | `/admin/schedule/` on the site |
| Name, owner, city, hours, social links, reviews, deposit and accent colours | `salon/salon.json` |
| The logo, browser icons and share picture | the other files in `salon/` |
| Which photos are used, and their descriptions | `src/data/photos.ts` |
| The photo files | `src/assets/photos/` (the sizes the site serves are made in `public/photos/` when you run or build the site) |
| Colours and shared styles | `src/app/globals.css` |
| Fonts | `src/app/layout.tsx` |
| Page content | `src/app/<page>/page.tsx` (the home page is `src/app/page.tsx`) |
| The booking animation on the home page | `src/components/BookingDemo.tsx` (the Stageshow parts it uses are in `src/components/stageshow/kit/`) |

Deposits are 30% of all styles and extras in one visit, after any coupon discount. Pickup-only products are paid in full in the same checkout. The shop currently contains preview samples only; production hides them until real products are added in `salon/salon.json`.

## One codebase, many salons

Everything that makes this site Ruth's is in the `salon` folder: `salon.json`, the logo, the icons and the share picture. The code is the same for every salon. `src/data/salon.ts` explains each setting.

To set up another salon, give it its own copy of the site and its own database, then:

1. Copy the `salon` folder somewhere else and change its `salon.json` and pictures.
2. Build its upload with `npm run package -- path/to/that/folder`.

- To keep a salon's folder outside the site's files, set `SALON_DIR` to its full path on the host.
- Restart the app after changing `salon.json`. If the file is missing or broken, the site stops with an error instead of showing the wrong salon.
- **Never put a password or key in `salon.json`.** Visitors' browsers get a copy.
- A list left empty, such as `cornrows`, isn't shown on the site.
- Give every style its own `id`, below 900000000, and never reuse one, because bookings point to them.

Not in the salon folder yet: the built-in photos and their captions, and the wording inside the home page's animations. Prices are always in Canadian dollars.

## The super admin connection

Your super admin is a separate project. It calls this site at `/api/platform/`; this site never calls it. Whatever it sets is saved in this site's own database, so the site carries on as it was if the super admin is down.

Set up, once per salon:

1. Import `db/platform.sql`.
2. Set `PLATFORM_KEY` on the host to a new random value of at least 32 characters (`openssl rand -hex 32`), and give the same value to the super admin. Every salon gets its own. Without it, the address answers "not found".

Every request sends `Authorization: Bearer <PLATFORM_KEY>`. Send it from the super admin's server, never from a browser page.

- `GET /api/platform/` returns the salon's name, site version, settings, which parts are set up, totals for this month, last month and all time, and money and appointments for each of the last 12 months. It never returns a client's name, email, phone or booking.
- `PATCH /api/platform/` takes any of `status` (`active` or `suspended`), `note` (up to 500 characters, shown only in the salon's admin) and `features`, for example `{"features": {"shop": false}}`. The answer includes `previous`, the settings from before, for an Undo button.

Changes reach every page within about 5 seconds.

**Paused** (`suspended`): the public pages show "Online booking is paused", and nobody new can pay, book online or join the waitlist. Existing bookings, client logins, the contact form, reminders, payments already under way and the admin keep working.

**Features**: `shop`, `coupons`, `waitlist`, `reports` and `team`. Turning one off hides it and blocks it on the server. Nothing is deleted, so turning it on brings everything back. With `team` off, team members can't open the admin.

The rules are in `src/lib/platform.ts` and `src/lib/features.ts`, and the pages that stay open while paused are listed in `src/proxy.ts`. The paused page itself is `src/lib/paused-page.ts`.

## Before launch

> **Import every file in `db/` before uploading a new version.** Logins check the database on start-up, and refuse to work if a table they expect is missing. `db/settings.sql` is the one that adds two-step login.

**Must do**

1. **Check the contact form.** It emails messages to `DEPOSIT_EMAIL_TO` through Resend, using the same settings as booking emails. Send a test message once those are set.
2. **Confirm the photos can be used.** Check that the studio portraits (`duo`, `twistUpdo`, `man`, `boxBraids`, `fullLength`) show Ruth's work and are licensed for this use. Replace any that aren't.
3. **Set up Stripe.** Do these in Ruth's own Stripe account, so payouts go to the business:
   - Create a restricted live key with write access to Checkout Sessions (needed to create and expire them), and store it as `STRIPE_API_KEY` in the host's encrypted environment variables.
   - Add a webhook endpoint at exactly `https://www.hairglambyruth.com/api/stripe/webhook/`, including the final slash, because Stripe doesn't follow redirects. Choose `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed` and `checkout.session.expired`, then store its signing secret as `STRIPE_WEBHOOK_SECRET`.
   - Turn off payment methods that take days to clear, such as pre-authorized debit, because they hold a time for up to a week before you know they've paid.
4. **Set up booking emails.** Create a [Resend](https://resend.com) account and verify `hairglambyruth.com` by adding its DNS records. Then set `RESEND_API_KEY`, `DEPOSIT_EMAIL_FROM` and `DEPOSIT_EMAIL_TO` on the host. Clients get no confirmation and Ruth gets no notice until this is done.
5. **Move off Acuity.** Copy any upcoming Acuity appointments into `/admin/schedule/` as blocked time so nothing gets double-booked, and honour deposits already paid there. Then point Instagram, TikTok and saved links to the website, and close the Acuity account once its last appointment is done.
6. **Set Ruth's schedule.** At `/admin/schedule/`, set her start times for each day and block any time off.
7. **Set up accounts.**
   - Create a MySQL database in cPanel, import `db/schema.sql`, `db/schedule.sql`, `db/shop.sql`, `db/client-tools.sql`, `db/coupons.sql`, `db/undo.sql`, `db/coupon-emails.sql`, `db/admin.sql`, `db/messages.sql`, `db/settings.sql`, `db/content.sql`, `db/styles.sql`, `db/client-account.sql`, `db/client-tags.sql`, `db/style-change.sql`, `db/team.sql`, `db/waitlist.sql`, `db/platform.sql` and `db/terms.sql` in that order with phpMyAdmin, and set `DATABASE_URL` on the host.
   - Set `BETTER_AUTH_SECRET` to a long random value. Changing it later logs everyone out.
   - Create a mailbox and set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` and `SMTP_FROM`. New sign-ups are refused until `SMTP_HOST` is set. Send yourself a password reset to prove the mailbox works, because a wrong password only shows up in the server log.
8. **Make Ruth an admin.** Ruth signs up and confirms her email. Then run `scripts/make-admin.mjs`, or run this in phpMyAdmin with her email:
   ```sql
   UPDATE `user` SET `role` = 'admin' WHERE `email` = 'ruth@example.com' AND `emailVerified` = 1;
   ```
9. **Check the legal pages.** Drafts are at `/terms/`, `/privacy/`, `/cookies/` and `/refunds/`. Ruth should confirm them, ideally with a lawyer, and add her cancellation and no-show rules. The site stores clients' names, contact details and hair notes, so it should say so, and Ruth needs a way to handle a request to delete someone's details. Deleting a row from the `user` table in phpMyAdmin also removes that client's login and notes.
10. **Turn on reminders.** Set `CRON_SECRET` on the host, then in cPanel under Cron Jobs add an hourly job: `curl -s -H "Authorization: Bearer YOUR_CRON_SECRET" https://www.hairglambyruth.com/api/reminders/`.
11. **Back up the database.** Client accounts live only there, so make sure the host's backups include it.

**Ruth to confirm**

11. **Start times and hours.** The calendar starts with 9am and 3pm, Monday to Saturday, and the site says Monday to Saturday, 9am to 6pm. The 9am start is confirmed. Ruth can change start times at `/admin/schedule/`, and the hours shown on the site in her Settings.
12. **One client per start time.** A short style takes a whole slot. Ruth should add more start times if she wants to fit more clients in.
13. **Which extras suit which styles.** Set by `level` in `addOns` in `salon/salon.json`.
14. **Whether prices include hair.** The site doesn't say, and clients will want to know.
15. **Where appointments happen.** The site gives only the city, with no address.
16. **Length names.** The site uses 12″ shoulder, 18″ bra and 30″ butt length. Check these are right.
17. **GST.** The deposit doesn't add any tax. Check with an accountant whether the business must charge it.

**Worth adding**

- Ruth's story on the About page (marked with a comment in `src/app/about/page.tsx`).
- Real client reviews in `salon/salon.json`. They appear on the home page once added.
- A phone number or email address, if Ruth wants them public.

## Going live

The site runs on Namecheap shared hosting through cPanel's **Setup Node.js App**. It's built on your own computer and uploaded ready to run, because shared hosting doesn't have the memory to build it. Photos are resized before upload for the same reason. This setup has been tested on Windows from an empty folder, but not yet on Namecheap's servers.

### Build the upload

```bash
npm run package
```

This creates `deploy/hairglam-site.zip`. It stops with an error if the package contains a secrets file or anything compiled only for Windows. Your `.env.local` is never included.


### Set up the app in cPanel

1. **Create the database.** Follow "Set up accounts" under [Before launch](#before-launch).
2. **Upload the site.** In File Manager, create a folder outside `public_html`, such as `hairglam`. Upload the zip and extract it there. Turn on "Show Hidden Files" and confirm that `.next` is there beside `server.js`.
3. **Create the app.** In **Setup Node.js App**, choose **Create Application**:
   - **Node.js version:** 22 or 24. Next.js needs at least 20.9.
   - **Application mode:** Production
   - **Application root:** `hairglam`
   - **Application URL:** the domain, with no folder after it. The site only works at the root of the domain.
   - **Application startup file:** `server.js`
4. **Add the settings.** Add these as environment variables on the same page. They hold secrets, so never put them in a file in the folder:
   - `DATABASE_URL`, `BETTER_AUTH_SECRET`
   - `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`
   - `STRIPE_API_KEY`, `STRIPE_WEBHOOK_SECRET`
   - `RESEND_API_KEY`, `DEPOSIT_EMAIL_FROM`, `DEPOSIT_EMAIL_TO`
   - Leave `SITE_URL` unset, so links use the live address.
5. **Start it.** Save, then start the app. **Don't press Run NPM Install**, because everything the site needs is already in the zip.
6. **Check it.** Open the site, make an account, confirm it from the email, then log in.

The first visit after a quiet spell can take several seconds, because the host starts the app on demand.

### Update the site later

Run `npm run package` again and upload the new zip. Delete the old `.next` folder before extracting, so old files don't linger, then restart the app. Your settings stay in cPanel.

### If it doesn't start

- **"Out of memory" or 503 errors:** Namecheap's page lists about 1 GB of memory for shared plans. The site used about 180 MB in testing, but some shared servers restrict how Node.js can use memory. Ask Namecheap support, and if they can't lift it, a Namecheap VPS would run the same zip.
- **A 404 on every page:** check that the Application URL has no folder after the domain.
- **Other errors:** check the `stderr.log` file in the app's folder.

Page addresses match the old site (`/about`, `/services`, `/contact`, `/appointments`), so existing links keep working.

## Client account features

Import `db/client-account.sql` after `db/messages.sql` when updating an existing database. It stores which replies clients have read. Clients can see payment records and print receipts, apply eligible offers, send messages to Ruth’s existing inbox, read her replies, repeat available styles, and change password or two-step login. Ruth sets the private appointment address in Settings; it appears only on confirmed bookings. Rebooking uses current prices and requires a new time and deposit.

### Changing the style on a booking

Import `db/style-change.sql` after `db/client-account.sql`. Clients can change the style and extras on an upcoming booking from its page (Change style). The new total uses Ruth's current prices, keeps any coupon the booking was paid with, and counts everything already paid, so the balance goes up or down by itself. If they've paid more than the new style costs, nothing more is due; deposits aren't refunded. Ruth and the client are both emailed, and the client can undo it for an hour.

Clients can pay what's left online from the booking page (Pay now), or at the appointment as before. Online payments go through the same Stripe webhook, are kept separate from what Ruth records at the appointment, and show in Payments, Reports and the client's receipts.

A booking can't be changed once its time has passed, once Ruth marks it completed or a no-show, or if it was cancelled.

### Ruth's team

Import `db/team.sql` after `db/style-change.sql`. Ruth adds team members on Admin > Team with a name and email. New people get an email with a link to choose their own password; someone who already has a client account keeps theirs. Team members are accounts with role `staff` (Ruth's is `admin`).

The team can use Today, Appointments, Clients and Messages: book, move and cancel, approve reschedules, mark visits, record payments, reply and add notes. Ruth alone sees money totals and Reports, and changes prices, coupons, hours and time off, settings, the website and the team. Every admin page and action is Ruth-only unless it says otherwise (`requireTeam` in `src/lib/session.ts`). Removing someone signs them out at once, and both adding and removing can be undone for an hour. Booking pages show who recorded a payment or made a booking.

### Waitlist

Import `db/waitlist.sql`. Until it's imported, booking works as before and the waitlist simply stays empty.

In the cart's calendar, a working day that bookings have filled is marked Full and can still be tapped. The client picks any time, morning, afternoon or evening and taps Join the waitlist, using the details already in the cart. Days Ruth blocked off as time off can't be joined. They get an email with a link to leave, signed-in clients see it on their account Home, and joining can be undone straight away.

When a time opens on that day (a cancellation, a move, Ruth freeing up time, an unpaid checkout running out), the first person waiting whose part of the day fits is offered it automatically. The time is held for them for 2 hours and they get an email with a link that puts their styles and that time in the cart. If they don't book in time, the hourly reminders job hands it to the next person, and that time isn't offered to them again. Anyone who books that day is taken off the list.

Ruth and her team see everyone on Admin > Waitlist, grouped by day, and can offer a time, withdraw an offer or remove someone, each with Undo. Ruth can turn automatic offers off there, so open times wait for her instead; Today then shows how many people can be offered a time. Waitlist emails need the same Resend settings as booking emails.

### Clients

Import `db/client-tags.sql` for the VIP tag. Until it's imported, the Clients page works and nobody shows as VIP.

Admin > Clients lists everyone Ruth has dealt with (accounts, bookings and shop orders), with search, and All / Active / Upcoming / VIP / Inactive filters. Active means booked ahead, or a visit in the last 90 days. Choosing a client shows them beside the list on a computer, or on their own screen on a phone, with Overview, Bookings, Payments (Ruth only) and Notes. Ruth and her team can tag a client VIP with a switch, with Undo.
