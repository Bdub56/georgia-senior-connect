export const APP_URL = "https://georgia-senior-link.base44.app";

// Ready-made messages members can personalize and share with the people they know.
export const CAMPAIGN_TEMPLATES = [
  {
    id: "older-adult",
    title: "For an older adult you know",
    audience: "A parent, neighbor, or friend",
    blurb: "A warm one-to-one note that explains the directory in plain language.",
    icon: "heart",
    channel: "email",
    subject: "A free way to find help in Georgia",
    body: `Hi {{recipient_name}},

I wanted to share something that may be useful. Georgia Senior Link is a free online directory of services for older Georgians and the people who care for them.

You can look up help with meals, Medicare questions, rides to appointments, help around the house, utility bills, legal aid, and senior centers. It covers all 159 counties, and you can search by county or by ZIP code. It also lists the statewide ADRC phone line, which is free and helps you work out which programs you qualify for.

You do not need an account to look around: ${APP_URL}

If you would like help searching, I am glad to sit with you and go through it.

{{sender_name}}`,
  },
  {
    id: "caregivers",
    title: "For family caregivers",
    audience: "Adult children caring for a parent",
    blurb: "Saves them the evening of phone calls it takes to find the right program.",
    icon: "caregivers",
    channel: "email",
    subject: "A directory that saves caregivers hours of phone calls",
    body: `Hi,

I help care for my mom, and I have spent a lot of evenings on the phone trying to find out who helps with what. A friend passed along Georgia Senior Link, and I wish I had found it sooner.

It is a free directory of Georgia programs for older adults and the family members who help them. You can search by county or ZIP code for help with meals, Medicare counseling, caregiver support and respite, rides, home care, utility bills, legal aid, and senior centers. Each listing shows the phone number, the counties served, the cost, and whether there is a waitlist.

No account and nothing to install: ${APP_URL}

Feel free to pass it along to anyone else who is caring for a parent.

{{sender_name}}`,
  },
  {
    id: "church",
    title: "For a church or congregation",
    audience: "A pastor, office, or care ministry",
    blurb: "Short enough for a bulletin or the weekly email.",
    icon: "church",
    channel: "email",
    subject: "Free senior services directory for our congregation",
    body: `Hello,

I would like to suggest a free resource for the older members of our congregation and for the families who care for them.

Georgia Senior Link is an online directory of Georgia services for older adults: meals and food programs, Medicare help, caregiver support, rides to medical appointments, help with utility bills, legal aid, and senior centers. It covers all 159 counties, and every listing includes phone numbers, eligibility, cost, and waitlist information.

It could go in the bulletin or the weekly email. Anyone can browse it without an account: ${APP_URL}

I am happy to write a shorter version for the newsletter if that helps.

{{sender_name}}`,
  },
  {
    id: "senior-center",
    title: "For a senior center or club",
    audience: "Staff, volunteers, and activity leaders",
    blurb: "Frames it as a tool that saves their team phone time.",
    icon: "center",
    channel: "email",
    subject: "A free lookup tool for the people you serve",
    body: `Hello,

I wanted to share a free tool that may save your team some phone time. Georgia Senior Link is a statewide directory of services for older Georgians, built around the state's aging network.

Staff and families can search by county or ZIP code for meals, Medicare counseling, caregiver respite, transportation, housing and utility help, legal aid, and senior centers. Each listing shows who to call, who qualifies, what it costs, and whether there is a waitlist. There is also a short questionnaire that builds a shortlist for someone who is not sure where to start.

No account is needed to browse: ${APP_URL}

If it is useful, feel free to print a page or keep the link at the front desk.

{{sender_name}}`,
  },
  {
    id: "support-group",
    title: "For a caregiver support group",
    audience: "A group leader or the members you meet with",
    blurb: "Opens with the question every group hears, then hands over the answer.",
    icon: "group",
    channel: "email",
    subject: "One link to share with the caregivers in your group",
    body: `Hi,

In our caregiver group this comes up almost every week: nobody knows who to call for respite, rides, or help with bills.

Georgia Senior Link is a free directory of Georgia programs for older adults and their caregivers. You can search by county or ZIP code for meals, Medicare counseling, caregiver support and respite, transportation, home care, utility assistance, legal aid, and senior centers. Every listing shows the phone number, the counties served, the cost, and whether there is a waitlist.

It may be worth sharing with the group, and printing a few pages for the members who do not use the internet: ${APP_URL}

Thank you for everything you do for the caregivers there.

{{sender_name}}`,
  },
  {
    id: "text",
    title: "Short text or social post",
    audience: "A text message, group chat, or Facebook post",
    blurb: "Two sentences you can paste anywhere, with no greeting to edit.",
    icon: "text",
    channel: "text",
    subject: "",
    body: `If you help an older Georgian, save this one. Georgia Senior Link is a free directory of meals, Medicare help, caregiver respite, rides, utility aid, legal aid, and senior centers in all 159 counties. No account needed: ${APP_URL}`,
  },
];

export const TEMPLATE_IDS = CAMPAIGN_TEMPLATES.map((template) => template.id);

export const getTemplate = (id) => CAMPAIGN_TEMPLATES.find((template) => template.id === id) || CAMPAIGN_TEMPLATES[0];

export const fillTemplate = (template, { senderName, recipientName } = {}) =>
  template.body
    .replaceAll("{{sender_name}}", (senderName || "").trim() || "A neighbor")
    .replaceAll("{{recipient_name}}", (recipientName || "").trim() || "there");