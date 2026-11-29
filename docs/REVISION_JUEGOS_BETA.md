# Revisión de los juegos para la beta (29-nov-2026, v237)

Propietario (29-nov): **entran todos los juegos**; Solitaire y Mine Grid, verificados (hecho en v237).

Criterios de `AGENTS.md`: se entiende en 3 segundos, la dificultad crece, controles con el pulgar, duración y
empates. **Cómo se ha revisado:** leyendo el código y las reglas de cada núcleo, y con capturas de la primera pantalla de
cada juego en un móvil de 390 × 844 (sin tocar nada: Claude no juega partidas). Lo que solo se ve jugando queda en
«Para mirar en el móvil». Cambiar la física, la puntuación o la dificultad exige una versión nueva del juego; eso no se
hace sin que el propietario lo haya probado y lo pida.

## Empates (todas las partidas 1 contra 1)

Gana quien tiene más puntos; si empatan, gana quien tardó menos, medido por el servidor; si también empatan, cada uno
recupera su entrada. No hay sorteo en los duelos. En los juegos de duración fija (Pinball, Galoku, Slot cuando se agota
el tiempo) el tiempo suele ser el mismo para los dos, así que decide la puntuación y, si coincide, la entrada se
devuelve.

**Hallazgo (grupos):** en las competiciones de grupo, el último desempate es un sorteo, lo que choca con la regla del
27-nov, y además cada miembro jugaría con su propio escenario. Los grupos online todavía no se pueden jugar, así que hoy
no afecta a nadie; se arregla junto con el juego de grupos online (ver [PENDIENTES.md](PENDIENTES.md)).

## Juego a juego

| Juego | 3 s | Dificultad | Pulgar | Duración (máx.) | Empates | Veredicto |
| --- | --- | --- | --- | --- | --- | --- |
| Slot | Regular: muchas cosas a la vez (tabla de premios, rodillos, ±) | Plana: el reto es leer los rodillos | Botones ± y tirar, grandes | 3 min | Saldo final; luego tiempo | Entra; el más difícil de entender |
| Dardos | Sí: diana y dardo | Crece: menos tiempo y más pulso por tirada | Deslizar hacia arriba | 5 min (20 dardos) | Probables a puntos → tiempo | Entra |
| Billar | Sí: taco y bolas; «Nivel 1 · Calentamiento» | Crece: 5 mesas | Arrastrar para apuntar y potencia | 20 min; 90 s sin tirar pierde | Raros (puntos altos) | Entra |
| Bowling | Sí | Constante (bolos de siempre) | Arrastrar la bola y trazar | 15 min; celebraciones de 11,75 s (se saltan) | Posibles (0–300) → tiempo | Entra |
| Stack | Sí: un toque | Crece: pieza más pequeña, más rápida y ventana de «perfecto» menor | Un toque en cualquier sitio | 6 min | Altura → superficie → tiempo | Entra; el más inmediato |
| Tower Drop | Sí | Crece: péndulo y vuelco | Un toque | 6 min; 3 vidas | Puntos → tiempo | Entra; parecido a Stack |
| Pinball | Sí | Crece dentro de la partida (multiplicador, modos) | Dos botones laterales y muelle | 100 s (130 con extra) | Raros (puntos altos) | Entra |
| Solitaire | Sí (solitario clásico) | El reparto; todos ganables | Tocar o arrastrar cartas | 5 min | Menor tiempo; sin resolver, menos cartas por girar | Entra (v237: verificado, sin entrada) |
| Mine Grid | Sí: casilla dorada para empezar | Constante: un campo sin conjeturas | Tocar abrir; mantener o botón para marcar | 15 min | Puntos → tiempo | Entra (v237: verificado, sin entrada) |
| Orb Burst | Sí | Crece: menos fallos antes de bajar fila y techo que baja | Arrastrar para apuntar | 6 min | Burbujas → tiempo | Entra |
| Galoku | No: «dos lados de un sudoku» necesita pensar | Dos retos | Teclado numérico grande | 5 min | Sin resolver, probables (15 por casilla) → entrada devuelta | Entra; vigilar si se entiende |
| Shot Gallery | Regular: hay que leer la orden | Crece: desde la 4.ª orden hay señuelos parecidos | Tocar | 7 min | Menos milisegundos | Entra |
| Stack Shift | Sí (tipo Tetris) | Crece | Cuatro botones abajo | 3 min | Puntos → tiempo | Entra |
| Roulette | Sí | — (azar) | Fichas y casillas pequeñas (28 px de ancho) | 10 min | — | Entra, siempre gratis (azar) |

## Arreglado en v237

- **Marcador:** «Tiempo» salía cortado («Tie…») en Slot y Galoku; las casillas del marcador ahora crecen con su
  contenido.
- **Mine Grid contra el servidor:** tenía una pantalla provisional (texto «ENTRENAMIENTO · RESULTADO DE SERVIDOR»,
  marcador propio en mayúsculas); ahora tiene el mismo aspecto que la versión anterior: marcador común, números
  luminosos, botones ABRIR/MARCAR. Sin texto de instrucciones: la casilla dorada basta.
- **Solitaire contra el servidor:** pantalla nueva con la mesa de siempre.
- **CI:** la prueba móvil de todos los juegos estaba rota desde v235.

## Para mirar en el móvil (solo se ve jugando)

1. **Solitaire y Mine Grid:** cada jugada va al servidor (Frankfurt). Si se nota retraso al mover cartas, se puede
   mover la carta en pantalla antes de la respuesta.
2. **Slot y Galoku:** si un amigo no entiende qué hacer en los primeros segundos.
3. **Bowling:** si las celebraciones de 11,75 s cansan (se pueden saltar).
4. **Billar:** 90 s sin tirar termina la partida entera; ¿es demasiado duro?
5. **Roulette:** las casillas del tapete miden 28 px de ancho; ¿se aciertan con el pulgar?
