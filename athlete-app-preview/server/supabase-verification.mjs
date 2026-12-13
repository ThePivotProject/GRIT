/* Server-only Supabase email OTP adapter. The contact directory must contain
   coach-confirmed guardian addresses; grants must be random, short-lived and
   persisted atomically by the server-side grant store. */
export function createSupabaseVerification({ contacts, authClient, grants }) {
  if (!contacts?.guardianForAthlete || !authClient?.auth?.signInWithOtp || !authClient?.auth?.verifyOtp || !grants?.issue) throw new Error('Verification dependencies are missing.');
  return {
    async requestForAthlete(athleteId) {
      const contact = await contacts.guardianForAthlete(athleteId);
      if (!contact?.email) return; // Same caller response as a matched athlete.
      const { error } = await authClient.auth.signInWithOtp({ email: contact.email, options: { shouldCreateUser: true } });
      if (error) throw new Error('Could not send verification.');
    },
    async verifyForAthlete(athleteId, code) {
      const contact = await contacts.guardianForAthlete(athleteId);
      if (!contact?.email) return null;
      const { data, error } = await authClient.auth.verifyOtp({ email: contact.email, token: code, type: 'email' });
      if (error || !data?.user?.id || !data.user.email_confirmed_at || data.user.email?.toLowerCase() !== contact.email.toLowerCase()) return null;
      // The store must bind the grant to this athlete, consume it once, and
      // confirm the guardian association again when setting a PIN.
      return grants.issue({ athleteId, guardianUserId: data.user.id, contactRevision: contact.revision });
    }
  };
}
