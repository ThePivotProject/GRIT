/* UI state for shared athlete enrollment. Verification and PIN enforcement are
   performed by the server; this module must not be used as authorization. */
export function createEnrollmentFlow(access) {
  let selected = null;
  let enrollmentToken = null;
  let stage = 'search';
  function requireStage(expected) {
    if (stage !== expected) throw new Error('Start again and follow each step in order.');
  }
  return {
    get stage() { return stage; },
    get selectedAthlete() { return selected && { ...selected }; },
    async search(query) {
      requireStage('search');
      return access.search(query);
    },
    select(athlete) {
      requireStage('search');
      if (!athlete || typeof athlete.id !== 'string' || typeof athlete.name !== 'string') throw new Error('Choose an athlete.');
      selected = { id: athlete.id, name: athlete.name };
      stage = 'chosen';
    },
    async requestVerification() {
      requireStage('chosen');
      await access.requestVerification(selected.id);
      stage = 'verify';
    },
    async verifyCode(code) {
      requireStage('verify');
      const result = await access.verifyEmailCode(selected.id, code);
      if (typeof result?.enrollment_token !== 'string' || !result.enrollment_token) throw new Error('Verification could not be completed.');
      enrollmentToken = result.enrollment_token;
      stage = 'set-pin';
    },
    async setPin(pin, confirmation) {
      requireStage('set-pin');
      if (pin !== confirmation) throw new Error('PINs do not match.');
      const result = await access.setPin(selected.id, enrollmentToken, pin);
      enrollmentToken = null;
      stage = 'complete';
      return result;
    },
    reset() { selected = null; enrollmentToken = null; stage = 'search'; }
  };
}
