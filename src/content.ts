// All public website wording that isn't managed from the admin dashboard lives here,
// so it can be edited in one place. Edition-specific content (titles, contents, price,
// stock, dispatch) is managed in Admin → Collections.

export const INSIDE = [
  { name: 'The Heart Letter', short: 'A heartfelt letter', detail: 'A personal Islamic letter written from one Muslim sister to another — the heart of every edition.' },
  { name: "The Qur'anic Reminder Card", short: "A Qur'anic reminder", detail: "A carefully chosen Qur'anic verse or authentic reminder on a card, checked and properly referenced before it goes to print." },
  { name: 'A Few Surprise Goodies', short: 'Little surprises', detail: "A few little goodies, chosen with care for each month's theme. They change every time — and we keep them a surprise until you open your envelope." },
];

export const STEPS = [
  { n: '01', title: 'Join the Club', body: 'Choose the available edition or subscription option and enter your delivery details. No account needed.' },
  { n: '02', title: 'We Prepare Your Mail', body: "Each month's collection is carefully curated, printed, packaged and prepared by hand." },
  { n: '03', title: 'Happy Mail Arrives', body: 'Your little package is delivered to your door within our supported Abuja delivery areas.' },
  { n: '04', title: 'Open, Reflect & Keep', body: 'Read your letter, enjoy your goodies, and collect the memories — month after month.' },
];

export const INSTAGRAM = { handle: '@deencorner.co', url: 'https://www.instagram.com/deencorner.co/' };

export const FAQ: { q: string; a: string; group: string }[] = [
  { group: 'About the club', q: 'What is Deen Corner Mail?', a: "Deen Corner Mail is a monthly Islamic mail club. Each edition is a little package with a heartfelt letter, a Qur'anic reminder card and a few surprise goodies — like receiving a letter from a Muslim friend who took the time to make something just for you." },
  { group: 'About the club', q: 'Who is it for?', a: 'It is made for Muslim women and sisters — whether you want a gentle monthly reminder for yourself, or a thoughtful gift for someone you love.' },
  { group: 'About the club', q: 'What comes in each package?', a: "Every edition includes a Heart Letter and a Qur'anic reminder card, plus a few surprise goodies chosen for that month's theme. The goodies change each month and stay a surprise until you open your envelope." },
  { group: 'Price & delivery', q: 'How much does it cost?', a: 'The price is ₦15,000 per monthly edition, including delivery within our approved Abuja delivery areas. The confirmed price is always shown at checkout before you pay.' },
  { group: 'Price & delivery', q: 'Do you deliver outside Abuja?', a: "Not yet. We're starting in Abuja and only accept orders for the areas listed at checkout, so we never take payment for an order we can't deliver." },
  { group: 'Price & delivery', q: 'When will my package arrive?', a: "Each edition is made in a small batch. The dispatch window for each edition is shown on its page and in your confirmation once it is confirmed. We'll also email you when your package is dispatched." },
  { group: 'Subscriptions', q: 'Is this a subscription?', a: 'Yes, the Mail Club is monthly: join once and receive a new edition every month, paid automatically until you cancel. You can also buy a single edition once, with no automatic renewal. You are only charged monthly if you choose the monthly club and agree to it at checkout.' },
  { group: 'Subscriptions', q: 'One-time purchase or monthly subscription — what is the difference?', a: 'A one-time purchase pays for one edition only. A monthly subscription charges your card automatically each month (on the same date you first subscribed) and reserves that month’s edition for you. Billing date and dispatch date are not always the same — each edition’s dispatch window is shown separately.' },
  { group: 'Subscriptions', q: 'How do I cancel future renewals?', a: "Sign in to My Account with your email and choose “Cancel renewals”. You won't be charged again, and anything you've already paid for will still be delivered." },
  { group: 'Orders', q: 'Can I change my delivery address?', a: "Yes — request a change from My Account before your package is dispatched, and we'll confirm it. If it has already been dispatched, please contact us as soon as possible." },
  { group: 'Orders', q: 'What if my package arrives damaged or something is missing?', a: "Please contact us within a few days of delivery with a photo, and we'll make it right. Details are in our Delivery Policy." },
  { group: 'Orders', q: 'How do I join?', a: 'Press “Join the Mail Club”, enter your delivery details, choose the monthly club or a single edition, and pay securely with Paystack (card, bank transfer or USSD). Your place is confirmed once Paystack confirms the payment, and you receive an order number by email.' },
  { group: 'Orders', q: 'How do I contact you?', a: 'Use the contact details shown in the footer and on your order confirmation. You can also reply to any email we send you, or message us on Instagram at @deencorner.co.' },
];

export const STORY = {
  heading: 'It started with a memory box.',
  paragraphs: [
    "Assalamu alaikum — I'm Salma.",
    "I've always loved receiving physical letters. I keep notes and letters from the people I love in a memory box, and some of them are almost ten years old now. Every so often I open it and read them again.",
    "When I give someone a gift, my favourite part is often not the gift at all — it's writing the little letter that goes with it. I love handwritten notes, beautiful stationery, and the quiet care that goes into writing to someone.",
    "Deen Corner Mail is what happened when that love met my Deen. I wanted other Muslim sisters to feel what I feel when I open a letter: that someone thought of me, took their time, and wanted to remind me of Allah.",
    "So every month, we make a little package: a letter from one sister to another, a gentle reminder, and something lovely to keep. I hope it becomes something you look forward to — and something you hold on to.",
  ],
  signoff: 'With love, Salma',
};
