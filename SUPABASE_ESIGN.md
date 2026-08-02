# E-sign setup (optional)

Share links work without Supabase (quote is packed into the URL). For short permanent links and signed-status tracking, add a Supabase project:

1. Create a project at [supabase.com](https://supabase.com)
2. Run the SQL in [`supabase/migrations/20260802180000_drone_shared_quotes.sql`](supabase/migrations/20260802180000_drone_shared_quotes.sql) in the SQL editor
3. Add to `.env` (local) and GitHub Actions secrets (Pages):

```
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=your_anon_key
```

4. Redeploy Pages

Signing UX mirrors Anchor: typed legal name + drawn signature + e-sign consent.
