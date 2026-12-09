/**
 * A save or delete a rule refused, with a Spanish message for staff (#170). Thrown by `src/utils/db/`; the admin's
 * actions pass its message on (`handleServerError` in src/lib/safeAction.ts), any other error becomes `failedMessage`.
 */
export class Refused extends Error {}

/** What staff read when an action fails for any reason other than a Refused rule. */
export const failedMessage = 'No se pudo guardar. Intente de nuevo.'
