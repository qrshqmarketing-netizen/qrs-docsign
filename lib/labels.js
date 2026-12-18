// Words for statuses, shared by the dashboard and the signing page
export const DOC_STATUS = { sent: 'Waiting for signatures', completed: 'Completed', declined: 'Declined', voided: 'Voided' };
export const SIGNER_STATUS = { pending: 'Not opened', viewed: 'Opened', signed: 'Signed', declined: 'Declined' };

export function shortDate(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleString('en-US', { timeZone: 'America/Los_Angeles', month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });
}
