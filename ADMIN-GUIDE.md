# Admin guide

Your private dashboard is at **yoursite/admin**. Nothing there is visible to the public or to search engines.

## Signing in

Type your email and press the button; a one-time link arrives by email. Links work once, expire quickly, and keep you signed in for a day on that device. Only addresses on the admin team can get in.

- **Owner:** everything.
- **Staff:** orders, customers and fulfilment only; can't change settings, prices, stock or the waitlist.
- Add or remove people under **Website controls → Admin team**.

---

## Overview

Your morning glance:

- revenue
- paid orders
- orders waiting to be packed
- stock left for each collection
- anything that **needs review**

## Orders

- **Filters:** *To fulfil* is your packing list. *Needs review* means something unusual to look at.
- **Open an order** to see delivery details, the verified Paystack payment and its full history.
- **Update status** step by step:

| Status | Customer emailed? |
|---|---|
| Paid | ✓ receipt (sent automatically) |
| Preparing | ✓ "your mail is being prepared" |
| Packed / Ready for dispatch | — |
| Dispatched | ✓ "on its way" |
| Delivered | ✓ "delivered" |

- You can step back one stage if you clicked by mistake. Untick "Email the customer" if you don't want a status email sent.
- **Private note:** for your own reminders, never shown to the customer.
- **⬇ Fulfilment CSV:** the packing and delivery list for your rider: name, phone, address, area, note. Share it only with the person delivering.

**"Paid" always means Paystack confirmed the money to our server.** A customer's screenshot isn't proof. If one says they paid but you can't find a Paid order, check **Emails & payments log** and the Paystack dashboard.

### "Needs review"

This happens when a payment arrives but there was no stock left for it. For example, someone paid after their 30-minute hold expired and the last package had already sold.

1. Decide whether you can make one more.
   - **Yes:** mark the order *Paid*, and raise the stock limit if asked.
   - **No:** refund in Paystack, then mark it *Refunded*.
2. Let the customer know either way.

### Refunds and cancellations

1. Make the refund in the **Paystack dashboard** (Transactions → the payment → Refund). The website never moves money by itself.
2. Mark the order **Refunded** in the admin. If you only cancel without refunding, choose **Cancelled**.

## Customers

- Everyone who has started an order. "Possible duplicate" flags two records with the same phone number or the same name (e.g. someone who used two email addresses).
- **Address change requests** appear at the top. *Apply* updates the saved address and any orders not yet packed; please confirm with the customer.

## Waitlist (Founding Sisters)

- **Import:** in the old site's Netlify **Forms**, download the CSV, then choose the file here.
  1. **Check file** shows the numbers without saving anything.
  2. **Import** adds only new people. Existing sisters are never overwritten or duplicated.
- **Invite:** when founding orders open, select sisters and press **Invite** to send the "registration is open" email. Nobody is ever charged for being on the waitlist; they still choose whether to order.
- **⬇ Export CSV:** a full copy.

## Collections & stock

Each monthly edition has:

- number, title, colour, theme and description
- what's inside (one item per line: `Name — short description`)
- price (includes delivery to approved areas)
- **stock limit:** how many you can truly make. Never shown publicly; customers only see "available" or "sold out".
- **availability**

| Availability | Meaning |
|---|---|
| Draft / Archived | hidden from the website |
| Coming soon | envelope shown, no ordering |
| Available to order | ordering open (if sales are open) |
| Sold out | shown as sold out |

The stock limit can't be set below what's already sold.

**Images:** put files in the site's `public/images` folder (in GitHub), then list them as `/images/name.jpg | description | photo`. Use "photo" only for real photographs of your product; anything else is "illustration".

## Website controls (owner)

- **Launch mode:**
  - **1 · Pre-launch:** waitlist only, no payments.
  - **2 · Founding edition:** one-time orders.
  - **3 · Subscription club:** adds monthly billing.
- **Switches:**
  - *Waitlist open*
  - *Sales open*: ordering also needs Mode 2/3 and `PAYMENTS_ENABLED=true` in Netlify.
  - *Recurring*
  - *Policies approved*: removes the "draft" banner.
- **Content:** featured collection, announcement bar, dispatch information, support contact, checkout hold time, Paystack plan code.
- **Status right now:** shows exactly what customers can do at this moment, and warns about anything not set up (e.g. email).
- **Abuja delivery areas:** only switched-on areas can check out. Use "fee" to add a delivery charge for an area (0 = included).

Changes go live on the website immediately; there is no separate "publish".

## Emails & payments log

- **Emails:** every email the site tried to send, with a preview. "Not sent (no email provider)" means email isn't set up yet.
- **Paystack notifications:** every payment message Paystack sent. If one failed, the owner can press **retry**.

## Monthly subscribers (Mode 3)

- Paystack charges subscribers on the same date each month. Dates 29–31 move to the 28th.
- Each renewal creates a new order automatically.
- If a card fails, Paystack does **not** retry. The subscription shows "attention", and the customer is emailed a link to their account, where they can update their card.
- Customers can cancel themselves from their account page.
