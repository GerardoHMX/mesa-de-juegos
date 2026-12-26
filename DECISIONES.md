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

- **Sonidos:** se generan con código propio, salvo los aplausos desde la versión 0.6.0. Van dentro de la app, sin descargas. Cada uno se puede sustituir por separado.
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

## Fase 5

- **Jornada:** es el nuevo nombre de la noche, porque se juega a cualquier hora. En el código y en los datos guardados sigue llamándose `noche`.
- **Aplausos:** son una grabación real de dominio público (CC0). Los calculados no sonaban naturales.
- **Sonidos nuevos:** Trivia, Jeopardy y Burla. Jeopardy es una melodía propia para pensar; la del programa tiene derechos de autor.
- **Sonido de los botones:** se puede quitar en Ajustes sin silenciar lo demás. Los dados, el Cubilete, la moneda y el duelo tienen el suyo.
- **Bordes:** los radios son la mitad que antes. Siguen redondos los avatares, los colores, la moneda y los interruptores.
- **Tema:** claro, oscuro o el del sistema.
- **Pantalla encendida:** siempre con el cronómetro en marcha. Durante toda la partida es opcional y viene desactivada, por la batería.
- **Archivo de copia:** termina en `.mesa` y lleva las fotos tal cual, con huellas SHA-256. Se comprueba entero antes de tocar los datos, y se guarda todo o nada. No está cifrado.
- **Combinar:** lo de este dispositivo manda y entra lo que falta. Una misma partida se queda en su versión más reciente. Los jugadores con el mismo nombre se unen. Una partida activa de la copia entra como guardada, y su jornada abierta, cerrada si aquí ya hay otra.
- **Reemplazar:** trae también los ajustes, pero no la fecha de la última copia, que es de cada dispositivo.
- **Recordatorio de copia:** a los 30 días si hubo partidas nuevas, cuando no hay ninguna en la mesa. "Luego" lo aplaza 7 días.

## Puntuación (0.7.0)

Cada dato va por separado y se calcula con las partidas terminadas. Un juego nuevo entra sin cambiar el sistema.

- **Puntuación natural:** la de cada juego. Ajedrez y Damas dan 1 por victoria, 0,5 por empate y 0 por derrota.
- **Dominó y UNO por manos:** quien gana la mano suma lo que conservan los demás. Cada uno acumula lo suyo en contra, y quien gana, cero. Se puede quitar en la configuración del juego.
- **Jugadas, ganadas y perdidas:** cuentan partidas completas, no manos.
- **Orden en Dominó y UNO:** partidas ganadas, después diferencia y después puntos a favor.
- **Partidas anteriores:** no registraron los puntos en contra. Cuentan como jugadas y ganadas, pero no en los puntos, y la tabla lo avisa.
- **Monopoly:** quien quiebra queda detrás, según cuándo cayó. Si se corta antes, ordena el patrimonio final. Con el mismo patrimonio en cabeza queda en empate.
- **Puntos de competición:** de 0 a 100 según el puesto. El primero recibe 100, el último 0 y los demás se reparten en medio. Los empatados comparten el promedio. Jugar sin rivales no da puntos.
- **Jornada:** gana quien suma más puntos de competición. Si empatan, decide el número de victorias. Una serie cuenta como una partida. Esto puede cambiar el ganador de jornadas anteriores.
- **Clasificación general:** suma los puntos de competición de todos los juegos, y muestra la media por partida. Aquí cada ronda de una serie cuenta.
- **Elo:** uno por juego. Empieza en 1500, con K de 32. Con varios participantes, cada uno se compara con todos los demás. Un equipo vale el promedio de sus integrantes. Los filtros no lo cambian. Se ve en Evolución, no en las tablas.
- **Compartir como imagen:** al terminar una partida se elige entre esa partida o toda la jornada. La imagen se dibuja en el dispositivo y lleva la fecha con el año. Al elegir solo algunos juegos, la clasificación se calcula con ellos, sin los desempates de la jornada completa.

## Propuestas pendientes de confirmar

- Una partida guardada cuenta para la jornada en que termina.
- Compartir la victoria de una serie suma 1 a cada ganador.
- El número de participantes de cada juego cuenta jugadores, no equipos.
