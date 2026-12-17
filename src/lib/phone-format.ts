/** Brazilian DDD + local number. Supports mobile, landline and pasted +55. */
export function formatBrazilPhone(value: string): string {
  let digits = value.replace(/\D/g, '');
  if (digits.length > 11 && digits.startsWith('55')) digits = digits.slice(2);
  digits = digits.slice(0, 11);
  if (!digits) return '';
  if (digits.length <= 2) return '(' + digits;
  const local = digits.slice(2);
  const prefixLength = local.length > 8 ? 5 : 4;
  const prefix = local.slice(0, prefixLength);
  const suffix = local.slice(prefixLength);
  return '(' + digits.slice(0, 2) + ')-' + prefix + (suffix ? '-' + suffix : '');
}
