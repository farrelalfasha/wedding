# Wedding Invitation: Farrel & Davina

## Setup

### 1. Google Sheets (on a laptop, about 10 minutes)
1. Create a new Google Sheet named "Wedding RSVP". Keep it private.
2. Extensions > Apps Script. Delete the sample code, paste all of `apps-script/Code.gs`, Save.
3. Choose the function `setup`, click Run, and allow access. If Google says the app is unverified: Advanced > Go to project (it is your own script).
4. Deploy > New deployment > type Web app. Execute as: **Me**. Who has access: **Anyone**. Deploy.
5. Copy the URL ending in `/exec` into `apiUrl` in `config.js`.

### 2. Photos, video, music
Put these in `assets/` (names are case-sensitive):
cover.jpg, hero.jpg, hero-wide.jpg, video-poster.jpg, groom.jpg, bride.jpg, venue.jpg, rsvp.jpg, closing.jpg, gallery-1.jpg to gallery-6.jpg, prewedding.mp4, music.mp3.
Suggested: JPG about 1600 px wide and under 300 KB; video 720p H.264 under 20 MB; MP3 128 kbps.
Use music you are allowed to publish.

### 3. GitHub Pages
1. Create a **public** repository, e.g. `wedding`.
2. Upload the contents of this folder (index.html must be at the top level).
3. Settings > Pages > Deploy from a branch > `main` > `/ (root)` > Save.
4. The site appears at `https://YOUR-USERNAME.github.io/wedding/`.

Everything in the repository and site (photos, bank number) can be seen by anyone.

### 4. Test before sending
On an iPhone and an Android phone: send a test RSVP, choose a gift, tap the date, tap the address, play music.
Then delete the test rows in the RSVP and Gift Claims tabs.

Personal link per guest: add `?to=Ade%20Fitriyani` to the URL.

## Google Sheets structure
| Tab | Columns |
|---|---|
| RSVP | Timestamp, Full Name, Attendance, Message, Hide Wish, Request ID |
| Gifts | Gift ID, Product Name, Quantity, Image URL |
| Gift Claims | Timestamp, Gift ID, Guest Name, Request ID |

## Maintenance
- Names, date, venue, bank: edit `config.js`. Also update the title and preview text at the top of `index.html`.
- Gift name, quantity, photo: edit the Gifts tab. For a photo, upload to `assets/` and enter e.g. `assets/kettle.jpg`. Do not change a Gift ID after guests have chosen.
- Cancel a gift choice: delete its row in Gift Claims.
- Hide a wish: type anything in Hide Wish.
- Export: File > Download > Excel or CSV.
- After editing Code.gs: Deploy > Manage deployments > Edit > Version: New version. The URL stays the same.
- Wishes and gift stock refresh every 15 seconds.

## Guest pax limits and money gifts
- Guests tab: type Guest Name and Max Pax (1, 2 or 3), then menu Wedding > Create guest links. Send each guest their own Invitation Link.
- Anyone opening the plain website address can only choose 1 pax.
- RSVP tab now records Pax (0 = not attending). Money Gifts tab records confirmations (name or Anonymous, no amount).
- Front photo: replace assets/cover.jpg (opening screen) or assets/hero.jpg (first page after opening; assets/hero-wide.jpg on laptops).

## QR e-ticket and check-in
**For guests:** after sending an RSVP as "Attending", the guest sees an Entrance Ticket with a QR code. Guests who open their personal link see the ticket again at any time. Not Attending = no ticket.

**Before the event (once):**
1. Apps Script: paste the new Code.gs, run `setup`, then Deploy > Manage deployments > pencil > Version: New version.
2. In the Google Sheet (refresh the page): menu **Wedding > Set staff PIN** and choose a PIN of 6+ characters. Give it only to the check-in staff.
3. Menu **Wedding > Clear test data** removes all test submissions (RSVP, Gift Claims, Money Gifts). Guests and Gifts tabs are kept.

**On the day:** staff open `https://farrelalfasha.github.io/wedding/checkin.html` on their phones, enter the PIN, tap "Mulai kamera" and scan each QR.
- Green = welcome. Yellow = already checked in. Red = unknown ticket.
- Untick "Mode cepat" to choose how many people of a ticket come in (for example 2 of 3).
- No QR: search the guest name. Not on the list: use "Tamu dadakan".
- Live totals are in the Dashboard tab. Every scan is recorded in the RSVP tab (Checked-in Pax, Check-in Time).
- After 8 wrong PINs the page locks for 10 minutes. Menu **Wedding > Unlock check-in** opens it again.
- Backup: print the RSVP tab (Attending) before the event.

## Photos
- assets/cover.jpg: opening screen on phones (portrait). assets/cover-wide.jpg: same screen on laptops (landscape).
