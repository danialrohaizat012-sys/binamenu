# Shared Supabase backend
Decision recorded 2026-12-21.

## Project
- Supabase organization: ROI RESOURCES
- Project: Binalab (region ap-south-1, active healthy)
- Project URL: https://uqwmmlsjhuhgdqbyrkux.supabase.co
- BinaMenu app and marketing website, binalab.my, and selected future BinaLab products may share this project.
- Keep Merayap and legacy POS separate.

## Migration status
The two migrations under supabase/migrations were applied on 2026-12-21 to the previously empty Binalab project.
They are the source of truth for the installed schema. Do not run older supabase/schema.sql over this database. For a new project apply migration files in timestamp order.
Core app tables remain in public to preserve the existing app API; do not reuse these generic names for other products. New products must use separate explicitly granted schemas or namespaced objects.
binamenu_billing is a reserved private schema, not a finished billing system.
Use shared Auth identity with product-specific membership and authorization; do not assume an authenticated BinaLab user can administer BinaMenu. Menu images are public intentionally; payment receipts must use a separate private bucket.

## Verified in hosted PostgreSQL
Transactional fixture test: supabase/tests/shared_backend_smoke.sql.
PASS: anonymous public active menu only, anonymous provisioning denied, anonymous direct orders access denied; server-calculated order total; owner company/membership access; own item edits; another outlet's edit blocked; owners cannot modify plan. Fixture transaction rolled back. No test users, companies or outlets remain. menu-images bucket present; orders publication present.
Security advisors flag SECURITY DEFINER functions executable by clients: the order and status RPCs intentionally accept anonymous customers, and other RPCs enforce membership. RLS helpers should be moved to an unexposed schema and security/abuse testing repeated before production. Physical NFC, real app session, storage and realtime client verification still pending.

## Remaining before live payments
1. Configure Vercel BinaMenu app with NEXT_PUBLIC_SUPABASE_URL, project publishable/anon key (never the service_role key), and app's real NEXT_PUBLIC_SITE_URL. Test login, menu and NFC in mobile browser.
2. Implement serialized card routing, owner activation with separate product authorization, and Pro/POS features; the existing app only supports Lite and Smart.
3. Implement authenticated server-side checkout, immutable invoice lines, private receipts, bank transaction reconciliation, atomic activation, billing renewals, and admin verification according to websitebinamenu/docs/BILLING_ARCHITECTURE.md. No payment submission until integrated tests pass.
4. Set shared Auth signup/redirect policy deliberately for all products; do not globally disable signup merely because the older app requires admin-provisioned accounts. Set up product-specific authorization for each website.
5. Complete end-to-end QA and check advisors. No customer promotion or payment acceptance yet.

No credentials or business financial projections are included in this public repository.
