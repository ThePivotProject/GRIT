/* Data access for a future authenticated athlete session.
   The database's row-level policies remain the authority on access. */
export function createAthleteDataClient(supabase) {
  if (!supabase?.auth?.getUser || !supabase?.from) throw new Error('An authenticated database client is required.');
  const validateId = id => {
    if (typeof id !== 'string' || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) throw new Error('Choose an athlete.');
  };
  const requireUser = async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data?.user) throw new Error('Please sign in to continue.');
    return data.user;
  };
  const limits = { grit_motto: 180, walk_up_song: 140, favorite_movie: 120, favorite_artist: 120, funniest_recent_moment: 280, funniest_grit_athlete: 100, grit_instructor_to_watch: 100 };
  return {
    async saveProfile(athleteId, changes) {
      validateId(athleteId);
      if (!changes || typeof changes !== 'object' || Array.isArray(changes)) throw new Error('Enter profile details to save.');
      const entries = Object.entries(changes);
      if (!entries.length || entries.some(([key, value]) => !Object.hasOwn(limits, key) || typeof value !== 'string' || [...value].length > limits[key])) throw new Error('Check the profile details and try again.');
      const user = await requireUser();
      const { data, error } = await supabase.from('grit_athlete_profile_details')
        .upsert({ athlete_id: athleteId, ...Object.fromEntries(entries), updated_by: user.id, updated_at: new Date().toISOString() }, { onConflict: 'athlete_id' })
        .select('athlete_id,grit_motto,walk_up_song,favorite_movie,favorite_artist,funniest_recent_moment,funniest_grit_athlete,grit_instructor_to_watch')
        .single();
      if (error || !data) throw new Error('Profile could not be saved. Please try again.');
      return data;
    },
    async loadTraining(athleteId, now = new Date()) {
      validateId(athleteId);
      await requireUser();
      const [homework, appointments] = await Promise.all([
        supabase.from('grit_homework_assignments').select('id,due_on,options,selected_option,assigned_at').eq('athlete_id', athleteId).order('assigned_at', { ascending: false }).limit(1),
        supabase.from('grit_appointments').select('starts_at').eq('athlete_id', athleteId).gte('starts_at', now.toISOString()).order('starts_at', { ascending: true }).limit(1)
      ]);
      if (homework.error || appointments.error) throw new Error('Training could not be loaded. Please try again.');
      return { homework: homework.data?.[0] ?? null, nextSession: appointments.data?.[0] ?? null };
    }
  };
}
