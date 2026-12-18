"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { copyTextToClipboard } from "@/lib/clipboard";

import { openEnquiryDraft, RINGYA_ENQUIRY_EMAIL } from "./enquiryMailto";

interface EnquiryConfirmationProps {
  mailto: string;
}

export function EnquiryConfirmation({ mailto }: EnquiryConfirmationProps) {
  const [copied, setCopied] = useState(false);
  const addressMailto = `mailto:${RINGYA_ENQUIRY_EMAIL}`;

  const copyAddress = async () => {
    try {
      await copyTextToClipboard(RINGYA_ENQUIRY_EMAIL);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="space-y-4 text-sm leading-relaxed">
      <p>
        Your email app should have a draft ready. Send that message to finish
        this enquiry. If nothing opened, email us directly.
      </p>
      <div className="flex items-center justify-between gap-3 rounded-lg border border-border/70 bg-background px-3 py-2">
        <a
          href={addressMailto}
          className="font-medium text-foreground underline decoration-dashed underline-offset-4"
        >
          {RINGYA_ENQUIRY_EMAIL}
        </a>
        <Button type="button" variant="outline" size="sm" onClick={() => void copyAddress()}>
          {copied ? <Check /> : <Copy />}
          {copied ? "Copied" : "Copy"}
        </Button>
      </div>
      <p>
        <button
          type="button"
          onClick={() => openEnquiryDraft(mailto)}
          className="underline decoration-dashed underline-offset-4 hover:text-foreground"
        >
          Open the prepared draft again
        </button>
      </p>
    </div>
  );
}
