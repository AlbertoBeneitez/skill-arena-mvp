# Documentación de Galactic Games — índice

Qué está vigente y qué es historia. Si un documento contradice a [STATE.md](STATE.md), manda STATE.md; si STATE.md
contradice al código, manda el código y se corrige STATE.md en el mismo cambio. `pnpm lint` ejecuta
`scripts/verify-docs.mjs`, que avisa cuando el catálogo, la última migración, las notas de la versión o los enlaces de
estos índices dejan de cuadrar.

## Para empezar

| Documento | Para qué |
| --- | --- |
| [STATE.md](STATE.md) | Estado actual en una página: catálogo, infraestructura, decisiones |
| [TRASPASO.md](TRASPASO.md) | Dónde se quedó el trabajo y qué falta, para retomar |
| [PRODUCT_BACKLOG.md](PRODUCT_BACKLOG.md) | Lista de tareas hechas y pendientes |
| [REVISION_JUEGOS_BETA.md](REVISION_JUEGOS_BETA.md) | Revisión de los 14 juegos para la beta (29-nov) |
| [PENDIENTES.md](PENDIENTES.md) | Lo que necesita al propietario (variables, Google, decisiones), con los pasos |
| `../AGENTS.md`, `../CLAUDE.md` | Normas permanentes para quien trabaja en el código (incluidas las del propietario) |
| `../DESIGN.md` | Sistema de diseño (tipografías, colores, componentes) |

## Producto y juegos

| Documento | Para qué |
| --- | --- |
| [GAME_ARCHITECTURE.md](GAME_ARCHITECTURE.md) | Cómo está hecho un juego verificable |
| [GAME_PROFESSIONALIZATION_CYCLE.md](GAME_PROFESSIONALIZATION_CYCLE.md) | Ciclo de calidad por juego |
| [DARTS_V3.md](DARTS_V3.md) | Dardos 3 (versión actual) |
| [SCENARIO_CATALOGUE.md](SCENARIO_CATALOGUE.md) | Escenarios y semillas |
| [MINE_GRID_PRIVATE_AUTHORITY.md](MINE_GRID_PRIVATE_AUTHORITY.md), [MINE_PERSISTED_TRAINING.md](MINE_PERSISTED_TRAINING.md), [SOLITAIRE_PRIVATE_DATASETS.md](SOLITAIRE_PRIVATE_DATASETS.md) | Juegos con información oculta |
| [STUDIO_SUBMISSIONS.md](STUDIO_SUBMISSIONS.md) | Juegos de estudios externos (el kit vive en `studio-kit/`, con sus guías) |
| [EVENTOS.md](EVENTOS.md) | Medición de jugadores |

## Servidor, datos y seguridad

| Documento | Para qué |
| --- | --- |
| [VERIFIED_MATCH_ARCHITECTURE.md](VERIFIED_MATCH_ARCHITECTURE.md), [MATCH_PERSISTENCE.md](MATCH_PERSISTENCE.md), [PERSISTED_PUBLIC_MATCHES.md](PERSISTED_PUBLIC_MATCHES.md) | Verificación y guardado de partidas |
| [BASE_DE_DATOS.md](BASE_DE_DATOS.md) | Base de datos (Neon) |
| [RANKING_INTEGRATION.md](RANKING_INTEGRATION.md) | Ranking real |
| [AUTH_PROVIDERS.md](AUTH_PROVIDERS.md), [GUIA_ENTRADA_CON_GOOGLE.pdf](GUIA_ENTRADA_CON_GOOGLE.pdf) | Inicio de sesión |
| [ANTIBOT.md](ANTIBOT.md), [security/REVISION_2026-11.md](security/REVISION_2026-11.md) | Anti-bots y revisión de seguridad |
| [RGPD_PACKAGE_AUDIT.md](RGPD_PACKAGE_AUDIT.md), [legal/](legal/) | Protección de datos y textos legales |
| [MANUAL_OPERACION.md](MANUAL_OPERACION.md), [GUIA_COPIA_DE_SEGURIDAD.pdf](GUIA_COPIA_DE_SEGURIDAD.pdf), [GUIA_COPIAS_LOCALES_Y_SCALEWAY.pdf](GUIA_COPIAS_LOCALES_Y_SCALEWAY.pdf) | Operación y copias |
| [SIMULADOR_BOTS.md](SIMULADOR_BOTS.md) | Bots en local (sin coste) |
| [SERVICIOS_A_CONTRATAR.md](SERVICIOS_A_CONTRATAR.md), [PAYMENTS_AND_LEGAL.md](PAYMENTS_AND_LEGAL.md) | Servicios de pago y dinero real |
| [adr/](adr/) | Decisiones de arquitectura |

## Revisar antes de usar (pueden estar desfasados)

| Documento | Nota |
| --- | --- |
| [LAUNCH_CHECKLIST.md](LAUNCH_CHECKLIST.md) | Lista de lanzamiento anterior a las cuentas y los grupos en el servidor |
| [PRODUCTION_ARCHITECTURE_REVIEW.md](PRODUCTION_ARCHITECTURE_REVIEW.md), [ROADMAP_ARQUITECTURA.md](ROADMAP_ARQUITECTURA.md) | Revisiones de arquitectura de octubre |
| [TAREAS_PROPIETARIO.pdf](TAREAS_PROPIETARIO.pdf) | Lista de tareas del propietario; la vigente está en STATE.md y TRASPASO.md |

## Historia

- [releases/](releases/): notas de cada versión (`vNN-mobile`, `vNNN-saturn`). La de la versión actual es obligatoria.
- [historico/](historico/): documentos congelados — el backlog de v98, auditorías antiguas y las notas de versiones
  anteriores de cada juego o de juegos retirados. No describen el producto de hoy.
- [reviews/](reviews/), [design/](design/): revisiones y propuestas de diseño con su fecha.
