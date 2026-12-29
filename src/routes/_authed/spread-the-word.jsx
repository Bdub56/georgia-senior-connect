import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Lightbulb, Printer, Users } from "lucide-react";
import { CAMPAIGN_TEMPLATES, getTemplate } from "@/lib/campaign-templates";
import { listMyCampaignShares } from "@/lib/server-fns";
import TemplatePicker from "@/components/campaign/TemplatePicker";
import CampaignComposer from "@/components/campaign/CampaignComposer";
import ShareHistory from "@/components/campaign/ShareHistory";

export const Route = createFileRoute("/_authed/spread-the-word")({
  ssr: false,
  loader: () => listMyCampaignShares(),
  head: () => ({
    meta: [
      { title: "Spread the word — Georgia Senior Link" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: SpreadTheWordPage,
});

const TIPS = [
  {
    icon: Users,
    title: "Send it to a few people, not a crowd",
    body: "A short note to someone you know works far better than a mass mailing, and your address stays out of spam folders.",
  },
  {
    icon: Lightbulb,
    title: "One personal line does the most work",
    body: "Say why you are sharing it. A sentence about your own family is what makes people open the link.",
  },
  {
    icon: Printer,
    title: "Print it for someone without email",
    body: "Copy the message into a document, print it large, and hand it over with the phone number for the ADRC line.",
  },
];

function SpreadTheWordPage() {
  const { user } = Route.useRouteContext();
  const shares = Route.useLoaderData();
  const [selectedId, setSelectedId] = useState(CAMPAIGN_TEMPLATES[0].id);
  const template = getTemplate(selectedId);

  return (
    <div className="wrap py-10">
      <p className="eyebrow">Spread the word</p>
      <h1 className="mt-2 font-display text-[2rem] font-semibold tracking-tight text-foreground sm:text-4xl">
        Share the directory with the people you know
      </h1>
      <p className="mt-2 max-w-2xl text-[0.95rem] leading-relaxed text-muted-foreground">
        Pick a ready-made message, add your own names, and send it to a friend, a caregiver group, a church,
        or a senior center. Every message already explains what the directory covers and where to find it.
      </p>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1.55fr_1fr] lg:items-start">
        <div className="space-y-6">
          <section className="card-quiet p-5 sm:p-6">
            <h2 className="font-display text-lg font-semibold text-foreground">1. Pick a message</h2>
            <p className="mt-1 text-[0.88rem] leading-relaxed text-muted-foreground">
              Six messages, each written for a different reader.
            </p>
            <TemplatePicker selectedId={selectedId} onSelect={setSelectedId} />
          </section>

          <CampaignComposer key={template.id} template={template} user={user} />
        </div>

        <div className="space-y-6">
          <ShareHistory shares={shares} />

          <section className="card-quiet p-5">
            <h2 className="font-display text-lg font-semibold text-foreground">How to make it land</h2>
            <ul className="mt-3 space-y-4">
              {TIPS.map((tip) => (
                <li key={tip.title} className="flex gap-3">
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary">
                    <tip.icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span>
                    <span className="block text-[0.92rem] font-bold text-foreground">{tip.title}</span>
                    <span className="mt-0.5 block text-[0.85rem] leading-relaxed text-muted-foreground">
                      {tip.body}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}