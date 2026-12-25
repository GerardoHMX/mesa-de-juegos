# Mesa de Juegos

App web para el móvil que acompaña a los juegos de mesa físicos. Funciona en iPhone, Android y Mac, y guarda los datos solo en el dispositivo.

- Alcance: [especificacion-app-juegos-de-mesa.md](especificacion-app-juegos-de-mesa.md)
- Cambios sobre la especificación: [DECISIONES.md](DECISIONES.md)
- Licencias: [CREDITOS.md](CREDITOS.md)

## Desarrollo

Requiere Node 20.19 o posterior.

```sh
npm install
npm run dev      # servidor local
npm test         # pruebas
npm run build    # comprueba tipos y compila en dist/
```

## Estructura

- `src/datos`: almacén, migraciones y tipos. Las migraciones publicadas no se editan: se añade otra.
- `src/logica`: reglas sin interfaz.
- `src/plataforma`: funciones que dependen del navegador.
- `src/componentes`: interfaz.
- `public/descargar`: página de instalación, independiente de la app. Es la única que carga el widget de Lienzo Web.
