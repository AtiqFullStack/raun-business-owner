import type { DemandBooking } from '../services/demandBookingService';
import { translate } from '../i18n';

type BookingState = Pick<
  DemandBooking,
  'status' | 'ownerDecision' | 'cancelledBy'
>;
export const canContactCustomer = (booking: BookingState) =>
  ['pending', 'confirmed', 'in_progress'].includes(booking.status);
export function ownerBookingPresentation(booking: BookingState) {
  switch (booking.status) {
    case 'pending':
      return {
        label: translate('booking.presNew'),
        description: translate('booking.presNewDesc'),
        color: '#945A12',
        background: '#FFF5DF',
      };
    case 'confirmed':
      return {
        label: translate('booking.presAccepted'),
        description: translate('booking.presAcceptedDesc'),
        color: '#21674E',
        background: '#E8F5ED',
      };
    case 'in_progress':
      return {
        label: translate('booking.presOngoing'),
        description: translate('booking.presOngoingDesc'),
        color: '#315D9B',
        background: '#EBF2FC',
      };
    case 'completed':
      return {
        label: translate('booking.presCompleted'),
        description: translate('booking.presCompletedDesc'),
        color: '#21674E',
        background: '#E8F5ED',
      };
    case 'cancelled':
      return {
        label:
          booking.ownerDecision === 'rejected'
            ? translate('booking.presDeclined')
            : booking.cancelledBy === 'customer'
            ? translate('booking.presCustCancelled')
            : booking.cancelledBy === 'business_owner'
            ? translate('booking.presYouCancelled')
            : translate('booking.presCancelled'),
        description:
          booking.ownerDecision === 'rejected'
            ? translate('booking.presDeclinedDesc')
            : booking.cancelledBy === 'customer'
            ? translate('booking.presCustCancelledDesc')
            : booking.cancelledBy === 'business_owner'
            ? translate('booking.presYouCancelledDesc')
            : translate('booking.presCancelledDesc'),
        color: '#A2473D',
        background: '#FCEFEB',
      };
  }
}

export function ownerBookingReason(
  booking: Pick<DemandBooking, 'cancellationReason'>,
) {
  const reason = booking.cancellationReason?.trim() || '';
  return ['Declined by provider', 'Booking cancelled'].includes(reason)
    ? ''
    : reason;
}
