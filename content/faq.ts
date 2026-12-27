import { DEPOSIT, PRICE, SEASON, TARGET } from "@/content/pricing";

export const FAQ = [
  {
    group: "Pre-registration",
    items: [
      { q: "What is pre-registration?", a: `Until ${SEASON.closes} you can pre-register for your ${SEASON.sessional} subjects (exams on ${SEASON.exam}) by paying ₹${DEPOSIT} for each one.` },
      { q: "What happens after I pay?", a: `A subject goes ahead once it has ${TARGET} paid pre-registrations. You pay the rest of your package price only then. Content is ready by ${SEASON.delivery}, and we notify you. Last-min Hustler opens 48 hours before your exam.` },
      { q: "When do I get my money back?", a: `If a subject has fewer than ${TARGET} pre-registrations when they close, we refund its ₹${DEPOSIT} to the way you paid. You don't need to ask. Refunds usually arrive within 5 to 10 working days of being sent, depending on your bank.` },
      { q: "What does each package cost?", a: `Topper is ₹${PRICE.topper} a subject and Last-min Hustler is ₹${PRICE.hustler}. The ₹${DEPOSIT} you pay now comes off that price.` },
      { q: "Which account do I sign in with to pre-register?", a: "If your roll number starts with 2023, your @gitam.in Google account. Otherwise, your @student.gitam.edu one." },
      { q: "My subject isn't listed.", a: "Type its name and code on the pre-registration page. It counts the same way." },
    ],
  },
  {
    group: "Getting started",
    items: [
      { q: "How do I sign in?", a: "Use Sign in with Google or Sign in with Apple on the first screen. New here? Choose register and add your university roll number." },
      { q: "I can't sign in on a new phone.", a: "Paartha keeps one signed-in device per account. Open a ticket from the sign-in help option or email us and we will switch your account to the new phone." },
      { q: "Which languages are supported?", a: "English, Hindi and Telugu." },
    ],
  },
  {
    group: "Courses and learning",
    items: [
      { q: "What is in a course?", a: "Each unit has videos, notes, important questions, flashcards, mind maps and a quiz. Maths subjects have in-depth and one-shot videos, and other subjects have one-shot videos. What you get depends on your package." },
      { q: "How does the quiz work?", a: "Every attempt shows five questions drawn from the unit's bank. Quizzes are for practice and grading: they show how ready you are, and they do not earn mudras on their own." },
      { q: "Why is a unit locked?", a: "The first unit of a course is free; the others open once you buy the course." },
    ],
  },
  {
    group: "Mudras",
    items: [
      { q: "What are mudras?", a: "Virtual currency you earn for study effort that adds up: a daily streak, finishing five resources in a day, completing a unit or a whole course, and more. Some are promotional and some are earned by effort." },
      { q: "How many mudras can I use on a course?", a: "Promotional mudras cover up to 250 mudras (₹25) of each course. Mudras you earned by effort can cover more, up to the whole price." },
      { q: "How do I manage my account or mudras?", a: "Sign in to your account on this website from the Account page." },
    ],
  },
  {
    group: "Payments",
    items: [
      { q: "How do I pay?", a: "On Android you pay with UPI, card or netbanking through Razorpay. On iPhone you unlock courses with your mudras." },
      { q: "My payment is stuck on 'in progress'.", a: "Keep the app open for a few minutes and tap verify payment. If it still doesn't change, email us with your payment ID, shown on that page." },
      { q: "My money was deducted but the course is locked.", a: "This usually fixes itself within 5-10 minutes. If not, send us your payment ID and we will check it with the bank and unlock the course." },
    ],
  },
  {
    group: "Notifications and privacy",
    items: [
      { q: "Can I turn notifications off?", a: "Yes, in Profile → Notification settings. Replies from support and courses you pre-registered for going live are always on, so you never miss them." },
      { q: "How do I delete my data?", a: "Profile → My Data lists what we store and lets you delete categories. See our Privacy Policy for details." },
    ],
  },
];
