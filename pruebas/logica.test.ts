import { describe, expect, it } from "vitest";
import { indiceDe, pantallaVisible } from "../src/logica/pantallas";
import { detectarPlataforma } from "../src/plataforma/instalacion";

describe("pantallas", () => {
  it("elige la más visible y no se sale de los extremos", () => {
    expect(pantallaVisible(0, 390)).toBe("marcador");
    expect(pantallaVisible(200, 390)).toBe("azar");
    expect(pantallaVisible(780, 390)).toBe("sonidos");
    expect(pantallaVisible(-60, 390)).toBe("marcador");
    expect(pantallaVisible(2000, 390)).toBe("sonidos");
    expect(pantallaVisible(100, 0)).toBe("marcador");
  });
  it("vuelve a Marcador si lo guardado no existe", () => {
    expect(indiceDe("otra" as never)).toBe(0);
  });
});

describe("plataforma", () => {
  const mac = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15";
  it.each([
    ["iphone", "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Safari/604.1", 5],
    ["ipad", `${mac} Version/18.0 Safari/605.1.15`, 5],
    ["mac-safari", `${mac} Version/18.0 Safari/605.1.15`, 0],
    ["otro", `${mac} Chrome/140.0.0.0 Safari/537.36`, 0],
    ["android", "Mozilla/5.0 (Linux; Android 15; Pixel 9) Chrome/140.0.0.0 Mobile Safari/537.36", 5],
  ])("reconoce %s", (esperada, userAgent, maxTouchPoints) => {
    expect(detectarPlataforma({ userAgent, maxTouchPoints })).toBe(esperada);
  });
});
