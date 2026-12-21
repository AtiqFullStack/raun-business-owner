import { useLoyaltyAuth } from '../store/useLoyaltyAuth';

export const money = (cents: number) =>
  `${cents < 0 ? '-' : ''}B$ ${(Math.abs(cents) / 100)
    .toFixed(2)
    .replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`;
export const count = (n: number) =>
  String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
export const percent = (ratio: number) => `${Math.round(ratio * 100)}%`;

const MONTHS = {
  en: 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' '),
  ms: 'Jan Feb Mac Apr Mei Jun Jul Ogo Sep Okt Nov Dis'.split(' '),
};
/** Brunei time, the same as the portal shows, whatever the phone is set to. */
function bruneiParts(value: string | null | undefined) {
  const at = value ? new Date(value).getTime() : NaN;
  return Number.isNaN(at) ? null : new Date(at + 8 * 3_600_000);
}
export function day(value: string | null | undefined, language: 'en' | 'ms') {
  const d = bruneiParts(value);
  return d
    ? `${d.getUTCDate()} ${
        MONTHS[language][d.getUTCMonth()]
      } ${d.getUTCFullYear()}`
    : '-';
}
export function month(value: string, language: 'en' | 'ms') {
  return day(value, language).split(' ').slice(1).join(' ');
}
export function dayTime(value: string, language: 'en' | 'ms') {
  const d = bruneiParts(value);
  const two = (n: number) => String(n).padStart(2, '0');
  return d
    ? `${day(value, language)}, ${two(d.getUTCHours())}:${two(
        d.getUTCMinutes(),
      )}`
    : '-';
}

/** Full address of an image the portal stores as `/api/files/…`. */
export const portalImage = (url: string | null | undefined) =>
  !url
    ? null
    : /^(https?|data|file|content):/.test(url)
    ? url
    : `${useLoyaltyAuth.getState().portalUrl}${url}`;

/** The app page behind a portal link such as `/merchant/subscription`, used by notifications. */
export function loyaltyScreenFor(link: string | null | undefined) {
  const path = (link ?? '').split(/[?#]/)[0];
  const [, root, section, id, sub] = path.split('/');
  if (root !== 'merchant') return null;
  switch (section) {
    case 'programs':
      return id && id !== 'new'
        ? { name: 'LoyaltyProgramForm' as const, params: { programId: id } }
        : { name: 'LoyaltyPrograms' as const };
    case 'campaigns':
      return id && id !== 'new'
        ? { name: 'LoyaltyCampaignForm' as const, params: { campaignId: id } }
        : { name: 'LoyaltyCampaigns' as const };
    case 'subscription':
      if (id === 'checkout' && sub)
        return { name: 'LoyaltyCheckout' as const, params: { paymentId: sub } };
      if (id === 'invoices' && sub)
        return { name: 'LoyaltyInvoice' as const, params: { invoiceId: sub } };
      return { name: 'LoyaltySubscription' as const };
    case 'transactions':
      return { name: 'LoyaltyTransactions' as const };
    case 'customers':
      return { name: 'LoyaltyCustomers' as const };
    case 'analytics':
      return { name: 'LoyaltyAnalytics' as const };
    case 'staff':
      return { name: 'LoyaltyStaff' as const };
    case 'branches':
      return { name: 'LoyaltyBranches' as const };
    case 'settlement':
      return { name: 'LoyaltySettlement' as const };
    case 'settings':
      return { name: 'LoyaltyBusinessProfile' as const };
    default:
      return null;
  }
}
