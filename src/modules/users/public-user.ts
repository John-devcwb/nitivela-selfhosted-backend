// Allowlist serializer: the user record carries localPasswordHash, which
// must never leave the API. Only screen fields are listed.
const PUBLIC_USER_FIELDS = [
  'id', 'email', 'firebaseUid', 'displayName', 'isPremium',
  'onboardingCompleted', 'onboardingRestartedAt', 'theme', 'baseCurrency',
  'locale', 'country', 'referralCode', 'dashboardPreferences',
  'lastRecurringProcessedMonth', 'lastRecurringProcessedAt',
  'preferencesUpdatedAt', 'createdAt', 'updatedAt',
] as const;

export function toPublicUser(user: Record<string, unknown>) {
  const pub: Record<string, unknown> = {};
  for (const field of PUBLIC_USER_FIELDS) {
    if (field in user) pub[field] = user[field];
  }
  return pub;
}

export const publicUserResponseSchema = {
  type: 'object',
  properties: {
    id: { type: 'string' },
    email: { type: 'string' },
    firebaseUid: { type: 'string' },
    displayName: { type: ['string', 'null'] },
    isPremium: { type: 'boolean' },
    onboardingCompleted: { type: 'boolean' },
    onboardingRestartedAt: { type: ['string', 'null'] },
    theme: { type: ['string', 'null'] },
    baseCurrency: { type: ['string', 'null'] },
    locale: { type: ['string', 'null'] },
    country: { type: ['string', 'null'] },
    referralCode: { type: ['string', 'null'] },
    dashboardPreferences: { type: ['object', 'null'], additionalProperties: true },
    lastRecurringProcessedMonth: { type: ['string', 'null'] },
    lastRecurringProcessedAt: { type: ['string', 'null'] },
    preferencesUpdatedAt: { type: ['string', 'null'] },
    createdAt: { type: 'string' },
    updatedAt: { type: 'string' },
  },
} as const;
