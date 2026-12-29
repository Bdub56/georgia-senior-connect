import { Building2, Check, Church, HeartHandshake, MessageSquare, MessagesSquare, Users } from "lucide-react";
import { CAMPAIGN_TEMPLATES } from "@/lib/campaign-templates";

const ICONS = {
  heart: HeartHandshake,
  caregivers: Users,
  church: Church,
  center: Building2,
  group: MessagesSquare,
  text: MessageSquare,
};

export default function TemplatePicker({ selectedId, onSelect }) {
  return (
    <div className="mt-4 grid gap-3 sm:grid-cols-2">
      {CAMPAIGN_TEMPLATES.map((template) => {
        const Icon = ICONS[template.icon] || MessageSquare;
        const selected = template.id === selectedId;
        return (
          <button
            key={template.id}
            type="button"
            onClick={() => onSelect(template.id)}
            aria-pressed={selected}
            className={`tap flex items-start gap-3 rounded-xl border-2 p-4 text-left transition-colors ${
              selected
                ? "border-primary bg-secondary/70"
                : "border-border/80 bg-card hover:border-primary/40 hover:bg-secondary/40"
            }`}
          >
            <span
              className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                selected ? "bg-primary text-primary-foreground" : "bg-secondary text-primary"
              }`}
            >
              <Icon className="h-[1.15rem] w-[1.15rem]" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-1.5 text-[0.95rem] font-bold text-foreground">
                {template.title}
                {selected ? <Check className="h-4 w-4 text-primary" aria-hidden="true" /> : null}
              </span>
              <span className="mt-0.5 block text-[0.78rem] font-semibold uppercase tracking-wide text-muted-foreground">
                {template.audience}
              </span>
              <span className="mt-1.5 block text-[0.88rem] leading-relaxed text-foreground/75">
                {template.blurb}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}