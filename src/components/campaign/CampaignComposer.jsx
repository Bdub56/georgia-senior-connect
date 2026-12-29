import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useRouter } from "@tanstack/react-router";
import { toast } from "sonner";
import { Check, Copy, Info, Loader2, Mail, RotateCcw, Sparkles } from "lucide-react";
import { fillTemplate } from "@/lib/campaign-templates";
import { draftCampaignMessage, logCampaignShare } from "@/lib/server-fns";

const inputClass =
  "mt-1.5 h-12 w-full rounded-xl border-2 border-border bg-card px-4 text-base focus:border-primary focus:outline-none";

const copyText = async (text) => {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(area);
    return ok;
  }
};

export default function CampaignComposer({ template, user }) {
  const router = useRouter();
  const draftFn = useServerFn(draftCampaignMessage);
  const logFn = useServerFn(logCampaignShare);

  const [senderName, setSenderName] = useState(user?.full_name || "");
  const [recipientName, setRecipientName] = useState("");
  const [note, setNote] = useState("");
  const [recipients, setRecipients] = useState("");
  const [subject, setSubject] = useState(template.subject || "");
  const [body, setBody] = useState(() =>
    fillTemplate(template, { senderName: user?.full_name || "", recipientName: "" }),
  );
  const [copied, setCopied] = useState(false);

  const addressList = recipients
    .split(/[,;\s]+/)
    .map((value) => value.trim())
    .filter((value) => value.includes("@"))
    .slice(0, 20);

  const logMutation = useMutation({
    mutationFn: (data) => logFn({ data }),
    onSuccess: () => router.invalidate(),
  });

  const draftMutation = useMutation({
    mutationFn: () =>
      draftFn({
        data: {
          template_id: template.id,
          sender_name: senderName.trim(),
          recipient_name: recipientName.trim(),
          note: note.trim(),
        },
      }),
    onSuccess: (result) => {
      setSubject(result?.subject || "");
      setBody(result?.body || "");
      toast.success("Personalized message ready");
    },
    onError: (error) => toast.error(error?.message || "The message could not be written."),
  });

  const refill = () => {
    setSubject(template.subject || "");
    setBody(fillTemplate(template, { senderName, recipientName }));
    toast.success("Template text restored");
  };

  const handleCopy = async () => {
    const text = subject.trim() ? `Subject: ${subject.trim()}\n\n${body}` : body;
    const ok = await copyText(text);
    if (!ok) {
      toast.error("Your browser blocked the copy. Select the text and copy it by hand.");
      return;
    }
    setCopied(true);
    toast.success("Message copied");
    setTimeout(() => setCopied(false), 2000);
    logMutation.mutate({ template_id: template.id, channel: "copy", recipient_count: 0, subject: subject.trim() });
  };

  const openMailApp = () => {
    const params = [];
    if (subject.trim()) params.push(`subject=${encodeURIComponent(subject.trim())}`);
    params.push(`body=${encodeURIComponent(body)}`);
    if (addressList.length) params.push(`bcc=${encodeURIComponent(addressList.join(","))}`);
    window.location.href = `mailto:?${params.join("&")}`;
    logMutation.mutate({
      template_id: template.id,
      channel: "email",
      recipient_count: addressList.length,
      subject: subject.trim(),
    });
  };

  return (
    <section className="card-quiet p-5 sm:p-6">
      <h2 className="font-display text-lg font-semibold text-foreground">2. Make it yours</h2>
      <p className="mt-1 text-[0.88rem] leading-relaxed text-muted-foreground">
        Add the names and one personal detail. The template text is already filled in below, and you can
        change any word of it.
      </p>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="campaign-recipient" className="text-[0.85rem] font-bold text-foreground">
            Who are you writing to? <span className="font-normal text-muted-foreground">(optional)</span>
          </label>
          <input
            id="campaign-recipient"
            value={recipientName}
            onChange={(event) => setRecipientName(event.target.value)}
            placeholder="Aunt Ruth, or the Tuesday group"
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor="campaign-sender" className="text-[0.85rem] font-bold text-foreground">
            Your name for the sign-off
          </label>
          <input
            id="campaign-sender"
            value={senderName}
            onChange={(event) => setSenderName(event.target.value)}
            placeholder="Your name"
            className={inputClass}
          />
        </div>
      </div>

      <div className="mt-4">
        <label htmlFor="campaign-note" className="text-[0.85rem] font-bold text-foreground">
          Anything personal to work in? <span className="font-normal text-muted-foreground">(optional)</span>
        </label>
        <textarea
          id="campaign-note"
          rows={2}
          value={note}
          onChange={(event) => setNote(event.target.value)}
          placeholder="My dad uses the rides program and it has been a big help."
          className="mt-1.5 w-full rounded-xl border-2 border-border bg-card px-4 py-3 text-base focus:border-primary focus:outline-none"
        />
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => draftMutation.mutate()}
          disabled={draftMutation.isPending}
          className="tap inline-flex items-center gap-2 rounded-xl border border-primary/25 bg-card px-4 py-3 text-[0.92rem] font-bold text-primary hover:bg-secondary disabled:opacity-60"
        >
          {draftMutation.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Sparkles className="h-4 w-4" aria-hidden="true" />
          )}
          {draftMutation.isPending ? "Writing…" : "Personalize with AI"}
        </button>
        <button
          type="button"
          onClick={refill}
          className="tap inline-flex items-center gap-2 rounded-xl px-3 py-3 text-[0.88rem] font-bold text-muted-foreground hover:bg-secondary"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" /> Start from the template again
        </button>
      </div>

      <div className="mt-6 border-t border-border/70 pt-5">
        <h3 className="font-display text-[1.05rem] font-semibold text-foreground">3. Review and share</h3>

        {template.channel === "email" ? (
          <>
            <label htmlFor="campaign-subject" className="mt-3 block text-[0.85rem] font-bold text-foreground">
              Subject
            </label>
            <input
              id="campaign-subject"
              value={subject}
              onChange={(event) => setSubject(event.target.value)}
              className={inputClass}
            />
          </>
        ) : null}

        <label htmlFor="campaign-body" className="mt-4 block text-[0.85rem] font-bold text-foreground">
          Message
        </label>
        <textarea
          id="campaign-body"
          rows={template.channel === "email" ? 14 : 7}
          value={body}
          onChange={(event) => setBody(event.target.value)}
          className="mt-1.5 w-full rounded-xl border-2 border-border bg-card px-4 py-3 text-[0.95rem] leading-relaxed focus:border-primary focus:outline-none"
        />

        {template.channel === "email" ? (
          <div className="mt-4">
            <label htmlFor="campaign-recipients" className="text-[0.85rem] font-bold text-foreground">
              Their addresses <span className="font-normal text-muted-foreground">(optional)</span>
            </label>
            <input
              id="campaign-recipients"
              value={recipients}
              onChange={(event) => setRecipients(event.target.value)}
              placeholder="ruth@example.com, group@example.org"
              className={inputClass}
            />
            <p className="mt-1.5 text-[0.8rem] text-muted-foreground">
              These go in the blind copy line, so nobody sees anyone else's address. Leave it empty to add
              them in your mail app.
            </p>
          </div>
        ) : null}

        <div className="mt-5 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="btn-accent tap inline-flex items-center gap-2 rounded-xl px-5 py-3.5 text-base font-bold"
          >
            {copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
            {copied ? "Copied" : "Copy the message"}
          </button>
          {template.channel === "email" ? (
            <button
              type="button"
              onClick={openMailApp}
              className="tap inline-flex items-center gap-2 rounded-xl border border-primary/25 bg-card px-5 py-3.5 text-base font-bold text-primary hover:bg-secondary"
            >
              <Mail className="h-4 w-4" aria-hidden="true" /> Open in my email app
            </button>
          ) : null}
        </div>

        <p className="mt-4 flex items-start gap-2 text-[0.82rem] leading-relaxed text-muted-foreground">
          <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          Nothing is sent from this page. The message opens in your own email app, so it comes from your
          address and people can reply to you. If your mail app shortens a long message, use Copy instead.
        </p>
      </div>
    </section>
  );
}