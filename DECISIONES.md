# Decisiones

Completan o corrigen la especificación 1.0.

## Fase 1

- **Interfaz:** Preact, con TypeScript y Vite.
- **Alojamiento:** GitHub Pages. No se usa Firebase. Los datos se guardan en el propio dispositivo.
- **Dispositivos:** iPhone, Android y Mac.
- **Estilo:** "Cristal", con paneles translúcidos sobre ondas de color, en claro y oscuro según el sistema.
- **Nombre:** "Mesa de Juegos", provisional.
- **Instalación y uso sin conexión:** se adelantan a la fase 1, porque hay que instalar la app antes de usarla.
- **Barra fija:** dos filas. Oculta lo que el juego no usa.

- **Página de descarga:** está en `/descargar/`, separada de la app, que enlaza a ella desde el menú. Solo esa página carga el widget de Lienzo Web; la app sigue sin publicidad ni servicios externos.
- **Eliminar la app:** Ajustes permite borrar todos los datos y explica cómo quitar la app. El navegador no deja que una app web se desinstale sola.

## Fase 2

- **Imagen del jugador:** 16 avatares propios, foto recortada o solo el color, con cero, una o dos letras del nombre.
- **Marcador:** el botón + despliega los puntos rápidos. Mientras está abierto, las filas no cambian de sitio, para no anotar a otra persona.
- **Mano:** cada anotación de puntos cuenta como una mano.
- **Repetir turno:** no cambia de jugador, pero la barra cuenta las repeticiones.
- **Puestos en juegos por puntos:** quien sigue jugando va delante de los eliminados, y estos, de quienes se retiraron.
- **Una sola partida:** mientras no se puedan guardar para otro día, hay que terminar o descartar la actual antes de empezar otra.
- **Deshacer:** conserva 60 pasos, también al cerrar la app.
- **Guardado:** los cambios hechos a un juego incluido se guardan aparte, para poder restaurarlo.

## Para fases posteriores

- **Noches:** las partidas terminadas en la fase 2 no pertenecen a ninguna noche. Al añadirlas habrá que agruparlas por fecha.

## Propuestas pendientes de confirmar

- Una partida guardada cuenta para la noche en que termina.
- Compartir la victoria de una serie suma 1 a cada ganador.
- Si la app se cerró del todo, el cronómetro se reabre en pausa.
- El número de participantes de cada juego cuenta jugadores, no equipos.
