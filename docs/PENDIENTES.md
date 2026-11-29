# Pendientes que Claude no puede resolver solo

Lista viva (propietario, 29-nov-2026: «soluciona lo que puedas y lo que no vete recogiéndolo en un documento»). Cada
punto dice qué falta, por qué no lo hace Claude y qué hacer. Lo que se resuelve se tacha con la fecha y se borra en la
siguiente revisión. Lo que Claude sí ha resuelto está en las notas de cada versión ([releases/](releases/)).

Actualizado: 29-nov-2026 (v238).

## Para la beta con 5 amigos (en orden)

1. ~~**Encender el juego online en `mobile-test`.**~~ Hecho el 29-nov por Claude, por orden del propietario:
   `ALLOW_PERSISTED_MATCH_TRAINING=1` y `ALLOW_HIDDEN_MATCHES=1` en Preview. Toman efecto en la siguiente subida.
2. **Entrar con Google en la URL de pruebas.** En Google Cloud › APIs y servicios › Pantalla de consentimiento OAuth:
   añadir los 5 Gmail como **usuarios de prueba** (o publicar la app: con nombre, correo y foto no exige verificación).
   En Credenciales › el cliente web › URI de redirección autorizados, añadir
   `https://skill-arena-mvp-git-mobile-test-skill-arena2.vercel.app/api/auth/google/callback` (en Preview no hay
   `AUTH_URL`, así que se usa esa dirección). *Por qué no Claude:* es tu cuenta de Google.
3. **Responsable y correo en la privacidad.** La política de privacidad no dice quién es el responsable ni a qué correo
   escribir. Con datos de personas reales tiene que estar. *Necesito de ti:* nombre (o empresa) y un correo; Claude lo
   pone en los 10 idiomas.
4. **Orden de subir** v235 y v236 a `mobile-test` (una compilación; la cubre el saldo incluido en el plan Pro).
5. **Panel interno.** Cuando esté subida la v238, entra en `…/interno` con tu cuenta de Google: te enseñará tu clave
   de cuenta (`google:…`). Pásamela y la pongo en `STUDIO_OWNER_ACCOUNTS` (Preview); o ponla tú. Sin ella el panel
   dice que no existe. Para el informe semanal: botón «Copiar datos» del panel y pegármelo.
6. **Probar con un amigo** (Claude no juega partidas): un duelo sin entrada y otro con 1 ₡ entre los dos móviles, un
   Solitaire y un Mine Grid (mismo reparto para los dos); mirar el ranking de saldo ficticio y el saldo de los dos.
   Los grupos online todavía no se pueden jugar (ver abajo).

## Hallazgo importante: los grupos online no se pueden jugar (29-nov)

En la pestaña Grupos con cuenta se puede crear un grupo, invitar, apuntarse y empezar una competición, pero «Jugar»
dice «llega en la próxima versión» desde v204: la app nunca envía el resultado al servidor. Además, cuando se conecte,
hay que cumplir la regla del 27-nov: hoy cada miembro empezaría una partida con su propio escenario (no el mismo para
todos) y el último desempate de los grupos es un sorteo. Es trabajo de Claude (sin decisión pendiente); es lo
siguiente después de la revisión de juegos.

## Decisiones de producto

- **«Enviar juego» lo primero de Juegos.** Está pensado para estudios; un colega busca jugar. ¿Se queda arriba, baja al
  final del catálogo o pasa a Ajustes?
- ~~Ramas de otra sesión con juegos de información oculta~~: juntadas en v237 (Solitaire y Mine Grid verificados).
  Las cuatro ramas `feat/…` ya están dentro; borrarlas es decisión del propietario.
- **Producción (`main`).** Ya se puede avanzar a esta línea sin conflictos (v234). ¿Cuándo se lanza y con qué dominio?
- **Vercel Pro (20 $/mes).** Decidir el **12 de diciembre** si se sigue (no cancelar antes).
- **Avisos en el móvil (Web Push).** Necesita las claves VAPID en Vercel; las genera el propietario.

## Límites conocidos (técnicos, sin prisa)

- La lista de movimientos de la Cartera no muestra las entradas ni los premios de los duelos (sí el saldo).
- `DemoApp.tsx` sigue teniendo la pantalla de partida y los grupos sin conexión dentro (1.988 líneas).
- La comprobación visual (`pnpm qa:visual`) no cubre la pantalla de resultado: requiere jugar.
