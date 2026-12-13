/* Server-only roster search. Construct with a trusted Supabase service client;
   never ship service credentials to a browser. */
export function createSupabaseDirectory(admin) {
  if (!admin?.from) throw new Error('A server database client is required.');
  return {
    async search(value) {
      if (typeof value !== 'string') return [];
      const query = value.trim();
      if (query.length < 2 || query.length > 80) return [];
      // Treat wildcard characters in an athlete name as literals.
      const literal = query.replace(/[\\%_]/g, '\\$&');
      const { data, error } = await admin.from('grit_athletes')
        .select('id,display_name').ilike('display_name', `%${literal}%`)
        .order('display_name', { ascending: true }).limit(10);
      if (error || !Array.isArray(data)) throw new Error('Roster search unavailable.');
      return data.map(row => ({ id: row.id, name: row.display_name }));
    }
  };
}
