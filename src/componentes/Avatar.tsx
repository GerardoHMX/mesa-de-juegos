import { useEffect, useState } from "preact/hooks";
import type { Competidor, Id, Jugador } from "../datos/tipos";
import { useTienda } from "../estado";
import { letras } from "../logica/jugadores";
import { esEquipo } from "../logica/partida";
import { Cara } from "./Caras";

function Foto({ id }: { id: Id }) {
  const tienda = useTienda();
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let vigente = true;
    void tienda.urlFoto(id).then((u) => vigente && setUrl(u));
    return () => {
      vigente = false;
    };
  }, [id, tienda]);
  return url ? <img src={url} alt="" /> : null;
}

type Datos = Pick<Jugador, "nombre" | "color" | "imagen" | "iniciales">;

/** Decorativo: el nombre siempre aparece escrito al lado. */
export function Avatar({ jugador, tam = 48, foto }: { jugador: Datos; tam?: number; foto?: string }) {
  const { imagen } = jugador;
  return (
    <span class="avatar" style={{ background: jugador.color, "--tam": `${tam}px` }} aria-hidden="true">
      {foto ? (
        <img src={foto} alt="" />
      ) : imagen?.tipo === "foto" ? (
        <Foto id={imagen.fotoId} />
      ) : imagen?.tipo === "avatar" ? (
        <Cara clave={imagen.clave} />
      ) : (
        letras(jugador.nombre, jugador.iniciales)
      )}
    </span>
  );
}

const DESCONOCIDO: Datos = { nombre: "", color: "#5a6072", iniciales: 0 };

export function AvatarDe({ id, nombre, tam }: { id: Id; nombre: string; tam?: number }) {
  const jugador = useTienda().jugador(id) ?? { ...DESCONOCIDO, nombre, iniciales: 1 as const };
  return <Avatar jugador={jugador} {...(tam ? { tam } : {})} />;
}

/** Un equipo se representa con su color y las caras de sus integrantes. */
export function AvatarParticipante({ x, tam = 48 }: { x: Competidor; tam?: number }) {
  if (!esEquipo(x)) return <AvatarDe id={x.jugadores[0]!} nombre={x.nombre} tam={tam} />;
  const caras = x.jugadores.slice(0, 2);
  return (
    <span class="avatar-equipo" style={{ background: x.color, "--tam": `${tam}px` }} aria-hidden="true">
      {caras.map((id) => (
        <AvatarDe key={id} id={id} nombre={x.nombre} tam={Math.round(tam * 0.56)} />
      ))}
    </span>
  );
}
