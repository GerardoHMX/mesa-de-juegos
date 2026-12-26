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
- **Una sola partida activa:** desde la fase 4, al abrir una guardada se guarda la actual.
- **Deshacer:** conserva 60 pasos, también al cerrar la app.
- **Guardado:** los cambios hechos a un juego incluido se guardan aparte, para poder restaurarlo.

## Fase 3

- **Sonidos:** los 12 y la alarma se generan con código propio. No hay grabaciones, licencias de terceros ni descargas. Cada uno se puede sustituir por separado.
- **Agitar:** exige tres sacudidas en sentidos opuestos. Tras lanzar, espera 1,5 segundos y a que el móvil se calme. Los umbrales están por ajustar con móviles reales.
- **Permiso de movimiento en iPhone:** se pide al activar la opción. Si se cierra la app, se vuelve a pedir en el primer lanzamiento con el botón.
- **Cronómetro:** se configura en cada juego, al crear la partida o durante ella. Cambiarlo a mitad de partida lo pone de nuevo y no se deshace.
- **Deshacer y tiempo:** deshacer un turno recupera el tiempo de entonces. Deshacer puntos no toca el reloj.
- **App cerrada:** el cronómetro vuelve en pausa, sin contar el tiempo que estuvo cerrada.
- **Reloj doble:** solo se ofrece con dos jugadores. Con el reloj en pausa no se suma incremento.
- **Pantalla encendida:** se mantiene mientras el cronómetro corre. La opción para toda la partida queda para la fase 5.
- **Azar y deshacer:** las tiradas no se deshacen. Se conservan al cerrar la app y se limpian al empezar otra partida.
- **Cubilete:** al cambiar el turno se sueltan los dados y la jugada queda en la lista. No se reconocen escaleras.

## Fase 4

- **Noche:** se abre sola con la primera partida y se cierra a mano. Solo hay una abierta. El inicio avisa si quedó abierta de otro día.
- **Partidas anteriores:** las terminadas antes de la versión 0.5.0 se agrupan en noches por fecha. Lo jugado antes de las 6 de la mañana pertenece a la noche anterior.
- **Resultados calculados:** la clasificación de la noche, el avance de la serie y las estadísticas salen siempre de las partidas terminadas. Al corregir o borrar una, todo se recalcula.
- **Empates decididos:** un sorteo o una victoria compartida valen mientras el empate sea entre las mismas personas. Si una corrección lo cambia, se vuelve a preguntar.
- **Desempate de la noche:** decide el ganador sin sumar una victoria. En las estadísticas cuenta como otra partida.
- **Serie:** su victoria cuenta en la noche en que acaba. Una plaza en la final se juega o se sortea, pero no se comparte.
- **Equipos:** quien se retira de su equipo no recibe la victoria. Sin nombre propio, el equipo toma el de sus integrantes.
- **Fotos del tablero:** se reducen a 1600 píxeles por lado. Deshacer no toca las fotos ni la nota.
- **Corregir una partida terminada:** se reabre en el marcador y conserva su fecha y su noche.
- **Borrar una partida de una serie:** borra la serie completa.
- **Aplausos:** se rehicieron con palmadas más suaves y eco de sala.

## Propuestas pendientes de confirmar

- Una partida guardada cuenta para la noche en que termina.
- Compartir la victoria de una serie suma 1 a cada ganador.
- El número de participantes de cada juego cuenta jugadores, no equipos.
