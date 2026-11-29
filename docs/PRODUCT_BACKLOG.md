# Product evolution — current scope and recoverable versions

## Baseline and execution

Stable recovery point: `v18-mobile` at
`6edf319f06a34936ddca7dc84e86b63591c35982`. Product work started on
`v19-mobile`; continue from the latest validated published version. Preserve
all historical vXX-mobile branches. Update `mobile-test` only by normal safe
fast-forward after tests, CI and a ready Vercel deployment; never force-push or
rewrite valid history. Do not apply the quarantined v17-based working copy wholesale.

This document records product scope and dependencies. `lib/games.ts` remains
the runtime registry. Follow `GAME_PROFESSIONALIZATION_CYCLE.md` for each game:
audit, implement one bounded change, deterministic/specific tests, typecheck,
build, mobile/browser QA, review provenance, and commit. Continue with the next
unit unless an architecture, fairness, security, compatibility or data decision
needs the owner's input. Passing automation does not replace human device QA.

Production integration priorities were reviewed against the actual v97 code on
15 October 2026: [architecture findings and delivery units](PRODUCTION_ARCHITECTURE_REVIEW.md).
This review does not activate real identity, money or settlement.

v98 connects the compatible public-game path under explicit PostgreSQL training:
[ADR007](adr/007-durable-public-attempts.md) and
[integration/security/remaining activation limits](PERSISTED_PUBLIC_MATCHES.md).
S3b/S4/S5 now have end-to-end training implementations; authenticated production
activation, ledger, hidden legacy migrations and real groups remain open.

Do not promote a legacy game to VERIFIED through presentation changes. Do not
change a published competitive core in place. Preserve historical verifier
adapters and their golden fixtures. No new third-party code or assets have
been imported in the initial catalogue retirement unit.

## Shared infrastructure audit and decision gate

Keep and extend these existing boundaries:

- Registry and lazy loading: `lib/games.ts`, `components/GameLoader.tsx`.
- Reproducible generators: `lib/deterministic/seeded.ts`; audit the small legacy
  challenge catalogues in `lib/deterministic/challengeSets.ts` before migration.
- Versioned pure cores: `lib/verified/*Core.v*.ts`.
- Input validation and canonical serialization: `inputValidation.ts`,
  `canonical.ts`; do not introduce another RNG, serializer or replay engine.
- Shared client attempt lifecycle: `useVerifiedAttempt.ts`.
- Server manifest/ticket and append-only verifier dispatch:
  `lib/server/verifiedMatch.ts`, `lib/server/gameVerifiers.ts`.
- Existing golden, invalid-input and 60/120/144 Hz tests:
  `scripts/verify-competitive-games.ts`.

The current start endpoint creates an independent random-seed manifest and a
new `demo-player` in slot A on every call. It does not create/recover one
persisted match for two authenticated participants. Manifest V2 has no
scenario identifier. Stake/target arrive from the browser. The verify endpoint
replays the core correctly, but neither consumes an attempt atomically nor
persists the result; retrying can create another verification id. The shared
hook now protects verification with single-flight, terminal caching and generation
cancellation (v20). Durable server attempt consumption is still pending. Wallet,
opponents and groups remain demonstrations. The ranking now separates an
unconfigured real-source API from isolated, explicitly selected demo data (v31).

**Decision gate before activating the production match contract:** define
the authenticated player boundary and the durable match/attempt repository.
The target database is PostgreSQL, never production SQLite or process memory.
Missing database/auth configuration must fail closed for real competition;
any in-memory adapter must be explicitly demo/test-only. Confirm the migration
boundary before changing acceptance rules. The owner accepted the compatible
V3 migration by units; see `adr/005-versioned-scenarios.md`. Production identity
and database service configuration are still required before real matches.

Proposed units, each with its own validation and commit:

| Unit | Scope | Dependency / acceptance |
| --- | --- | --- |
| S1 | Contract and compatibility fixtures implemented in `6a75815` | V2 still issued/accepted; signed V2 hashes and frozen cores preserved; ADR 005 accepted |
| S2 | Shared seed-based scenario mapping implemented | `SCENARIO_CATALOGUE.md`; 65,536 identifiers, pinned generator and tested bounds; selection helper not yet connected to real matches |
| S3a | Staged immutable match repository and PostgreSQL schema | `MATCH_PERSISTENCE.md`; trusted opaque identities, both slots, local/CI DB tests; no HTTP activation or production configuration |
| S3b | Atomic attempt/result persistence | S3a; idempotent consumption and retries, same manifest binding; independent of auth/DB vendors, no real competition activation |
| S4 | Server-issued shared match scenarios | S1–S3; both participants recover the same manifest; no client-selected competitive seed, target or rules; enforce membership |
| S5 | Single result per attempt and lifecycle protection | S3–S4; atomic replay verification/result persistence, idempotent retry, cancellation/generation checks, double-submit tests |
| S6 | Integrate current VERIFIED games with shared scenarios | One game per unit; keep frozen cores/adapter archive; fixture and scheduling equivalence |
| R1 | PostgreSQL read-only ranking repository staged in v31 | Snapshot-pinned keyset pages, exact cents, EUR, public-key ties; real settled ledger/public-profile projection and activation still pending |
| R2 | Global net-profit ranking UI implemented in v31 | Visible shortcut/navigation; explicit source selection, bounded pages, no fabricated personal position; demo never replaces real-source data |
| B1 | Owner-supplied package audited | `RGPD_PACKAGE_AUDIT.md`; useful concepts identified, unsafe/incomplete templates excluded; no source imported |
| B2 | Integrate selected RGPD/backend parts | B1 and relevant server units; avoid duplicate auth, ledger, repositories or routing |

Global ranking aggregation across different game score scales is a product
decision, not an arbitrary sum of incomparable client scores. Profit requires
an authoritative settlement definition, including refunds and fees.

## Game units

The first independent unit removes 2048. Subsequent rule-changing units follow
the shared competition prerequisites. Within each row the units execute in
order, each separately audited and committed. Tuning a new version is allowed
before publication; published/versioned behavior stays immutable.

| Game | Ordered executable units | Competitive boundary |
| --- | --- | --- |
| 2048 | C1: retire registry entry, lazy import, component, cover and exclusive CSS; inspect group selection and persisted state | No server adapter or historical VERIFIED replay exists for this game; preserve historical licence notices |
| Dino Dash → Alien Dash | A1: rename visible/accessibility/cover text and space presentation; A2: versioned enemy/variable-height obstacle course; A3: life pickups and progression | Retain internal `dino-dash` identity and V1 replay; outcome changes require a new competitive version |
| Stack | K1: audit current projection/core; K2: new alternating X/Z placement core with 2-axis overlap and scoring; K3: 3D presentation and touch polish | Preserve Precision Stack V1/V2; a 3D projection alone does not implement perpendicular-axis gameplay |
| Tower Drop | T1: audit existing pendulum/release momentum/landing; T2: new version only for demonstrated physics improvement; T3: presentation/feedback | V2 already models pendulum and release momentum; do not replace it without measured reason |
| Jet Stream | J1: new version with variable gate widths and occasional two passages in one vertical; J2: deterministic life pickups; J3: pacing and mobile feedback | Preserve V1; collision, collectible locations and rules belong in new seeded core |
| Reaction Test → Shot Gallery | H1: pure multi-round recognition core and closed inputs; H2: versioned seeded colour/shape/number trials and aggregate scoring; H3: name, visual/input integration and verifier | Current five-round UI uses wall time and an average-based final bonus; it is not server verified |
| River Dash | D1: movement/carry/collision audit and reproducible incongruence fixture; D2: corrected pure movement core/verifier; D3: mobile readability and pacing | Fix logic before visuals; define road/river coordinate semantics explicitly |
| Serpent | N1: extract deterministic movement core and input/replay; N2: wrap in four directions and self-collision tests; N3: name and space visuals | Current grid edge death is a rule; wrapping is a versioned behavior change |
| Stack Shift | F1: piece/support/rotation/settling audit and fixtures; F2: corrected pure core/verifier; F3: space background and landing feedback | Validate support and collisions before visual polish |
| Orb Burst | O1: trajectory/board/scoring/input audit and pure core; O2: bounded deterministic difficulty/progression; O3: aim/feedback/readability polish | Preserve useful existing mechanics; verify launch inputs and collisions |
| Sky Hop | Y1: deterministic platform/movement core; Y2: seeded dynamic platform situations/progression; Y3: touch/camera/feedback | Device height and render rate must not determine landing/outcome |
| Pulse Runner | RETIRED in v28 per latest owner request | No runtime/import/asset/test references; historical branches preserved |
| Metro Shift | M1: deterministic lane/jump/collision core; M2: variety and progression; M3: orbital setting/presentation | Keep useful lane mechanics; shared scenario and input validation |
| Mine Grid | I1: board/reveal/flag/scoring audit and pure core; I2: seed-versioned level generation/progression; I3: readable mobile level UI | Test board validity and solvability policy; keep both participants' initial conditions identical |
| Solitaire Sprint | L1: space background only; L2: separate future pure card/action verifier audit | L1 does not change deck, inputs, scoring, layout or maturity |
| Brick Relay | E1: pure ball/paddle/collision/scoring core; E2: seeded stage progression/pacing; E3: feedback and touch | Quantized paddle inputs and fixed simulation; avoid device-dependent collision |
| Maze Rush | Z1: pure map/movement/pursuer core and verifier; Z2: readable seed-generated progression; Z3: mobile navigation/feedback | Validate reachability and pursuer rules before progression |
| Star Phalanx | W1: pure ship/projectile/enemy core and verifier; W2: enemies enter layer by layer with seeded increasing waves; W3: clarity/feedback | Spawn schedules belong to ticks/rules, never render timers |

New product additions from the latest owner request:

| Game | Units | Acceptance |
| --- | --- | --- |
| Billiards | Fast limited-shot variant; integer physics/aim/power inputs and server replay; mobile controls and seeded progressive positions/obstacles | Same scenario/rules for opponents; no full simulator or copied commercial assets |
| Darts | Skill-based aim/timing; deterministic scoring and server replay; progressively smaller/varied targets and mobile feedback | Fast intuitive first throws; same conditions for opponents |

Current completed units: 2048 retirement (v19); shared client lifecycle and Alien/Solitaire space visuals (v20); Stack V3 perpendicular geometry (v21); Tower V3 swing (v22); Jet V2 windows/lives (v23); Serpent wrap/core (v24); River V1 motion (v25); Orb launch bug (v26); River V2 novice opening/progression (v27); Pulse retirement (v28); Tower composition and Jet terminal feedback (v29); Stack camera/shadows/axis clarity (v30); honest global net-profit ranking preparation (v31); Orb V1 authoritative core, sector progression, original presentation and touch regression (v32). These are unit completions, not blanket claims that every game is commercially frozen.

The current completion/partial-work ledger is [PRODUCT_BACKLOG_STATUS.md](historico/PRODUCT_BACKLOG_STATUS.md).
It includes the validated v33–v52 units without repeating their implementation
records here. Sky Hop Y1–Y3 are implemented in v44 with a new integer core,
server replay, bounded progressive platforms, checkpoints and touch QA.
v45 adds registry-derived searchable game discovery, readable instructions and
coherent product navigation without changing competitive contracts.
Metro Shift M1–M3 follow in v46 using the same runtime and server verifier,
with a seeded 60-group course and three progressive sectors.
Brick Relay E1–E3 follow in v47 with four progressive sectors, directed rebounds,
three lives, armored/blast/moving bricks, authoritative replay and full touch QA.
v48 improves local-demo account readability, explicit fictitious money/actions,
empty states and information sections; the profit chart now aligns zero correctly.
Maze Rush Z1–Z3 follow in v49: fixed initial wall spawn, connected seeded sectors,
authoritative movement/pursuers/scoring, progressive pulses/shields and full touch QA.
Orbit Shift follows in v50 with a safe opening, 60 seeded gates, combined rings,
shields/pickups and common authoritative replay; full touch wins/losses/restarts.
Continue only with outstanding rows in that ledger. Human physical-device QA
and unconfigured production identity/ledger integration remain explicit limits.

Mine Grid hidden-information fairness requires a separate decision before VERIFIED promotion: public seeded layouts expose all mine positions. Audit hidden-state requirements for Solitaire as well. Keep existing maturity and training behavior while preparing a common proposal; do not silently claim that replay alone protects secret boards.

For vague requests such as “improve professionally”, the audit must produce a
bounded measurable unit (e.g. input latency, readability, solvable layouts,
collision ambiguity, deterministic progression) before editing. Product scope
must not be treated as a reason to rewrite an otherwise stable core.

## C1 audit and validation record

- Component/UI, input, scoring and lifecycle were co-located in
  `components/games/Merge2048.tsx`; local seeded events came from shared RNG.
- Integration was one `lib/games.ts` entry plus catalogue order. No dedicated
  route, server replay adapter, golden fixture or shared core depended on it.
- `GameLoader` derives lazy loaders from the registry. `DemoApp` and `GroupHub`
  derive individual/group selectors from `GAMES`; saved profile/group data
  does not persist a selected game or competition game list.
- Remove only the retired entry/module/cover/exclusive styling. Keep shared
  styles, deterministic utilities, other registry identities and all verifiers.
- Historical documentation/licence notices remain; current architecture docs
  point to this backlog instead of recommending 2048 migration.
- C1 validation passed: `pnpm check` (existing lint/typecheck and all
  deterministic replay/invalid-input/render-rate/golden fixtures), `pnpm build`,
  and `git diff --check`. No changes to cores, replay adapters, manifest,
  endpoints, dependency declarations or lockfile relative to v18.
- Chromium 151 smoke QA passed at 390×844 and 844×390: 19 catalogue entries,
  all covers loaded, no 2048 in individual/group selectors, all 19 lazy modules
  mounted/unmounted successfully, all five VERIFIED games started with their
  expected server-issued version, no application console errors or failed HTTP
  responses. This is integration smoke coverage, not full gameplay/device QA.
- Human mobile-device QA remains pending; no maturity promotion is claimed.

## Deployment policy follow-up

GitHub reported Vercel `success` for v18 and the initial v19 commit, but the
status description was `Canceled by Ignored Build Step`. No ready preview was
created for those commits. Do not interpret a successful Vercel comment check
or canceled status as a successful deployment.

`vercel.json` overrides the project's Ignored Build Step for versions containing
this configuration. The documented `ignoreCommand` exit code **1 continues
the build** (0 skips it). The explicit `exit 1` therefore allows Git previews
to build; it does not suppress CI or change the build/install commands,
authentication or deployment protection. `mobile-test` and v18 remain unchanged.

Reference: https://vercel.com/docs/project-configuration/vercel-json#ignorecommand

Piano Rush follows in v51 with a finite 48-note V2, protected learning phase,
three precision sectors, shields, common clock and authoritative replay. V1 stays
frozen; native touch wins/losses/restarts pass in both orientations.

v52 improves group demo clarity, configuration validation and actionable clipboard
feedback, with native touch league/tournament/start/exit QA in both orientations.
Solitaire audit identifies premature completion, incorrect natural-win status and
repeatable move score. Fix in a new version; reuse common hidden authority rather
than exposing future cards or enabling real competition with local storage.

## Revisión de producto · 9 octubre 2026

Solicitud vigente: un único nivel/recorrido continuo. Comparar altura o avance
real alcanzado, con menor tiempo autoritativo decimal en empates; NO crear una
conversión artificial puntos→niveles. Requiere contrato/métricas versionadas.

Tandas pendientes: segmentos Jet menos alineados; River con separación fluida;
añadir enemigo Sky; ampliar escenarios Mine y Solitaire con generación versionada;
Maze más fácil y continuo. Portadas deben representar la mecánica actual.
v53: entrada reducida a identidad/accesos, logo original desarrollado, Avatar con
ranking, catálogo sin títulos duplicados, CAMBIAR y retirada de coaching genérico.
Saturno compartido más elaborado, proyecciones Stack/Tower retiradas, nodos Maze
ampliados. Dardos V2 usa swipe ascendente sin botón, preservando V1. La transición
a resultados protege los controles 350 ms contra toques de finalización.
Validación incremental y evidencia en docs/releases/v53-mobile.md.

Siguen pendientes las mejoras de recorrido/dificultad/datasets indicadas arriba. No se declara Maze más fácil por ampliar
sus nodos. El alcance de altura/avance frente a puntuación requiere aclaración:
Stack, Stack/Tower o una métrica propia por juego; no se altera scoring histórico.

v54 amplía la superficie útil del tablero Stack Shift y sus piezas, conservando
física/core/replay V1. Victoria, derrota y reinicio táctiles comprobados; suelo y
botones no se solapan en vertical/horizontal. Solicitud de arena mayor resuelta.

v55 corrige el tramo visual inmóvil de los obstáculos Metro al entrar por el
horizonte: no era una pausa de la simulación. Proyección continua y regresión,
con reglas/core V1 conservados. Victoria completa, derrota y reinicio táctiles
con replay comprobados. Los restantes recorridos/datasets/métricas siguen abiertos.


v56 repara el bloqueo Sky tras romper baliza y volver al checkpoint. Core V2
restaura apoyos destruidos por delante del checkpoint conservando altura, score
y recogibles consumidos. V1/verificador/golden preservados. Ocho escenarios de
regresión pasan de bloqueo hasta TIME_LIMIT en V1 a victoria en V2. Partida
táctil con caída deliberada y recuperación llega a altura 75; derrota/reinicio
horizontal también pasan. El enemigo Sky sigue pendiente, no se da por incluido.


## Contrato de producto · continuación de v56

No crear niveles ni disfrazarlos de sectores: recorrido continuo con dificultad
progresiva. Mantener históricos reproducibles. No usar «demo» en frontend;
identificar sesión local, saldo ficticio, rivales simulados y datos de ejemplo.
El navegador debe enviar el registro de partida; el resultado sigue siendo
reconstruido por servidor para los VERIFIED.

v57: envío terminal inmediato antes de la animación, transporte conservado al
salir y callbacks antiguos descartados; textos frontend actualizados y etiquetas
de nivel eliminadas de juegos que ya eran continuos. La API verifica pero no
persiste de forma durable; siguen pendientes registros interrumpidos y los dos
legacy. No se declara cobertura universal.

Maze, Billar, Orb, Brick, River, Piano y Phalanx aún requieren eliminar resets o
pausas reales en versiones nuevas. Mine candidato privado requiere un campo por
partida antes de integración pública. El siguiente checkpoint aborda Maze.


v58 convierte Maze Rush en un solo laberinto continuo: V2 con apertura segura,
70 nodos grandes, giros anticipados y aviso de activación por perseguidor. Daño
conserva posición y nodos; no hay cambio de tablero, pausa ni nivel nuevo. V1 y
su golden quedan archivados. Validación/replays/QA en release v58; siguiente
unidad: envío común de registros de abandono, sin resultados ficticios.


v59 registra también abandonos mediante un prefijo reconstruido por el mismo
verificador. Receipt explícito sin resultado/durabilidad; terminal histórico sin
cambios. Checkpoint real por intento, transporte preservado, keepalive acotado y
renovación tras BFCache; ver ADR 006/release v59. Nuevas prioridades de producto
y garantías aún pendientes se mantienen en PRODUCT_BACKLOG_STATUS.md.

v60 retira coaching/instrucciones visibles, usa nombres de juego como acceso,
revisa portadas/fondo orbital y amplía otra vez Stack Shift conservando core V1.
Resultado muestra tiempo decimal real; scoring/desempate todavía no migrados.
Evidencia incremental en release v60 y pendientes en el ledger, sin duplicar
reglas competitivas ni afirmar dataset de 1000 por usar seeds distintas.


v61–v73 continúan las unidades pendientes: Piano y River sin resets, Jet con
cambios de altura más claros y Maze con lectura/cadencia pulidas; fondo/audio/Tower corregidos, Memoria añadida y después sin preview fotografiable, Alien con decisiones encadenadas, Billar y Orb continuos, Sky con marcianos/recuperación segura y Dardos con presencia/vuelo completos; Jet extiende las puertas a los bordes reales del canvas. Estado, evidencia y siguientes tareas se mantienen
en PRODUCT_BACKLOG_STATUS.md y sus releases; no se declara rotación1000 global
ni comparación por avance completadas.

Las nuevas solicitudes (fondo generado, mute fiable, base visible de Tower,
variedad de Alien y Memoria) se mantienen en PRODUCT_BACKLOG_STATUS.md.

## Product iteration · 2026-10-10

Latest owner feedback extends the existing units; it does not replace validated
work or authorize historical core edits. Resolve one game at a time. Follow the
status ledger for release evidence and unfinished work.

| Game | New acceptance requirement | Boundary |
| --- | --- | --- |
| Memoria | Remove the opening full-board photograph advantage; audit public seed/layout disclosure and use the existing private authority when compatible | No claim that hiding UI protects a public seed. Preserve V1; disclose remaining external-assistance limits and assess private persistence before public activation |
| Dardos | Dart visible from the initial aiming state, followed by a convincing flight and impact | Interpret “dado” as dart in the existing game; preserve skill-based aim/swipe and authoritative throws |
| Billar | Cue direction and pull distance follow one finger gesture; release shoots with that direction/power | Keep V2 physics and continuous table; version protocol/core if the nine-power/quantized-direction contract changes |
| Stack | Make alternating perpendicular movement unmistakable; verify actual X/Z alternation rather than reintroducing axis labels | Core V3 already alternates; presentation polish unless a concrete core defect is found |
| Tower Drop | Decorated launch platform; fixed-size incoming blocks, old blocks remain below as height grows | New competitive version for width/support/stability changes; preserve historical pendulum and V3 replay |
| Jet Stream | Gate bodies extend fully to both field boundaries | Preserve V4 gaps/collisions; match visible bodies to the existing authoritative geometry |
| Piano Rush | Recognizable real melodies, seven keys, direct touch underneath each falling lane | New version/protocol when necessary; original arrangements of public-domain compositions with documented provenance, no protected recordings |
| Alien Dash | More gradual platform-height decisions and optional routes/pickups | New core version if generation/rules change; preserve V1–V3 and the existing movement/replay |
| Orb Burst | Release-to-launch only, no launch button; smaller miss allowance | Fold into unpublished continuous V2: four misses initially, three after 54 original orbs; retest full wins/losses and historical V1 |
| Shot Gallery | Six unboxed colour/shape/number targets, less text, visible shot/impact per selected target | New version for option count, input bounds or trials; server identifies actual valid targets |
| Sky Hop | No fixed height goal; continuously generated course with gradual difficulty | New version preserving V1–V3; keep technical input/replay bounds explicit rather than silently claiming unbounded server work |
| Metro Shift | Faster, more varied decisions and greater depth | New core version; protect the opening learning window and solvable transition timing |
| Orbit Shift | Moderately stronger opening, slower subsequent difficulty ramp | New version for schedule/tolerances; retain deterministic paths and reaction margins |
| Solitaire / Mine Grid | Many different reproducible setups across attempts | Existing private-authority prerequisites remain; no fixed preset repeatedly presented, no client-selected competitive layout |

These requests are pending until both code and complete-play QA satisfy them.
Real auth, PostgreSQL activation, money and protected music are not introduced by
this iteration. Physical mobile follow-up remains useful and does not block work.

## Product iteration · mobile controls and variety

Owner feedback after v73: Star Phalanx UX inspired by proven arcade mechanics
(original implementation); Maze circular joystick; Stack Shift twelve original
pieces (identity to confirm); varied Mine/Solitaire setups; larger Serpent
controls/field and slightly slower movement; authoritative Brick speed button;
Solitaire pre-game presentation; ranking screen within Avatar. These extend the
existing ledger, not historical core contracts. Validate one game at a time.

v74–v75 cierran el joystick circular de Maze y el control/campo ampliados de
Serpent con una pequeña reducción versionada de cadencia. Replays históricos
intactos; evidencia en releases y estado restante en el ledger.

v76 integra la pantalla completa de ranking dentro de Avatar y presenta
Solitaire con una portada original congruente con su mesa espacial. Conserva
ranking independiente y fuentes; no declara reparados los repartos legacy.

v77 mejora lectura/impacto de Star Phalanx con arte propio y QA de partidas
completas. Sus pausas/oleadas siguen pendientes de coreV2 continuo; no se
confunde pulido visual con cumplimiento de esa evolución competitiva.

Checkpoint v78 cierra Brick Relay continuo y botón de aceleración mediante core
2.0.0, inputs BOOST_DOWN/UP, replay y QA táctil completa. Conserva V1. Corrige
el último destino perdido en arrastres durante cooldown mediante opt-in en el
controlador común; no modifica semánticas de otros juegos. Mine/Solitaire,
Phalanx continuo y la identidad de doce piezas siguen en el ledger activo.

Checkpoint v79 cierra Phalanx continuo mediante core2.0.0, manteniendo formación
progresiva y presentaciónv77, proyectiles/relojes entre capas y el verificadorV1.
QA completa, inputs, golden y render en ambas versiones. Los pendientes privados
Mine/Solitaire y doce piezas se mantienen en el ledger, sin asumir cierre público.

Checkpoint v80 prepara Mine privado2.0 continuo con1000tableros distintos/resolubles
y el generador/proyección privado candidato Solitaire con1000repartos distintos.
V1 y catálogos legacy permanecen intactos. No cierra variedad visible pública,
resolubilidad/core Solitaire ni integración durable: la autoridad local sigue
bloqueada en Vercel. La identidad de doce piezas Stack Shift aún necesita respuesta;
el core actual tiene seis formas propias, no siete tetrominós. Detalle vivo en el ledger.


## Nueva unidad: juegos originales de saldo ficticio y lanzamiento

Galactic Slot: tres franjas de ocho símbolos con orden fijo por escenario,
configuración inicial emitida por servidor, avances ajustables, tabla de premios,
100€ ficticios iniciales, 5€ por tirada y cierre en tres minutos o saldo cero.
La métrica terminal es saldo ficticio y nunca liquida dinero de plataforma.
Implementación inicial v81; evidencia y estado de validación en el ledger.

Galactic Roulette v82: rueda europea y lanzamiento controlado por el
jugador con movimiento reproducible, apuestas usuales y saldo ficticio; 5€ por
tirada y cierre en tres minutos o insolvencia. Core versionado y replay común.

Galactic Birds v83: juego original de lanzamiento y demolición por física
reproducible. Puede inspirarse en mecánicas del género; no copiar personajes,
marca, niveles, gráficos, audio ni código protegido de Angry Birds.

La última solicitud previa mantiene pendientes Mine público variado, Phalanx más
largo/variado, Maze más amplio con coleccionables y movimiento expresivo, Metro
con mayor profundidad de corredor, retirar Ranking de navegación inferior y
selección de las16 imágenes deseadas (no adjuntas). No sustituye sus garantías
competitivas ni declara esos puntos completados con los candidatos privados.


Checkpoint v81 añade Galactic Slot con saldo ficticio y replay/QA completo;
CI y Vercel correctos, mobile-test avanzó por fast-forward. Checkpoint v82 añade
Galactic Roulette europea de cero único, una apuesta por lanzamiento, fricción
entera y saldo ficticio reproducible. No conecta bancos ni ledger real.
Checkpoint v83 incorpora Birds original continuo con replay y QA táctil completos,
y estabiliza callbacks Slot/Roulette al cambiar sonido sin alterar sus cores V1.
La aceptación en dispositivos físicos y el backlog anterior permanecen abiertos.

La solicitud posterior a v83 retira Memoria (históricos preservados), pide el
título de identidad blanco y16imágenes aún no recibidas, tipos/cola/estructuras
visibles en Birds, apuestas visibles y verde/azul/cero blanco con potencia/sentido
en Roulette,20tiradas con suma cruda y vuelo10m en Dardos, River sin meta de filas
y variación visible del Mine público. Galactic Shot no se modifica por aclaración.
v84 resuelve retirada/título y presentación/control Roulette sin cambiar su core;
las restantes unidades se siguen en PRODUCT_BACKLOG_STATUS.md.

v85 introduce Dardos3.0: veinte tiradas, suma clásica sin bonus/objetivos, vuelo
largo curvo y ausencia de previsión/marcas de caída. La competencia histórica
V1/V2 sigue reproducible; próximas unidades de la solicitud actual en el ledger.

v86 profesionaliza Birds con tres proyectiles físicamente distintos, cola y
representación visible de todas las estructuras reales, sin clonar recursos
comerciales. Core2.0/replay nuevo y V1 preservada; solicitud River/Mine/imágenes
sigue abierta según el ledger, no se considera cerrada por estos checkpoints.

Checkpoint v87: River4.0 genera filas sin meta65 ni resets; progresión suave,
velocidades/separaciones variables y alcance máximo verificado al terminal.
V1–V3 reproducibles; mantiene límite técnico de seis minutos. Validación y QA
en [RIVER_DASH_V4.md](historico/RIVER_DASH_V4.md). Pendientes de esta solicitud: integración
Mine pública/durable con estado privado y las16imágenes todavía no recibidas.

Checkpoint v88: integración opcional Mine privado2.0→PostgreSQL→catálogo, sin
reescribir core/autoridad. Validación real local de campos distintos, persistencia
entre workers, CAS/transacciones, partidas táctiles y seguridad HTTP. Vercel
sigue con legacy/setup fijo mientras falte la base configurada. Detalles y límites
en [MINE_PERSISTED_TRAINING.md](MINE_PERSISTED_TRAINING.md). No se declara cerrada
la activación pública ni las16imágenes todavía ausentes; auth/money continúan apagados.

Solicitud posterior a v88: Phalanx con más decisiones/esquiva/dificultad inicial y
recompensas; Shot Gallery como una plantilla de tiro revelada y música tensa;
Birds centrado en derribo de estructuras y enemigos porcinos espaciales originales;
Roulette con apuestas desplegables y arrastre de bola; Slot referencia de orden
visible10s y avance0. Se implementan por unidades, con históricos preservados.
Slot: avance8histórico se presenta como0y permanece quieto en el renderer; mapa
de orden se oculta en tick1200y la máquina se amplía. Core1.0/payouts/hashes
intactos; QA completa de victoria/insolvencia/reinicio/rotación/abandono ambas vistas.

Checkpoint v89: Slot0/referencia10s y Roulette desplegable/arrastre, uno por
commit, con cores históricos intactos y QA de sesiones completas. El control
nativo común conserva la cola/replay/servidor. Evidencia en releases/v89-mobile.md.
Continúan Phalanx con decisiones/recompensas, galería de tiro y Birds de demolición.

Birds: objetivos porcinos de diseño propio, encuadre de demolición más legible y
regresión de derribo/derrota indirecta. Campo continuo/estructuras/masa/gravedad
V2preservados. QA completa win/loss, ambos formatos; nueva galería y Phalanx pendientes.

Checkpoint v90: Birds porcino/demolición y Shot Gallery2.0de plantilla descubierta,
seis figuras y soundtrack original tenso. Registros/replays/históricos preservados;
QA completa de controles/resultados/reinicio y puntos táctiles en ambos formatos.
La solicitud actual deja Phalanx pendiente: más decisiones/esquiva y recompensas
por puntos en un core nuevo con V1/V2 intactos. Evidencia en releases/v90-mobile.md.

Checkpoint v91: Phalanx3.0 con24oleadas continuas/168enemigos, fuego dirigido
anunciado y abanicos, recogibles de puntos/escudos y decisiones de riesgo.
V1/V2 preservados; replay/servidor, controles táctiles y sesiones completas
ambas vistas validados. Evidencia en STAR_PHALANX_V3.md y releases/v91-mobile.md.
La última solicitud de cinco juegos se cierra; backlog general del ledger permanece.

Checkpoint v92: catálogo sin buscador; premios secundarios Slot refinados sin
cambiar reglas; Dardos con perspectiva balística de cámara y gravedad en la
presentación, manteniendo core3.0,20tiradas, gesto/replay/puntuación.
Solicitud actual: Birds andamiaje/conteos y Roulette vuelo físico/tapete plegable
siguen pendientes. Evidencia en releases/v92-mobile.md.

Checkpoint v93: Birds3.0 añade seis andamios persistentes de dos a cuatro alturas,
58piezas con soportes/decks reales y conteos visibles por tipo. V1/V2 archivados.
Registros/replay/servidor y QA completa ambas vistas preservados; Roulette físico
y tapete plegable es la siguiente unidad de la solicitud.

Checkpoint v94: Roulette2.0/protocolo2 con lanzamiento cartesiano desde la suelta
del dedo, gravedad/contactos/rodadura y captura determinista, no órbita
prefijada. Tapete plegable49apuestas, incluyendo columnas, áreas48px y gesto
fiable; V1/core/golden/adaptador intactos. [Evidencia](historico/GALACTIC_ROULETTE_V2.md).
La solicitud de cinco puntos queda implementada y validada localmente entre
v92–v94. Vercel confirmó posteriormente previews Ready para v92 y v93;
mobile-test avanzó por fast-forward a v93. v94 sigue esperando evento de
despliegue. Menús/escenarios/
persistencia de ganadores/pagos son una fase posterior, sin activar datos/dinero real.


Checkpoint v95: navegación principal Juegos/Grupo/Avatar. Ranking vive únicamente
dentro de Avatar, con el mismo componente/repositorio, paginación y separación
de datos reales/ejemplo. El acceso del catálogo y el historial antiguo abren
la sección de Avatar; volver atrás conserva su selección. Catálogo sin buscador
v92 y ruleta física cartesiana v94 se conservan sin cambiar cores/hashes.
QA táctil vertical/horizontal, aislamiento de fuentes, historial y arrastre de
ruleta pequeño confirmados; entrega CI/Vercel se registra en el ledger.

## v96 · controles físicos y variedad de destrucción

Solicitud de cinco juegos implementada: Birds4con seis estructuras diferentes y
colisiones de derrumbe; Roulette con tapete plegable de casino/cone central/vista
cenital/bola persistente en número; dardos clavados persistentes; Billar3con
arrastre hacia atrás,13potencias y disparo al soltar; Solitaire0.2con destinos
válidos predictivos y ajuste de arrastre. Históricos competitivos conservados.
[Evidencia y límites](releases/v96-mobile.md). Suite completa/typecheck/build y
QA táctil vertical/horizontal pasan. No se declara completado el backlog general
ni se promueve el Solitaire legacy a verificación autoritativa.

## v97 · nueva solicitud de seis puntos

Birds5es la excepción autorizada: seis niveles independientes con cámara fija,
un edificio distinto por nivel y cola/presupuesto compartidos. Roulette3refleja
velocidades3D contra cono/cuenco según fuerza. Slot2usa−3…+3y prohíbe000;
Dardos conserva clavados y muestra puntos de cada tiro. Jet5dura270segundos,
varía grosor de tubos e incorpora relojes a media velocidad durante4segundos.
Flecha circular de avatar abre subir foto directamente; recorte/error/reselección
comprobados. Las16imágenes originales no están en adjuntos/repositorio; ese
material sigue pendiente y no se marca incluido. [Evidencia](releases/v97-mobile.md).
Históricos preservados; suite completa/typecheck/build y QA táctil de unidades
pasan. Se comprueban CI/Vercel del commit antes de avanzar mobile-test.

Seguimiento v97: corregido clic de compatibilidad al desmontar botones de
resultado; CAMBIAR abría Grupo accidentalmente tras volver al catálogo. Guard
transitorio consume solo ese clic y se limpia ante un nuevo gesto físico.
QA táctil de derrota/reinicio Jet horizontal y49apuestas Roulette en ambas
orientaciones pasan; sin cambiar el tick de activación táctil ni los cores.

Revisión Alien/Sky/River sobre v100: mejora de lectura de peligros, apoyos y
respuesta visual, River con controles separados del canvas. Cores y replays
preservados. Evidencia y límites en [ALIEN_SKY_RIVER_POLISH.md](historico/ALIEN_SKY_RIVER_POLISH.md).
No cierra las evoluciones de reglas pendientes del ledger.

## v100-mobile · preparación de lanzamiento (23-oct-2026)

Avatares de 16 retratos con miniaturas, Birds V7 (TNT, viento, 19 cerdos), integración
del pulido de Alien Dash / Sky Hop / River Dash, almacenamiento resistente a
navegadores que lo bloquean, catálogo que se abre arriba, iconos PNG y metadatos
sociales, páginas de error, CSP completa aplicada, Next.js 16.4.2 (audit limpio) y
smoke móvil de 23 juegos + flujo verificado en CI. Pendientes del propietario y
decisiones: [LAUNCH_CHECKLIST.md](LAUNCH_CHECKLIST.md). No se activan cuentas,
base de datos ni dinero real.

## v101-mobile · ajustes de jugabilidad (23-oct-2026)

Birds 8, Tower Drop 4, Roulette 5 (fichas, multi-apuesta, lanzador exterior), River Dash 5,
Metro Shift 2 (runner de tres vías), Sky Hop 4 (sin meta) y Mine Grid 0.2 (tablero visible tras
la mina, puntuación casillas/tiempo, marcar con pulsación larga). Detalle y límites en
[releases/v101-mobile.md](releases/v101-mobile.md).

## v102-saturn · versión SATURN (23-oct-2026)

Catálogo reducido a 11 juegos (12 archivados en `archive/pre-saturn`), Lanzadera/Saturno, nombre de avatar en la
pestaña, gráficas de beneficio en el ranking de ejemplo, Grupo guiado, y cambios en Dardos, Slot, Shot Gallery 3,
Orb Burst 3, Stack Shift 2, Solitaire y Billar. Pendiente: compra/cobro de fichas de Saturno. Detalle en
[releases/v102-saturn.md](releases/v102-saturn.md).

## v103-saturn · experiencia y ajustes (23-oct-2026)

Pinball nuevo; Roulette 6 (terminar partida), Slot 3 (±4), Billar 4, Shot Gallery 4, Orb Burst 4, Stack Shift 3; avatar inicial,
música de menú y animaciones; hoja de ruta de arquitectura. Detalle: [releases/v103-saturn.md](releases/v103-saturn.md).

## v104-saturn · entorno único y mejoras por juego (24-oct-2026)

Sin Lanzadera/Saturno; login inicial en cada visita; Roulette 7, Stack 4, Orb Burst 5, Shot Gallery 5, Pinball 2; Solitaire con manos
verificadas resolubles. Detalle: [releases/v104-saturn.md](releases/v104-saturn.md).

## v105-saturn · ajustes y experiencia de jugador (24-oct-2026)

Ruleta 8, Gallery 6, Pinball 3, Tower/Billar/Dardos/Slot y capa de progresión y recompensas. Detalle: [releases/v105-saturn.md](releases/v105-saturn.md).

## v106–v108-saturn · interfaz, avatares, Pinball/Shot Gallery visual, 10 idiomas y ajustes (24-oct-2026)

Detalle: [v106](releases/v106-saturn.md), [v107](releases/v107-saturn.md), [v108](releases/v108-saturn.md).

## v109-saturn · Pinball 4, Shot Gallery 7, avatares 4×4 y botón de jugar (25-oct-2026)

Pinball 4.0.0 (hueco central más estrecho), Shot Gallery 7.0.0 (2–4 disparos por pantalla, sin cañón), rejilla de 16 avatares,
botón de jugar más llamativo, marcador del Pinball más alto y sin recuadro de toque en los juegos. Detalle: [releases/v109-saturn.md](releases/v109-saturn.md).

## v110-saturn · Sudoku Esquina, ligas por niveles y ranking por juego (25-oct-2026)

Nuevo juego verificado `corner-sudoku@1.0.0`, ligas demo por juego (Bronce→Diamante, series de 5) y ranking por juego. Detalle: [releases/v110-saturn.md](releases/v110-saturn.md).

## v111-saturn · Bolos, Orb Burst 6, Shot Gallery 8, Tower Drop y portadas (25-oct-2026)

Nuevo `bowling@1.0.0` con animación de pleno saltable; Orb Burst 6 (bubble shooter clásico), Shot Gallery 8 (galería alienígena con raíles), Tower Drop a pantalla completa con contenedores, marcador de Pinball fuera de la mesa y portadas nuevas. Detalle: [releases/v111-saturn.md](releases/v111-saturn.md).

## v112-saturn · Ruleta 9, Orb Burst 7, Shot Gallery 9, Tower Drop 5 y pulido visual (25-oct-2026)

Ruleta 9 (más rebotes, giros más largos y saltos entre separadores), Orb Burst 7 (más difícil: 8 filas, 4→1 fallos y techo por tiempo), Shot Gallery 9 (placas fijas, estética sobria tipo galería de tiro), Tower Drop 5 (sin rebote lateral, módulo elevador planetario); Slot de recreativa, Dardos de coger y lanzar, taco de billar más cerca, y Bolos con cámara de persecución y bolos-personaje. Detalle: [releases/v112-saturn.md](releases/v112-saturn.md).

## v113-saturn · Ruleta 10, dardos lanzados con el dedo y portadas nuevas (25-oct-2026)

Ruleta 10 con rotor escalonado, huecos hundidos y trastes sólidos que giran con la rueda (la bola siempre acaba en un hueco, nunca sobre el número). En Dardos se mantiene el agarre fácil y el lanzamiento depende de la dirección y la velocidad del movimiento del dedo. Las 14 portadas del catálogo están redibujadas con escenas más elaboradas. Detalle: [releases/v113-saturn.md](releases/v113-saturn.md).

## v114-saturn · Catálogo rápido, Galakdoku, Pinball 5 y Shot Gallery por tiempo (25-oct-2026)

Las portadas pasan a WebP y el código de los juegos se descarga en segundo plano (el bloqueo del catálogo baja de 5,7 s a 1,2 s con la CPU ralentizada ×4). Galakdoku (`corner-sudoku@2.0.0`, tres cuadrados y teclado 3×3), Pinball 5 (mesa fija y determinista, misiones con tiempo extra, hurry-up, bola salvada y frenesí) y Shot Gallery 10 (puntuación = tiempo de reacción acumulado, menos es mejor; nueva métrica `reaction-time-ms`). Detalle: [releases/v114-saturn.md](releases/v114-saturn.md).

## v115-saturn · Galoku, Bowling, Pinball 6, Shot Gallery 11 y portadas a sangre (25-oct-2026)

Galoku (`corner-sudoku@3.0.0`: cinco cuadrados y tres retos), Bowling con bolos quietos y varias celebraciones aleatorias para plenos y semiplenos, Pinball 6 (raíles, agujero de gusano y desatasco determinista), Shot Gallery 11 (lona con 12 ventanas que se abren al empezar, dianas grandes, sin semáforo ni balas) y portadas 16:11 a sangre. Detalle: [releases/v115-saturn.md](releases/v115-saturn.md).

## v116-saturn · Solo móvil, música de concentración, Pinball 7, Stack Shift 4 y lona blanca (25-oct-2026)

La app es solo para móvil:
- Todos los móviles ven la composición del ordenador (540 px escalados, catálogo en tres columnas).
- Los ordenadores ven un aviso con un QR. Es detección en el navegador, así que se puede saltar simulando un móvil.

Otros cambios:
- Seis pistas de música de concentración, con selector en Ajustes.
- Sin el triángulo junto al nombre de los juegos.
- Pinball 7: pasadizos sin parada ni salto.
- Stack Shift 4: empieza con el tablero limpio.
- Shot Gallery: lona blanca que se levanta y figuras grandes sin discos.

Detalle: [releases/v116-saturn.md](releases/v116-saturn.md).

## v117-saturn · Vuelve la vista de móvil con dos juegos por fila (26-oct-2026)

Se deshace la composición escalada de v116 y vuelven las tarjetas a tamaño completo, dos por fila. El resto de v116 se mantiene. Detalle: [releases/v117-saturn.md](releases/v117-saturn.md).

## v118-saturn · Megáfono con las seis canciones y portadas nuevas (26-oct-2026)

Al tocar el megáfono, en el catálogo o en una partida, se abre un panel con el interruptor de sonido y las seis canciones de concentración, además de Mezcla y Del juego. Portadas nuevas:
- **Stack:** torre más abajo.
- **Billar:** rotura cinematográfica bajo la lámpara.
- **Shot Gallery:** caseta de feria de noche.

Detalle: [releases/v118-saturn.md](releases/v118-saturn.md).

## v119-saturn · Pinball 8, Galoku V4 y Bowling V2 (28-oct-2026)

- **Pinball 8:**
  - 100 s de reloj;
  - se quitan las trampas laterales (postes y salida del raíl);
  - rebote idéntico si la bola se atasca en un lado;
  - raíles decorados con LED, abrazaderas y un chorro de energía.
- **Galoku V4:** dos sudokus por partida, escritura libre con botón «Borrar», números más grandes y repetidos en rojo.
- **Bowling V2:** pista 1,5 veces más larga y celebraciones de televisión (repetición a cámara lenta del tiro real, título metálico y rótulo inferior).

Detalle: [releases/v119-saturn.md](releases/v119-saturn.md).

## v120-saturn · Ruleta 11, resultado del rival, dardos y Billar 5 (28-oct-2026)

- **Resultado del rival:** marcador «Tú VS rival» en el resultado de todos los juegos (liga, duelo real con `opponentScore`, grupo o reto).
- **Ruleta 11:** separadores más bajos y bote con tope (máximo 7,5 px frente a 15), proporciones de casino, rueda más grande sin que la fila de números la toque, y lanzador «cuna magnética».
- **Dardos:** la altura depende de la velocidad y del punto donde sueltas, así que se llega a todo el tablero.
- **Billar 5:** bola 8 en solitario (lisas y rayadas, la 8 al hueco contrario al de la séptima), tirón desde cualquier punto y mesa más pequeña.

Detalle: [releases/v120-saturn.md](releases/v120-saturn.md).

## v121-saturn · Escenario orbital común, cuentas de inicio y catálogo fluido (29-oct-2026)

- **Escena común:** planeta con anillos y órbita con lunas de juego compartidos por bienvenida, avatar y catálogo, con un movimiento de cámara entre pantallas.
- **Interfaz:**
  - «Liga X» pasa a «X»;
  - iconos dibujados propios para sonido, ajustes, atrás, fantasma y demás.
- **Inicio:** botones de Google, Apple, X, Discord y Microsoft. **No están activados**; falta la decisión de identidad de producción (`docs/AUTH_PROVIDERS.md`).
- **Avatar:** título arriba, botones «Elegir avatar» y «Subir foto», y 16 avatares a pantalla completa en 8 × 2.
- **Juegos:**
  - sin «Elige tu reto»;
  - barra de pestañas profesional;
  - 0 repintados en reposo, frente a 480 en 3 s.
- **Portadas:** Shot Gallery táctica, Stack Shift fiel al juego, y pase de cine en Mine Grid, Galoku, Dardos y Pinball.

Detalle: [releases/v121-saturn.md](releases/v121-saturn.md).

## v122-saturn · Inicio de sesión activado, marcadores digitales, Ruleta 12, Billar 6 y portadas (29-oct-2026)

- **Inicio de sesión:** Google, Apple, X, Discord y Microsoft tienen flujo real de servidor y cookie firmada en el dispositivo. Cada uno se enciende al poner sus credenciales en Vercel (`docs/AUTH_PROVIDERS.md`).
- **Pantalla previa:** sin descripción ni cualidades; tablero del rival con dígitos LED.
- **En partida:** marcador en tira LED.
- **Ruleta 12:** rombos que hacen saltar la bola, más rebote y candado sin apuestas.
- **Billar 6:** gymkana de 5 niveles con mesas aleatorias por partida.
- **Portadas:** Tower Drop, Solitaire, Mine Grid y Pinball de cine; Tower Drop ya no tapa la liga.
- **Pendiente:**
  - credenciales de los proveedores;
  - decidir sobre `chore/fase-0-orden` y las ramas antiguas.

Detalle: [releases/v122-saturn.md](releases/v122-saturn.md).

## v123-saturn · Saturno realista, transiciones limpias, Roulette 13, Billar 7, Dardos y Tower Drop (30-oct-2026)

- **Inicio:** Saturno y nebulosa renderizados (arte propio generado por código).
- **Transiciones:** sin destello azul entre avatar y juegos; la verificación es invisible salvo que tarde más de 1,6 s.
- **Roulette 13:** se llama «Roulette»; la bola se frena en el hueco y gira con la rueda, sin interpolación.
- **Dardos:** escenario con focos, público, diana detallada e impactos.
- **Billar 7:** mesa un 40 % mayor, un 36 % más de fuerza, y tiro desde el otro lado solo en el tercio exterior.
- **Tower Drop:** el bloque que se sale vuelca, roza la torre y cae girando con polvo.
- **Vista:** barra de pestañas pegada abajo; la lista termina más abajo.
- **Pendiente:** decidir sobre `chore/fase-0-orden` y las ramas antiguas.

Detalle: [releases/v123-saturn.md](releases/v123-saturn.md).

## v124-saturn · Shot Gallery 12 «Hangar 7», marcadores LED, Mine Grid digital, carga y avatares (30-oct-2026)

- **Revisión y limpieza:** `chore/fase-0-orden` integrada; `docs/STATE.md` al día.
- **Shot Gallery 12:**
  - hangar de película con seis especies espaciales como blancos;
  - señuelos: camuflados, hologramas y civiles;
  - dos disparos a la vez;
  - las marcas de los disparos se quedan;
  - portada renderizada con el juego.
- **Marcadores:** dígitos de siete segmentos redibujados y paneles LED con bisel y cristal.
- **Mine Grid:** consola LED (campo, tiempo, minas), números en segmentos e interruptores con LED.
- **Carga:** emblema de Saturno con cometa, logotipo y progreso; intro con la imagen del juego más grande.
- **Avatares:** cada tarjeta encuadra la cara.
- **Pendiente:**
  - borrar desde GitHub las 10 ramas antiguas (la sesión no tiene permiso; copia en bundle);
  - credenciales de los proveedores de inicio de sesión.

Detalle: [releases/v124-saturn.md](releases/v124-saturn.md).

## v125-saturn · Bowling 3 con dibujos animados, fondo sin corte, icono nuevo (31-oct-2026)

- **Bowling 3 (`bowling@3.0.0`, V1–V2 intactos):**
  - pista de 32 m y tirada más sensible (protocolo V2: 49 pasos de dirección, 17 de efecto);
  - el gesto: la recta entre el inicio y el final del trazo es la dirección y la curvatura de la línea el efecto (`lib/bowlingGesture.v3.ts`, con prueba);
  - pista con textura de madera renderizada, foso con panel de neón, kickbacks y reflejos de los bolos;
  - pleno y semipleno: repetición corta y un corto de 10 s con los bolos como personajes («Despegue», «Disco orbital» y «Abducción»);
  - portada nueva renderizada con el juego.
- **Fondo de juego:** ya no se corta encima de la barra de gestos (capa fija más alta que la pantalla) y la página de juego no se desplaza.
- **Avatares:** algo menos de zoom en el selector.
- **Icono de la app y pantalla de arranque:** planeta con la G tallada y luminosa, anillo y luna (`scripts/render-app-icon.py`).
- **Pendiente:**
  - borrar las 11 ramas antiguas desde GitHub (la sesión recibe 403);
  - credenciales de los proveedores de inicio de sesión.

Detalle: [releases/v125-saturn.md](releases/v125-saturn.md).

## v126-saturn · Slot a toda altura, avatares sin número, acceso más limpio (1-nov-2026)

- **Slot** (antes «Galactic Slot»; el id interno `galactic-slot` no cambia):
  - la ventana de rodillos llega hasta los botones y muestra más símbolos;
  - sin rótulo duplicado bajo el marcador.
- **Avatares:**
  - las tarjetas ya no llevan número;
  - el retrato del hongo encuadra mejor la cara.
- **Acceso:** se quita el texto «Otras cuentas»; los botones de X, Discord y Microsoft siguen.
- **Pendiente para v127:**
  - salto realista de la ruleta (núcleo nuevo);
  - separar el historial de números del marcador de fichas y tiradas;
  - botones físicos del Slot;
  - imagen de bienvenida;
  - grupos (individual, liga y torneo) con inscripción y partidas que se pueden retomar;
  - portadas de juego.
- **Plataforma para desarrolladores externos:** en diseño (ver la propuesta del 1 de noviembre); 50 % de la comisión neta para el creador; España primero.

## v127-saturn · Ruleta 14 (asentado realista), historial separado del marcador, botones físicos del Slot (1-nov-2026)

- **Ruleta 14** (`galactic-roulette@14.0.0`; V1–V13 intactos):
  - la bola ya no se queda quieta de golpe: tras caer de la pista rueda y bota por las casillas una media de 3,2 s (antes 2,2 s) y cruza ~5 casillas (antes 4);
  - el reparto de números sigue siendo justo (χ² 40, 36 g.l.).
- **Historial de la ruleta:** los últimos 6 números arriba a la derecha, sin chocar con la pastilla de fichas y tiradas.
- **Slot:** pulsadores iluminados con bisel cromado y recorrido al pulsar (ámbar −, verde +, rojo para girar).
- **Pendiente:**
  - imagen inicial antes del inicio de sesión y portadas con diseño propio (a concretar con el propietario);
  - grupos (v128);
  - especificación de la plataforma de juegos externos.

## v128-saturn · Grupos: individual, liga (rondas o duelos) y torneo con una sola inscripción (1-nov-2026)

- **Reglas puras** en `lib/groupCompetition.ts`, reutilizables en servidor:
  - formatos: partida única, liga de jornadas individuales, liga de duelos 1 contra 1 (calendario todos contra todos) y torneo por eliminación;
  - una sola inscripción; el bote paga al cerrar menos el 5 % de comisión; reparto 100 % o 70/30, y los empates comparten;
  - la liga termina tras N jornadas o cuando vota la mayoría;
  - se clasifica por victorias.
- **Creación en un solo formulario corto:** formato → modalidad → final → juego (o variados) → inscripción → reparto, con el bote calculado en vivo.
- **Competición en curso:** clasificación, siguiente partida (rival en duelos), votación para terminar y premio al acabar.
- **Persistencia:** se guarda en el dispositivo y sigue al reabrir la app. Salir de una partida empezada cuenta como derrota.
- **Limpieza:** `GroupHub.tsx` pasa de 1050 a ~400 líneas; la interfaz ya no decide premios.
- **Pendiente:**
  - grupos con jugadores reales en servidor (fase 3);
  - especificación de la plataforma de juegos externos (WebAssembly).

## v129-saturn · Pasada de diseño: DESIGN.md, tipografía propia, feedback táctil (1-nov-2026)

- **`DESIGN.md` en la raíz** con los tokens reales: paleta Saturno, papeles de color, tipografía, componentes, composición, profundidad, movimiento, textos, qué hacer y qué no, y guía para agentes.
- **Tipografía:**
  - el texto pedía «Inter» sin cargarla, así que salía la fuente del sistema;
  - ahora usa Chakra Petch para interfaz y textos, y JetBrains Mono con dígitos de ancho fijo para saldos, puntuaciones, códigos y clasificaciones;
  - Unbounded sigue en la marca y los títulos;
  - todas se sirven desde la propia app, con licencia OFL.
- **Feedback:** todos los botones de la interfaz responden al dedo (recorrido, escala y brillo) y muestran un anillo de foco; los controles de los juegos no se tocan.
- **Texto:** «CONTINUAR» del alta pasa a «DESPEGAR» en los 10 idiomas.
- **No aplicado, a propósito:**
  - la paleta ya es temática (sin morados ni grises genéricos);
  - el desenfoque en directo se retiró en v121 por los tirones al desplazar;
  - los textos de dinero y reglas se quedan claros y literales.

## v130-saturn · Catálogo por filas de categoría y botón de jugar en cristal (1-nov-2026)

- **Pestaña Juegos por filas:**
  - orden: Populares (8), Casino (Roulette, Slot), Bar (Billar, Dardos, Bowling), Míticos (Pinball, Solitaire Sprint, Mine Grid, Orb Burst, Stack Shift), Dinámicos (Stack, Tower Drop) y Alternativos (Galoku, Shot Gallery);
  - cada fila se desliza en horizontal, encaja por tarjeta y deja ver 2 tarjetas y media;
  - de izquierda a derecha, de más a menos popular.
- **Popularidad:** un orden fijo y editable (`CATALOG_ORDER`) hasta que haya recuento real de partidas en servidor.
- **Registro:** la categoría de cada juego vive en `lib/games.ts` (`gameShelf`). En la especificación de juegos externos, el estudio la elige salvo Populares.
- **Botón de jugar:** cristal oscuro con borde cian que se ilumina al tocar; sustituye al degradado amarillo-naranja-rosa.
- **Insignia de liga** compacta en las tarjetas: medalla y puntos.
- **«CONTINUAR»** vuelve al botón del alta (se descarta «DESPEGAR»).

## v131-saturn · Saturno e icono de la app desarrollados (1-nov-2026)

- **Saturno:**
  - bandas suaves con bordes ondulados y remolinos;
  - luz de los anillos en el lado nocturno;
  - anillos con una segunda capa más fina (supermuestreo 2 × 2) y un tono por anillo.
- **Icono:**
  - G en relieve de metal cian con contorno y sombra, legible a 48 px;
  - planeta azul noche y anillo arena;
  - se retira `app/icon.svg`, que algunos lanzadores mostraban en el arranque en lugar del PNG.
- **Pagos y legal:** investigación en `docs/PAYMENTS_AND_LEGAL.md` (no hay cambio de producto).

## v132-saturn · Fondo negro, fila Nuevos, sin imágenes al abrir un juego y nada solapado (1-nov-2026)

- **Fondo negro:** la gama azul marino pasa a negro y grafito; el cian y el oro no cambian.
- **Nuevos:** fila tras Populares con los juegos de los últimos 30 días (`isNewGame`).
- **Sin imagen al abrir un juego:** la carga es negra con una línea de progreso, y la cuenta atrás no muestra la portada.
- **Nada solapado:**
  - botones de Pinball y Orb Burst bajo el tablero;
  - la ficha de la ruleta ya no se monta sobre la fila de apuestas;
  - `scripts/qa-overlap.cjs` como comprobación.

## v133-saturn · Ruleta V15: física de la bola nueva desde cero (1-nov-2026)

- Modelo continuo en polares a 480 Hz con enteros y gravedad escalada al tamaño de la rueda.
- Comportamiento de la bola:
  - aprieta contra la pared, con rozamiento proporcional a la fuerza;
  - se suelta sola y baja en espiral conservando el momento angular;
  - los rombos la desvían;
  - el rotor gira en contra y la arrastra, y los trastes la hacen saltar;
  - descansa en una casilla.
- Unos 12–16 s por tirada; V1–V14 se conservan.

## v134-saturn · Imágenes iniciales nuevas: Saturno en primer plano e icono a juego (1-nov-2026)

- **Bienvenida:**
  - Saturno 2,3 veces más grande, retroiluminado: media luna y halo cálido sobre negro, lado nocturno con luz de los anillos;
  - anillos en diagonal, con la sombra del planeta suavizada por penumbra;
  - sin órbita ni lunas de juego.
- **Icono:** fondo negro, planeta arena en creciente, G más grande y anillo que sale por los bordes.

## v135-saturn · «Proponer un juego» y bandeja del propietario (1-nov-2026)

- **Botón y formulario:**
  - botón al final de Juegos;
  - formulario con estudio, contacto, juego, categoría (no Populares ni Nuevos), descripción y enlace https;
  - condiciones de la plataforma y consentimiento versionado;
  - borrador en el dispositivo.
- **Servidor:** `/api/studio/proposals` (enviar, leer y borrar) y tabla `studio_game_proposals` (migración 004).
- **Bandeja:** solo para la cuenta de `STUDIO_OWNER_ACCOUNTS`.
- **Pendiente:** PostgreSQL alojado, para que la recepción se abra.

## v136-saturn · Ruleta V16 (lanzamiento real) y bordes por categoría (1-nov-2026)

- **Ruleta:**
  - la bola sale del lanzador en línea recta y entra con su velocidad: la pared curva la trayectoria y la física de V15 la lleva al reposo;
  - solo cuentan los gestos que llegan a la rueda, y la guía se pinta en roja cuando no;
  - rombos más pequeños en el estátor;
  - V1–V15 se conservan.
- **Tarjetas:** un color de borde por categoría.

## v137-saturn · Pinball V9: multibola, jackpots y modos (1-nov-2026)

- **Multibola:** las dianas de la derecha encienden el bloqueo; dos bloqueos en el plato y el tercero lanza una multibola de tres bolas con bola salvada.
- **Jackpots:** en rampa y órbita, cada vez mayores; súper jackpot en el agujero de gusano.
- **Modos de 20 s tras cada misión:** Tormenta, Fiebre Giro y Rampa Rush.
- La mesa y la física son las de V8; V1–V8 se conservan.

## v138-saturn · Portadas mejoradas (1-nov-2026)

- Se quita la línea horizontal de destello.
- Fondos en negro en lugar de azul marino.
- Pinball con multibola y Roulette con la bola rodando por la pista.
- Shot Gallery vuelve a renderizarse y Bowling se conserva.

## v139-saturn · «ENVIAR JUEGO» y pestaña Grupo resumida y sin azul (3-nov-2026)

- Botón «ENVIAR JUEGO» al final del catálogo.
- **Grupo:**
  - una sola línea de indicaciones y modalidades descritas en pocas palabras;
  - tarjeta de entrada en grafito con Saturno, halo cálido y corrillo de avatares.

## v140-saturn · Portadas con más impacto (3-nov-2026)

- Carteles del momento culminante, con cámara baja, contraluz, destellos y chispas:
  - Bowling: el pleno, con los bolos saltando;
  - Shot Gallery: el impacto láser en la diana alienígena;
  - Tower Drop: la torre vista desde abajo al atardecer y el contenedor colgando de la grúa;
  - Solitaire Sprint: la cascada de victoria sobre el tapete verde;
  - Pinball: la descarga eléctrica del bumper en plena multibola;
  - Mine Grid: la mina estallando con onda expansiva y baldosas por el aire;
  - Slot: rodillos curvos con tres símbolos, sietes más bajos, marco cromado y bombillas;
  - Dardos: diana iluminada por un foco, rojos y verdes vivos y un dardo en el centro.
- Galoku con el cuadrado del vértice grande en el centro.
- Roulette con la sala casi negra.
- Todas las portadas a 1600 × 1100.

## v141-saturn · Portadas en acción y botones de jugar (3-nov-2026)

- Tower Drop: más cerca, con el contenedor bajando sobre la torre.
- Pinball, Solitaire Sprint y Mine Grid: vuelven a la escena de v138, ahora en plena jugada.
- Orb Burst y Stack Shift: más detalle.
- Botones de jugar: borde mecanizado, bisel y un barrido de luz cada pocos segundos.

## v230-saturn · Avisos dentro de la app (24-nov-2026)

- [x] Avisos de buenas noticias escritos por el servidor: reto aceptado, te toca jugar, ganas una jornada o competición.
- [x] Aviso arriba con el logo y una acción; sección «Avisos» en la pestaña del avatar con contador de no leídos.
- [x] Ajustes: qué te avisamos y Dónde (App / Móvil).
- [ ] Avisos al móvil (Web Push): necesita las claves VAPID que pone el propietario en Vercel.
- [ ] Subir de liga y nuevo récord como animación en el momento (pedido el 20-nov).
- [ ] «Rival encontrado» y «te toca en el relevo» cuando 1 vs 1 y Relevos jueguen con conexión (fase 2 de grupos).

## v229-saturn · Átomo con ratón, «Enviar juego» y Eliminatoria v2 (22-nov-2026)

- [x] Átomo: botón izquierdo del ratón sube de órbita, derecho baja.
- [x] «Enviar juego» centrado, más sutil y fino.
- [x] Eliminatoria entre grupos v2: 5 jornadas, puntos por puesto, uno fuera por jornada, gana quien más puntos sume.
- [x] Formulario de competición: Liga (Todos vs todos, 1 vs 1, Relevos) o Eliminatoria (sin submodos).
- [x] «Retar a otro grupo» queda solo para la liga grupo contra grupo; la Eliminatoria, en «Nueva competición».
- [x] `vercel.json`: sin despliegues de ramas salvo `mobile-test` y `main`.
- [ ] 1 vs 1, Relevos y Eliminatoria sin conexión (grupos inventados) y con conexión contra cualquier grupo: fase 2.

## v228-saturn · Logo nuevo, BotID, retención y abandono en grupos (21-nov-2026)

- [x] Icono de la app, pestaña del navegador e imagen al compartir con el átomo pixelado; icono de avisos preparado.
- [x] Vercel BotID Basic en inicio de partida, creación de cuenta y acciones de grupo.
- [x] Retención: las acciones de cada partida se borran a los 90 días; el resultado se conserva (migración 018).
- [x] Grupos: una primera partida abandonada es derrota con 0 puntos.
- [x] Ligas Ámbar y Perla confirmadas por el propietario (ya estaban desde v220).
- [x] Estética retro: rechazada por el propietario (21-nov). Se mantiene el aspecto actual.
- [x] Grupos: estructura Liga (1 vs 1, todos contra todos, relevos) y Eliminatoria (sin submodos): hecha en v229.

## v227-saturn · Seguridad fase 0, simulador automático y propuesta de logo (21-nov-2026)

- [x] C2: sin tope global de 2000 partidas; límite diario por cuenta (200) y por cookie sin cuenta (20); freno al llegar a 870 MB.
- [x] A1: con sesión, el límite cuenta la cuenta (una cookie nueva no lo reinicia).
- [x] A2: en grupos solo cuenta la primera partida terminada del juego de la jornada.
- [x] B1: nombres que mezclan latín con cirílico o griego, rechazados.
- [x] Simulador de bots en GitHub Actions (cada subida a `mobile-test` y cada noche).
- [x] Logo aprobado y aplicado en v228. Estética retro: rechazada.
- [x] Avisos dentro de la app: hechos en v230.
- [ ] Información oculta por pasos (Solitaire primero), detección de comportamiento e identidad por fases.
- [x] Decisiones: retención (90 días) y abandono en grupos (0 puntos), aplicadas en v228.

## v226-saturn · Fecha del ranking, sin Apple y servicios a contratar (20-nov-2026)

- Cápsula con cantidad y fecha completa en el gráfico de Juegos; Apple oculto; checklist de servicios por fases; política anti-bots de Billar y Pinball. Pendiente: logo y estética retro, simulador nocturno en GitHub Actions, notificaciones con los cambios del propietario, fase 0 de seguridad e información oculta por pasos.

## v225-saturn · Simulador de bots y revisión de seguridad (20-nov-2026)

- Simulador local de bots (personas, partidas, grupos, trampas, cupo e interfaz) y revisión de seguridad con plan por fases. Pendiente (fase 0, 0 €): C2 tope global → por cuenta y día con limpieza; A1 límites por cuenta; A2 partida de la jornada emitida por el servidor; B1 nombres confundibles. Fase 1: BotID Basic y capa de comportamiento en observación.

## v224-saturn · Ranking y perfil más limpios (20-nov-2026)

- Línea discontinua en el gráfico; sin avisos de ejemplo/plataforma/mejor marca; lápiz a la derecha del nombre, sin «Conectado con…»; editar perfil vuelve a Avatar › Perfil; CONTINUAR bajo el nombre; grupos vacíos sin enlace.

## v223-saturn · Buscador de juegos y Ranking › Juegos (20-nov-2026)

- Categorías a todo el ancho, X cuadrada junto a la búsqueda, juegos más separados; Ranking › Juegos sin etiqueta de ejemplo ni periodo, cantidad arriba y fecha abajo. Diseño: se mantiene el actual (descartados los 12 ecosistemas y «Marea Coral»). Pendiente: datos reales de ingresos (simulaciones o probadores).

## v222-saturn · Textos de grupos (20-nov-2026)

- Fuera el aviso de rivales inventados; 1 vs 1 explicado como duelo (+2 / 0). Propuestas de ecosistema visual presentadas (descartadas en v223).

## v221-saturn · Átomo controlable con espectro (20-nov-2026)

- Átomo: derecha sube (absorción), izquierda baja (emisión que sale de la pantalla), colores del espectro por salto, más arriba y última órbita menor. «Hola de nuevo»: nombre más cerca de «Entrar». Pendiente: decisión sobre implantar «Marea Coral».

## v220-saturn · Átomo de inicio, más ligas, imágenes de grupo y retos (19-nov-2026)

- Átomo retro interactivo en la bienvenida; ligas Madera/Ámbar/Perla; 11 imágenes de grupo elegibles; textos de retos; clasificación del grupo online. Pendiente: elección entre diseño A (Cabina 84) y B (Retro suave).

## v219-saturn · Arranque, Tu selección, megáfono y reto a otro grupo (19-nov-2026)

- Sin parpadeos al abrir; Tu selección por partidas jugadas (servidor + dispositivo); X quita el último juego; megáfono simple sin pitidos; buscador de juegos en el reto. Pendiente: decisión del propietario sobre el diseño retro y fase 2 de grupos online.

## v218-saturn · Ligas por victorias, perfil y arte de grupos (18-nov-2026)

- Niveles por victorias por juego (5/15/30/50); perfil con los dos mejores juegos y la clasificación de los grupos; papelera en lugar del botón rojo; seis imágenes de grupo tipo película. Pendiente: propuesta de diseño retro a la espera de la decisión del propietario.

## v217-saturn · Modalidades de grupo (18-nov-2026)

- Todos vs todos, 1 vs 1 y relevos (ADR 009); clasificación al final de Grupos. Pendiente fase 2: contra otros grupos con conexión (partidas de grupo online, cola de búsqueda en el servidor, Web Push con claves VAPID del propietario); decidir si el reto «grupo contra grupo» (liga/eliminatorias, v192) se retira a favor de las modalidades.

## v216-saturn · Inicio con cuenta, Tu selección grande, menos compilaciones (18-nov-2026)

- Pantalla «Hola de nuevo»; «Tu selección» la fila más grande; solo compilan `mobile-test` y `main`.

## v215-saturn · Bowling: letrero y ratón (17-nov-2026)

- Letrero GALACTIC GAMES; perfil de ratón más sensible en ordenador. Pendiente: prueba del propietario en ordenador; si quiere más dificultad que la del control, sería una versión nueva del juego solo para ordenador.

## v214-saturn · Portada de Tower Drop (17-nov-2026)

- Contenedor colgante separado por encima de la torre (`tower_v214` en `scripts/generate-covers.py`).

## v213-saturn · Interfaz (17-nov-2026)

- Lateral de ordenador vacío, «Grupos», texto más grande, X junto a «2 Juegos», aviso central de modo. Pendiente: aclarar con el propietario el salto a Grupos al abrir la app.

## v212-saturn · Next.js 16.4.5 (17-nov-2026)

- Actualización de seguridad (sin cambios de comportamiento).

## v211-saturn · Juego grupal con Stack (17-nov-2026)

- Relevo sobre la misma partida, turnos con bloqueo y plazo, avisos al que llega tarde, resultado común y bloques por jugador. Pendiente: otros juegos, modalidad competitiva, avisos push, grupos sin conexión.

## v210-saturn · Círculo morado (17-nov-2026)

- Morado = tienes una partida de ese juego por jugar (siguiente partido de tu competición de grupo). Pendiente: turnos del juego grupal y competiciones online cuando se puedan jugar.

## v209-saturn · Shot Gallery V14 (17-nov-2026)

- Pantalla hasta acertar todos los blancos; cada señuelo abatido hace salir un blanco nuevo en otro lado (contra disparar a todo). Pendiente: prueba del propietario en el móvil.

## v208-saturn · Regla online V2 (17-nov-2026)

- Partidas públicas nuevas: puntuación del juego en su dirección y luego tiempo. Stack gana quien más bloques pone (desempate por superficie). V1 archivada.

## v207-saturn · QA online (16-nov-2026)

- Arreglado: unirse a partida pública (migración 013), duelo offline que siempre perdía, muestras de rival con la propia partida.
- Pendiente (propietario): resolvedor online v2 que respete la métrica de cada juego (Shot Gallery: menos es mejor; Stack: desempate por superficie); activar `ALLOW_PERSISTED_MATCH_TRAINING=1` en la vista previa.

## v206-saturn · Imágenes de grupo (16-nov-2026)

- 6 ilustraciones propias por defecto para los grupos. Pendiente: logo (el propietario pide algo más original y sutil).

## v205-saturn · Retoques (16-nov-2026)

- Populares más grandes, sin barra en el formato elegido, login sin subtítulo, sin juegos sin apuestas en retos con entrada. Pendiente: marca (5 logos) y formato de diseño (5 opciones) a elegir por el propietario.

## v204-saturn · Online igual que Offline (16-nov-2026)

- Grupo Online con la misma pantalla que Offline. Pendiente: jugar partidas de competiciones online; ocultar «Nueva competición» mientras haya una abierta; contenido inicial de la pestaña Grupo (propuesta al propietario).

## v203-saturn · Offline en 1 contra 1 (16-nov-2026)

- Duelos Offline contra rivales inventados con partidas reales; partidas «solo» en el servidor (migración 012); arreglo del grupo Offline en la vista previa. Pendiente: Online con el mismo aspecto que Offline (v204).

## v202-saturn · Ajustes de Grupo y ranking (16-nov-2026)

- Offline/Online, sin botón Rankings, Grupo más limpio, categorías en filas, X junto a «Juegos», ranking en ₡. Pendiente: Online igual que Offline (v203) y 1 contra 1 offline (v204).

## v201-saturn · Sin etiqueta «Sin dinero» (16-nov-2026)

- Los juegos sin apuestas ya no muestran la etiqueta; los distingue el botón negro.

## v200-saturn · Roulette sin dinero (16-nov-2026)

- Roulette visible, nunca por dinero; retratos únicos para rivales inventados. Pendiente: dirección gráfica (elige el propietario en la siguiente iteración); mejorar la imagen de los rivales inventados (concretar con el propietario).

## v199-saturn · Sin conexión / online (16-nov-2026)

- Globo, rivales inventados con partidas reales, botón negro, traducciones. Pendiente: si el globo debe afectar también al catálogo; propuesta gráfica (elige el propietario).

## v198-saturn · Guía de entrada con Google (16-nov-2026)

- PDF paso a paso; Vercel Pro hasta el 12-dic. Pendiente del propietario: AUTH_SECRET, AUTH_URL, cliente de Google, desactivar Vercel Authentication, secreto BACKUP_DATABASE_URL.

## v197-saturn · Grupos en el servidor (16-nov-2026)

- `/api/groups` y pestaña Online. Pendiente: jugar las partidas de la competición (startMatch con competitionId + result), traducciones de `sg.*` en 8 idiomas.

## v196-saturn · Medición de jugadores (16-nov-2026)

- Consentimiento + eventos auditables + totales recalculables + retención; interruptor en Ajustes; `docs/EVENTOS.md`.
- Pendiente: tarea programada de retención; eventos de servidor desde las rutas de grupos (rama v197).

## v195-saturn · Cada partida, de una persona (16-nov-2026)

- `account_id` desde la sesión en el inicio de partida pública; prueba en `verify-accounts`.

## v194-saturn · Círculo de partida y buscador de grupos (16-nov-2026)

- Círculo verde/blanco en el catálogo; X y categorías en el buscador de juegos de Grupos; arreglo de desborde en móvil.

## v193-saturn · Cimientos de la base de datos (16-nov-2026)

- Hechos los cuatro cimientos (migraciones 008–010): persona en las partidas, libro de partida doble, anonimizar al
  borrar, grupos y competiciones en el servidor. Guía PDF de la copia de seguridad. Regla de pagos en `CLAUDE.md`.
- Pendiente: rutas `/api/groups` y pantalla «Grupo contra grupo»; `account_id` desde la sesión; ranking por periodo;
  usuarios separados en la base; plazo de partidas (propuesta 12 meses); tope de espacio para paquetes.

## v192-saturn · Slot por dinero, migraciones automáticas, grupo contra grupo (15-nov-2026)

- Slot es juego por dinero; sin rejilla ni grosores por defecto; crear grupo directo; borrar grupo en rojo.
- Migraciones automáticas al arrancar; reglas de grupo contra grupo con pruebas.
- Pendiente: pestaña «Grupo contra grupo» (buscar rival por liga o torneo) y ranking de grupos por dinero ganado, que
  necesitan grupos en el servidor; confirmar con el propietario el reparto del bote entre el grupo ganador.

## v191-saturn · Alta de jugadores como será (15-nov-2026)

- Cuentas y cartera ficticia en el servidor; la app las usa al entrar con un proveedor.
- Pendiente: migración 007 en Neon y Google en Preview (propietario); partidas y grupos ligados a la cuenta; borrar la
  cuenta desde la app.

## v190-saturn · Protección de datos al día (15-nov-2026)

- Plazos de borrado de propuestas, política de privacidad nueva, registro de tratamientos.
- Pendiente: responsable y correo de privacidad; plazo de conservación de partidas; DPA de proveedores.

## v189-saturn · Juegos de azar y por dinero, periodos (15-nov-2026)

- Azar (Slot, Ruleta) sin dinero en cliente y servidor; juegos por dinero dorados; periodos en los rankings.
- Pendiente: grupo contra grupo y ranking de grupos (descripción del propietario); ranking real por periodos en el
  servidor.

## v188-saturn · Ranking Juegos y copia sin comentarios (13-nov-2026)

- Ranking › Jugadores | Juegos (ingresos por juego, datos de ejemplo); herramienta de copia sin comentarios.
- Pendiente: anti-bots capas 1–5 (`docs/ANTIBOT.md`); ingresos reales por juego cuando exista el libro de cuentas.

## v187-saturn · Recuento de partidas y aviso automático (13-nov-2026)

- Reparto a estudios: 50 % de la comisión del cambio según partidas verificadas; recuento mensual en el servidor.
- Condiciones de estudios v2026-11-13; aviso de mantenimiento solo automático.
- Pendiente: que grupos y torneos cuenten partidas cuando corran en el servidor; liquidación real de pagos.

## v186-saturn · Comisión solo al cambiar y revisión de seguridad (13-nov-2026)

- Grupos sin comisión; 5 % al ingresar y al retirar.
- Aviso de mantenimiento automático y regla manual en Vercel.
- Revisión de seguridad independiente: arreglados 1, 2, 3, 8, 9, 10, 12, 13 (descarga) y 16.
- Pendiente antes de partidas persistentes: cuota y bloqueo por jugador (5). Antes de dinero real: 4, 6, 7, 11, 13
  (CSP con nonces), 15, 18 y liquidación en servidor.
- Reparto a estudios redefinido en v187.

## v185-saturn · Seguridad mínima (13-nov-2026)

- Límites a los envíos de estudios (20/día, 200 MB, sin repetidos) y reglas de límite de peticiones en Vercel.
- Copia diaria cifrada de la base, comprobación de salud cada 3 horas y manual de operación.
- Pendiente antes de producción: revisión de seguridad independiente, abrir el acceso (decisión del propietario).

## v184-saturn · Base de datos en Neon (12-nov-2026)

- PostgreSQL en Neon (Frankfurt, plan gratis) conectado a Vercel; tablas 001–006 creadas.
- Funciones de Vercel en `fra1`, junto a la base.
- Pendiente para la fase 1: aceptar el `sslmode` de Neon y encender las partidas públicas persistentes.

## v183-saturn · Banderas en el selector de idioma (12-nov-2026)

- Banderas SVG (flag-icons, MIT) junto a cada idioma en Ajustes y en la bienvenida.
- Decisión 1 del plan estratégico: PostgreSQL en Neon.

## v182-saturn · Arrastre en ordenador y portada de Orb Burst (12-nov-2026)

- **Ordenador:** el ratón arrastra las filas horizontales.
- **Orb Burst:** la portada muestra el cañón y dos filas de bolas separadas de él.

## v181-saturn · Grupo sin jugadores simulados (12-nov-2026)

- El grupo empieza solo contigo; EMPEZAR exige otro jugador real.
- **Pendiente:** grupos reales en el servidor (unirse con el código desde otro dispositivo), para que las
  competiciones de grupo vuelvan a jugarse.

## v180-saturn · Ranking sin «Ver ejemplo» (12-nov-2026)

- Avatar › Ranking muestra solo el ranking real, sin el selector real/ejemplo.

## v179-saturn · Signo ₡ y dos plataformas (12-nov-2026)

- **Moneda:** el signo es ₡ (C con dos rayas verticales dentro), con fuente propia.
- **Ordenador:** la misma app en un marco de móvil, con ratón y teclado.
- **Separación entre plataformas:** las partidas públicas solo emparejan con la misma plataforma (migración 006), y
  los grupos y los rankings van por plataforma.
- **Pendiente:**
  - aplicar `006-platform-pools.sql` en la base de datos de producción para abrir las partidas públicas de ordenador;
  - ranking global real por plataforma cuando la liquidación lo registre.

## v178-saturn · Portadas, formato de juego de la app, Avatar simple, ranking con buscador y cartera (12-nov-2026)

- **Portadas:** Billar con el triángulo inicial; Bowling más arriba; Orb Burst vuelve a la anterior; Stack Shift
  realista en 3D.
- **Enviar juego:**
  - formato 2 en TypeScript, como los juegos de la app, con imagen de presentación obligatoria;
  - kit con check, preview y zip;
  - se integra como versión;
  - botón «ENVIAR JUEGO».
- **Avatar:** sin Ajustes, Nombre y avatar ni Cerrar sesión en el perfil; la ficha edita nombre y avatar, sin
  nombres cogidos.
- **Ranking:** selector «Global» con buscador de juegos (populares por defecto).
- **Cartera:** aspecto de Grupo, cantidad en €, RETIRAR en ámbar hacia el proveedor de pago (preparado, sin
  conectar).
- **Pendiente:** conectar un proveedor de pago real (requiere decisión del propietario, contrato, claves y
  cumplimiento).

## v177-saturn · × arriba a la derecha, medallas e INGRESAR pistacho (12-nov-2026)

- **Grupo:** × arriba a la derecha y números arriba a la izquierda; medallas en el reparto del bote.
- **Cartera:** INGRESAR en verde pistacho.

## v176-saturn · Modalidades de liga sin explicaciones (11-nov-2026)

- «Todos contra todos» y «Duelos 1 vs 1» sin subtítulos.

## v175-saturn · Aleatorio como juego, premios claros y ajustes (11-nov-2026)

- **Grupo:**
  - Aleatorio se elige y repite como un juego más; se sortea al empezar su ronda;
  - × discreta en cada juego elegido, sin cuadro de orden;
  - premios con solo premio y comisión;
  - «Rondas eliminatorias», sin subtítulos ni esquinas azules.
- **Enviar juego:** textos nuevos en la bienvenida y en la página de envío.
- **Cartera:** sin «Sin movimientos».
- **Mine Grid:** la portada llena la parte de arriba.
- **Perfil:** gráfica bajo la ficha, sin esquinas de dos segmentos.

## v174-saturn · Cosmicoins, desempates y auditoría técnica (11-nov-2026)

- **Cosmicoins:** toda la app muestra el saldo en CC (1 CC = 1 €).
- **Grupo:** «EMPEZAR» y sin «X rondas hasta el ganador».
- **Enviar juego:** abre la página de envío, con una nota «i» en cada paso.
- **Desempates:** tiempo y después sorteo con semilla, en grupos y en liga contra rival. Versionado: las competiciones
  guardadas no cambian.
- **Técnica:**
  - oxlint en `pnpm lint`;
  - cartera y bienvenida de Enviar juego como componentes con su CSS;
  - carga selectiva de verificadores descartada tras medirla.

## v173-saturn · Telemetría cítrica, cartera manual y arreglos de juegos (11-nov-2026)

- **Grupo y Avatar:** en Telemetría con acento cítrico, como aspecto por defecto.
- **Cartera:** la cantidad se escribe a mano.
- **Juegos:**
  - «Tu selección» siempre visible;
  - Dardos con los dardos separados;
  - los juegos verificados ya no muestran otra disposición antes de empezar;
  - Galoku con cifras más trabajadas y centradas;
  - Billar sin paneles inferiores y con los avisos fuera del marcador.

## v172-saturn · Telemetría como sistema de color, en tres acentos (11-nov-2026)

- Telemetría rehecha:
  - carbono con cuadrícula y marcas de registro;
  - hielo para datos y selección;
  - acento solo para acción;
  - metales para los puestos.
- Variantes `?tema=3` (rojo carrera), `?tema=4` (ámbar) y `?tema=5` (magenta).
- **Acento:** el propietario eligió en v173 el ámbar, más verdoso (cítrico).

## v171-saturn · Enviar juego con instrucciones, Grupo rehecho, cartera y propuestas de color (11-nov-2026)

- **Enviar juego:** pantalla «Envía tu juego y gana dinero» y luego las instrucciones antes del formulario.
- **Grupo:**
  - foto y nombre editables, con el código debajo;
  - Liga con «Todos contra todos» o «Duelos 1 vs 1» y número de jornadas;
  - Eliminatorias con eliminados por ronda;
  - reparto por posiciones con ±5 %.
- **Cartera:** desplegable para ingresar y retirar desde el saldo de la cabecera.
- **Avatar:** sin título ni notas locales, con el beneficio neto bajo el nombre y sin el cuadro de saldo.
- **Colores:** el propietario prefirió Telemetría sin naranja; se rehace en v172.

## v170-saturn · Avatares en 9:16, botones sin destellos y cabecera de grupo (11-nov-2026)

- Selector de avatar con fichas verticales 9:16.
- Botones elegidos de Grupo sin destellos amarillos.
- Cabecera de grupo sin la etiqueta «Grupo» repetida.

## v169-saturn · Negro y oro metálico en Grupo y Avatar (11-nov-2026)

- El propietario elige la propuesta negra.
- Se elabora con oro metálico en lugar de sepia, superficies con grano y filete dorado, monedas en los pasos, ticket del código y cifras en oro.
- Avatar (perfil, estadísticas, progreso, saldo, gráfica y ranking) con el mismo lenguaje.
- Se retiran las propuestas de color `?tema=`.

## v168-saturn · Avatares enteros, «Tu selección», juegos repetibles en Grupo y silencio en segundo plano (10-nov-2026)

- **Avatar:** selector 4 × 4 con los retratos enteros.
- **Juegos:** fila «Tu selección» con los juegos más jugados.
- **Grupo:**
  - juegos repetibles en el orden pulsado, con «Orden de juego» y un buscador;
  - entrada con el € dentro y flechas para subir o bajar;
  - sin «Una sola inscripción…».
- **Sonido:** se silencia en segundo plano.
- **Colores:** el propietario eligió la propuesta negra en v169.

## v167-saturn · Grupo en negro y oro, juegos con portada, luz verde de rival (10-nov-2026)

- **Grupo:**
  - diseño negro y oro propio (`GroupHub.module.css`);
  - juegos elegidos por su portada en miniatura, con un circulito de selección;
  - liga y torneo con varios juegos en el orden elegido;
  - sin «Eres quien organiza», «Me invitaron a uno» ni «Una partida».
- **Catálogo:** sin sombra sobre la parte superior de las portadas; luz verde cuando un rival espera.
- **Inicio:** «Enviar juego» con filo dorado y destello de moneda; bienvenida sin degradados.
- **Avatar:** el chacal con la cabeza entera en el selector.

## v166-saturn · Fichas cuadradas, botones sobrios, portadas nuevas y pestaña de Grupo (10-nov-2026)

- **Catálogo:** fichas cuadradas y más pequeñas (casi tres por fila), con la imagen a todo el cuadrado.
- **Inicio:** sin círculos brillantes en los iconos; «Enviar juego» sin relleno dorado.
- **Portadas:** Dardos realista con la diana del juego y tres dardos en el triple 20; Galoku, Stack y Tower Drop reencuadradas.
- **Grupo:**
  - «Código» a la derecha del nombre, que se copia al pulsarlo;
  - un botón «Compartir invitación» con las apps habituales;
  - unirse en una línea;
  - tres pasos numerados;
  - «A votación»;
  - reparto del bote en desplegable con barras enlazadas (70 · 20 · 10 por defecto, de mayor a menor).
- **Textos:** sin «ficticio» ni «simulado» en las pantallas (legal y ayuda sin cambios).

## v165-saturn · Botones a medida, portadas a todo el recuadro, Mine Grid clásico y carga completa (10-nov-2026)

- **Inicio:** «Enviar juego» y «Rankings» del mismo tamaño; los cinco controles (con sonido, saldo y ajustes) comparten cristal, borde mecanizado, bisel e icono engastado.
- **Portadas:** llenan toda la ficha (la imagen continúa desenfocada tras el botón).
- **Mine Grid:** portada clásica a nuestro estilo y sin el contador verde en el juego.
- **Carga:** los juegos esperan a tener cargadas todas sus imágenes.
- **Bowling:** confirmado que funciona.

## v164-saturn · Rival a pantalla completa, dardos con el avatar, números iguales, cabecera y portadas (10-nov-2026)

- **Cuenta atrás:** retrato grande del rival, nombre, puntos y «Creado por» con el autor del juego (campo `creator`, por defecto GALACTIC GAMES).
- **Marcadores:** todos los números con un único diseño.
- **Dardos:** el avatar del jugador repartido en cuatro aletas y su color en barril y aletas.
- **Inicio:**
  - sin el destello del aro vacío al cargar el avatar;
  - «Enviar juego» dorado con la moneda a la izquierda;
  - cabecera con botones a juego;
  - fichas sin medalla ni círculos.
- **Portadas:** Pinball de v161; Solitaire con la cascada; Mine Grid sin Saturno; Orb Burst con hueco ante el cañón.

## v163-saturn · Celebraciones de Bowling de estudio y marcador del rival igual al del juego (10-nov-2026)

- **Bowling:** los dibujos animados pasan a un plató en 3D con bolos de arce iluminados, reflejos en suelo de espejo, cámara lenta, título metálico y el triángulo reconstruido como un trofeo (Gala, Arena y Órbita).
- **Cuenta atrás:** la barra del rival es la misma que el marcador del juego (cristal, etiqueta a la izquierda y número dorado a la derecha).

## v162-saturn · Marcador común, Dardos realistas, Pinball V14, Bowling y portadas (9-nov-2026)

- **Marcador:** etiqueta a la izquierda y número a la derecha, más grande; misma caja en los 13 juegos.
- **Dardos:** diana de torneo (sisal, araña en relieve, números en alambre) y dardos de acero con barril moleteado y aletas.
- **Pinball V14:** la mitad superior sube y se separa (arco de y 42 a y 12); la mesa empieza justo bajo el marcador; Saturno nuevo en un ojo de buey cromado.
- **Bowling:**
  - portada a todo el ancho;
  - pleno y semipleno con golpe inicial, historia más rápida y final de fuegos artificiales;
  - el fin de partida sin tocar nada no se ha reproducido (pendiente de captura).
- **Portadas:** Mine Grid con una posición real de buscaminas; Orb Burst sin bolas a la derecha; Solitaire Sprint con pips reales; Dardos con dardos de acero.
- **Avatares:** el círculo elegido enseña cabeza y hombros.

## v161-saturn · Pinball V13: curvas suaves, divisores en el centro y más contraste (9-nov-2026)

- Rampas, órbitas y agujero con curvas suaves, tanto para la bola como para el dibujo.
- Dos divisores de goma en el centro (40 y 60) y tres estrellas en el carril central.
- Neón saturado sobre suelo casi negro.
- Bumpers de color por valor.
- Carriles curvos, arena pintada, cometas y escaleras de progreso.

## v160-saturn · Pinball V12: mesa nueva con recorridos claros (9-nov-2026)

- **Estructura de la referencia:**
  - dos rampas con boca central que vuelven a su pasillo; cada una vale 500 más (de 1500 a 6000);
  - dos órbitas por el arco superior;
  - agujero de gusano tras un bloque de dianas en V y bajo un tejadillo;
  - triángulo de bumpers.
- **Cada recorrido con su color fijo:** carriles de tiro con flechas, rampas de plástico y alambre.
- **Decoración:** nebulosa, galaxia y emblema propio.
- **Luces:** pulsos lentos, sin ciclos de color.
- **Arreglos:** bucles que puntuaban solos (plato y agujero) y bola apoyada en el pivote de la pala.

## v159-saturn · Los retratos nuevos llegan a todos los móviles (9-nov-2026)

- Las URL de los retratos llevan versión: los móviles ya no muestran el retrato antiguo desde la caché.
- La hoja de 16 vuelve a ser horizontal.

## v158-saturn · Avatar elegido = avatar final, «Enviar juego» con premio y Shot Gallery con objetivo visual (9-nov-2026)

- Cada casilla de la hoja de avatares muestra el mismo círculo que se elige.
- Solo aparece «Nombre ya elegido» (ya no «Nombre disponible»).
- «Enviar juego»: icono de monedas, recuadro «Crea tu juego y gana dinero» la primera vez y mismo tamaño que «Rankings».
- Shot Gallery: «Objetivo» con una nebulosa del color o la forma sin color; sin cañones; disparo en el punto pulsado y explosión del ser.

## v157-saturn · Avatares nuevos encuadrados en la cara (9-nov-2026)

- 16 retratos nuevos del propietario, con los mismos identificadores.
- Cada retrato tiene tres recortes centrados en la cara: un cuadrado de 512 px para el círculo, uno de 192 px para los avatares pequeños y uno 2:1 para la hoja de 16.

## v156-saturn · Progreso en el avatar, Slot más legible, Billar simétrico y fotogramas más ligeros (9-nov-2026)

- **Rendimiento:** Dardos, Slot y Billar pintan una vez lo que no cambia (+49 %, +22 % y +48 % de fotogramas en un móvil modesto simulado).
- **Avatar:** progreso por juego (liga, serie, camino de bronce a diamante y mejor marca); avatar aleatorio por defecto al darse de alta.
- **Interfaz:** sin «ficticio» en los botones (el alcance sigue indicado en etiquetas y textos); «Enviar juego» más grande; marcador sin la línea naranja.
- **Slot:** premios más grandes, pasos en degradado azul → violeta y portada con los 7 del juego.
- **Billar:** panel inferior simétrico, con números y letras más grandes.
- **Portadas:** Bowling y Pinball, más abajo.
- **Pendiente:**
  - competición con juegos de estudios;
  - paquetes de más de 4 MB;
  - el acuerdo completo, revisado por un abogado;
  - siguientes candidatos de rendimiento: Bowling, Pinball y Orb Burst.

## v155-saturn · Shot Gallery V13 «Jungla de Xeno» y portadas más abajo (8-nov-2026)

- **Shot Gallery V13:**
  - jungla espacial nocturna en capas;
  - tres formas de ser monstruoso (cazadores, cornudos y sierpes) con aura interna verde, azul, roja o morada y acabado de avatar;
  - asoman de 4 a 7 desde diez escondites, sin filas;
  - órdenes por aura o por forma (6 + 6), con señuelos parecidos desde la cuarta.
- **Portadas:** Stack, Bowling, Galoku, Tower Drop y Pinball, más abajo y centradas bajo la insignia de nivel.
- **Pendiente:**
  - competición con juegos de estudios;
  - paquetes de más de 4 MB;
  - el acuerdo completo, revisado por un abogado.

## v154-saturn · Un marcador para todos los juegos, Pinball V11 y alta sin retrato (8-nov-2026)

- **Alta:** la pantalla de avatar empieza con el retrato vacío; ya no aparece una cara al azar.
- **Marcador común:** la misma barra con celdas etiquetadas en los 13 juegos, sin dígitos de siete segmentos.
- **Pinball V11:** cada círculo puntúa distinto (seis bumpers de 100 a 500, ocho postes de 15 a 70, tirachinas de 35 y 55), pala superior derecha, segundo spinner, pasillos con bola salvada, flechas de tiro y botones de cristal con borde de ion.
- **Pendiente:**
  - competición con juegos de estudios;
  - paquetes de más de 4 MB;
  - el acuerdo completo, revisado por un abogado.

## v153-saturn · Slot V4, Orb Burst V8, portadas y pestaña «Enviar juego» (7-nov-2026)

- **Slot V4:** sin naranjas; parejas por símbolo (5 a 40 fichas) y tríos que pagan cuatro parejas (tres sietes, 200); sin «7 sin pareja». Tablas sin «Rodillo», símbolos más grandes y trabajados, botones más vistosos.
- **Orb Burst V8:** la puntuación es el número de burbujas eliminadas; cañón nuevo.
- **Portadas:** Orb Burst (sin estela de gota, cañón), Shot Gallery (blancos con más detalle), Stack (bloque más abajo, sin bloque cayendo) y Tower Drop (bloque más abajo).
- **Catálogo:** «Enviar juego» como pestaña pequeña arriba a la izquierda.
- **Versiones:** fuera las etiquetas de versiones anteriores (Ajustes muestra 1.53).
- **Pendiente:**
  - competición con juegos de estudios;
  - paquetes de más de 4 MB;
  - el acuerdo completo, revisado por un abogado.

## v152-saturn · Roulette oculta, Slot en Alternativos y sin fila Casino (7-nov-2026)

- **Roulette:** oculta para el jugador. Se conservan su registro, sus núcleos, sus verificadores y su portada; cómo volver a mostrarla está en `docs/STATE.md`.
- **Slot:** pasa a Alternativos.
- **Casino:** fila eliminada, también para los estudios.
- **Pendiente:**
  - competición con juegos de estudios;
  - paquetes de más de 4 MB;
  - el acuerdo completo, revisado por un abogado.

## v151-saturn · Ruleta V21: rebote aún más lento (6-nov-2026)

- **Roulette V21:** V20 otra vez a cámara lenta (k = 1,5): lanzamientos de 0,85 a 1,32 s, botes igual de altos y más pausados, y unos 9,9 s por tirada.
- **Pendiente:**
  - competición con juegos de estudios;
  - paquetes de más de 4 MB;
  - el acuerdo completo, revisado por un abogado.

## v150-saturn · Ruleta V20: el mismo movimiento, más lento (6-nov-2026)

- **Roulette V20:** V19 a cámara lenta (k = 1,29, rotor incluido): lanzamientos de 0,56 a 0,88 s, los mismos botes y unos 6,4 s por tirada, con reparto uniforme.
- **Pendiente:**
  - competición con juegos de estudios;
  - paquetes de más de 4 MB;
  - el acuerdo completo, revisado por un abogado.

## v149-saturn · Ruleta V19: más lenta y con más rebotes (6-nov-2026)

- **Roulette V19:** la mitad de gravedad (a cámara lenta), unos 8 botes por tirada, trastes y rombos más vivos y una parada más exigente; unos 5 s por tirada, con reparto uniforme.
- **Pendiente:**
  - competición con juegos de estudios;
  - paquetes de más de 4 MB;
  - el acuerdo completo, revisado por un abogado.

## v148-saturn · Ruleta V18: lanzamiento en parábola con rebotes (6-nov-2026)

- **Roulette V18:** la bola se lanza en parábola real hasta el punto al que apuntas, bota unas 4 veces en el cuenco según la pendiente de cada superficie y rueda hasta una casilla (unos 3,3 s), sin vueltas por la pista. Guía con diana en el punto de caída.
- **Pendiente:**
  - competición con juegos de estudios;
  - paquetes de más de 4 MB;
  - el acuerdo completo, revisado por un abogado.

## v147-saturn · Juegos de estudios publicados en el catálogo (5-nov-2026)

- **Fase 2 del envío de juegos:** aprobar publica el juego en su fila y en «Nuevos», en entrenamiento. Se juega a pantalla completa, en un marco aislado, con el paquete comprobado por SHA-256 y la puntuación del núcleo. Rechazar lo retira.
- **Pendiente:**
  - competición con juegos de estudios (verificación en el servidor y semillas emitidas por el servidor);
  - paquetes de más de 4 MB;
  - el acuerdo completo, revisado por un abogado.

## v146-saturn · Ruleta V17 con física realista y Slot más vistoso (5-nov-2026)

- **Roulette V17:** vuelo balístico real desde la cuna; la bola cae en el canal de la pista y corre a lo largo de ella; en el aire su altura sigue el cuenco real; los rombos no la devuelven. Tiradas de 11,9 s de media (V16: unos 3 s). Dibujo fiel a la altura del núcleo.
- **Slot:** colores más vivos (símbolos, bombillas, máquina, tablas y fichas).
- **Pendiente:** fase 2 del envío de juegos.

## v145-saturn · Tablas del Slot más grandes y Pinball V10 con más rebotes (4-nov-2026)

- **Slot:** rodillos de la máquina como en v143; tablas de rodillos de arriba más grandes.
- **Pinball V10:** quinto bumper, tres postes de goma (50), dos separadores en los carriles (10) y tirachinas más fuertes (50). Núcleo nuevo; V9 conservada.
- **Pendiente:** fase 2 del envío de juegos.

## v144-saturn · Ruleta cenital con bola en 3D y rodillos del Slot más grandes (4-nov-2026)

- **Roulette:** vista cenital restaurada; la bola se dibuja con altura (tamaño y sombra), arco de vuelo según la fuerza y botes de llegada. Posición siempre la del núcleo.
- **Slot:** rodillos más anchos y símbolos más grandes.
- **Pendiente:** fase 2 del envío de juegos.

## v143-saturn · Acabado visual, ruleta en 3D y Slot sin solapes (4-nov-2026)

- **Catálogo:** títulos de fila con marca y línea del color de su tipo; tarjetas de cristal con borde iluminado; botones de jugar con color sutil del juego; cabecera y barra inferior con línea iluminada.
- **Roulette:** rueda vista en 3D, cada superficie a la altura del núcleo, bola en su posición y altura reales con sombra; apuntado con arco, entrada y potencia. Sin cambio de núcleo.
- **Slot:** composición según la altura real (nada debajo de los botones ni del marco), «Pareja» y «7 sin pareja» como fichas, botones más oscuros.
- **Stack:** módulos con textura (metal cepillado, trama, biseles) en el juego y en la portada.
- **Shot Gallery:** criaturas con capa de detalle y portada nueva en el hangar 7.
- **Solitaire Sprint:** portada con escalera alterna rojo/negro.
- **Pendiente:** fase 2 del envío de juegos (publicar aprobados en entrenamiento; paquetes grandes).

## v142-saturn · Envío de juegos por archivo y admisión automática (3-nov-2026)

- **Envío:** un solo .zip con manifiesto, interfaz HTML, núcleo WebAssembly sin importaciones y portada.
- **Kit:** descargable desde la app, con el formato y un juego de ejemplo que ya es un paquete válido.
- **Comprobación automática al subirlo:** ocho controles, entre ellos repetición determinista, que la semilla cuente y velocidad, en un hilo con límite de tiempo. El informe llega al momento.
- **Bandeja del propietario:**
  - Probar, en un marco aislado; la puntuación de la interfaz se contrasta con la repetición del núcleo;
  - Descargar, Aprobar, Rechazar y Borrar.
- **Condiciones `studio-terms-2026-11-03`:** el estudio conserva la propiedad y recibe el 50 % de la comisión neta. Incluyen garantías, contenido, retirada y revisión.
- **Migración `005-studio-packages.sql`.**
- **Pendiente, fase 2:**
  - publicar los juegos aprobados en el catálogo (primero en entrenamiento);
  - paquetes de más de 4 MB mediante un almacén de archivos;
  - el acuerdo completo, revisado por un abogado.

## v232-saturn · Avatar centrado y transición sutil (27-nov-2026)

- [x] Cuadrícula de «Elige avatar» centrada y fondo opaco.
- [x] Un solo color de acción (menta) en todas las pantallas; dorado solo para dinero.
- [x] Fundido sutil al cambiar de pantalla, respetando «reducir movimiento».
- [ ] Revisión del propietario en el móvil.

## v233-saturn · Foto del avatar centrada (28-nov-2026)

- [x] Foto de la pantalla de avatar centrada entre el título y los botones.
- [x] Ranking de saldo ficticio por juego (grupos y duelos), pestaña Dinero real / Saldo ficticio / Juegos.
- [x] Duelos con entrada en el saldo del servidor (migración 021).
- [x] Bote propio por duelo (migración 021; el propietario no exige aprobación para el libro y las cuentas).
- [ ] Movimientos de duelos en la lista de la Cartera (hoy solo ingresos y retiradas).
- [ ] `ALLOW_PERSISTED_MATCH_TRAINING=1` en Preview si el propietario quiere duelos guardados en mobile-test.
- [x] Volver desde «Enviar juego» (historial y botón) y logo al inicio de la pestaña.
- [x] Botón «Enviar juego» retro en menta (opción D).
- [x] Guías `.md` y `AGENTS.md` en el kit de estudios.

## v234-saturn · Código menos frágil y documentación (29-nov-2026)

- [x] Comprobación visual (`pnpm qa:visual`).
- [x] Hoja de estilos depurada (`pnpm css:prune`), sin cambiar el aspecto.
- [x] `DemoApp` dividido en `components/app/`.
- [x] Índice de documentación, `historico/` y comprobación de la documentación en `pnpm lint`.
- [ ] Seguir dividiendo `DemoApp` (pantalla de partida, grupos locales, carga y guardado).
- [x] Juntar los dos cambios de `main` (#11 y tareas del 15-nov): hecho en v234.

## v235-saturn · Primeros 5 minutos de un colega (29-nov-2026)

- [x] Bienvenida con Google como acción principal; «Entrar sin cuenta» discreto; proveedores sin claves ocultos.
- [x] «DUELO · SIN ENTRADA» / «DUELO · RIVAL SIMULADO» en lugar de «ENTRENAMIENTO».
- [x] Enlace de invitación con el código puesto (fallo en el modo con conexión).
- [x] Grupo nuevo: reto entre grupos plegado y paneles vacíos ocultos.
- [x] Selector de entrada en los duelos del catálogo (v236).

## v236-saturn · Duelos con entrada y juego online listo (29-nov-2026)

- [x] Aceptar el `sslmode=require` de Neon con verificación (pg 8).
- [x] Selector de entrada en Juegos y regla antes de jugar.
- [x] Entrada por partida (corrige la ruleta con entrada elegida).
- [ ] Lo que depende del propietario: ver `docs/PENDIENTES.md`.

## v237-saturn · Juegos de la beta (29-nov-2026)

- [x] Todos los juegos en la beta (propietario).
- [x] Solitaire 1.0.0 y Mine Grid 2.0.0 verificados con comandos en el servidor (ramas del 22-nov + pantallas).
- [x] Revisión de los 14 juegos (`docs/REVISION_JUEGOS_BETA.md`); marcador y Mine Grid arreglados.
- [ ] Jugar los grupos online desde la app, con el mismo escenario por partida y sin sorteo como desempate.
- [ ] Lo que solo se ve jugando: lista en la revisión.

## v238-saturn · Medir y escuchar (29-nov-2026)

- [x] Panel interno `/interno` con consentimiento aplicado en el servidor.
- [x] «Enviar comentario» en Ajustes y bajo cada resultado.
- [x] Errores del navegador como evento (con consentimiento).
- [ ] Clave del propietario en `STUDIO_OWNER_ACCOUNTS`.
- [ ] Informe tras la primera semana de beta.
