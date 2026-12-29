import { History } from "lucide-react";

const CHANNELS = {
  email: { label: "Opened in email app", color: "text-primary" },
  copy: { label: "Copied", color: "text-muted-foreground" },
};

const formatStamp = (value) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "America/New_York",
  });
};

export default function ShareHistory({ shares }) {
  return (
    <section className="card-quiet p-5">
      <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-foreground">
        <History className="h-4 w-4 text-primary" aria-hidden="true" /> Your recent shares
      </h2>
      <ul className="mt-3 space-y-2.5">
        {shares.map((share) => {
          const channel = CHANNELS[share.channel] || CHANNELS.copy;
          return (
            <li key={share.id} className="rounded-xl border border-border/70 p-3">
              <p className="text-[0.9rem] font-bold text-foreground">{share.template_name || "Message"}</p>
              <p className="mt-0.5 text-[0.8rem] text-muted-foreground">
                <span className={channel.color}>{channel.label}</span>
                {share.recipient_count ? ` · ${share.recipient_count} address${share.recipient_count === 1 ? "" : "es"}` : ""}
                {" · "}
                {formatStamp(share.created_date)}
              </p>
            </li>
          );
        })}
        {shares.length === 0 ? (
          <li className="text-[0.9rem] leading-relaxed text-muted-foreground">
            Messages you copy or open will be listed here, so you can send the same one again later.
          </li>
        ) : null}
      </ul>
    </section>
  );
}