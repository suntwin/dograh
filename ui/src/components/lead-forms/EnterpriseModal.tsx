"use client";

import { ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { EnquiryConfirmation } from "./EnquiryConfirmation";
import { buildEnquiryMailto, openEnquiryDraft, optionLabel } from "./enquiryMailto";
import {
  EMPTY_ENTERPRISE_FIELDS,
  type EnterpriseFieldsValue,
  EnterpriseLeadFields,
} from "./EnterpriseLeadFields";
import { FormTrustLine } from "./FormTrustLine";
import { validateWorkEmail } from "./isPersonalEmail";
import {
  ENTERPRISE_DEPLOYMENT_OPTIONS,
  ENTERPRISE_DEPLOYMENT_SOURCES,
  ENTERPRISE_VOLUME_OPTIONS,
  type LeadSource,
} from "./leadFieldOptions";
import { LeadModalShell } from "./LeadModalShell";

interface EnterpriseModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  source: LeadSource;
  // Optional values to pre-fill when the modal opens (e.g. company name already
  // collected upstream). Backward-compatible: omitted = no prefill.
  prefill?: { company?: string };
}

export function EnterpriseModal({ open, onOpenChange, source, prefill }: EnterpriseModalProps) {
  const [value, setValue] = useState<EnterpriseFieldsValue>(EMPTY_ENTERPRISE_FIELDS);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [draftMailto, setDraftMailto] = useState<string | null>(null);

  // The deployment question is only surfaced for custom-volume / Contact-Us /
  // pricing-custom-volume entry points; elsewhere it is hidden and the draft
  // records enterprise deployment as Yes.
  const showDeployment = ENTERPRISE_DEPLOYMENT_SOURCES.includes(source);

  const reset = () => {
    setValue(EMPTY_ENTERPRISE_FIELDS);
    setEmailError(null);
    setDraftMailto(null);
  };

  const onFieldsChange = (patch: Partial<EnterpriseFieldsValue>) => {
    setValue((v) => ({ ...v, ...patch }));
    if ("workEmail" in patch) setEmailError(null);
  };

  // Seed company from prefill when the modal opens (don't clobber edits).
  const prefillCompany = prefill?.company;
  useEffect(() => {
    if (open && prefillCompany) {
      setValue((v) => (v.company ? v : { ...v, company: prefillCompany }));
    }
  }, [open, prefillCompany]);

  const baseValid =
    Boolean(value.name.trim()) &&
    Boolean(value.company.trim()) &&
    Boolean(value.jobTitle.trim()) &&
    Boolean(value.workEmail.trim()) &&
    Boolean(value.phone.trim()) &&
    Boolean(value.volume);

  const handleSubmit = () => {
    const err = validateWorkEmail(value.workEmail);
    if (err) { setEmailError(err); return; }
    if (!value.name.trim() || !value.company.trim() || !value.jobTitle.trim() || !value.phone.trim() || !value.volume) {
      toast.error("Please fill in all required fields");
      return;
    }
    const mailto = buildEnquiryMailto("Enterprise Enquiry", [
      { label: "Name", value: value.name },
      { label: "Company", value: value.company },
      { label: "Job Title", value: value.jobTitle },
      { label: "Work Email", value: value.workEmail },
      { label: "Phone", value: value.phone },
      { label: "Monthly Call Volume", value: optionLabel(ENTERPRISE_VOLUME_OPTIONS, value.volume) },
      {
        label: "Enterprise Deployment",
        value: showDeployment
          ? optionLabel(ENTERPRISE_DEPLOYMENT_OPTIONS, value.deployment)
          : "Yes",
      },
      { label: "Agent Goal", value: value.agentGoal },
    ]);
    openEnquiryDraft(mailto);
    setDraftMailto(mailto);
  };

  if (draftMailto) {
    return (
      <LeadModalShell
        open={open}
        onOpenChange={(o) => { if (!o) reset(); onOpenChange(o); }}
        icon={ShieldCheck}
        eyebrow="Enterprise"
        title="Enquiry ready"
        description="Send the draft from your email app, or write to us directly."
        primary={{ label: "Done", onClick: () => { reset(); onOpenChange(false); } }}
      >
        <EnquiryConfirmation mailto={draftMailto} />
      </LeadModalShell>
    );
  }

  return (
    <LeadModalShell
      open={open}
      onOpenChange={(o) => { if (!o) reset(); onOpenChange(o); }}
      icon={ShieldCheck}
      eyebrow="Enterprise"
      title="Book a Strategy Call"
      description="SSO, on-prem, data residency, committed volume. Tell us about your environment."
      primary={{ label: "Submit", onClick: handleSubmit, disabled: !baseValid }}
      secondary={{ label: "Cancel", onClick: () => onOpenChange(false) }}
      trustLine={<FormTrustLine />}
    >
      <EnterpriseLeadFields
        idPrefix="ent"
        value={value}
        onChange={onFieldsChange}
        showDeployment={showDeployment}
        emailError={emailError}
      />
    </LeadModalShell>
  );
}
