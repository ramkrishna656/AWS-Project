<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- App data lives in Lovable Cloud tables; `src/lib/store.ts` mirrors them into a client store and RLS policies are the real permission boundary (UI checks in `PERMISSIONS` only hide controls).
- Account creation goes through admin-checked server functions in `src/lib/accounts.functions.ts`; public sign-up is disabled so only admins create logins.
