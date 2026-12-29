// Manual entry on the Brazilian CRM forms. Provider IDs use a separate parser.
export function manualContactPhone(value?: string | null): string | null {
  const input = value?.trim();
  if (!input) return null;
  const phone = input.replace(/[\s().-]/g, "");
  if (/^\+[1-9]\d{7,14}$/.test(phone)) return phone;
  if (/^00[1-9]\d{7,14}$/.test(phone)) return "+" + phone.slice(2);
  const national = /^(?:1[1-9]|2[12478]|3[1-578]|4[1-9]|5[1345]|6[1-9]|7[134579]|8[1-9]|9[1-9])(?:9\d{8}|[2-5]\d{7})$/;
  if (national.test(phone)) return "+55" + phone;
  if (phone.startsWith("55") && national.test(phone.slice(2))) return "+" + phone;
  throw new Error("Informe o DDD e o telefone brasileiro ou use + e o DDI para outro país.");
}
