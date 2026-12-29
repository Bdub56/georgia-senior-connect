import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";
import { CATEGORIES, COST_TYPES, NEEDS, zipToCounties } from "@/lib/georgia-data";
import { notifyCuratorsOfReview, notifyOwnerOfVisit } from "@/lib/notify.server";
import { sendProspectEmail } from "@/lib/outreach.server";
import { APP_URL, fillTemplate, getTemplate, TEMPLATE_IDS } from "@/lib/campaign-templates";

const MAX_SERVICES = 400;

const adminOnly = (user) => {
  if (!user || user.role !== "admin") {
    throw Object.assign(new Error("Only curators can change the directory."), { status: 403 });
  }
};

const matchesTerm = (service, term) => {
  const haystack = [
    service.name,
    service.description,
    service.category,
    service.keywords,
    service.eligibility,
    service.notes,
    ...(service.counties || []),
    service.region,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  return haystack.includes(term);
};

const byRating = (a, b) =>
  (b.editor_rating || 0) - (a.editor_rating || 0) ||
  (b.google_rating || 0) - (a.google_rating || 0) ||
  a.name.localeCompare(b.name);

export const listServices = createServerFn({ method: "GET" })
  .validator(
    z.object({
      q: z.string().max(120).optional(),
      category: z.string().max(80).optional(),
      county: z.string().max(80).optional(),
      limit: z.number().min(1).max(MAX_SERVICES).optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44();
    const filter = {};
    if (data.category) filter.category = data.category;
    if (data.county) {
      filter.$or = [{ counties: data.county }, { counties: "Statewide" }];
    }

    const page = await base44.entities.Service.filter(filter, { limit: MAX_SERVICES, sort: "-editor_rating" });
    let services = page.items || [];

    const term = (data.q || "").trim();
    const zipCounties = /^\d{5}$/.test(term) ? zipToCounties(term) : [];
    if (zipCounties.length) {
      services = services.filter((service) => {
        const counties = service.counties || [];
        return counties.includes("Statewide") || counties.some((county) => zipCounties.includes(county));
      });
    } else if (term) {
      services = services.filter((service) => matchesTerm(service, term.toLowerCase()));
    }

    services.sort(byRating);
    if (data.limit) services = services.slice(0, data.limit);
    return services;
  });

export const getServiceDetail = createServerFn({ method: "GET" })
  .validator(z.object({ id: z.string().min(1).max(120) }))
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44();
    const service = await base44.entities.Service.get(data.id).catch((error) => {
      if (error?.status === 404) return null;
      throw error;
    });
    if (!service) return null;

    const page = await base44.entities.Review.filter({ service_id: data.id }, { limit: 100, sort: "-created_date" });
    const reviews = page.items || [];
    const reviewCount = reviews.length;
    const average = reviewCount
      ? reviews.reduce((total, review) => total + (Number(review.stars) || 0), 0) / reviewCount
      : 0;

    return { service, reviews, reviewCount, average };
  });

export const saveReview = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      service_id: z.string().min(1).max(120),
      stars: z.number().int().min(1).max(5),
      body: z.string().max(1500).optional(),
      author_role: z.string().max(60).optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44();
    const service = await base44.entities.Service.get(data.service_id);
    if (!service) {
      throw Object.assign(new Error("That service is no longer listed."), { status: 404 });
    }

    const existing = await base44.entities.Review.filter(
      { service_id: data.service_id, created_by_id: context.user.id },
      { limit: 1 },
    );

    const payload = {
      service_id: data.service_id,
      service_name: service.name,
      stars: data.stars,
      body: (data.body || "").trim(),
      author_name: context.user.full_name || "Community member",
      author_role: data.author_role || "Senior or family",
    };

    if (existing.items?.length) {
      return base44.entities.Review.update(existing.items[0].id, payload);
    }

    const created = await base44.entities.Review.create(payload);
    // Alert the curator; a mail failure must never undo the review the person just wrote.
    await notifyCuratorsOfReview(base44, created).catch(() => {});
    return created;
  });

export const deleteReview = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ id: z.string().min(1).max(120) }))
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44();
    const review = await base44.entities.Review.get(data.id);
    if (review.created_by_id !== context.user.id && context.user.role !== "admin") {
      throw Object.assign(new Error("You can only remove your own review."), { status: 403 });
    }
    await base44.entities.Review.delete(data.id);
    return { success: true };
  });

export const listReviews = createServerFn({ method: "GET" })
  .validator(z.object({ limit: z.number().min(1).max(200).optional() }).optional())
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44();
    const page = await base44.entities.Review.filter({}, { limit: data?.limit || 40, sort: "-created_date" });
    return page.items || [];
  });

export const listRecentVisits = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .validator(z.object({ limit: z.number().min(1).max(100).optional() }).optional())
  .handler(async ({ data, context }) => {
    adminOnly(context.user);
    const page = await context
      .getBase44()
      .entities.VisitLog.filter({}, { limit: data?.limit || 40, sort: "-created_date" });
    return page.items || [];
  });

const serviceInput = z.object({
  name: z.string().min(2).max(180),
  category: z.enum(CATEGORIES),
  description: z.string().max(2000).optional(),
  counties: z.array(z.string().max(80)).max(200).optional(),
  region: z.string().max(160).optional(),
  phone: z.string().max(60).optional(),
  phone_alt: z.string().max(60).optional(),
  website: z.string().max(400).optional(),
  address: z.string().max(300).optional(),
  hours: z.string().max(200).optional(),
  eligibility: z.string().max(1200).optional(),
  cost_type: z.enum(COST_TYPES).optional(),
  waitlist: z.boolean().optional(),
  waitlist_note: z.string().max(800).optional(),
  notes: z.string().max(1600).optional(),
  keywords: z.string().max(500).optional(),
  editor_rating: z.number().min(0).max(5).optional(),
});

export const saveService = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(serviceInput.extend({ id: z.string().max(120).optional() }))
  .handler(async ({ data, context }) => {
    adminOnly(context.user);
    const base44 = context.getBase44();
    const { id, ...fields } = data;

    if (id) {
      return base44.entities.Service.update(id, fields);
    }
    return base44.entities.Service.create(fields);
  });

export const deleteService = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ id: z.string().min(1).max(120) }))
  .handler(async ({ data, context }) => {
    adminOnly(context.user);
    const base44 = context.getBase44();
    await base44.entities.Service.delete(data.id);
    return { success: true };
  });

const suggestionInput = z.object({
  name: z.string().min(2).max(180),
  category: z.enum(CATEGORIES),
  counties: z.string().max(400).optional(),
  phone: z.string().max(60).optional(),
  website: z.string().max(400).optional(),
  description: z.string().max(1500).optional(),
  notes: z.string().max(1200).optional(),
});

export const submitServiceSuggestion = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(suggestionInput)
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44();
    const counties = (data.counties || "")
      .split(",")
      .map((county) => county.trim())
      .filter(Boolean)
      .slice(0, 20);

    return base44.entities.ServiceSuggestion.create({
      name: data.name.trim(),
      category: data.category,
      counties,
      phone: (data.phone || "").trim(),
      website: (data.website || "").trim(),
      description: (data.description || "").trim(),
      notes: (data.notes || "").trim(),
      submitter_name: context.user.full_name || "",
      submitter_email: context.user.email || "",
      status: "pending",
    });
  });

export const listServiceSuggestions = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    adminOnly(context.user);
    const page = await context
      .getBase44()
      .entities.ServiceSuggestion.filter({ status: "pending" }, { limit: 50, sort: "-created_date" });
    return page.items || [];
  });

export const approveServiceSuggestion = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ id: z.string().min(1).max(120) }))
  .handler(async ({ data, context }) => {
    adminOnly(context.user);
    const base44 = context.getBase44();
    const suggestion = await base44.entities.ServiceSuggestion.get(data.id);

    const service = await base44.entities.Service.create({
      name: suggestion.name,
      category: suggestion.category,
      description: suggestion.description || "",
      counties: suggestion.counties || [],
      phone: suggestion.phone || "",
      website: suggestion.website || "",
      notes: suggestion.notes || "",
      cost_type: "Varies",
    });

    await base44.entities.ServiceSuggestion.update(data.id, { status: "approved" });
    return service;
  });

export const declineServiceSuggestion = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ id: z.string().min(1).max(120) }))
  .handler(async ({ data, context }) => {
    adminOnly(context.user);
    return context.getBase44().entities.ServiceSuggestion.update(data.id, { status: "declined" });
  });

export const matchServices = createServerFn({ method: "POST" })
  .validator(
    z.object({
      county: z.string().max(80).optional(),
      age: z.string().max(40).optional(),
      needs: z.array(z.string().max(40)).max(12),
    }),
  )
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44();
    const wantedCategories = NEEDS.filter((need) => data.needs.includes(need.id)).map((need) => need.category);
    const page = await base44.entities.Service.filter({}, { limit: MAX_SERVICES, sort: "-editor_rating" });
    const all = page.items || [];

    const services = all
      .filter((service) => wantedCategories.includes(service.category))
      .filter((service) => {
        if (!data.county) return true;
        const counties = service.counties || [];
        return counties.includes("Statewide") || counties.includes(data.county);
      })
      .sort(byRating)
      .slice(0, 12);

    const tips = [];
    if (data.county) {
      tips.push(`Call the Area Agency on Aging that covers ${data.county} County through the ADRC line, 1-866-552-4464, to confirm waitlists before applying.`);
    }
    if (data.needs.includes("food") && data.age === "60 to 64") {
      tips.push("Senior SNAP now requires every household member to be 65 or older. If the person is 60 to 64, apply for regular SNAP instead.");
    }
    if (data.needs.includes("food")) {
      tips.push("SNAP, a monthly CSFP food box, and seasonal farmers market coupons can be combined, so apply for each one.");
    }
    if (data.needs.includes("bills")) {
      tips.push("Households with someone 65+ get a one-month head start on LIHEAP applications. Apply through the Community Action Agency for the county, not DFCS.");
    }
    if (data.needs.includes("homecare")) {
      tips.push("CCSP and SOURCE are service models inside the same Elderly and Disabled Waiver. Ask for a functional screening now, because the waitlist is ordered by urgency.");
    }
    if (data.needs.includes("legal")) {
      tips.push("If there is immediate danger, call 911. Otherwise Adult Protective Services takes reports 24 hours a day at 1-866-552-4464.");
    }
    if (data.needs.includes("rides")) {
      tips.push("Medicaid rides through Verida must be requested 3 to 30 business days ahead, so book as soon as the appointment is scheduled.");
    }
    tips.push("Bring photo ID, Social Security award letters, proof of Georgia residency, and recent income statements to every intake call.");

    return { services, tips };
  });

const sha256 = async (value) => {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
};

// Calendar day in Georgia, so "first visit today" resets at midnight Eastern.
const easternDayKey = (date) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);

// Called once per page load by the browser. Alerts the owner only on a
// visitor's first visit of the day, and never about the owner's own visits.
export const recordVisit = createServerFn({ method: "POST" })
  .validator(
    z.object({
      path: z.string().max(200).optional(),
      referrer: z.string().max(300).optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const base44 = context.getBase44();
    const headers = getRequest()?.headers;
    const ip = (headers?.get("cf-connecting-ip") || headers?.get("x-forwarded-for") || "").split(",")[0].trim();
    const agent = headers?.get("user-agent") || "";
    const visitorKey = await sha256(`${ip}|${agent}`);
    const dayKey = easternDayKey(new Date());

    const user = await base44.auth.me().catch((error) => {
      if (error?.status === 401 || error?.status === 403) return null;
      throw error;
    });

    // Curators' own page loads are never logged, so their IP address stays out of the visitor records.
    if (user?.role === "admin") return { notified: false };

    const seen = await base44.asServiceRole.entities.VisitLog.filter(
      { visitor_key: visitorKey, day_key: dayKey },
      { limit: 1 },
    );
    const firstVisitToday = !seen.items?.length;

    await base44.asServiceRole.entities.VisitLog.create({
      visitor_key: visitorKey,
      day_key: dayKey,
      ip,
      path: data.path || "/",
      referrer: data.referrer || "",
      user_email: user?.email || "",
    });

    if (!firstVisitToday) return { notified: false };

    await notifyOwnerOfVisit(base44, {
      ip,
      path: data.path,
      referrer: data.referrer,
      userEmail: user?.email,
      signedIn: Boolean(user),
    }).catch(() => {});

    return { notified: true };
  });

const outreachInput = z.object({
  prospect_name: z.string().max(120).optional(),
  prospect_email: z.string().email().max(200),
  notes: z.string().max(600).optional(),
});

const OUTREACH_PROMPT = ({ prospectName, notes }) => `You write plain, warm outreach email for Georgia Senior Link, a free statewide directory of services for older adults in Georgia and the people who care for them.

Write one email to ${prospectName || "a prospective community partner"}.
Reason the curator is reaching out: ${notes || "introduce the directory and invite them to use and share it."}

What the directory offers: listings for meals and food programs, Medicare and health coverage help, caregiver support and respite, housing and utility assistance, transportation, legal aid and elder protection, and senior centers. It covers all Georgia counties, browsing needs no account, people can search by county or ZIP, answer a short needs questionnaire, read and leave community reviews, and suggest a listing of their own. The address is https://georgia-senior-link.base44.app

Rules: 120 to 170 words. Plain language at a sixth grade reading level, respectful and specific, no hype, no exclamation marks, no em dashes, no bullet lists. Open with the person or organization by name. One clear ask at the end. Sign off as "The Georgia Senior Link team". Return a short subject line under 60 characters and the body as plain paragraphs separated by blank lines.`;

export const draftOutreachEmail = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(outreachInput)
  .handler(async ({ data, context }) => {
    adminOnly(context.user);
    const base44 = context.getBase44();
    const draft = await base44.asServiceRole.integrations.Core.InvokeLLM({
      prompt: OUTREACH_PROMPT({ prospectName: data.prospect_name, notes: data.notes }),
      response_json_schema: {
        type: "object",
        properties: {
          subject: { type: "string" },
          body: { type: "string" },
        },
        required: ["subject", "body"],
      },
    });

    return {
      subject: String(draft?.subject || "").slice(0, 180),
      body: String(draft?.body || "").slice(0, 4000),
    };
  });

export const sendOutreachEmail = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    outreachInput.extend({
      subject: z.string().min(3).max(180),
      body: z.string().min(20).max(4000),
    }),
  )
  .handler(async ({ data, context }) => {
    adminOnly(context.user);
    const base44 = context.getBase44();
    const record = {
      prospect_name: data.prospect_name || "",
      prospect_email: data.prospect_email,
      subject: data.subject,
      body: data.body,
      sent_by: context.user.email || "",
      sent_at: new Date().toISOString(),
    };

    try {
      const result = await sendProspectEmail(base44, {
        to: data.prospect_email,
        subject: data.subject,
        body: data.body,
      });

      if (result?.success === false) {
        throw new Error(result.message || "The mail service refused this address.");
      }

      await base44.asServiceRole.entities.OutreachEmail.create({ ...record, status: "sent" });
      return { success: true };
    } catch (error) {
      const message = String(error?.message || "The email could not be sent.").slice(0, 300);
      await base44.asServiceRole.entities.OutreachEmail.create({ ...record, status: "failed", note: message });
      return { success: false, message };
    }
  });

export const listOutreachEmails = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    adminOnly(context.user);
    const page = await context
      .getBase44()
      .entities.OutreachEmail.filter({}, { limit: 30, sort: "-created_date" });
    return page.items || [];
  });

const campaignInput = z.object({
  template_id: z.enum(TEMPLATE_IDS),
  sender_name: z.string().max(80).optional(),
  recipient_name: z.string().max(80).optional(),
  note: z.string().max(500).optional(),
});

const CAMPAIGN_PROMPT = ({ template, senderName, recipientName, note }) => `You write plain, warm email that helps someone share Georgia Senior Link, a free statewide directory of services for older adults in Georgia and the people who care for them.

Start from this message and rewrite it so it sounds like one person writing to another:
---
${fillTemplate(template, { senderName, recipientName })}
---
The reader is: ${template.audience}
${note ? `Personal detail to work in naturally: ${note}` : "No personal detail was given."}

Rules: keep it close to the same length. Plain language at a sixth grade reading level, respectful and specific, no hype, no exclamation marks, no em dashes, no bullet lists. Keep the link ${APP_URL} exactly as written. Sign off with ${senderName || "the sender's name"}. Return a subject line under 60 characters, or an empty string when the message is a text message meant for a phone.`;

export const draftCampaignMessage = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(campaignInput)
  .handler(async ({ data, context }) => {
    const template = getTemplate(data.template_id);
    const draft = await context.getBase44().asServiceRole.integrations.Core.InvokeLLM({
      prompt: CAMPAIGN_PROMPT({
        template,
        senderName: (data.sender_name || "").trim(),
        recipientName: (data.recipient_name || "").trim(),
        note: (data.note || "").trim(),
      }),
      response_json_schema: {
        type: "object",
        properties: {
          subject: { type: "string" },
          body: { type: "string" },
        },
        required: ["subject", "body"],
      },
    });

    return {
      subject: String(draft?.subject || "").slice(0, 180),
      body: String(draft?.body || "").slice(0, 4000),
    };
  });

export const logCampaignShare = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      template_id: z.enum(TEMPLATE_IDS),
      channel: z.enum(["email", "copy"]),
      recipient_count: z.number().int().min(0).max(20).optional(),
      subject: z.string().max(180).optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const template = getTemplate(data.template_id);
    return context.getBase44().entities.CampaignShare.create({
      template_id: template.id,
      template_name: template.title,
      subject: (data.subject || "").slice(0, 180),
      channel: data.channel,
      recipient_count: data.recipient_count || 0,
    });
  });

export const listMyCampaignShares = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const page = await context
      .getBase44()
      .entities.CampaignShare.filter({ created_by_id: context.user.id }, { limit: 12, sort: "-created_date" });
    return page.items || [];
  });