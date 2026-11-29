# v91-mobile — Star Phalanx decisions and rewards

Base v90-mobile bb3ff46c65e6c5a3b2a24dc836e2bf98e7e540f6; CI38235738271
success, Vercel7011722710Ready and mobile-test fast-forward confirmed.

Phalanx3.0 adds24 continuous formations/168 enemies, earlier announced directed
fire, double/triple fans, charged-enemy interruption decisions and falling
point/shield rewards. Optional recovery replaces automatic band healing.
Terminal scoring prevents target-driven early finish. V1/V2 remain reproducible;
registry and append-only adapter use the existing competitive pipeline.

[Rules, golden and browser evidence](../historico/STAR_PHALANX_V3.md). Native full wins
and defeats/restarts in both orientations; cancellation, blur and mid-game
rotation; no console errors. Full deterministic/history suite, typecheck/lint,
production build and diff checks pass. Exact CI/Vercel HEAD must pass before
safe normal mobile-test promotion. Hosted preview may be access protected;
interactive QA uses a local production build. No real auth/money activation.

The five-game request is implemented across v89–v91. General backlog,
provider configuration for public Mine and missing16avatar files remain tracked
in PRODUCT_BACKLOG_STATUS.md, without duplicating them here.

Publication follow-up: initial Vercel deployment for10711d7 failed. GitHub
exposes no build-log cause, and the environment has no Vercel inspection token.
The local production build passes. This ledger correction also triggers one
fresh provider attempt; mobile-test stays at validated v90 until exact-head
CI and VercelReady are confirmed. No credentials requested or introduced.
