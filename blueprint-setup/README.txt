UNPUBLISHED BLUEPRINT BUILD

vercel.json sets git.deploymentEnabled=false. Keep it until the owner authorises
deployment. This applies to the new branch only; main has not been modified.
No production or preview deployment is requested by this change.

Run tests from the repository root:
  node --test tests/blueprint-payment.test.cjs

The paid product ZIP is deliberately absent from this public repository.
Upload the separately supplied ZIP into the private Supabase bucket after setup.
All environment.example values are blank/example values, not credentials.
No live merchant integration has been verified yet.

Follow LAUNCH-CHECKLIST.txt, adding an explicit deployment decision before its
staging or public deployment steps. Remove the deployment-disable setting only
when the owner permits deployment. Keep live checkout disabled until verified.
