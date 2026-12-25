# Especificación: app compañera para juegos de mesa

- **Versión del documento:** 1.0 (25 de diciembre de 2026)
- **Estado:** alcance de la primera versión definido, sin código todavía
- **Nombre de la app:** pendiente. Nombre provisional: "Mesa de Juegos"
- **Idioma de la interfaz:** español

## 1. Resumen

App web para el móvil que acompaña a los juegos de mesa físicos. No sustituye al tablero ni aplica las reglas de cada juego. Lleva los puntos y las victorias, recuerda de quién es el turno, mide el tiempo, resuelve el azar, pone sonidos y guarda partidas para continuarlas otro día.

Se usa **un solo móvil en la mesa**, que se comparte o se pasa entre los jugadores. Los datos se guardan **solo en ese móvil**.

Juegos de referencia: ajedrez, damas, Monopoly, dominó, parchís, UNO y Cubilete.

### Cómo leer el origen de cada requisito

| Marca | Significado |
|---|---|
| **[S]** | Solicitado por Juan |
| **[C]** | Solicitado por Juan y ajustado durante la revisión |
| **[P]** | Propuesta añadida en la revisión |
| **[D]** | Valor por defecto fijado en este documento para poder programar. Se puede cambiar sin rehacer nada |

## 2. Qué se pidió y qué se ajustó

| Petición original | Problema detectado | Solución |
|---|---|---|
| Contador de juegos ganados tipo My Score Tracker | Contar puntos y contar victorias son cosas distintas | Se llevan ambos: puntos dentro de la partida y victorias acumuladas |
| Participantes sin límite | Con más de 8 o 10 no caben en pantalla | Sin límite, con vista compacta automática |
| Que entregue un finalista | "Finalista" era ambiguo | Tres modos: ganador de la noche, ganador por rondas y final |
| 1, 2 o 3 dados | Cubilete usa 5 dados con caras de póker | Modo Cubilete aparte |
| Agitar para lanzar | Se puede lanzar sin querer, y el iPhone exige permiso | Solo en la pantalla de Azar, con pausa entre tiradas y siempre con botón |
| 3 opciones siempre disponibles deslizando | Turno, cronómetro y guardado no tenían sitio | 3 pantallas deslizables, una barra fija y un menú |
| Foto para recuperar la partida | Una foto no contiene puntos, turno ni jugadores | Se guardan los datos y, además, una o varias fotos |
| Apodo, nombre o imagen | No quedaba claro si la imagen era obligatoria | Nombre o apodo obligatorio e imagen opcional |
| Piedra, papel o tijera | Con un móvil, cada uno vería la jugada del otro | La app saca al azar la mano de cada jugador |

## 3. Alcance

### Incluido en la primera versión

- Jugadores, equipos y jugadores frecuentes
- Marcador con varias formas de resultado
- Ganador de la noche, por rondas y final
- Turnos, cronómetro y reloj doble
- Dados, Cubilete, moneda y piedra, papel o tijera
- Botonera de sonidos
- Partidas guardadas con fotos
- Historial y estadísticas
- Copia de seguridad manual
- Instalación como icono y uso sin conexión

### Fuera de la primera versión

- Varios móviles conectados a la misma partida
- Guardado en la nube e inicio de sesión
- Dados D4, D8, D20 y otros
- Grabar sonidos propios
- Llevar el dinero de Monopoly
- Aplicar o validar las reglas de los juegos

El código no debe impedir añadir estas funciones después. En particular, el acceso a datos va en una capa separada, para poder incorporar la nube.

## 4. Vocabulario

Usar estos términos igual en la interfaz y en el código.

| Término | Significado |
|---|---|
| **Jugador** | Persona registrada, reutilizable entre partidas |
| **Participante** | Quien compite en una partida: un jugador o un equipo |
| **Mano** | Una anotación de puntos dentro de una partida, como una mano de dominó o de UNO |
| **Partida** | Un juego completo, con un resultado |
| **Ronda** | Una partida que forma parte de una serie |
| **Serie** | Varias rondas del mismo juego, con o sin final |
| **Noche** | Sesión que agrupa partidas y series, aunque sean de juegos distintos |

## 5. Estructura de pantallas

### 5.1 Barra fija [C]

Visible en las tres pantallas:

- Imagen y nombre de quien tiene el turno, y quién va después
- Botón **Siguiente**, el más grande de la barra
- Botón **Cambiar sentido**, con una flecha que muestra el sentido actual
- Botón **Deshacer**
- Cronómetro, con iniciar y pausar

Al tocar el nombre se abre un panel con: repetir turno, saltar al siguiente, elegir turno a mano, reordenar y marcar como eliminado.

Si no hay partida activa, la barra muestra el botón "Nueva partida".

### 5.2 Pantallas deslizables [S]

1. **Marcador**
2. **Azar**
3. **Sonidos**

Se cambia deslizando a izquierda o derecha y también con tres pestañas visibles. La app recuerda la última pantalla. Al cambiar no se pierde nada: el cronómetro sigue y los dados conservan su resultado.

### 5.3 Menú [P]

- Noche actual y clasificación
- Partidas guardadas
- Jugadores frecuentes
- Juegos y configuraciones
- Estadísticas e historial
- Ajustes
- Copia de seguridad

## 6. Requisitos funcionales

### 6.1 Jugadores

- **J1 [C]** Cada jugador tiene un nombre o apodo obligatorio.
- **J2 [C]** La imagen es opcional: foto hecha con la cámara, imagen de la galería o avatar incluido en la app. Se puede recortar en cuadrado.
- **J3 [P]** Sin imagen, se muestra la inicial sobre un color. Cada jugador recibe un color distinto mientras queden colores libres.
- **J4 [S]** No hay límite de participantes.
- **J5 [P]** A partir de 9 participantes, el marcador pasa a vista compacta. El usuario puede forzar una vista u otra. **[D]** el número 9.
- **J6 [P]** Los jugadores quedan guardados y se añaden a una partida con un toque.
- **J7 [D]** Si dos jugadores se llaman igual, se permite, con un aviso.
- **J8 [D]** Al borrar un jugador, se oculta de las listas, pero sus partidas y estadísticas se conservan.
- **J9 [P]** Se pueden crear equipos para una partida, con nombre y color. Un jugador no puede estar en dos equipos de la misma partida.

### 6.2 Juegos y formas de resultado

- **G1 [P]** Cada juego tiene una configuración editable. Los de la sección 7 vienen incluidos.
- **G2 [P]** Se pueden crear, duplicar y borrar juegos propios. Los incluidos se pueden restaurar a su valor original.
- **G3 [D]** Cambiar la configuración de un juego no altera las partidas ya empezadas ni terminadas: cada partida guarda su propia copia.

Formas de resultado:

| Tipo | Funcionamiento |
|---|---|
| `puntos` | Se suman puntos. Gana quien tiene más o quien tiene menos, según el juego. Meta opcional |
| `resultado` | Se marca quién gana o si hay empate |
| `ultimo_en_pie` | Se van marcando eliminados. Gana el último que queda |
| `orden_llegada` | Se registra primero, segundo, tercero, etc. |

### 6.3 Marcador

- **M1 [S]** Suma y resta de puntos por participante, con botones rápidos (+1, +5, +10, configurables) y con entrada libre de un número.
- **M2 [D]** Se admiten puntos negativos y no se admiten decimales.
- **M3 [P]** Se elige si gana quien tiene más o menos puntos.
- **M4 [P]** Al alcanzar la meta, la app avisa y propone terminar. No termina sola, porque en algunos juegos se acaba la ronda.
- **M5 [P]** Clasificación en vivo, con el líder destacado.
- **M6 [P]** Historial de anotaciones de la partida. Cada mano se puede corregir.
- **M7 [P]** Deshacer varios pasos: puntos, turnos, eliminaciones y cambios de sentido.
- **M8 [P]** Se puede añadir o retirar a alguien con la partida empezada. Quien se retira conserva sus puntos y deja de tener turno.
- **M9 [P]** Al terminar se muestra el resultado y se ofrece: revancha con los mismos jugadores, otro juego o cerrar la noche.

### 6.4 Formas de ganar [S]

#### Ganador de la noche

- Suma las victorias de todos los juegos de la noche.
- **[D]** Cada victoria vale 1. En una victoria por equipos, cada integrante suma 1.
- **[D]** Un empate no suma victoria, pero se cuenta aparte.
- **[D]** Una serie cuenta como una sola victoria, para quien la gana. En las estadísticas sí figuran todas sus rondas.

#### Ganador por rondas

- Se fija un número de rondas de un mismo juego. **[D]** Mínimo 2.
- En juegos de tipo `puntos`, gana quien acumula mejor total, con el mismo criterio de más o menos puntos.
- En los demás, gana quien acumula más rondas ganadas.
- Se puede terminar la serie antes de tiempo. La app pide confirmación y usa las rondas jugadas.

#### Final

- Se activa opcionalmente al crear la serie.
- Pasan los **2 mejores** de las rondas y juegan una partida más.
- El resultado de la final decide la serie. Los puntos de las rondas anteriores no cuentan en ella.
- **[D]** La final se ofrece solo con 3 o más participantes. En juegos por equipos, pasan los 2 mejores equipos.
- **[D]** Si la final termina en empate, se resuelve como cualquier otro.

#### Empates [P]

Se aplica a la noche, a la serie y al último puesto para la final. La app ofrece:

1. Compartir el puesto. No está disponible para decidir quién pasa a la final.
2. Jugar una partida de desempate.
3. Sortearlo.

Se guarda qué método se usó. Una victoria compartida en la noche se muestra como tal.

### 6.5 Turnos

- **T1 [S]** La app muestra siempre de quién es el turno.
- **T2 [S]** Un botón cambia el sentido.
- **T3 [P]** El orden se puede reordenar arrastrando.
- **T4 [P]** Se puede sortear quién empieza y también barajar todo el orden.
- **T5 [P]** Repetir turno, saltar al siguiente jugador y elegir turno a mano.
- **T6 [P]** Los eliminados y retirados se saltan solos. Un eliminado puede volver.
- **T7 [D]** Lanzar los dados no cambia el turno. Así se evitan errores en juegos donde se repite o se tira varias veces.
- **T8 [D]** En partidas por equipos, el turno es de cada jugador, alternando equipos si tienen el mismo tamaño.
- **T9 [P]** Los turnos se pueden desactivar en juegos que no los usan.

### 6.6 Cronómetro

- **C1 [S]** Cuenta atrás para tomar una decisión, con tiempo configurable. **[D]** Tiempos rápidos: 15, 30, 60, 90 y 120 segundos.
- **C2 [P]** Iniciar, pausar y reiniciar.
- **C3 [P]** Opción de reiniciarse al cambiar de turno. **[D]** Activada.
- **C4 [P]** Aviso visual en los últimos 5 segundos. Al terminar: sonido, aviso visual y vibración si el móvil la permite.
- **C5 [D]** Al acabarse el tiempo solo avisa. Pasar el turno automáticamente es una opción, desactivada por defecto.
- **C6 [P]** También puede contar hacia delante.
- **C7 [P]** **Reloj doble** para ajedrez y damas: tiempo propio para cada jugador e incremento opcional por jugada. "Siguiente" detiene un reloj y arranca el otro. Tiene una vista a pantalla completa partida en dos, con la mitad superior girada para quien está enfrente.
- **C8 [D]** Cuando un reloj doble llega a cero, se avisa y se propone la derrota por tiempo. Hay que confirmarla.

### 6.7 Azar

#### Dados

- **D1 [S]** Elegir 1, 2 o 3 dados de seis caras.
- **D2 [S]** Mostrar el valor de cada dado y la suma.
- **D3 [S]** Lanzar agitando el móvil.
- **D4 [C]** Agitar solo funciona con la pantalla de Azar visible y sin ventanas abiertas.
- **D5 [C]** Tras un lanzamiento hay una pausa antes de aceptar otra agitación. **[D]** 1,5 segundos.
- **D6 [C]** Siempre hay un botón de lanzar.
- **D7 [P]** Se muestran las últimas 10 tiradas, con quién tenía el turno.
- **D8 [P]** Avisa de los dobles o triples.

#### Cubilete [P]

- 5 dados con las caras as, K, Q, J, 10 y 9.
- Se tocan los dados que se quieren apartar y se tira el resto.
- **[D]** Hasta 3 tiradas por turno, configurable. Se ve cuántas quedan.
- Muestra la jugada obtenida: quintilla, póker, full, tercia, dos pares, par o nada.
- Las reglas de Cubilete varían mucho. La app muestra la jugada, pero no decide quién gana: se marca a mano.
- Un botón empieza el turno siguiente y suelta todos los dados.

#### Moneda [S]

- Cara o cruz, con animación y las últimas tiradas.
- Los textos se pueden cambiar, por ejemplo a "águila o sol".

#### Piedra, papel o tijera [C]

- Se eligen dos participantes y la app saca al azar la mano de cada uno.
- En caso de empate, se repite automáticamente hasta que haya ganador, mostrando cada intento.

#### Fiabilidad del azar [S]

- El resultado se genera con `crypto.getRandomValues`, nunca con `Math.random`.
- Hay que evitar el sesgo del módulo: se descartan los valores que quedan fuera del múltiplo exacto (muestreo por rechazo).
- El resultado se decide **antes** de la animación. La fuerza o duración de la agitación no influye.

### 6.8 Sonidos

- **S1 [S]** Botones grandes con sonidos ya incluidos.
- **S2 [D]** Conjunto inicial de 12:
  - Aplausos
  - Abucheo
  - Error tonto
  - Trombón triste
  - Redoble
  - Victoria
  - Risas
  - Grillos
  - Suspense
  - Bocina
  - Sorpresa ("¡ohhh!")
  - Tic-tac
- **S3 [P]** Volumen general, silencio y botón para parar todo.
- **S4 [D]** Un sonido nuevo se mezcla con los que están sonando. Tocar el mismo botón lo reinicia.
- **S5 [P]** Funcionan sin conexión.
- **S6 [P]** Todos los sonidos deben tener una licencia que permita usarlos. El origen y la licencia de cada uno se anotan en `CREDITOS.md`.

### 6.9 Guardar y continuar partidas

- **P1 [P]** La partida se guarda sola en cada cambio. Al reabrir la app, continúa donde estaba.
- **P2 [C]** Guardar una partida conserva: jugadores, equipos, puntos, historial, orden, turno, sentido, eliminados, cronómetro y configuración.
- **P3 [C]** Se pueden añadir una o varias fotos del tablero, al guardar o después, y una nota de texto.
- **P4 [S]** Una partida guardada se puede recuperar y continuar. Al abrirla se ven primero las fotos y la nota, para volver a colocar el tablero.
- **P5 [P]** El cronómetro queda en pausa al recuperar una partida.
- **P6 [P]** La lista muestra juego, fecha, participantes, líder y miniatura.
- **P7 [D]** Puede haber varias partidas guardadas y solo una activa. Al abrir otra, la actual se guarda.
- **P8 [P]** Borrar una partida pide confirmación.
- **P9 [D]** Si se continúa otro día, la partida cuenta para la noche en la que termina.

La app no reconoce el tablero a partir de la foto. La foto es una referencia visual.

### 6.10 Estadísticas [S]

- Partidas jugadas, victorias, empates y porcentaje de victorias por jugador
- Racha actual y mejor racha
- Resultados por juego: quién gana más a qué
- Enfrentamientos directos entre dos jugadores
- Historial de noches, con su ganador
- Filtros por juego, jugador y fechas

**[D]** Las partidas sin terminar no cuentan. Corregir o borrar una partida terminada recalcula las estadísticas, que se obtienen siempre del historial.

### 6.11 Copia de seguridad [P]

- Exportar todos los datos, con las fotos, en un archivo.
- Importar ese archivo, eligiendo entre combinar con lo que hay o reemplazarlo.
- Reemplazar pide confirmación.
- El archivo lleva número de versión. Si está dañado o es de una versión posterior, se rechaza sin tocar los datos actuales.
- La app recuerda hacer una copia. **[D]** Cada 30 días si hay cambios.

### 6.12 Ajustes [P]

- Agitar para lanzar: activado o no, y sensibilidad (baja, media o alta)
- Sonido y vibración
- Pantalla siempre encendida durante una partida
- Tema claro, oscuro o el del sistema
- Textos de la moneda
- Espacio ocupado y borrado de fotos de partidas terminadas

## 7. Configuración inicial de los juegos

Son puntos de partida editables. Las reglas cambian según el país y la familia.

| Juego | Resultado | Participantes | Turnos | Tiempo | Ajustes iniciales |
|---|---|---|---|---|---|
| Ajedrez | `resultado`, con empate | 2 | Sí, sin cambio de sentido | Reloj doble opcional, 10 min | Sorteo de blancas |
| Damas | `resultado`, con empate | 2 | Sí, sin cambio de sentido | Reloj doble opcional, 10 min | Sorteo de quién empieza |
| Monopoly | `ultimo_en_pie` | 2 o más | Sí | Cuenta atrás opcional | 2 dados. Botón de repetir turno a mano para los dobles |
| Dominó | `puntos`, gana más | 2 a 4, individual o por parejas | Sí | Cuenta atrás opcional | Meta de 100, con 200 como alternativa |
| Parchís | `orden_llegada` | 2 a 4 | Sí | Cuenta atrás opcional | 1 dado. Botón de repetir turno a mano para el 6 |
| UNO | `puntos`, gana más | 2 o más | Sí, con cambio de sentido y salto | Cuenta atrás opcional | Meta de 500 |
| Cubilete | `resultado` | 2 o más | Sí | Cuenta atrás opcional | Modo Cubilete, 3 tiradas |
| Otro | El que se elija | Sin límite | Opcional | Opcional | Todo configurable |

Notas:

- **Monopoly:** si se acaba por tiempo, se permite elegir al ganador a mano. No se lleva el dinero.
- **Parchís:** se puede terminar al llegar el primero o completar todos los puestos.
- **UNO:** existe la variante en la que gana quien tiene menos puntos. Se cambia en la configuración.
- **Sentido inicial:** configurable en cada juego. **[D]** Horario. En dominó y parchís conviene revisarlo, porque a menudo se juega en sentido contrario.
- **Pantalla de Azar:** al empezar una partida se abre con los dados que usa ese juego.
- **Marcas:** usar solo el nombre del juego como texto. No incluir logotipos, cartas ni diseños originales.

## 8. Requisitos técnicos

### 8.1 Enfoque recomendado [P]

- Aplicación web instalable (PWA), sin servidor ni cuentas
- TypeScript y Vite
- Interfaz sin framework o con uno ligero. A decidir al empezar, según la preferencia de Juan
- IndexedDB para los datos y las fotos
- Service worker para el uso sin conexión
- Alojamiento estático con HTTPS: GitHub Pages o Firebase Hosting

Aunque se use Firebase Hosting, en esta versión solo sirve los archivos. **Los datos no salen del móvil.**

### 8.2 Compatibilidad

- Safari en iPhone y Chrome en Android, en versiones recientes
- Diseño vertical desde 360 px de ancho. Debe seguir siendo usable en horizontal y en escritorio
- Las funciones que falten en un navegador se ocultan o explican, sin bloquear el resto

### 8.3 Puntos delicados

| Tema | Qué tener en cuenta |
|---|---|
| **Permiso de movimiento** | En iPhone hay que llamar a `DeviceMotionEvent.requestPermission()` desde un toque del usuario. Pedirlo al activar "Agitar para lanzar", no al abrir la app |
| **HTTPS** | El sensor, el service worker y otras funciones lo exigen. Para probar en el móvil hace falta HTTPS también en desarrollo |
| **Detección de agitación** | Usar cambios de aceleración, no un solo valor. Ajustar el umbral con móviles reales |
| **Audio** | El navegador lo bloquea hasta el primer toque. Preparar Web Audio en ese momento. En iPhone, el interruptor de silencio puede dejar la app sin sonido: explicarlo en Ajustes |
| **Vibración** | Safari en iPhone no la ofrece. Tiene que haber siempre aviso visual |
| **Pantalla encendida** | Usar Wake Lock y volver a pedirlo cuando la app recupere el foco. Puede fallar en versiones antiguas de iOS |
| **Cronómetro** | Calcular el tiempo a partir de marcas de reloj, no contando intervalos. Los intervalos se frenan en segundo plano |
| **Deslizar** | Usar desplazamiento horizontal nativo con ajuste por pantalla. Evitar conflictos con arrastrar para reordenar y con el gesto de volver atrás del iPhone |
| **Fotos** | Usar un campo de archivo con acceso a la cámara. Reducirlas antes de guardar. **[D]** Tablero: 1600 px de lado máximo. Jugador: 256 px. JPEG, respetando la orientación |
| **Espacio lleno** | Si no se puede guardar, avisar y conservar la partida en memoria. Nunca fallar en silencio |

### 8.4 Riesgo de perder datos

- Si se borran los datos del navegador, se pierden las partidas.
- Safari puede borrarlos tras unos 7 días de uso del navegador sin abrir la web, si no está añadida a la pantalla de inicio.
- En iPhone, la web abierta en Safari y la app instalada no comparten datos. Hay que **instalarla antes de empezar a usarla**.

Medidas:

1. Guiar la instalación en el primer uso, con pasos para iPhone y para Android.
2. Pedir almacenamiento persistente con `navigator.storage.persist()`.
3. Ofrecer copia de seguridad y recordarla.

### 8.5 Privacidad

- Sin analíticas, publicidad ni servicios externos.
- Las fotos y los nombres se quedan en el móvil. Solo salen si el usuario exporta una copia.
- No cargar tipografías, sonidos ni librerías desde otros servidores al usar la app.
- Los nombres y notas se muestran siempre como texto, nunca como HTML.

### 8.6 Accesibilidad y uso en la mesa

- Botones de al menos 44 px, y más grandes los que se usan en cada turno
- Texto legible con el móvil apoyado en la mesa
- El color nunca es la única señal
- Respetar la opción de reducir animaciones
- Evitar confirmaciones en acciones que se pueden deshacer. Reservarlas para borrar o reemplazar

## 9. Modelo de datos orientativo

```ts
type Id = string;

interface Jugador {
  id: Id;
  nombre: string;
  color: string;
  imagen?: { tipo: "foto"; fotoId: Id } | { tipo: "avatar"; clave: string };
  oculto: boolean;
  creadoEn: number;
}

type TipoResultado = "puntos" | "resultado" | "ultimo_en_pie" | "orden_llegada";

interface ConfigJuego {
  tipo: TipoResultado;
  gana: "mas" | "menos";          // solo en "puntos"
  meta?: number;                  // solo en "puntos"
  permiteEmpate: boolean;
  permiteEquipos: boolean;
  minParticipantes: number;
  maxParticipantes?: number;      // sin valor = sin límite
  usaTurnos: boolean;
  sentidoInicial: 1 | -1;
  tiempo: ConfigTiempo;
  azar: { modo: "dados"; cantidad: 1 | 2 | 3 }
      | { modo: "cubilete"; maxTiradas: number }
      | { modo: "ninguno" };
  botonesPuntos: number[];
}

type ConfigTiempo =
  | { modo: "ninguno" }
  | { modo: "cuenta_atras"; segundos: number; reiniciaPorTurno: boolean; pasaTurno: boolean }
  | { modo: "hacia_delante" }
  | { modo: "doble"; segundos: number; incremento: number };

interface Juego {
  id: Id;
  nombre: string;
  incluido: boolean;
  config: ConfigJuego;
}

interface Participante {
  id: Id;
  nombre: string;                 // copia, para el historial
  jugadores: Id[];                // uno, o varios si es un equipo
  estado: "activo" | "eliminado" | "retirado";
}

interface Anotacion {
  id: Id;
  mano: number;
  participanteId: Id;
  puntos: number;
  en: number;
}

interface EstadoTurno {
  orden: Id[];                    // ids de jugador
  actual: Id | null;
  sentido: 1 | -1;
}

interface Partida {
  id: Id;
  juegoId: Id;
  juegoNombre: string;            // copia, para el historial
  config: ConfigJuego;            // copia al empezar
  nocheId?: Id;
  serieId?: Id;
  papel: "normal" | "ronda" | "final" | "desempate";
  estado: "activa" | "guardada" | "terminada";
  participantes: Participante[];
  anotaciones: Anotacion[];
  turno: EstadoTurno;
  tiempo: EstadoTiempo;
  ordenEliminacion: Id[];
  resultado?: Resultado;
  fotos: Id[];
  nota: string;
  creadaEn: number;
  actualizadaEn: number;
  terminadaEn?: number;
}

interface EstadoTiempo {
  corriendoDesde?: number;        // marca de reloj, o sin valor en pausa
  acumuladoMs: number;
  dobleRestanteMs?: Record<Id, number>;
}

interface Resultado {
  puestos: Id[][];                // cada posición puede tener varios si hay empate
  empate: boolean;
  desempate?: "compartido" | "partida" | "sorteo";
}

interface Serie {
  id: Id;
  nocheId: Id;
  juegoId: Id;
  rondasPrevistas: number;
  conFinal: boolean;
  estado: "rondas" | "final" | "terminada";
  resultado?: Resultado;
}

interface Noche {
  id: Id;
  nombre?: string;
  estado: "abierta" | "cerrada";
  inicio: number;
  fin?: number;
  resultado?: Resultado;
}

interface Foto {
  id: Id;
  blob: Blob;
  ancho: number;
  alto: number;
  creadaEn: number;
}
```

Criterios:

- El total de puntos se calcula a partir de las anotaciones. No se guarda aparte.
- Las estadísticas se calculan a partir de las partidas terminadas.
- Los datos llevan número de versión, con migraciones, para no perder partidas al actualizar la app.
- La lógica de puntos, turnos, tiempo, series y azar va en módulos sin interfaz, para poder probarla.
- Deshacer se puede resolver con una pila de estados anteriores de la partida activa. **[D]** Al menos 50 pasos.

## 10. Reglas de lógica que hay que respetar

1. **Siguiente turno:** avanzar en el sentido actual hasta el próximo jugador activo. Si no queda ninguno, no hacer nada.
2. **Cambiar sentido:** no cambia de quién es el turno, solo quién va después.
3. **UNO con 2 jugadores:** cambiar el sentido no tiene efecto práctico. Quien quiera que equivalga a un salto usa "Repetir turno".
4. **Saltar:** pasa por encima del siguiente jugador activo. Con 2 jugadores, el turno vuelve al mismo.
5. **Eliminar a quien tiene el turno:** el turno pasa al siguiente.
6. **Último en pie:** cuando queda un participante activo, se propone terminar.
7. **Equipo eliminado:** se eliminan todos sus jugadores del orden.
8. **Deshacer un turno:** recupera también el tiempo que había en ese momento.
9. **Cerrar la noche:** no se puede con una partida activa. Se ofrece guardarla o terminarla.
10. **Continuar una partida guardada:** pertenece a la noche abierta. Si no hay ninguna, se crea.

## 11. Plan de construcción

Cada fase debe quedar funcionando y probada en un móvil real antes de seguir.

### Fase 1: base
- [ ] Proyecto, PWA instalable y publicación con HTTPS
- [ ] Tres pantallas deslizables, barra fija y menú
- [ ] Capa de datos con IndexedDB y versiones

### Fase 2: partida básica
- [ ] Jugadores con nombre, color e imagen
- [ ] Juegos incluidos y propios
- [ ] Las cuatro formas de resultado
- [ ] Marcador, turnos y deshacer
- [ ] Guardado automático

### Fase 3: herramientas de mesa
- [ ] Dados, con botón y agitando
- [ ] Cubilete, moneda y piedra, papel o tijera
- [ ] Cronómetro y reloj doble
- [ ] Sonidos

### Fase 4: competición y memoria
- [ ] Noche, series, final y empates
- [ ] Equipos
- [ ] Partidas guardadas con fotos
- [ ] Historial y estadísticas

### Fase 5: cierre
- [ ] Copia de seguridad
- [ ] Ajustes, guía de instalación y modo sin conexión completo
- [ ] Pruebas con partidas reales en iPhone y Android

## 12. Criterios de aceptación

### Marcador y turnos
- [ ] Una partida de dominó por parejas llega a la meta, avisa y suma una victoria a cada integrante.
- [ ] Una partida con 12 jugadores se usa sin que se corten nombres ni botones.
- [ ] Con 4 jugadores y uno eliminado, el turno lo salta en ambos sentidos.
- [ ] Deshacer 10 veces seguidas devuelve el estado exacto de 10 acciones antes.

### Competición
- [ ] Una serie de 3 rondas con final enfrenta a los 2 mejores, y gana quien gana la final.
- [ ] Un empate por el segundo puesto obliga a desempatar o sortear antes de la final.
- [ ] Una noche con ajedrez, UNO y parchís muestra un ganador correcto.
- [ ] Un ajedrez en tablas cuenta como empate y no como victoria.

### Azar
- [ ] En 60.000 lanzamientos simulados, cada cara sale cerca de 10.000 veces.
- [ ] Agitar en Marcador o en Sonidos no lanza los dados.
- [ ] Una agitación larga produce un solo lanzamiento.
- [ ] Si se deniega el permiso de movimiento, el botón sigue funcionando y se explica cómo activarlo.
- [ ] En Cubilete, los dados apartados no cambian al volver a tirar.

### Tiempo
- [ ] Con la app 30 segundos en segundo plano, el cronómetro sigue siendo correcto al volver.
- [ ] En el reloj doble solo corre el tiempo de quien tiene el turno.

### Guardado
- [ ] Al cerrar la app a mitad de partida y abrirla, todo sigue igual.
- [ ] Una partida guardada con 2 fotos se recupera completa.
- [ ] Una copia importada en otro móvil muestra las mismas partidas, fotos y estadísticas.
- [ ] Un archivo de copia dañado se rechaza y no altera los datos.
- [ ] En modo avión funciona todo, incluidos los sonidos.

## 13. Decisiones pendientes

Ninguna impide empezar.

- [ ] Nombre definitivo e icono de la app
- [ ] Framework de interfaz, o ninguno
- [ ] Alojamiento: GitHub Pages o Firebase Hosting
- [ ] Estilo visual
- [ ] Origen de los 12 sonidos
- [ ] Reglas de la casa para dominó, parchís y Cubilete
- [ ] Revisar los valores marcados con **[D]**

## 14. Ideas para después

- Varios móviles en la misma partida
- Datos en la nube, con Firebase
- Dados D4, D8, D10, D12 y D20
- Grabar sonidos con las voces de la familia
- Compartir el resultado de la noche como imagen
- Torneos con cuadro de eliminatorias
