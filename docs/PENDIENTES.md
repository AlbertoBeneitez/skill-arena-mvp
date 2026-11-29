# Pendientes que Claude no puede resolver solo

Lista viva (propietario, 29-nov-2026: «soluciona lo que puedas y lo que no vete recogiéndolo en un documento»). Cada
punto dice qué falta, por qué no lo hace Claude y qué hacer. Lo que se resuelve se tacha con la fecha y se borra en la
siguiente revisión. Lo que Claude sí ha resuelto está en las notas de cada versión ([releases/](releases/)).

Actualizado: 29-nov-2026 (v236).

## Para la beta con 5 amigos (en orden)

1. **Encender el juego online en `mobile-test`.** En Vercel › Settings › Environment Variables › Preview, añadir
   `ALLOW_PERSISTED_MATCH_TRAINING` = `1`. Sin ella no hay duelos ni partidas de grupo entre personas, no aparece el
   selector de entrada y el ranking de saldo ficticio queda vacío. El bloqueo de código que había (exigía
   `sslmode=verify-full` y Neon da `sslmode=require`) está resuelto en v236. *Por qué no Claude:* las variables de
   Vercel las pone el propietario. *Coste:* ninguno aparte; más escrituras en Neon (gratis hasta 1 GB).
2. **Entrar con Google en la URL de pruebas.** En Google Cloud › APIs y servicios › Pantalla de consentimiento OAuth:
   añadir los 5 Gmail como **usuarios de prueba** (o publicar la app: con nombre, correo y foto no exige verificación).
   En Credenciales › el cliente web › URI de redirección autorizados, añadir
   `https://skill-arena-mvp-git-mobile-test-skill-arena2.vercel.app/api/auth/google/callback` (en Preview no hay
   `AUTH_URL`, así que se usa esa dirección). *Por qué no Claude:* es tu cuenta de Google.
3. **Responsable y correo en la privacidad.** La política de privacidad no dice quién es el responsable ni a qué correo
   escribir. Con datos de personas reales tiene que estar. *Necesito de ti:* nombre (o empresa) y un correo; Claude lo
   pone en los 10 idiomas.
4. **Orden de subir** v235 y v236 a `mobile-test` (una compilación; la cubre el saldo incluido en el plan Pro).
5. **Probar con un amigo** (Claude no juega partidas): un duelo sin entrada y otro con 1 ₡ entre los dos móviles; crear
   grupo, invitar por enlace, una liga de 2 jornadas; mirar el ranking de saldo ficticio y el saldo de los dos.

## Decisiones de producto

- **«Enviar juego» lo primero de Juegos.** Está pensado para estudios; un colega busca jugar. ¿Se queda arriba, baja al
  final del catálogo o pasa a Ajustes?
- **Ramas de otra sesión** con juegos de información oculta (`feat/reloj-partidas-ocultas`,
  `feat/catalogo-juegos-ocultos`, `feat/partidas-ocultas-por-pares`, `feat/solitaire-v1-oculto`, migración 019). ¿Se
  juntan antes de la beta o después? Solitaire y Mine Grid siguen sin resultado verificado de extremo a extremo.
- **Producción (`main`).** Ya se puede avanzar a esta línea sin conflictos (v234). ¿Cuándo se lanza y con qué dominio?
- **Vercel Pro (20 $/mes).** Decidir el **12 de diciembre** si se sigue (no cancelar antes).
- **Avisos en el móvil (Web Push).** Necesita las claves VAPID en Vercel; las genera el propietario.

## Límites conocidos (técnicos, sin prisa)

- La lista de movimientos de la Cartera no muestra las entradas ni los premios de los duelos (sí el saldo).
- `DemoApp.tsx` sigue teniendo la pantalla de partida y los grupos sin conexión dentro (1.988 líneas).
- La comprobación visual (`pnpm qa:visual`) no cubre la pantalla de resultado: requiere jugar.
