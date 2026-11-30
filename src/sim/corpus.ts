import type { Doc } from './types'

// A fictional company handbook. Invented on purpose: the "LLM" cannot know these
// numbers, so answers are only right when retrieval brings the right chunk.
export const COMPANY = 'Lumora Labs'

export const CORPUS: Doc[] = [
  {
    id: 'leave',
    title: 'Leave & Absence Policy',
    text: `Every full-time employee at Lumora Labs receives 28 vacation days per calendar year. Vacation requests are submitted in the HR portal and approved by your manager. Unused vacation days can be carried over until March 31 of the following year, after which they expire.

Part-time employees receive vacation days pro rata, based on their contractual days per week. For example, someone with a 3-day contract receives 17 vacation days per year. The pro rata vacation calculation is shown in the HR portal.

If you are sick, notify your manager before 10:00 on the first day of absence. From the third day of illness onwards, a doctor's certificate must be uploaded to the HR portal. Sick days do not reduce your vacation balance.

Parents can take up to 15 paid child care days per child per year when a child under 12 is ill and needs care at home. Inform your manager on the same morning and upload the paediatrician's note within one week. Child care days are separate from your own sick days and from vacation.

Public holidays follow the calendar of the office location in your contract. If a public holiday falls on one of your regular working days, it is a paid day off.`,
  },
  {
    id: 'travel',
    title: 'Travel & Expenses',
    text: `All business trips are booked through the TravelDesk tool so that bookings, approvals and invoices stay in one place. Trips need manager approval before booking. For journeys under 600 km, take the train in second class; flights are only allowed for longer distances.

Accommodation is booked via TravelDesk as well. The hotel limit is 150 euros per night, or 190 euros per night in Munich, London and Paris. Breakfast may be included in the room rate. Bookings above the limit need written approval from your department head.

For each full travel day you can claim a meal allowance of 28 euros. On days with a business dinner paid by Lumora Labs, the allowance is reduced to 14 euros.

Submit all receipts within 30 days of returning, using the Expensely app. Take a photo of each receipt, choose the cost category and add the project code. Reimbursements are paid out with the next salary. Single expenses above 500 euros need manager approval in Expensely.`,
  },
  {
    id: 'it',
    title: 'IT & Security Guidelines',
    text: `Every employee receives a company laptop on their first day, either a 14-inch notebook with macOS or one with Linux. Install software only from the internal software center. Personal devices must not be used to access customer data.

Use the company password manager for all work accounts and enable two-factor authentication everywhere it is offered. Never share passwords, not even with colleagues from IT. Passwords must be at least 14 characters long.

When working from cafés, airports or any other public place, always connect through the company VPN. Public Wi-Fi without VPN is not allowed for work.

If your laptop is lost, stolen or damaged, for example by liquid, a fall or a broken screen, open a ticket with the IT helpdesk immediately and report it in the #it-help channel. Do not try to repair it yourself and do not switch it on again after liquid damage. The helpdesk will remotely lock the device if needed and hand you a loaner laptop within one working day. Your files are restored from the nightly cloud backup.`,
  },
  {
    id: 'remote',
    title: 'Remote & Hybrid Work',
    text: `Lumora Labs works in a hybrid model: teams meet in the office on Tuesdays and Thursdays, the other days can be worked from home. Core hours, when everyone should be reachable, are from 10:00 to 15:00.

Every employee receives a one-time home office budget of 500 euros for a desk, chair or monitor. Order through the Expensely app with the category "home office". The budget is available after the probation period.

You may work from another EU country for up to 30 days per year. Request this at least two weeks in advance in the HR portal, because tax and insurance rules must be checked. Working from outside the EU is not possible for compliance reasons.`,
  },
  {
    id: 'onboarding',
    title: 'Onboarding: Your First Weeks',
    text: `Welcome to Lumora Labs! On your first day, please arrive at 9:30 at the reception of Building B. Your team lead will pick you up there.

Please bring the following documents on your first day:
- a valid passport or ID card
- your tax identification number
- your bank details for the salary payment
- your social security number
- a signed copy of your employment contract

During your first week you get your laptop, your accounts and a building badge. Every new employee is paired with an onboarding buddy from another team, who answers questions and introduces you to colleagues.

The probation period lasts six months. Halfway through, you and your team lead have a feedback conversation about how things are going.`,
  },
  {
    id: 'benefits',
    title: 'Benefits & Perks',
    text: `Lumora Labs pays a monthly subsidy of 30 euros towards a gym or sports membership of your choice. Upload proof of membership once a year in the HR portal.

You can lease a bike or e-bike through the company bike leasing program. The leasing rate is deducted from your gross salary, which saves taxes. A bike can be ordered once the probation period is over.

Each employee has a learning budget of 1000 euros per year for courses, conferences and books, plus three paid learning days. Talk to your team lead about how to use it.

Lumora Labs adds 50 percent on top of your own contributions to the company pension plan, up to 4 percent of your salary. Lunch in the office canteen is subsidised; a meal costs 3.50 euros.`,
  },
  {
    id: 'time',
    title: 'Working Time',
    text: `A full-time position at Lumora Labs is 40 hours per week. Part-time positions range from 20 to 32 hours per week, spread over three to five working days. Changes to your working hours are agreed with your team lead and HR.

Working time is recorded in the time tracking tool every day. Breaks of at least 30 minutes are required after six hours of work.

Overtime must be approved by your team lead in advance. Approved overtime is compensated with time off, not with money, and should be taken within three months.`,
  },
]
