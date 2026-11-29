# v234-saturn · Código menos frágil y documentación al día (app 2.34)

Base: v233-saturn más `mobile-test` (copias locales de Windows, #12). Pedido del propietario (29-nov-2026): «Resuelve
el problema 2 y 5» de la revisión estratégica: el código se había vuelto frágil (un cambio visual rompía otra pantalla)
y la documentación no estaba al día. Sin cambios en juegos, reglas, puntuaciones ni datos.

## Problema 2 · Código menos frágil

- **Comprobación visual** (`pnpm qa:visual capture <dir>` / `compare <a> <b>`): 15 pantallas (bienvenida, alta,
  avatares, «Hola de nuevo», Juegos, «Enviar juego», Grupos, Perfil, los tres rankings, Avisos, Ajustes) en 375 × 667,
  390 × 844 y 430 × 932, con animaciones, lienzos y azar congelados; compara píxel a píxel y guarda imágenes con las
  diferencias en magenta. Dos capturas de la misma versión salen idénticas. No juega partidas.
- **Hoja de estilos depurada** (`pnpm css:prune`): `app/globals.css` pasa de 9.428 a 4.306 líneas (362 KB → 210 KB).
  Quita solo lo que nunca puede aplicarse: 1.373 selectores de clases que el código ya no usa (pantallas y juegos
  retirados) y 377 declaraciones que una regla posterior idéntica siempre pisa. Los estilos calculados de Juegos,
  Grupos y Ranking son los mismos; única diferencia: el desenfoque de la cabecera, que la hoja ya pedía quitar («solid
  surface, no live blur») y que la versión compilada antigua conservaba por error.
- **`DemoApp.tsx` dividido** (2.311 → 1.988 líneas): `components/app/` con `AvatarCropDialog` (recorte de foto),
  `AvatarPicker` (Elige avatar), `WelcomeScreen` y `WelcomeBackScreen`, `AppHeader`, `TabBar` y `ProfileScreen`. Mismo
  HTML; la comprobación visual no encuentra diferencias.

## Problema 5 · Documentación al día

- **`docs/STATE.md` corregido:** la web ya no pide iniciar sesión en Vercel; Google está configurado en Production y
  Preview; falta `ALLOW_PERSISTED_MATCH_TRAINING`; el saldo con cuenta vive en el servidor; Shot Gallery es la 14; 14
  juegos visibles; migraciones 020 (en Neon) y 021 (en ramas); `main` ya no es antecesor de `mobile-test`.
- **`docs/README.md`:** índice de qué documento está vigente, cuál hay que revisar y cuál es historia.
- **`docs/historico/`:** 35 documentos congelados (backlog de v98, auditorías antiguas, versiones anteriores de cada
  juego y juegos retirados), con sus enlaces corregidos.
- **`scripts/verify-docs.mjs` en `pnpm lint`:** falla si el catálogo de STATE.md no coincide con `lib/games.ts`, si no
  nombra la última migración, si la versión de la app no tiene notas o si hay enlaces rotos en STATE, TRASPASO o el
  índice.
- **`docs/TRASPASO.md`:** lista de lo que falta para la beta con 5 amigos.

## `main` juntado (propietario, 29-nov: «júntalas con el resto»)

Los dos cambios que solo tenía `main` (#11: especificación e integridad de juegos, con `scripts/game-integrity.mjs`,
`docs/game-spec-template.md` y su workflow; las tareas de copia diaria y salud ya estaban) están juntados en esta
versión. En los archivos de la demo antigua (`DemoApp.tsx`, `globals.css`, `layout.tsx`) manda la app actual; el README
explica el registro de integridad. `main` vuelve a ser antecesor de esta línea: lanzar a producción será un avance
normal cuando el propietario lo ordene.
