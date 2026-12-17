# Back-office build roadmap

- [x] Deliver the requested Super Admin/Admin panel, including server-side mobile sign-in and private identity lookup.
- [x] Use internal email aliases for standard Admin mobile sign-in and preserve existing profiles, roles, and permissions.
- [x] Verify build, mobile validation, safe sign-in errors, and permission rules.
- [ ] Verify successful admin access in the preview (blocked on an existing administrator password).
- [x] Confirm the owner-approved transfer of the single Super Admin role.
- [x] Transfer the single Super Admin role to the requested existing account.
- [ ] Add the dedicated email sign-in route and keep mobile sign-in limited to standard Admins.
- [ ] Verify Super Admin dashboard sections in the preview.
- [x] Build the Admin Jobs page with creation form, management table, and status controls.
- [ ] Add completion tracking and performance indicators to `/admin/jobs`.
- [ ] Build the staff dashboard with Available Jobs / My Claimed Jobs tabs and claim-gated details.
- [ ] Show job cash reward and points details on staff job cards.
- [ ] Fix the staff claim button by supplying the verified staff ID to the atomic job-claim RPC.
- [x] Confirm a separate staff mobile sign-in while keeping Admin sign-in restricted to administrators.
- [ ] Build `/staff/login` with mobile sign-in and role-checked access to `/staff`.
- [ ] Diagnose and reduce reported site-wide and Admin performance issues.
- [ ] Add `/admin/analytics` with staff login activity, active-staff, completion-speed, revocation-rate, and common operational KPIs.
- [ ] Record successful staff sign-ins and job claim/revoke/completion events for analytics, then verify the dashboard and access controls.
