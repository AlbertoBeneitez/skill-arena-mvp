# v235-saturn · Los primeros 5 minutos de un colega (app 2.35)

Base: v234-saturn. Pedido del propietario (29-nov-2026): revisar, como un colega que abre el enlace por primera vez en el
móvil, el recorrido hasta su primer duelo y su grupo, y quitar cada fricción. Recorrido revisado en local (390 × 844):
bienvenida → Google → avatar → catálogo → primera partida (solo la pantalla de inicio: Claude no juega partidas) →
grupo creado → unirse con código → unirse con el enlace de invitación.

## Cambios

- **Bienvenida:** «Continuar con Google» es la acción principal (menta). El botón grande «Iniciar sesión» no iniciaba
  sesión: entraba sin cuenta, con el perfil solo en ese móvil y sin poder jugar con amigos. Ahora es un enlace discreto
  «Entrar sin cuenta» que lo dice al lector de pantalla. X, Discord y Microsoft solo aparecen si funcionan en ese
  servidor (en Vercel hoy no tienen claves y decían «próximamente»).
- **Cabecera de la partida:** una partida del catálogo contra un rival real decía «ENTRENAMIENTO»; ahora dice
  «DUELO · SIN ENTRADA», y sin conexión «DUELO · RIVAL SIMULADO». Sin partidas guardadas en el servidor sigue diciendo
  «ENTRENAMIENTO», que es lo que es.
- **Enlace de invitación (fallo):** con conexión, quien abría el enlace de invitación y se daba de alta llegaba a
  Grupos sin el código: tenía que pedirlo. Ahora llega con «Tengo un código» abierto y el código puesto; un toque en
  UNIRME.
- **Grupo recién creado, más corto:** «Retar a otro grupo» se pliega hasta que el dueño lo abre, y «Aceptar retos» y
  «Clasificación de tu grupo» solo aparecen cuando tienen algo. Las modalidades no cambian.

## Para decidir (propietario)

- Desde v174 el catálogo no tiene selector de entrada: los duelos 1 vs 1 del catálogo son siempre sin entrada, así que
  el dinero de los duelos de v233 solo llegará con un selector (o con duelos con entrada desde Grupos).
- Lo primero de Juegos es «Enviar juego», pensado para estudios; un colega busca jugar.
