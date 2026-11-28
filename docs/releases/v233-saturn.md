# v233-saturn · Foto del avatar centrada en su pantalla (app 2.33)

Base: v232-saturn. Solo presentación. Pedido del propietario (28-nov-2026): «La foto donde se elige el avatar tiene que
estar mejor encuadrada».

- **Pantalla de avatar:** la foto estaba pegada a los botones, con una franja vacía grande bajo GALACTIC GAMES. Ahora
  ocupa el espacio entre el título y los botones y queda en su centro, algo más grande (hasta 290 px, nunca más del 70 %
  del ancho). Comprobado en 375 × 667, 390 × 844 y 430 × 932.
- Los retratos son cuadrados y el círculo los muestra enteros: el encuadre de cada imagen no cambia.

## Ranking de saldo ficticio por juego (pedido del propietario, 28-nov-2026)

Decisiones del propietario: cuentan **grupos y duelos**, y la pestaña se ordena en **Dinero real / Saldo ficticio /
Juegos**.

- **Pestaña Ranking:** arriba, Dinero real · Saldo ficticio · Juegos; debajo, los periodos (1S, 1M, 6M, 1A, Todo) y el
  selector (Global o un juego). Se abre en Saldo ficticio, el único con datos hoy. Dinero real sigue vacío hasta que haya
  dinero real (decisión del propietario). Desaparece el ranking de ejemplo de mejores puntuaciones por juego. Elecciones
  con la pastilla menta de v232 (el periodo elegido ya no es blanco).
- **Qué mide:** lo ganado o perdido con saldo ficticio en duelos y competiciones, por juego o en total, por periodo y
  separado móvil/ordenador. Empates en el total comparten puesto (1, 1, 3). Las cuentas borradas no aparecen.
- **Duelos con entrada, ahora en el servidor** (`lib/server/duelMoney.ts`, migración 021): con cuenta, la entrada sale
  del saldo del servidor al empezar (si no llega, se rechaza) y queda en un bote propio del duelo; al decidirse, el
  ganador cobra el doble, en empate exacto cada uno recupera su entrada y si nadie gana la casa se la queda. Si nadie
  acepta el duelo en 24 h, la entrada vuelve al abrir la app. Contra un jugador sin cuenta, si gana la cuenta la casa
  pone la mitad que falta (solo saldo ficticio). Antes, la entrada de un duelo solo cambiaba el saldo del navegador.
  Tras cada duelo la app vuelve a leer el saldo del servidor.
- **Competiciones:** al terminar, lo que cada jugador ganó o perdió se reparte entre los juegos de las jornadas que
  jugó.
- **Lectura rápida:** tabla `arena_game_results` (una fila por jugador, juego y duelo o competición), escrita en la
  misma transacción que paga; `GET /api/rankings/fictitious`.
- **Bote propio por duelo** (propietario, 28-nov: «el ledger o la base de datos dedicada a la gestión de las cuentas de
  los usuarios no tiene que tener mi aprobación»): la migración 021 cambia la restricción de las cuentas del libro para
  admitir el bote de un duelo. El migrador automático acepta desde ahora cambiar restricciones de las tablas de cuentas
  y dinero (`arena_accounts`, `arena_ledger_*`, `arena_wallet_*`, `arena_game_results`); sigue sin borrar tablas,
  columnas ni filas por sí solo, como red de seguridad de los registros de dinero.
- **En mobile-test:** los duelos guardados en el servidor están apagados (falta `ALLOW_PERSISTED_MATCH_TRAINING=1` en
  Preview), así que allí solo sumarán las competiciones de grupo con entrada.
- **Pruebas:** `scripts/verify-duel-money.ts` (cobro, pago único, empate, jugador sin cuenta, saldo corto, devolución
  sin rival, duelo gratis, ranking por juego/periodo/plataforma, borrado de cuenta) y el reparto por juegos en
  `scripts/verify-groups.ts`. Bots locales: `SIM_STAKE` y `SIM_ENTRY` en `pnpm sim`.

## Navegación, botón «Enviar juego» y guías del kit (propietario, 28-nov-2026)

- **Volver desde «Enviar juego»:** tiene su propia entrada en el historial, así que el gesto de atrás del móvil, el
  botón atrás del navegador y el nuevo «Volver» arriba a la izquierda lo cierran y dejan al jugador donde estaba. Se
  abre bajo la cabecera, con la barra de pestañas encima.
- **GALACTIC GAMES (arriba a la izquierda):** lleva al inicio de la pestaña en la que estás (Juegos, Grupos o la del
  avatar, que vuelve a Perfil) y cierra lo que haya abierto encima. Tocar la pestaña en la que ya estás hace lo mismo.
  Desde Ajustes, al inicio de la última pestaña.
- **Corregido:** el fundido de v232 dejaba aplicada la animación y atrapaba las capas fijas («Enviar juego», diálogos)
  bajo la cabecera y la barra de pestañas; por eso no se veía cómo salir.
- **Botón «Enviar juego» (opción D del propietario):** la forma del diseño «Retro suave» —cuerpo oscuro, borde y
  sombra dura de tecla de recreativa que baja al pulsar— en el menta de la app; sin dorado. El ENVIAR del formulario,
  también en menta.
- **Kit para estudios:** `AGENTS.md` (y `CLAUDE.md`, que lo leen los asistentes de IA) y cinco guías en `guides/`:
  diseño de juego, aspecto, controles, juego limpio (determinismo, semilla, puntuación y empates) y lista de
  comprobación. El README las enlaza; el juego de ejemplo usa el menta. Escritas en inglés, como el resto del kit.
