// Enquiry drafts stay on the visitor's machine. Nothing here calls a network API.

export const RINGYA_ENQUIRY_EMAIL = "hello@ringya.ai";

export interface EnquiryField {
  label: string;
  value: string;
}

function singleLine(value: string): string {
  return value.replace(/[\r\n\u0000-\u001F\u007F]+/g, " ").replace(/[ \t]{2,}/g, " ").trim();
}

/** mailto:hello@ringya.ai with a subject and one line per filled field. */
export function buildEnquiryMailto(subject: string, fields: readonly EnquiryField[]): string {
  const body = fields
    .map((field) => ({ label: field.label, value: singleLine(field.value) }))
    .filter((field) => field.value.length > 0)
    .map((field) => `${field.label}: ${field.value}`)
    .join("\r\n");
  return `mailto:${RINGYA_ENQUIRY_EMAIL}?subject=${encodeURIComponent(subject.trim())}&body=${encodeURIComponent(body)}`;
}

export function openEnquiryDraft(mailto: string): void {
  window.location.href = mailto;
}

export function optionLabel(
  options: readonly { value: string; label: string }[],
  value: string,
): string {
  return options.find((option) => option.value === value)?.label ?? value;
}
