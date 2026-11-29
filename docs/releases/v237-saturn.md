# v237-saturn · Solitaire y Mine Grid verificados (app 2.37)

Base: v236-saturn. Pedido del propietario (29-nov-2026): todos los juegos entran en la beta; Solitaire y Mine Grid se
verifican ya, juntando las ramas de otra sesión.

- **Ramas juntadas:** `feat/solitaire-v1-oculto`, `feat/reloj-partidas-ocultas`, `feat/partidas-ocultas-por-pares` y
  `feat/catalogo-juegos-ocultos` (22-nov). Traen el núcleo de Solitaire 1.0.0 (Klondike de una carta; el servidor solo
  reparte barajas que su solucionador demuestra ganables), el reloj del servidor (5 minutos como máximo, cierra él
  mismo la partida) y las partidas por pares: los dos rivales juegan el mismo reparto o el mismo campo, guardado en
  el servidor; el móvil nunca recibe la semilla ni el manifiesto.
- **Pantallas nuevas (lo que faltaba para fusionar):** `SolitaireAuthority` y Mine Grid en modo partida. Cada jugada es
  un comando al servidor; lo legal se calcula con la vista pública y el servidor lo vuelve a comprobar. Mismos
  gestos que antes (tocar, arrastrar; en Solitaire, la carta que cabe en su base va sola). Latido cada 5 s para que
  pensar no cuente como desconexión; salir de la pantalla abandona la partida (se pierde, como en los demás juegos).
  El resultado y el del duelo los escribe el servidor (`lib/verified/useHiddenMatch.ts`).
- **Sin servidor** (desarrollo local sin PostgreSQL) quedan las mesas antiguas como práctica; su resultado nunca se
  trata como verificado.
- **Sin entrada por ahora** (decisión del propietario, 21-nov): el catálogo los muestra como «Sin entrada por ahora»
  y no entran en grupos con entrada; el servidor también rechaza la entrada.
- **Puntuación de Solitaire:** gana el menor tiempo en resolverlo; sin resolver cuentan las cartas que quedan por
  girar, siempre por detrás de cualquier resuelto. Mine Grid: su puntuación de siempre; empate a puntos lo decide el
  tiempo medido por el servidor.
- **Migración 022** (antes 019 en la rama): `started_at` y `finished_at` en `arena_command_attempts`; solo añade.
- **Variables en Preview** (las puso Claude por orden del propietario): `ALLOW_PERSISTED_MATCH_TRAINING=1` y
  `ALLOW_HIDDEN_MATCHES=1`.
- **CI:** la prueba móvil de todos los juegos fallaba desde v235 porque buscaba «Iniciar sesión»; ahora entra con
  «Entrar sin cuenta».
- **Revisión de los 14 juegos** para la beta: [REVISION_JUEGOS_BETA.md](../REVISION_JUEGOS_BETA.md). Arreglado: el
  marcador cortaba «Tiempo» en Slot y Galoku (las casillas crecen con su contenido); Mine Grid contra el servidor con
  el mismo aspecto que antes y sin texto de instrucciones.
- **Hallazgo:** los grupos online no se pueden jugar todavía («llega en la próxima versión» desde v204); al hacerlo,
  mismo escenario para todos y sin sorteo como último desempate. Anotado en [PENDIENTES.md](../PENDIENTES.md).
