/**
 * Decide how an authenticated identity maps to a stored user.
 * An email already bound to another uid is a conflict, never a rebind:
 * relinking accounts requires an explicit, verified flow.
 */
export function resolveIdentity(
  existingByUid: { firebaseUid: string } | null,
  existingByEmail: { firebaseUid: string } | null
): 'existing' | 'create' | 'conflict' {
  if (existingByUid) return 'existing';
  if (existingByEmail) return 'conflict';
  return 'create';
}
