function cleanFields(fields: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of fields) {
    const f = String(raw || "").trim();
    if (!f) continue;
    if (seen.has(f)) continue;
    seen.add(f);
    out.push(f);
  }
  return out;
}

function joinFields(fields: string[], isRTL: boolean): string {
  return cleanFields(fields).join(isRTL ? "، " : ", ");
}

export function missingFieldsMessage(fields: string[], isRTL: boolean): string {
  const list = joinFields(fields, isRTL);
  if (!list) {
    return isRTL
      ? "يرجى إكمال الحقول المطلوبة."
      : "Please complete the required fields.";
  }
  return isRTL
    ? `يرجى إكمال الحقول المطلوبة: ${list}.`
    : `Please complete the required fields: ${list}.`;
}

export function requiredFieldMessage(fieldName: string, isRTL: boolean): string {
  const label = String(fieldName || "").trim();
  if (!label) {
    return isRTL ? "حقل مطلوب." : "This field is required.";
  }
  return isRTL
    ? `الحقل مطلوب: ${label}.`
    : `Required field: ${label}.`;
}

export function invalidFieldMessage(
  fieldName: string,
  isRTL: boolean,
  details?: string
): string {
  const label = String(fieldName || "").trim();
  const extra = String(details || "").trim();

  if (label && extra) {
    return isRTL
      ? `قيمة غير صحيحة في ${label}: ${extra}`
      : `Invalid value in ${label}: ${extra}`;
  }
  if (label) {
    return isRTL ? `قيمة غير صحيحة في ${label}.` : `Invalid value in ${label}.`;
  }
  return isRTL ? "القيمة المدخلة غير صحيحة." : "The entered value is invalid.";
}
