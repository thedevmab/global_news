"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Send } from "lucide-react";
import {
  campaignCreateAction,
  campaignSendAction,
  campaignTestSendAction,
} from "@/server/admin/actions";
import { AdminTable } from "@/components/admin/AdminTable";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export type SubscriberRow = {
  id: string;
  email: string;
  name: string | null;
  status: string;
  createdAt: string;
};

export type CampaignRow = {
  id: string;
  subject: string;
  status: string;
  createdByName: string;
  recipientCount: number;
  createdAt: string;
  sentAt: string | null;
};

export function NewsletterManager({
  subscribers,
  campaigns,
  sendingEnabled,
}: {
  subscribers: SubscriberRow[];
  campaigns: CampaignRow[];
  sendingEnabled: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [subject, setSubject] = useState("");
  const [bodyHtml, setBodyHtml] = useState("");
  const [testEmail, setTestEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const activeCount = subscribers.filter((s) => s.status === "ACTIVE").length;

  function createCampaign(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    startTransition(async () => {
      const result = await campaignCreateAction({
        subject: subject.trim(),
        bodyHtml: bodyHtml.trim(),
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setSubject("");
      setBodyHtml("");
      setMessage("Newsletter draft campaign created.");
      router.refresh();
    });
  }

  function runTestSend(id: string) {
    if (!testEmail.trim()) {
      setError("Enter a test email address first.");
      return;
    }
    setError(null);
    setMessage(null);
    startTransition(async () => {
      const result = await campaignTestSendAction(id, testEmail.trim());
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setMessage(`Test email sent to ${testEmail.trim()}.`);
      router.refresh();
    });
  }

  function runFullSend(id: string) {
    if (!window.confirm("Queue this campaign for all active subscribers?")) {
      return;
    }
    setError(null);
    setMessage(null);
    startTransition(async () => {
      const result = await campaignSendAction(id);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setMessage("Campaign queued for delivery.");
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-serif text-2xl font-semibold">Newsletter</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage subscribers ({activeCount} active / {subscribers.length}{" "}
            total) and editorial briefing campaigns.
          </p>
        </div>
        <Badge variant={sendingEnabled ? "success" : "muted"}>
          {sendingEnabled ? "SMTP Delivery Enabled" : "SMTP Delivery Disabled"}
        </Badge>
      </div>

      {error ? (
        <p
          className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300"
          role="alert"
        >
          {error}
        </p>
      ) : null}
      {message ? (
        <p className="text-sm text-muted-foreground" role="status">
          {message}
        </p>
      ) : null}

      <form
        onSubmit={createCampaign}
        className="space-y-4 rounded-md border border-border bg-background p-4"
      >
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Create briefing draft
        </h2>
        <div className="space-y-1.5">
          <Label htmlFor="campaign-subject">Subject line</Label>
          <Input
            id="campaign-subject"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Morning Briefing: Top Ethiopian & Horn of Africa Dispatches"
            required
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="campaign-body">Email HTML / summary</Label>
          <Textarea
            id="campaign-body"
            rows={4}
            value={bodyHtml}
            onChange={(e) => setBodyHtml(e.target.value)}
            placeholder="<p>Today's lead stories from Addis Ababa...</p>"
            required
          />
        </div>
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save draft campaign"}
        </Button>
      </form>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            Campaigns ({campaigns.length})
          </h2>
          <Input
            type="email"
            value={testEmail}
            onChange={(e) => setTestEmail(e.target.value)}
            placeholder="Test recipient email…"
            className="h-9 w-full max-w-xs text-sm"
          />
        </div>

        <AdminTable>
          <thead>
            <tr>
              <th>Subject</th>
              <th>Status</th>
              <th>Recipients</th>
              <th>Created</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {campaigns.map((c) => (
              <tr key={c.id}>
                <td data-label="Subject" className="font-medium">
                  {c.subject}
                </td>
                <td data-label="Status">
                  <Badge
                    variant={
                      c.status === "SENT"
                        ? "success"
                        : c.status === "TEST_SENT"
                          ? "accent"
                          : "muted"
                    }
                  >
                    {c.status}
                  </Badge>
                </td>
                <td data-label="Recipients">{c.recipientCount}</td>
                <td data-label="Created" className="text-xs text-muted-foreground">
                  {new Date(c.createdAt).toLocaleDateString()}
                </td>
                <td data-label="Actions">
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={pending || !sendingEnabled || c.status === "SENT"}
                      onClick={() => runTestSend(c.id)}
                    >
                      Send test
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      disabled={
                        pending ||
                        !sendingEnabled ||
                        c.status !== "TEST_SENT"
                      }
                      onClick={() => runFullSend(c.id)}
                    >
                      <Send className="mr-1 h-3.5 w-3.5" aria-hidden />
                      Send all
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
            {campaigns.length === 0 ? (
              <tr>
                <td
                  colSpan={5}
                  className="py-6 text-center text-sm text-muted-foreground"
                >
                  No campaigns yet. Create a briefing draft above.
                </td>
              </tr>
            ) : null}
          </tbody>
        </AdminTable>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
          Subscribers ({subscribers.length})
        </h2>
        <AdminTable>
          <thead>
            <tr>
              <th>Email</th>
              <th>Name</th>
              <th>Status</th>
              <th>Joined</th>
            </tr>
          </thead>
          <tbody>
            {subscribers.map((s) => (
              <tr key={s.id}>
                <td data-label="Email" className="font-medium">
                  {s.email}
                </td>
                <td data-label="Name">{s.name || "—"}</td>
                <td data-label="Status">
                  <Badge
                    variant={
                      s.status === "ACTIVE"
                        ? "success"
                        : s.status === "PENDING"
                          ? "warning"
                          : "muted"
                    }
                  >
                    {s.status}
                  </Badge>
                </td>
                <td data-label="Joined" className="text-xs text-muted-foreground">
                  {new Date(s.createdAt).toLocaleDateString()}
                </td>
              </tr>
            ))}
            {subscribers.length === 0 ? (
              <tr>
                <td
                  colSpan={4}
                  className="py-6 text-center text-sm text-muted-foreground"
                >
                  No subscribers yet.
                </td>
              </tr>
            ) : null}
          </tbody>
        </AdminTable>
      </section>
    </div>
  );
}
