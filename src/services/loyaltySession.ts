import { useAuth } from '../store/useAuth';
import { useLanguage } from '../store/useLanguage';
import { useLoyaltyAuth } from '../store/useLoyaltyAuth';
import {
  ensureOwnerLoyaltySession,
  isLoyaltyUnauthorized,
} from './loyaltyService';

/** Runs a portal call; an expired session is renewed once, so typed input is not lost. */
export async function withLoyaltySession<R>(
  call: () => Promise<R>,
): Promise<R> {
  try {
    return await call();
  } catch (err) {
    if (!isLoyaltyUnauthorized(err)) throw err;
    const { merchantId } = useLoyaltyAuth.getState();
    useLoyaltyAuth.getState().clearLoyaltySession();
    const session = await ensureOwnerLoyaltySession(
      useAuth.getState().token,
      useLanguage.getState().language,
    );
    if (!session) throw err;
    // Stay in the business the owner was working in.
    if (merchantId) useLoyaltyAuth.getState().setMerchantId(merchantId);
    return call();
  }
}
