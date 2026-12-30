-- Balance Star hiring: one application per candidate.
-- Do not delete or rewrite existing application rows.
--
-- 1) Supabase project balance-star-interview (vxnzdnuhuemwyanyogsd)
--    Table public.interview_applications already stores email and github_url.
--    This unique index is applied on that project.
create unique index if not exists interview_applications_email_normalized_uidx
  on public.interview_applications (lower(btrim(email)));

create unique index if not exists interview_applications_github_normalized_uidx
  on public.interview_applications (lower(btrim(github_url)))
  where github_url is not null and btrim(github_url) <> '';

-- 2) Live careers form on balance-star.com posts to the Cloudflare Worker:
--    POST /api/apply
--    Fields: fullName, email, education, currentRole, yearsExperience,
--    portfolioUrl, summary, privacyConsent, honeypot, challenge, turnstile.
--    That Worker source is not in this GitHub Pages repository, and the live
--    form fields do not match public.interview_applications. Apply the same
--    uniqueness rule on the Worker store that /api/apply writes to, for example:
--
--    create unique index if not exists applications_email_normalized_uidx
--      on applications (lower(trim(email)));
--
--    Then make POST /api/apply catch the unique violation and return HTTP 409:
--    { "error": "You've already applied — we'll be in touch." }
--
--    The careers UI already displays the API error message, so that response
--    text is what candidates will see. A browser-only check is not sufficient.
