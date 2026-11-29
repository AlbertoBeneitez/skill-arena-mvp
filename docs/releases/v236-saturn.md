# v236-saturn · Duelos con entrada y juego online listo para encender (app 2.36)

Base: v235-saturn. Pedido del propietario (29-nov-2026): «Soluciona lo que puedas y lo que no vete recogiéndolo en un
documento». Lo que no depende de Claude está en [PENDIENTES.md](../PENDIENTES.md).

- **Juego online con Neon (bloqueo de la beta):** los duelos y grupos guardados exigían `sslmode=verify-full` en
  `DATABASE_URL`, y Neon da `sslmode=require`, así que en Vercel nunca se encendían. Con el node-postgres del proyecto
  (pg 8), `require`, `prefer` y `verify-ca` ya verifican el certificado y el nombre del servidor igual que
  `verify-full`; se aceptan, y se siguen rechazando `disable`, `allow`, `no-verify`, `uselibpqcompat=true` (que en libpq
  no verifica) y una base local en Vercel. Una sola función (`lib/server/databaseUrl.ts`) para duelos y para los juegos
  de información oculta; prueba en `scripts/verify-database-url.ts`. Falta que el propietario ponga
  `ALLOW_PERSISTED_MATCH_TRAINING=1` en Preview.
- **Selector de entrada en Juegos:** con el juego online encendido, bajo «Enviar juego»: Gratis · 1 · 5 · 10 · 50 ₡
  (las que superan el saldo, apagadas) y la regla antes de jugar: «Gana el duelo y cobras el doble; en empate exacto
  recuperas la entrada. Saldo ficticio.» Sin él, desde v174 todos los duelos del catálogo eran gratis y el dinero de
  los duelos de v233 no se movía. La ruleta (azar) se sigue jugando sin entrada.
- **Corregido:** el resultado usaba la entrada elegida, no la de la partida; con una entrada elegida, una partida de
  ruleta (siempre gratis) habría restado o sumado fichas en pantalla. Ahora cada partida guarda su propia entrada.
- **Saldo tras abandonar un duelo con entrada:** se vuelve a leer del servidor.
- **«Fichas» → ₡:** «Billar · 5 ₡» en las tarjetas y «DUELO · 5 ₡» en la cabecera de la partida, como el saldo.
- **docs/PENDIENTES.md:** lo que necesita al propietario, en orden, con los pasos exactos.
