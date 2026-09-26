# Pharmatech POS — User Manual

*A plain-language guide for pharmacy owners, admins and cashiers.*

Welcome to Pharmatech POS. This manual explains every screen in the app the way it actually behaves today — what works, what to expect, and (honestly) what's still marked "Coming Soon." It's written for someone who is comfortable using a smartphone but hasn't used pharmacy management software before.

---

## Table of Contents

1. [Getting Started & Login](#1-getting-started--login)
2. [Dashboard](#2-dashboard)
3. [Medicines / Products](#3-medicines--products)
4. [Categories, Brands & Manufacturers](#4-categories-brands--manufacturers)
5. [Inventory & Stock](#5-inventory--stock)
6. [Batches, Expiry & FEFO](#6-batches-expiry--fefo)
7. [Barcode Scanning](#7-barcode-scanning)
8. [POS / Making a Sale](#8-pos--making-a-sale)
9. [Purchases](#9-purchases)
10. [Suppliers](#10-suppliers)
11. [Customers](#11-customers)
12. [Prescriptions](#12-prescriptions)
13. [Returns & Refunds](#13-returns--refunds)
14. [Payments](#14-payments)
15. [Reports](#15-reports)
16. [Notifications](#16-notifications)
17. [Settings](#17-settings)
18. [Security, Two-Factor Login & App Lock](#18-security-two-factor-login--app-lock)
19. [Common Errors & Troubleshooting](#19-common-errors--troubleshooting)
20. [Logout, Sessions & Security Best Practices](#20-logout-sessions--security-best-practices)

---

## 1. Getting Started & Login

### Why this matters

A pharmacy handles money, medicines and (often) sensitive prescription details. Before anyone touches the till, the app needs to know who they are — that's the whole point of the sign-in screens.

### Creating an account (Sign Up)

Anyone who signs up through the app's own **Sign Up** screen is created as a **Cashier**, never an Admin. This is deliberate: it stops a stranger who downloads the app from granting themselves full control of your pharmacy just by registering.

To register:

1. Open the app and tap **Sign Up** from the welcome screen.
2. Fill in **Full Name**, **Email**, **Phone Number**, **Password** (minimum 6 characters) and **Confirm Password**.
3. Tick the box agreeing to the Terms & Privacy Policy.
4. Tap **Sign Up**.

You're signed in immediately as a Cashier. If you're supposed to be the pharmacy's owner or manager, an existing Admin now needs to promote you — see [Section 17](#user-management-admin-only) ("User Management").

### First-time setup expectations

There is no separate "setup wizard." The very first person to use the app will sign up (becoming a Cashier by default) and then needs another Admin to promote their account, or — if this is truly the first account ever created for the pharmacy — your system administrator sets an Admin account up directly on the backend. Once at least one Admin exists, that Admin can promote any other registered user from **Settings → User Management**.

### Signing In

1. Enter your **Email or Phone** and **Password**.
2. Tap **Sign In**.
3. If your account has Two-Factor Authentication (2FA) turned on (see [Section 18](#18-security-two-factor-login--app-lock)), you'll be asked for a 6-digit code from your authenticator app before you're let in.

### Forgot Password (Email OTP)

If you can't remember your password:

1. On the Sign In screen, tap **Forgot Password?**
2. Enter your account email and tap **Send Verification Code**. A 6-digit one-time code (OTP) is emailed to you.
3. Enter the 6-digit code and tap **Verify Code**.
   - Didn't get it? Tap **Resend** — a 30-second cooldown prevents spamming yourself with codes.
4. Once the code is verified, you'll be asked to set a new password.
5. You're returned to the Sign In screen to log in with your new password.

The code expires after a short window and only allows a limited number of wrong tries before it's rejected — request a fresh one if that happens.

---

## 2. Dashboard

### Why this matters

The Dashboard is the first screen you see after signing in. It's designed to answer, at a glance, "how is the pharmacy doing right now" (for an Admin) or "how is my shift going" (for a Cashier) — without digging through menus.

### What an Admin sees

- **Today's Sales** — total revenue and number of invoices completed today.
- **Low Stock** — count of medicines at or below their minimum stock level. Tap the card to jump straight to the Low Stock screen.
- **Expiring Soon** — batches expiring within 30 days. Tap to go to Expiry Management.
- **Transactions** — number of completed sales today.
- **Sales Trend** chart — a 7-day line chart of daily revenue, so you can spot a slow day or a spike at a glance.
- **Alerts** — a short combined list of the most urgent low-stock items and expiring batches, so you don't have to visit two different screens to see what needs attention.
- **Quick Actions** — one-tap shortcuts to New Sale, New Purchase, Add Medicine and Reports.
- **Recent Sales** — the last few invoices, tap any to open its full detail.

### What a Cashier sees

Cashiers get a shift-focused view instead of the whole pharmacy's numbers:

- **My Sales Today** — your own total revenue and invoice count.
- **Items Sold** — units you've sold in your shift.
- **Cash Collected** — total cash payments you've taken (a running "cash in drawer" figure).
- **Digital Payments** — total of card/bank/wallet payments you've taken.
- **Shift Summary** — a simple breakdown of cash vs digital collected, and invoice count.
- **Quick Actions** — shortcuts to Find Medicine, Customers and Prescriptions (New Sale is always available too).

If the dashboard can't load (for example, the app can't reach the backend server), you'll see a "Couldn't load dashboard" message with a **Retry** button instead of blank or broken numbers.

---

## 3. Medicines / Products

### Why this matters

Every medicine in your pharmacy needs a single, correct record — its name, generic composition, strength, pricing and whether it legally requires a prescription. Get this right once, and it flows correctly into POS, inventory, purchasing and reports.

### Viewing the medicine list

Open **Medicines** from the menu. You'll see every active medicine with:

- Name, generic name, strength and dosage form (e.g. Tablet, Syrup)
- An **Rx** tag if the item requires a prescription
- Current sale price
- A stock indicator: green with the quantity if healthy, amber "low" if near the minimum, red "Out" if at zero

Use the search box to find a medicine by name or generic name, or tap a category chip to filter.

### Adding a new medicine (Admin only)

1. From the Medicines list, tap the **+ Add** button (bottom right).
2. Enter the **Medicine Name** and **Generic Name** (both required).
3. Optionally enter **Strength** (e.g. "500mg") and pick a **Dosage Form** (Tablet, Capsule, Syrup, Injection, Cream, Drops, Ointment, Inhaler).
4. Choose a **Category** (required), and optionally a **Brand** and **Manufacturer**.
5. Enter or generate a **Barcode**:
   - Type a barcode manually, or
   - Tap **Scan** to use the camera scanner, or
   - Tap **Generate** to have the app create one automatically.
6. Enter **Purchase Price** and **Sale Price** (both required — sale price must be greater than zero).
7. Optionally set a **Tax Rate (%)**.
8. Set the **Minimum Stock Level** — the quantity at which the app should start warning you it's running low (defaults to 10).
9. If this medicine legally requires a doctor's prescription, tick **Prescription required (Rx)**. This single checkbox is what makes the POS screen demand a verified prescription before this item can be sold — see [Section 8](#8-pos--making-a-sale).
10. Tap **Save Changes** / **Add Medicine**.

### Editing or retiring a medicine

Open a medicine from the list to see its detail page: pricing, current stock level, catalog info, and every batch recorded against it. An Admin can:

- Tap the pencil icon in the header to **edit** the medicine.
- Tap **Print Barcode Labels** — this currently opens a "Coming Soon" screen (label printing isn't wired up yet in this build).
- Tap **Deactivate Medicine** to retire it. A deactivated medicine is hidden from the active catalog and can no longer be sold, but its batches and sales history are kept for your records, and the deactivation is written to the Audit Log.

---

## 4. Categories, Brands & Manufacturers

### Why this matters

Grouping medicines by category (e.g. Analgesics, Antibiotics), brand and manufacturer makes the catalog searchable and lets your inventory value and sales reports break down by category instead of being one giant undifferentiated list.

### Managing them

Categories, Brands and Manufacturers are all managed from one shared screen with three tabs. Each tab shows a list of entries with how many medicines use each one, and an Admin can add a new entry or tap an existing one to edit its name and description.

To add or edit any of them:

1. Switch between the **Categories**, **Brands** and **Manufacturers** tabs at the top.
2. Tap **+ Add** (Admin only) to create a new one, or tap an existing row to edit it.
3. Enter a **Name** (required) and an optional **Description**.
4. Tap **Save**.

When adding or editing a medicine, you pick from the categories/brands/manufacturers that already exist in this screen — so it's worth setting these up before you start bulk-adding medicines.

**Getting there:** open the menu (top-left) and choose **Categories & Brands** under the *Catalog* section, right below *Medicines*. This item is visible to Admin accounts only, matching who's allowed to add or edit entries here.

---

## 5. Inventory & Stock

### Why this matters

Inventory is the bridge between "what's in the system" and "what's actually on your shelves." This screen gives an Admin a single health check of the whole pharmacy's stock position.

### What you'll see

Open **Inventory** from the menu:

- **Total SKUs** — number of distinct medicines in your catalog.
- **Units in Stock** — total individual units across every batch.
- **Stock Value** — the value of everything on your shelves, priced at purchase cost.
- **Stock Value by Category** — a donut chart breaking that value down by medicine category, so you can see where your money is tied up.
- **Inventory Tools** — quick links to:
  - **Batches** — every stock batch ever received (see [Section 6](#6-batches-expiry--fefo))
  - **Transactions** — a full stock movement history
  - **Expiry Management** — expired and soon-to-expire stock
  - **Low Stock** — items at or below their minimum level
  - **Barcodes** — currently a "Coming Soon" placeholder (see [Section 7](#7-barcode-scanning))

### Stock Transactions

The **Transactions** screen is a chronological ledger of every stock movement — purchases coming in, sales going out, manual adjustments, sale returns, purchase returns, and disposals. Each entry shows the medicine, batch, quantity change (green for stock in, red for stock out), the date/time, and who performed it. Use the search box or the filter chips (Purchases / Sales / Adjustments / Disposals) to narrow it down. This is your audit trail for "why did the stock count change" questions.

---

## 6. Batches, Expiry & FEFO

### Why this matters (plain-language explanation)

Medicines don't come in one undifferentiated pile — they arrive in **batches**, each with its own batch number, expiry date, and cost. Different batches of the exact same medicine can have different expiry dates because they were bought at different times.

**FEFO** stands for **First-Expiry-First-Out**. It means: when you're selling a medicine and more than one batch is available, sell from the batch that expires *soonest* first. This matters enormously for a pharmacy — selling the freshest stock first while an older, soon-to-expire batch sits untouched is exactly how pharmacies end up throwing away expired medicine they paid for.

### How the app enforces FEFO

You don't need to remember to check expiry dates manually — the app does the heavy lifting:

- At checkout, when you add a medicine to the cart, the batch picker automatically lists only batches that are **not expired** and **have stock**, sorted with the **soonest-to-expire batch first** — and that batch is pre-selected for you.
- **Expired batches are hard-blocked from being sold**, both in what the app shows you and, more importantly, on the server: even if a batch were somehow selected, the sale is rejected if the batch's expiry date has passed.
- This FEFO behaviour can be turned on or off pharmacy-wide by an Admin in **Settings → Inventory Rules** ("Enforce FEFO at POS").

### The Batches screen

Open **Batches** (from Inventory, Admin-visible) to see every batch across every medicine: batch number, expiry date, quantity, and a status pill (Fresh / expiring soon / Expired). Search by medicine name or batch number, or filter by **Expiring 30d**, **Expired**, or **Low Qty**.

Tap any batch to open its detail page, where an Admin can:

- **Adjust Stock** — add or remove units from this specific batch, with a required reason (e.g. "Stock count correction"). Every adjustment is logged.
- **Dispose Expired Stock** — permanently remove units from a batch that's expired or expiring within 30 days, with a required disposal reason. This is logged as a disposal transaction so you have a clean record for regulatory or accounting purposes.
- View the batch's full transaction history — every purchase, sale, adjustment and disposal that ever touched it.

### Expiry Management

Open **Expiry Management** to see three tabs: **Expired**, **Expiring 30d**, and **Expiring 90d**. Each tab shows the batches in that window, the units at risk, and their total stock value — so an Admin can quickly see how much money is tied up in stock that's about to become worthless. A footer note reminds you: expired batches are automatically blocked at POS, so the main job here is deciding what to dispose of or discount before it expires.

### Low Stock

Open **Low Stock** to see every medicine currently at or below its minimum stock level, with a suggested reorder quantity for each. A **Create Reorder Purchase** button at the top pre-fills a new purchase order with all these items and a sensible quantity to bring stock back up — see [Section 9](#9-purchases).

---

## 7. Barcode Scanning

### Why this matters

Typing a medicine's name at the till for every single sale is slow. Scanning a barcode is instant and avoids picking the wrong item by mistake.

### What actually works

The **camera-based barcode scanner** used during checkout (and when adding a barcode to a medicine's record) is real and fully working. It uses your phone's camera to read EAN-13, EAN-8, UPC-A, UPC-E, Code-128, Code-39 and QR codes.

To use it:

1. Wherever you see a scan icon (POS search bar, or the Barcode field on the Add/Edit Medicine screen), tap it.
2. Grant camera permission if asked.
3. Line the barcode up inside the frame on screen — it scans automatically the instant it's recognized.
4. If the camera can't read a code (damaged label, no camera on the device, permission denied), **you can always type the barcode manually** in the box below the viewfinder instead and tap the arrow to submit it. Manual entry is not a fallback bolted on as an afterthought — it's always available, every time.

### What's "Coming Soon"

Three related screens exist in the app but are intentionally placeholders in this build — opening them shows a clear "Coming Soon" message rather than pretending to work:

- **Barcode Management** — assigning/looking up barcodes outside of the medicine form
- **Print Barcode Labels** — printing physical barcode labels
- **Barcode History** — a log of past label print jobs

Don't confuse these with the checkout scanner above — that one works today. Until label printing arrives, use the barcode value shown on the medicine's detail page with your own printing solution if you need physical labels.

---

## 8. POS / Making a Sale

### Why this matters

This is the screen your cashiers will use dozens of times a day. Getting a sale right — the correct batch, the correct price, a prescription attached where the law requires it, and the payment reconciled — is the core job of the app.

### Step-by-step: ringing up a sale

1. Open **POS** (Point of Sale) from the menu or the Dashboard's **New Sale** quick action.
2. **Find the product** — either:
   - Type into the search bar (matches medicine name, generic name, or barcode), or
   - Tap the scan icon and use the camera scanner (see [Section 7](#7-barcode-scanning)), or
   - Tap a category chip to browse.
3. Tap the product card. If it doesn't require a prescription, you'll go straight to picking a batch. If it **does** require a prescription and none is attached to this sale yet, the app tells you and opens the prescription picker first.
4. **Select a batch** — the app shows only sellable batches (in stock, not expired), listed soonest-to-expire first, with that batch pre-selected for you (this is FEFO in action — see [Section 6](#6-batches-expiry--fefo)). Adjust the quantity with the +/- stepper, then tap **Add to Cart**.
5. Repeat for every item the customer is buying. Adding the same batch again just increases its quantity in the cart.
6. Tap **View Cart** (the bar at the bottom of the screen) to review everything.

### In the cart

- **Select customer (optional)** — search for an existing customer or add a new one on the spot (name + phone required). Attaching a customer links this sale to their purchase history.
- **Prescription** — if attached, it's shown here with a way to remove it.
- Adjust quantities or remove lines with the +/- steppers and trash icon.
- **Discount** — enter a flat discount amount for the whole cart. The app splits this proportionally across each line item behind the scenes so your records stay accurate.
- The totals panel shows **Subtotal**, **Discount**, **Tax**, and the **Total** due.
- Tap **Proceed to Payment** when ready.

### Attaching a prescription

If any item in the cart requires a prescription (its "Rx" flag is on), the sale cannot be completed without one. When prompted:

- Pick an existing **pending** or **verified** prescription from the list (search by patient name or doctor), or
- Tap **Skip — no prescription** if you decide not to attach one right now (you'll be reminded again if you try to add the Rx item to the cart).

Important: **only a prescription that an Admin has verified can actually be used to complete the sale.** Attaching a prescription that's still pending review, or one that was rejected, is not enough — the app (and the server behind it) will block the sale until the prescription's status is "Verified." See [Section 12](#12-prescriptions) for how verification works.

### Completing payment

On the Payment screen, choose a method:

- **Cash** — enter the amount received. Quick-tap buttons for exact amount or common note values (500/1000/2000/5000) speed this up. The **Change Due** is calculated and shown live.
- **Card** — enter the last 4 digits of the card as a reference (there's no real card terminal integration in this build; it's recorded manually).
- **Bank** — enter the bank name and a transaction reference.
- **Wallet** — enter the mobile wallet provider and number.
- **Mixed / Split Payment** — split the total across more than one method (e.g. part cash, part card). Add as many payment rows as you need; the screen shows the **Remaining** balance so you know when you've covered the full total.

Tap **Complete Sale**. The app validates that enough has been paid before it lets the sale through — for cash, the amount received must cover the total; for mixed payments, the rows must add up to the full total.

### After the sale

You land on a **Sale Completed** confirmation showing the invoice number, total charged, payment breakdown, and any change returned. From here you can:

- **View Receipt** — a full itemized invoice with your pharmacy's details, a scannable barcode of the invoice number, and (as demo-only actions in this build) Print / Share / Email buttons that show a "not available in this build" message rather than actually printing or sending anything.
- **Start New Sale** — clears the screen and takes you back to POS for the next customer.

**A word on not tapping twice:** once you tap Complete Sale, the button shows "Processing…" and further taps are ignored until the server responds — this prevents accidentally creating two identical sales (and double-deducting stock) if you tap impatiently or the network is slow.

---

## 9. Purchases

### Why this matters

A purchase order records what you're buying from a supplier and, critically, is how new stock batches actually get created in the system. Without recording a purchase, there's no batch for the POS screen to sell from.

### Creating a purchase order (Admin only)

1. Open **Purchases** from the menu, then tap **New PO**.
2. Select a **Supplier** (required).
3. Optionally enter the **Supplier Invoice No.** for your own cross-referencing.
4. Tap **Add Item** for each product you're purchasing:
   - Select the **Medicine**
   - Enter **Quantity** and **Unit Cost**
   - Enter a **Batch Number** (a suggested one is pre-filled, but you should use the batch number printed on the supplier's actual delivery). The same medicine can be added more than once when the delivery contains multiple distinct batches.
   - Enter the **Expiry Date** in `YYYY-MM-DD` format — this is what makes FEFO work correctly later, so get it right
5. Review the **Subtotal**, optional **Discount**, and **Total**. Purchase cost does not add the medicine's POS sales-tax rate. The overall purchase discount is allocated across the order lines before the PO is sent so the displayed total and the backend's persisted supplier balance stay aligned.
6. Choose how to save it:
   - **Save & Receive Stock** — the batches are created immediately and the stock is added to your shelves right away. Use this when the delivery has physically arrived and you're checking it in.
   - **Save as Draft** — records the order without touching stock yet. Use this when you've placed an order with a supplier but the delivery hasn't arrived. You (or another Admin) can receive it later from the purchase's detail page.

### Reordering from Low Stock

If you came here from the **Low Stock** screen's "Create Reorder Purchase" button, the item list is pre-filled with everything below its minimum level, at a quantity calculated to bring you back to a healthy buffer — just pick a supplier, adjust as needed, and save.

### Receiving a draft purchase later

Open a **draft** purchase order from the Purchases list and tap **Receive Stock**. This is the moment the batches are actually created in the system and stock becomes available at POS — a draft purchase, by itself, does not add anything to your sellable stock.

### Cancelling an order

A **draft** purchase order can be cancelled (Admin only) if it's no longer needed. Once a purchase has been received, it can no longer be cancelled — you'd use a **Purchase Return** instead (see [Section 13](#13-returns--refunds)).

---

## 10. Suppliers

### Why this matters

Knowing exactly how much you owe each supplier — and being able to record payments against that balance — keeps your pharmacy's cash flow and supplier relationships healthy.

### Supplier list

Open **Suppliers** to see every supplier, sorted with the highest outstanding balance first, along with each one's number of purchase orders and a "Due" or "Clear" status.

### Supplier profile

Tap a supplier to see:

- **Overview** — contact details and a business summary: total orders, total purchased (from received purchases only), and the current outstanding (payable) balance.
- **Purchases** tab — every purchase order placed with this supplier.
- **Payments** tab — every payment you've recorded against this supplier.
- **Returns** tab — purchase returns sent back to this supplier.

### Recording a payment (Admin only)

1. From the supplier's profile, tap **Record Payment** (shown whenever there's an outstanding balance).
2. Enter the **Amount** — it cannot exceed the current outstanding balance.
3. Pick a **Payment Method** (Cash / Bank / Wallet).
4. Optionally add a **Reference** (cheque/IBFT/TT number) and a **Note**.
5. Tap **Save Payment**. The outstanding balance updates immediately.

### Adding or editing a supplier (Admin only)

From the Suppliers list, tap **+ Add** or open an existing supplier and tap the pencil icon. Fill in **Supplier Name**, **Contact Person** and **Phone** (all required), plus optional **Email** and **Address**.

---

## 11. Customers

### Why this matters

Recognizing repeat customers lets you look up their purchase history quickly, attach prescriptions to a known person instead of a "Walk-in," and (if you use loyalty tracking) see their accumulated points.

### Customer list and profile

Open **Customers** to search by name or phone, or add a new one with the **+ Add** button (name and phone required; email and address optional).

Tap a customer to see their profile:

- **Overview** — total purchases, total amount spent, and loyalty points.
- **Purchases** tab — every sale linked to this customer; tap one to open its full invoice.
- **Prescriptions** tab — every prescription recorded for this customer.

Tap **Edit** in the header to update a customer's details.

### How loyalty points work

Every sale that's linked to a registered customer (not a walk-in) earns that customer **10 loyalty points for every full 1,000 (in your pharmacy's currency) spent on that sale**, rounded down — so a Rs 2,100 sale earns 20 points, and a Rs 900 sale earns none. Points are added automatically the moment the sale completes; there's nothing a cashier needs to do. Walk-in sales (no customer selected at checkout) never earn points, since there's no customer record to credit them to. Points are not currently deducted when a sale is returned.

---

## 12. Prescriptions

### Why this matters

For medicines flagged "Prescription required," the law (and good pharmacy practice) requires proof the customer has a valid prescription before you sell. This module is where that proof gets recorded and reviewed before it's allowed to be used at checkout.

### Adding a prescription

1. Open **Prescriptions** from the menu, then tap **New**.
2. Choose **Camera** or **Upload** as the capture method. *(Note: in this build, capturing or uploading an actual image is a visual demo only — tapping Capture/Choose shows a "not available in this build" message rather than really attaching a photo. The prescription is still saved correctly as a manual text record without an image.)*
3. Pick a **Registered Patient** from your customers, or type a **Walk-in Patient Name** if they're not registered.
4. Optionally enter the **Prescribed By (Doctor)** name and any **Notes** (symptoms, instructions, etc.).
5. Tap **Save Prescription**. It's saved with status **Pending**, ready for an Admin to review.

### Verifying or rejecting a prescription (Admin only)

Open a prescription from the list. If it's still **Pending**, an Admin sees two buttons:

- **Verify Prescription** — marks it as verified, which is what allows it to actually be used to complete a sale of a prescription-required item (see [Section 8](#8-pos--making-a-sale)).
- **Reject** — requires a reason (e.g. "Image unreadable, dose illegible"), and marks it rejected. A rejected prescription cannot be used at checkout.

Only Admins can verify or reject — this is the same "someone with authority signs off" control a physical pharmacy already follows, just recorded digitally.

### AI Analysis — Coming Soon

Every prescription's detail page has an "AI Analysis" section that currently just says **Coming Soon**: AI-assisted reading of medicine names, dosages etc. straight from a prescription photo isn't available in this build. For now, verification is a manual judgment call by an Admin, based on the notes and doctor's name recorded — there is no automated OCR or AI review happening behind the scenes.

---

## 13. Returns & Refunds

### Why this matters

Customers occasionally need to return medicine (wrong item, adverse reaction, changed their mind), and pharmacies occasionally need to send stock back to a supplier (damaged delivery, wrong item shipped). Both need to be recorded properly so your stock counts and money owed stay accurate.

### Sale Returns (refund to customer)

1. Open **Returns & Refunds** from the menu, tap **New Return**, then choose **Sale Return** — or, faster, open any completed sale's detail page and tap **Return Items from this Sale** directly.
2. If you didn't come from a specific sale, pick the **invoice** to return from.
3. For each item on that invoice, use the +/- stepper to choose how many units are being returned. The screen subtracts quantities already returned on earlier returns, so only the **remaining returnable quantity** can be selected.
4. Pick a **Reason** (Wrong item purchased / Damaged or expired product / Adverse reaction / Customer changed mind).
5. Decide whether to **Return items to stock (if resaleable)** — leave this checked if the returned medicine is still sellable, uncheck it if it should be written off instead (e.g. it was opened or damaged).
6. Review the **Refund Amount**, then tap **Submit Return & Approve Refund**.

Approving the return immediately restocks the returned quantity (if you chose to) and records the refund against that sale. The refund is prorated from what was actually charged for the original line, including its original discount and tax; the final remaining return absorbs any small rounding remainder.

### Purchase Returns (sending stock back to a supplier)

1. From **Returns & Refunds**, tap **New Return** → **Purchase Return** — or from a **received** purchase order's detail page, tap **Record Purchase Return** directly.
2. Pick the received **Purchase Order** you're returning items from.
3. Use the steppers to choose the quantity to return for each item. Quantities already returned on earlier purchase returns are deducted, so you can never select more than the remaining quantity from that PO/batch.
4. Pick a **Reason** (Damaged in delivery / Near-expiry batch supplied / Wrong item shipped / Quality complaint).
5. Review the **Credit Expected**, then tap **Submit Purchase Return**.

Submitting immediately removes the returned quantity from stock and reduces the supplier's outstanding balance by the credit amount. The credit is based on the original discounted purchase-line cost rather than the undiscounted sticker cost.

### Viewing return history

The **Returns & Refunds** screen has two tabs — **Sale Returns** and **Purchase Returns** — each showing the reference number, related invoice/PO, units, amount, who processed it, when, and its status (Approved / Pending / Rejected).

---

## 14. Payments

### Why this matters

Every sale needs its payment tracked accurately — not just "was it paid," but *how*, so your cash drawer, bank statements and reports all reconcile at the end of the day.

### Supported payment methods

- **Cash** — the app calculates **Change Due** automatically from the amount received versus the total. Change due is simply "how much cash to hand back to the customer" — if a customer pays with a larger note than the bill, the difference is the change.
- **Card** — recorded with a reference (last 4 digits); there's no live card terminal connection in this build, it's a manual record.
- **Bank Transfer** — recorded with a bank name and transaction reference.
- **Mobile Wallet** — recorded with the provider and number.
- **Mixed (Split Payment)** — combine two or more of the above for a single sale, e.g. part cash and part card. The app tracks each portion separately and won't let you complete the sale until the split payments add up to the full total.

Payment details appear on the sale confirmation, the receipt, and the sale's detail page for later reference — useful if a customer disputes a charge or you need to reconcile the till at day's end.

---

## 15. Reports

### Why this matters

Reports turn your day-to-day transactions into the business questions an owner actually asks: "Am I making money? What's selling? Who owes me money? What's about to expire?"

### Available reports (Admin only)

Open **Reports & Analytics** from the menu to see 11 reports, each answering a specific question:

| Report | Business question it answers |
|---|---|
| **Sales Summary** | How is daily revenue trending? |
| **Profit Report** | What's my gross margin / estimated profit? |
| **Sales by Cashier** | How does each cashier's performance compare? |
| **Purchase Report** | How much am I spending with suppliers, and on what? |
| **Inventory Valuation** | What is my current stock worth (at cost)? |
| **Expiry Report** | What stock is expired or about to expire? |
| **Low Stock Report** | What needs reordering right now? |
| **Supplier Report** | Who do I owe money to, and how much? |
| **Customer Report** | Who are my top customers by spend? |
| **Tax Report** | How much tax have I collected, and when? |
| **Top Selling** | Which medicines sell the most? |

### Using a report

Open any report and:

1. Pick a time period: **Today**, **This Week**, **This Month**, or **This Year**.
2. Review the KPI cards at the top, the chart (trend line, bar breakdown, or donut split depending on the report), and the detailed data table below.
3. Tap **Export CSV** or **Export PDF** if you need the data outside the app.

**Honest note on exports:** the reports themselves use your real, live data — the numbers are accurate. But the **CSV and PDF export buttons are not fully wired up yet** in this build: CSV export shows a demo confirmation without actually producing a file, and PDF export tells you it isn't available. If you need to get report data out of the app today, you'll need to note it down manually or ask your developer about the underlying data.

---

## 16. Notifications

### Why this matters

You shouldn't have to remember to check every screen every day to notice a medicine has run low. Notifications surface the things that need attention as they happen.

### What triggers a notification

The Notifications center groups alerts into categories: **Stock**, **Expiry**, **Payments**, and **Security**, each with its own icon and color. In this build, the trigger that's actually wired up and firing automatically is a **low-stock alert**: right after a sale is completed, the app checks whether that medicine's remaining stock has dropped to or below its minimum level, and if so, creates a notification for Admins. The Expiry, Payment and Security categories exist in the app (with their own filter chips and preference toggles, ready for when those alerts are added) but you shouldn't expect them to fire automatically from other events yet in this version.

### Managing notifications

Open **Notifications** (the bell icon, wherever it appears in a screen's header) to see every alert, newest first. Unread ones are visually marked. Tap one to mark it read, or tap **Mark all read** to clear them all at once. Use the filter chips to narrow by category.

### Notification preferences

From **Notifications → the settings/sliders icon** (shown once you have no unread items), or from **Settings → Notification Settings**, you can control:

- **Push notifications** — whether you get alerts even when the app is closed.
- **Low Stock**, **Expiry Alerts**, **Payments**, **Security** — toggle each category on or off individually.

---

## 17. Settings

### Why this matters

Settings is where the pharmacy's identity, money-handling rules, and account-level preferences live. Most of it is Admin-only because these choices affect the whole pharmacy, not just one person's session.

### Account (everyone)

- **My Profile** — update your name and phone number. Email and role are shown but can't be changed here.
- **Preferences** — choose a date format (the app itself is English-only for now; "اردو (coming soon)" is shown but disabled), and toggle haptic feedback and interface sounds. These are saved on your device, not the server.
- **Change Password** — update your account password (requires your current password, new password must be at least 8 characters and different from the old one).
- **Notification Settings** — see [Section 16](#16-notifications).

### Administration (Admin only)

- **Pharmacy Profile** — your pharmacy's name, phone, email, address, and a custom footer message printed on every receipt.
- **Currency & Tax** — choose a display currency (PKR, USD, GBP, AED) and set a default tax rate, plus whether shelf/POS prices should be shown tax-inclusive. Saving here immediately updates the currency symbol shown on every price, total and report throughout the app for every signed-in user (Admin and Cashier alike) — no restart needed.
- **POS Settings** — currently one toggle: **Allow negative stock at POS**, which lets a sale go through even if it would take a medicine's stock below zero. Leave this off unless you have a specific reason to allow overselling.
- **Inventory Rules** — set the **Default Minimum Stock Level** used for new medicines, the **Expiry Warning Window** (how many days before expiry an alert should start showing), and toggle **Enforce FEFO at POS** (see [Section 6](#6-batches-expiry--fefo)).
- **Security** — see [Section 18](#18-security-two-factor-login--app-lock).
- **User Management** — see below.
- **Audit Log** — a searchable, timestamped record of every significant action (sales, receiving stock, adjustments, disposals, cancellations, logins, verifications, and more), showing who did it and when. This is your accountability trail — useful for investigating "who changed this" questions.

### User Management (Admin only)

Open **Settings → User Management** to see every team member, their role (Admin/Cashier), status (active/inactive), and last login.

**This is how you promote a Cashier to Admin** — the step referenced back in [Section 1](#1-getting-started--login):

1. Tap the user you want to promote.
2. Under **Role**, tap **Administrator**.
3. Tap **Save Changes**.

From the same screen you can also:

- Tap **+ Add** to create a brand-new user directly (name, email, phone, a temporary password, and role) — useful for onboarding a new cashier without them self-registering.
- Toggle **Account active (can sign in)** to deactivate a user without deleting their history.
- Tap **View Login & Activity History** to see a user's sales-processed count and last-seen time. *(Per-device login/IP history isn't tracked in this build — the screen says so plainly rather than showing fake data.)*

### About

Version number and support contact details are shown here for reference.

---

## 18. Security, Two-Factor Login & App Lock

### Why this matters

A pharmacy's app has access to customer data, prescriptions, sales figures and supplier finances. These features exist to make sure only the right people can get in — and that a phone left on a counter for a minute doesn't become a security hole.

### Two-Factor Authentication (2FA)

2FA adds a second check at login: after your password, you also need a 6-digit code from an authenticator app (Google Authenticator, Microsoft Authenticator, Authy, etc.) that changes every 30 seconds. Even if someone learns your password, they can't sign in without your phone's authenticator too.

**To turn on 2FA:**

1. Go to **Settings → Security**.
2. Tap **Enable Two-Factor**.
3. A QR code appears — open your authenticator app and scan it (or type in the "manual entry" secret code shown below the QR if scanning doesn't work).
4. Tap **I've Added It — Continue**.
5. Enter the 6-digit code your authenticator app is now showing, and tap **Confirm & Enable**.

From now on, signing in asks for that 6-digit code after your password.

**To turn off 2FA:** go to **Settings → Security → Disable Two-Factor**, and enter a current code from your authenticator app to confirm.

### App Lock (biometric / device passcode)

Separately from 2FA, the app protects itself while it's installed on your phone using your device's own fingerprint, face unlock, or passcode — not a password you set inside the app itself.

How it behaves:

- The **first time** you open the app after it's been fully closed (a "cold start"), you'll be asked to unlock it — even if you were already signed in from before. This matters: a phone that's been sitting unlocked and forgotten is exactly the situation this protects against.
- If you switch away from the app for **less than a minute** (answering a call, checking another app) and come back, nothing happens — you're not interrupted for brief app-switching.
- If you're away for **between 1 and 30 minutes**, the app shows the lock screen and requires your fingerprint/face/passcode again before showing anything.
- If you're away for **more than 30 minutes**, the app doesn't even bother asking — it signs you out completely, and you'll need to log in again from scratch.

If your device has no fingerprint/face unlock and no passcode set up at all, this lock is skipped entirely — it never blocks someone who genuinely can't satisfy it, but this also means an unsecured phone gets no extra protection here. Set a device passcode for this to actually do anything.

### Active Sessions

Under **Settings → Security → Active Sessions**, you can see the devices currently signed into your account (device/browser identifier, IP if available, and when it was created). If you see a session you don't recognize, or you just want to force every other device to log out (e.g. you signed in on a shared computer and forgot to log out), tap **Sign Out Other Sessions** — this immediately revokes every session except the one you're using right now.

### Fixed security policies (not user-configurable)

The Security screen also shows a short summary of policies that are always on and can't be changed from within the app:

- Passwords are hashed with bcrypt and never stored or logged in plain text.
- Access tokens expire after 15 minutes, and the app silently refreshes them in the background — you generally won't notice this happening.
- Too many failed login attempts temporarily locks the account (see [Section 19](#19-common-errors--troubleshooting)).
- Sensitive actions are written to the Audit Log.

---

## 19. Common Errors & Troubleshooting

This section describes exactly what happens (and why) when things go wrong, based on how the app actually handles each situation — not generic advice.

### "Couldn't load [screen]" / a network error message

Almost every screen that loads data shows a clear **"Couldn't load ___"** message with a **Retry** button if it can't fetch data, instead of an empty or frozen screen. This usually means one of:

- Your device has no internet connection, or
- The backend server the app talks to isn't reachable from this device right now.

**What to do:** check your Wi-Fi/mobile data, then tap **Retry**. If it keeps failing on every screen, the backend server itself may be down or misconfigured — contact whoever manages your pharmacy's app installation, since regular staff can't fix a server-side outage from inside the app.

If a request specifically times out, you'll see a message mentioning the request timed out and to check your connection and server address — this points at a network/connectivity problem rather than something wrong with your account.

### A sale is blocked because an item needs a prescription

If you try to complete a sale containing a prescription-required item without a **verified** prescription attached, the sale is rejected with a message that the item(s) need an attached prescription, or that the attached prescription must be verified first.

**What to do:** attach a prescription from the cart screen (tap the customer/prescription row), and make sure it shows status **Verified** — a **Pending** or **Rejected** prescription will not be accepted. If it's still pending, an Admin needs to open it under **Prescriptions** and tap **Verify Prescription** before the sale can go through.

### "Insufficient stock" when trying to sell

If you try to sell more units of a batch than are actually available, the sale is rejected and tells you exactly how many units are available for that batch. This check happens on the server, not just visually in the app, so it can't be bypassed by adding a large quantity quickly.

**What to do:** reduce the quantity to what's actually in stock, or pick a different batch if another one has enough. If the medicine is genuinely out of stock everywhere, it needs to be reordered — see [Section 9](#9-purchases).

### Login is locked after too many failed attempts

After several wrong password attempts in a row, the account is temporarily locked, and the sign-in screen tells you how many minutes remain before you can try again.

**What to do:** wait out the lock period shown on screen, then try again with the correct password, or use **Forgot Password** to reset it instead of waiting. This lockout exists specifically to make password-guessing attacks impractical — it isn't a bug.

### A 2FA code is rejected

If the 6-digit code you enter at login (or when disabling 2FA) is wrong or has expired, you'll see an "Invalid code" message.

**What to do:** double-check the time on your phone is accurate — authenticator codes are time-based and drift if your device's clock is wrong. Wait for the app to generate a fresh code (it changes every 30 seconds) and try again. If you've lost access to your authenticator app entirely, you'll need another Admin to help recover the account, since there's no in-app "lost my 2FA device" self-service flow in this build.

### The barcode scanner can't read a code

If the camera can't recognize a barcode — a damaged, faded, or unusually printed label, poor lighting, or a device with no working camera — don't fight with it. **Type the barcode number manually** in the box shown right below the camera viewfinder and submit it. This isn't a workaround; it's a fully supported, always-available alternative built into the same screen.

### A form won't save / shows a validation message

Most add/edit forms (medicines, suppliers, customers, users, batches) check your input before saving and show a specific error under the field that needs fixing — e.g. "Enter a valid sale price," "Reason is required for adjustments." Fix the highlighted field and try again; the rest of your entered data is preserved, so you won't need to retype everything.

---

## 20. Logout, Sessions & Security Best Practices

### Signing out

Open the side menu and tap **Sign Out** at the bottom. This properly ends your session on the server (not just locally on your phone) — the backend is told to revoke your refresh token, so a copy of that session token can't be reused later even if it were somehow intercepted.

### Why sessions expire

Your login session isn't permanent by design. Access tokens are short-lived (15 minutes) and silently refreshed in the background while you're actively using the app, but if a refresh token itself becomes invalid — expired, revoked, or you signed out other sessions from the Security screen — you'll be signed out and asked to log in again. This limits how long a stolen or leaked token could ever be useful to someone else.

### Best practices for pharmacy staff

- **Never share your login.** Every action in the app — every sale, every stock adjustment, every prescription verification — is tied to the account that performed it and recorded in the Audit Log. Sharing a login means you can no longer trust that record, and it means one careless or malicious action gets attributed to the wrong person.
- **Set a device passcode or fingerprint/face unlock.** The app's own App Lock (see [Section 18](#18-security-two-factor-login--app-lock)) only works if your device has one configured — an unlocked phone left on the counter is unprotected without it.
- **Turn on Two-Factor Authentication**, especially for Admin accounts, which have access to reports, financials, and the ability to manage other users.
- **Sign out of shared or public devices.** If you ever log in on a device that isn't your own, use **Sign Out Other Sessions** from Settings → Security afterward if you forgot to log out properly, or as a precaution.
- **Don't ignore lockouts or 2FA rejections as "just a glitch."** They're security features doing their job — work through the guidance in [Section 19](#19-common-errors--troubleshooting) rather than trying to force your way past them.
- **Report anything odd promptly.** A session or device you don't recognize under Active Sessions, or a sale/adjustment in the Audit Log you can't account for, is worth investigating immediately rather than dismissing.

---

*This manual describes Pharmatech POS v1.0.0 as built. Features marked "Coming Soon" are genuinely not implemented yet — please don't rely on them for daily operations until this manual (or your app's release notes) says otherwise.*
