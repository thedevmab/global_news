"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { getDictionary, type Locale } from "@/i18n";

const PHONE_REGEX = /^[+()0-9\s.-]{7,25}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function ContactForm({ locale }: { locale: Locale }) {
  const dict = getDictionary(locale);
  const formRef = useRef<HTMLFormElement>(null);
  const [status, setStatus] = useState<"idle" | "loading" | "ok" | "error">(
    "idle",
  );
  const [feedback, setFeedback] = useState("");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (status === "loading") return;

    const formEl = formRef.current;
    if (!formEl) return;
    const form = new FormData(formEl);

    const name = String(form.get("name") || "").trim();
    const email = String(form.get("email") || "").trim();
    const phone = String(form.get("phone") || "").trim();
    const subject = String(form.get("subject") || "").trim();
    const message = String(form.get("message") || "").trim();
    const website = String(form.get("website") || "");

    if (!name || !email || !subject || !message) {
      setStatus("error");
      setFeedback("Please fill in all required fields.");
      return;
    }
    if (name.length < 2) {
      setStatus("error");
      setFeedback("Full name must be at least 2 characters.");
      return;
    }
    if (!EMAIL_REGEX.test(email)) {
      setStatus("error");
      setFeedback("Please enter a valid email address.");
      return;
    }
    if (phone && (!PHONE_REGEX.test(phone) || phone.replace(/\D/g, "").length < 7)) {
      setStatus("error");
      setFeedback("Please enter a valid phone number.");
      return;
    }
    if (subject.length < 3) {
      setStatus("error");
      setFeedback("Subject must be at least 3 characters.");
      return;
    }
    if (message.length < 10 || message.length > 5000) {
      setStatus("error");
      setFeedback("Message must be between 10 and 5,000 characters.");
      return;
    }

    setStatus("loading");
    setFeedback("");

    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          fullName: name,
          name,
          email,
          phone,
          subject,
          message,
          website,
        }),
      });
      const data = (await res.json().catch(() => null)) as
        | { success?: boolean; ok?: boolean; message?: string; error?: string }
        | null;

      if (!res.ok || !data || data.success === false) {
        throw new Error(
          data?.message || data?.error || "Unable to submit your message. Please try again.",
        );
      }

      formEl.reset();
      setStatus("ok");
      setFeedback(dict.contact.success);
    } catch (err) {
      setStatus("error");
      setFeedback(
        err instanceof Error
          ? err.message
          : "Network error while sending your message. Please try again.",
      );
    }
  }

  return (
    <form ref={formRef} onSubmit={onSubmit} noValidate className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="contact-name">
          {dict.contact.name} <span className="text-gvn-red">*</span>
        </Label>
        <Input
          id="contact-name"
          name="name"
          autoComplete="name"
          minLength={2}
          maxLength={120}
          required
          disabled={status === "loading"}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="contact-email">
            {dict.contact.email} <span className="text-gvn-red">*</span>
          </Label>
          <Input
            id="contact-email"
            name="email"
            type="email"
            autoComplete="email"
            maxLength={254}
            required
            disabled={status === "loading"}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="contact-phone">{dict.contact.phone}</Label>
          <Input
            id="contact-phone"
            name="phone"
            type="tel"
            autoComplete="tel"
            placeholder="+251 911 000 000"
            maxLength={25}
            disabled={status === "loading"}
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="contact-subject">
          {dict.contact.subject} <span className="text-gvn-red">*</span>
        </Label>
        <Input
          id="contact-subject"
          name="subject"
          minLength={3}
          maxLength={200}
          required
          disabled={status === "loading"}
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="contact-message">
          {dict.contact.message} <span className="text-gvn-red">*</span>
        </Label>
        <Textarea
          id="contact-message"
          name="message"
          minLength={10}
          maxLength={5000}
          required
          rows={6}
          disabled={status === "loading"}
        />
      </div>

      <input
        type="text"
        name="website"
        className="hidden"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
      />

      <Button type="submit" disabled={status === "loading"}>
        {status === "loading" ? dict.contact.submitting : dict.contact.submit}
      </Button>

      {feedback ? (
        <p
          className={`rounded-md px-3 py-2 text-sm ${
            status === "error"
              ? "bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300"
              : "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
          }`}
          role={status === "error" ? "alert" : "status"}
        >
          {feedback}
        </p>
      ) : null}
    </form>
  );
}
