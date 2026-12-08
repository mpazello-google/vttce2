<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## App decisions
- Data lives in Lovable Cloud tables `interns` and `attendances`, scoped per signed-in user via RLS; the browser client reads/writes directly. Why: simple internal tool, RLS enforces ownership.
- Intern email normalization uses a shared, tested helper for creation and editing. Why: both forms persist blank contact addresses consistently.
- Voucher (VT) math lives in `src/lib/vale-transporte.ts` with tests in `src/test/`. Why: the payment rule (present days × daily fare) must stay testable.
- Sign-in: Google + Lovable; protected pages under `src/routes/_authenticated/`. Why: platform default.
- Validate new attendance against the monthly calendar in both the shared client predicate and a database trigger; retain deletion of historical entries. Why: disabled controls alone cannot enforce the rule for direct writes.
- Anonymous monthly attendance uses revocable random-token links and narrow security-definer RPCs through public server functions, never anonymous table grants; derive the intern, owner and month exclusively from the token. Why: recipients can access only their assigned monthly record.
- Opening the sharing dialog reuses the monthly attendance token or creates it if absent; revocation closes the dialog and clears its cache. Why: automatic preparation must not recreate a link immediately after revocation.
- Monthly reports use a pure, tested selection/month aggregator and lazy-loaded browser PDF export from authenticated panel data. Why: report totals stay testable without adding public data access or server-side PDF dependencies.
- Business-day setup from free text uses an authenticated server function calling the AI Gateway; results are sanitized by a tested helper and only saved after the user clicks Aplicar. Why: AI output must never write the calendar unreviewed.
