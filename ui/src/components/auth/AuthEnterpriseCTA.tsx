"use client";

// Enterprise call-to-action rendered inside the auth brand panel. Opens the
// same in-app Enterprise enquiry modal used after login. Submitting opens a
// mailto draft to hello@ringya.ai. Shared by the Stack Auth handler and the
// local auth pages.

import { useState } from "react";

import { EnterpriseModal } from "@/components/lead-forms/EnterpriseModal";
import { Button } from "@/components/ui/button";

export function AuthEnterpriseCTA() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        variant="outline"
        onClick={() => setOpen(true)}
        className="w-full border-white/20 bg-white/5 text-zinc-100 hover:bg-white/10 hover:text-white"
      >
        Enterprise Enquiry
      </Button>
      <EnterpriseModal open={open} onOpenChange={setOpen} source="auth_page" />
    </>
  );
}
