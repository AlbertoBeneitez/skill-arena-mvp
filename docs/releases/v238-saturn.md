# v238-saturn · Medir y escuchar (app 2.38)

Base: v237-saturn. Pedido del propietario (29-nov-2026): panel interno mínimo con lo que ya guarda la app, respetando
el consentimiento, y un botón discreto de «Enviar comentario».

- **Panel interno `/interno`** (solo `STUDIO_OWNER_ACCOUNTS`; el resto recibe «no existe»; fuera de buscadores).
  Periodo (1, 7, 30, 90 días) y plataforma. Se calcula al abrirlo; no guarda nada.
  - Todas las partidas: por juego, cuántas y cómo acabaron (terminadas, abandonadas, rechazadas). Solo recuentos.
  - Con consentimiento («Ayudar a mejorar los juegos», `analytics-v1`): qué engancha (jugadores, partidas por jugador,
    quién vuelve otro día, duración mediana, aperturas y tiempo dentro), dónde abandonan (y al cabo de cuánto), por
    persona (partidas, días, abandonos, juegos), partidas por día y errores del navegador. Quien retira el
    consentimiento deja de aparecer al instante. Sin identificadores de cuenta en la página.
  - Fallos: partidas que el verificador rechazó (por juego y motivo) y errores del navegador.
  - Comentarios recibidos. Botón «Copiar datos» para el informe.
- **«Enviar comentario»:** en Ajustes › Información y, discreto, bajo el resultado de cada partida (lleva el juego).
  Texto de 3 a 1.000 caracteres, con pantalla, juego, versión y plataforma; con cuenta, la cuenta. Límites: 10 al día
  por cuenta, 60 entre todos los invitados y 300 en total. BotID. Se borra a los 12 meses o con la cuenta
  (migración 023, `arena_feedback`).
- **Errores del navegador** como evento `client_error{where,name}`: solo con consentimiento, sin mensaje ni texto
  libre, como mucho 5 por página.
- **Privacidad** (10 idiomas): apartado «Comentarios»; registro de tratamientos 8 y 9.
- Prueba PostgreSQL `scripts/verify-internal-metrics.ts`: recuentos de todo, lo personal solo con consentimiento,
  retirada al instante, sin ids, plataformas aparte, comentarios validados, limitados y borrados con la cuenta.
