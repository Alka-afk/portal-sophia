/**
 * Los niveles «de camino» de cada reino (los dos primeros; el tercero es el del jefe, hecho a mano).
 * Se arman con tramos según el reino: islitas, nubes que se caen, plataformas viajeras, ascensores,
 * prados con enemigos, terrazas con enredadera, puentes, y lo propio de cada reino (lagos de hielo,
 * ventarrones, llamaradas, géiseres, corrientes y cañones a islitas secretas). Terminan en la Puerta
 * Estrella. Siempre salen iguales (la semilla es fija), y las pruebas recorren el camino de cada uno.
 */
import { anillo, arco, linea, orilla, vuelo } from "./ayudasNivel";
import type { NombreTema } from "./tema";
import type { EnemigoDef, NivelDef, P3, PlataformaDef } from "./tipos";

type Tramo = "islitas" | "caen" | "viajera" | "ascensor" | "bajada" | "prado" | "terraza" | "puente" | "ventarron";
type Especial = "hielo" | "llamas" | "geiser" | "corriente" | "canon";
type Enemigo = EnemigoDef["tipo"];

export interface ReinoGen {
  tema: NombreTema;
  nombres: [string, string];
  enemigos: Enemigo[];
  /** Tramos de cada nivel (entre el inicio y la meta). */
  planes: [Tramo[], Tramo[]];
  /** Lo propio del reino que se pone en los prados (en orden). */
  especiales: Especial[];
  /** Colores de los enemigos de este reino. */
  color?: number;
}

/** Lo que las pruebas necesitan para recorrer un nivel armado. */
export interface Recorrido {
  camino: [number, number, "planeo", { dx?: number; dy?: number }?][];
  secretos: { tipo: "geiser" | "corriente"; k: number; destino: number }[];
}
export const RECORRIDOS = new Map<NivelDef, Recorrido>();

function semilla(n: number) {
  let s = (n * 7919 + 13) % 233280;
  return () => (s = (s * 9301 + 49297) % 233280) / 233280;
}

/** Arma el nivel `etapa` (1 o 2) del reino. */
export function armarNivel(reino: number, etapa: 1 | 2, def: ReinoGen): NivelDef {
  const rnd = semilla(reino * 31 + etapa * 7);
  const plats: PlataformaDef[] = [];
  const rec: Recorrido = { camino: [], secretos: [] };
  const n: NivelDef = {
    numero: 0,
    nombre: def.nombres[etapa - 1],
    meta: "Llega a la Puerta Estrella",
    tema: def.tema,
    reino,
    etapa,
    inicio: { x: 0, y: 0, z: 4 },
    plataformas: plats,
    monedas: [],
    cristales: [],
    nubotines: [],
    corazones: [],
    cajas: [],
    marcas: [],
    banderas: [],
    letreros: [],
    enemigos: [],
    arboles: [],
    casas: [],
    canones: [],
    geiseres: [],
    corrientes: [],
    ventarrones: [],
    enredaderas: [],
    arcoiris: [],
  };
  const agregar = (p: PlataformaDef) => plats.push(p) - 1;
  /** Un punto dentro de la isla (fx, fz entre −1 y 1; se mantiene lejos de la orilla). */
  const en = (p: PlataformaDef, fx: number, fz: number): P3 => ({ x: p.x + fx * (p.w / 2) * 0.7, y: p.y, z: p.z + fz * (p.d / 2) * 0.7 });
  const enemigo = (tipo: Enemigo, p: P3): EnemigoDef => {
    if (tipo === "chispin") return { tipo, x: p.x, y: p.y, z: p.z, hasta: { x: p.x, z: p.z - 3 } };
    if (tipo === "nubarron") return { tipo, x: p.x, y: p.y, z: p.z, radio: 2 };
    if (tipo === "pajarin" || tipo === "champi") return { tipo, x: p.x, y: p.y, z: p.z, color: def.color };
    return { tipo, x: p.x, y: p.y, z: p.z } as EnemigoDef;
  };
  let ultimo = 0;
  let enemigoN = 0;
  let especialN = 0;
  let bandera = 0;
  let nubotin = 0;
  const nombresNubotin = ["Pipo", "Lalo", "Mimi", "Tuti", "Nino", "Bibi", "Cocó", "Fifí", "Lulú", "Momo"];
  const proximoEnemigo = () => def.enemigos[enemigoN++ % def.enemigos.length];
  const dificil = etapa === 2;

  /** Pone la isla b después de la isla a (hacia −z) con un hueco. */
  const despues = (a: PlataformaDef, w: number, d: number, extra: Partial<PlataformaDef> = {}, dx = 0, hueco?: number): PlataformaDef => {
    const h = hueco ?? (dificil ? 2.6 : 2.2) + rnd() * 0.6;
    const x = Math.max(-7, Math.min(7, a.x + dx));
    return { x, y: a.y, z: a.z - a.d / 2 - h - d / 2, w, d, tipo: "pasto", ...extra };
  };
  const conectar = (a: number, b: number, mover?: { dx?: number; dy?: number }) => {
    rec.camino.push(mover ? [a, b, "planeo", mover] : [a, b, "planeo"]);
    const A = plats[a],
      B = plats[b];
    const desde = { x: A.x + (mover?.dx ?? 0) * (plats[a].mueve ? 1 : 0), y: A.y + (plats[a].mueve ? mover?.dy ?? 0 : 0), z: A.z - A.d / 2 + 0.3 };
    const hasta = { x: B.x, y: B.y, z: B.z + B.d / 2 - 0.3 };
    if (B.tipo !== "movil" && !A.mueve) n.monedas.push(...arco(desde, hasta, 3, 1.4));
  };

  // inicio
  const INICIO: PlataformaDef = { x: 0, y: 0, z: 0, w: 18, d: 14, tipo: "pasto", alto: 3 };
  agregar(INICIO);
  n.monedas.push(...linea({ x: 0, y: 0, z: -1 }, { x: 0, y: 0, z: -5 }, 3), ...anillo({ x: -4.5, y: 0, z: 1.5 }, 1.5, 6));
  // el pueblo de Cinnabot (el primer nivel del juego, donde empieza la historia) tiene sus casitas
  if (reino === 0 && etapa === 1) {
    n.casas.push({ x: -6, y: 0, z: 3.5, techo: 0xffc4dd, giro: 0.4 }, { x: 6, y: 0, z: -1, techo: 0xb9eb94, giro: -0.4 });
    n.arboles.push({ x: -7, y: 0, z: -1.5 }, { x: 7.5, y: 0, z: 2.5 }, { x: -3, y: 0, z: -4.5 });
  } else n.arboles.push({ x: -6.5, y: 0, z: -1 }, { x: 6.8, y: 0, z: 1.5 }, { x: -3, y: 0, z: -4.5 });
  n.cajas.push({ x: 4.5, y: 0, z: -3, monedas: 3 });
  n.letreros.push({ x: 3, y: 0, z: 1.5, titulo: def.nombres[etapa - 1], texto: `Llega a la Puerta Estrella del final. En el camino hay 3 Cristales Arcoíris y 3 Nubotines escondidos.`, teclas: [] });

  let ventarronDesde = -1;
  for (const tramo of def.planes[etapa - 1]) {
    const a = plats[ultimo];
    switch (tramo) {
      case "islitas":
      case "caen":
      case "ventarron": {
        const cuantas = dificil ? 3 : 2;
        const primera = plats.length;
        let prev = ultimo;
        for (let i = 0; i < cuantas; i++) {
          const caen = tramo === "caen" && i > 0;
          const p = despues(plats[prev], caen ? 3.6 : 4.4, caen ? 3.6 : 4.4, caen ? { tipo: "cae" } : {}, (i % 2 ? 1 : -1) * (1 + rnd() * 1.2));
          const k = agregar(p);
          conectar(prev, k);
          prev = k;
        }
        // un cristal en la última islita (lejos del medio)
        if (n.cristales.length === 0) {
          const p = plats[prev];
          n.cristales.push({ x: p.x + 1, y: p.y, z: p.z - 0.5, nombre: "Cristal de las islitas" });
        }
        if (tramo === "ventarron") {
          const z0 = plats[primera].z + plats[primera].d / 2,
            z1 = plats[prev].z - plats[prev].d / 2;
          n.ventarrones!.push({ x: plats[primera].x, y: a.y, z: (z0 + z1) / 2, w: 14, d: z0 - z1, dir: rnd() < 0.5 ? Math.PI / 2 : -Math.PI / 2, fuerza: dificil ? 4 : 3.2, sopla: 1.8, calma: 2.2 });
          ventarronDesde = primera;
        }
        ultimo = prev;
        break;
      }
      case "viajera": {
        const dx = a.x > 0 ? -7 : 7;
        const m = agregar({ x: a.x, y: a.y, z: a.z - a.d / 2 - 2.2 - 1.8, w: 3.6, d: 3.6, tipo: "movil", mueve: { dx, vel: 0.15 } });
        conectar(ultimo, m);
        const b = agregar(despues(plats[m], 5, 5, {}, dx, 2.3));
        conectar(m, b, { dx });
        n.monedas.push(...linea({ x: a.x + Math.sign(dx), y: a.y, z: plats[m].z }, { x: a.x + dx - Math.sign(dx), y: a.y, z: plats[m].z }, 4));
        ultimo = b;
        break;
      }
      case "ascensor":
      case "bajada": {
        const dy = tramo === "ascensor" ? 6 : -5;
        const m = agregar({ x: a.x, y: a.y, z: a.z - a.d / 2 - 2.2 - 1.8, w: 3.6, d: 3.6, tipo: "movil", mueve: { dy, vel: 0.14 } });
        conectar(ultimo, m);
        const b = agregar({ ...despues(plats[m], 10, 8, { alto: 3 }, 0, 2.6), y: a.y + dy });
        conectar(m, b, { dy });
        n.monedas.push(...linea({ x: a.x, y: a.y + Math.min(0, dy) + 1.5, z: plats[m].z }, { x: a.x, y: a.y + Math.max(0, dy) - 1.5, z: plats[m].z }, 3));
        ultimo = b;
        break;
      }
      case "puente": {
        const b = agregar({ ...despues(a, 3.2, 10, { forma: "caja", tipo: "puente", alto: 0.7 }, 0, 0.4), x: a.x });
        conectar(ultimo, b);
        if (rnd() < 0.6) n.enemigos.push({ tipo: "chispin", x: a.x, y: a.y, z: plats[b].z + 3, hasta: { x: a.x, z: plats[b].z - 3 } });
        n.monedas.push(...linea({ x: a.x, y: a.y, z: plats[b].z + 3.5 }, { x: a.x, y: a.y, z: plats[b].z - 3.5 }, 4));
        ultimo = b;
        break;
      }
      case "terraza": {
        // la terraza alta está sobre el fondo del prado de antes: se sube con la enredadera
        const P = a;
        const T: PlataformaDef = { x: P.x, y: P.y + 6, z: P.z - P.d / 2 + 1 - 4.5, w: 10, d: 9, tipo: "pasto", alto: 7.5 };
        const t = agregar(T);
        const e = orilla(T, Math.PI / 2);
        n.enredaderas!.push({ x: e.x, y: P.y, z: e.z, alto: 6, giro: e.giro });
        n.monedas.push(...linea({ x: e.x, y: P.y + 1.5, z: e.z + 0.6 }, { x: e.x, y: P.y + 4.5, z: e.z + 0.6 }, 3));
        n.enemigos.push(enemigo("granicero", en(T, 0.5, 0.3)));
        n.cajas.push({ ...en(T, -0.6, 0.2), monedas: 3 });
        n.letreros.push({ ...en(P, -0.55, -0.25), titulo: "Enredadera", texto: "Camina contra la enredadera para trepar a la terraza.", teclas: ["Hacia el muro = subir"] });
        ultimo = t;
        break;
      }
      case "prado": {
        const w = 15 + Math.round(rnd() * 2),
          d = 13;
        const esp = def.especiales[especialN++ % def.especiales.length];
        const extra: Partial<PlataformaDef> = { alto: 3 };
        if (esp === "hielo") Object.assign(extra, { hielo: true, flores: 0 });
        const p = agregar(despues(a, w, d, extra, rnd() < 0.5 ? -1.5 : 1.5, esp === "hielo" ? 2.2 : undefined));
        conectar(ultimo, p);
        const P = plats[p];
        // enemigos (más en el nivel 2)
        const lugares: [number, number][] = [
          [-0.5, 0.1],
          [0.5, -0.35],
          [0, -0.55],
          [-0.45, -0.6],
        ];
        for (let i = 0; i < (dificil ? 3 : 2); i++) {
          const t = esp === "hielo" && i === 0 ? "erizo" : proximoEnemigo();
          n.enemigos.push(enemigo(t, en(P, lugares[i][0], lugares[i][1])));
        }
        n.monedas.push(...anillo({ x: P.x, y: P.y, z: P.z + 1.5 }, 2.2, 8));
        if (!extra.hielo) n.arboles.push(en(P, -0.85, 0.35), en(P, 0.88, -0.1));
        n.cajas.push({ ...en(P, 0.75, 0.55), monedas: 3 });
        if (nubotin < 3) n.nubotines.push({ ...en(P, -0.8, -0.35), nombre: nombresNubotin[(reino * 3 + etapa * 2 + nubotin++) % nombresNubotin.length] });
        if (bandera < 2) {
          n.banderas.push(en(P, 0.55, 0.75));
          bandera++;
        }
        // lo propio del reino
        if (esp === "hielo") n.letreros.push({ ...en(P, -0.5, 0.75), titulo: "Lago congelado", texto: "¡Resbala! Cinnabot tarda en frenar y en doblar.", teclas: [] });
        if (esp === "llamas") {
          n.geiseres!.push({ x: P.x - 2.5, y: P.y, z: P.z + 2, fuego: true, periodo: 3, fase: 0 }, { x: P.x + 2.5, y: P.y, z: P.z - 1, fuego: true, periodo: 3, fase: 1.5 });
          if (dificil) n.geiseres!.push({ x: P.x, y: P.y, z: P.z - 4, fuego: true, periodo: 2.6, fase: 0.7 });
          n.letreros.push({ ...en(P, -0.55, 0.75), titulo: "Llamaradas", texto: "Burbujean con chispas y después soplan fuego: pasa en la calma.", teclas: [] });
        }
        if (esp === "geiser" || esp === "corriente" || esp === "canon") {
          const lado = P.x > 0 ? -1 : 1;
          if (esp === "canon") {
            const s = agregar({ x: P.x + lado * 20, y: P.y + 6, z: P.z, w: 5, d: 5, tipo: "pasto" });
            const S = plats[s];
            const c = { x: P.x + lado * 4.5, y: P.y, z: P.z - 1 };
            n.canones!.push({ ...c, hacia: { x: S.x, y: S.y, z: S.z }, alto: 6, dur: 1.6 }, { x: S.x + lado * 1.2, y: S.y, z: S.z - 1, hacia: { x: P.x, y: P.y, z: P.z + 1 }, alto: 5, dur: 1.6 });
            n.monedas.push(...vuelo(c, S, 6, [0.3, 0.5, 0.7]));
            n.cristales.push({ x: S.x - lado * 0.8, y: S.y, z: S.z + 0.8, nombre: "Cristal de la islita del cañón" });
            n.letreros.push({ ...en(P, lado * 0.45, 0.75), titulo: "Cañón", texto: "Métete en el cañón: lleva a una islita secreta.", teclas: ["Camina adentro"] });
          } else {
            const geiser = esp === "geiser";
            const s = agregar({ x: P.x + lado * (geiser ? 10 : 9.5), y: P.y + (geiser ? 5.5 : 7.5), z: P.z, w: 4.6, d: 4.6, tipo: "pasto" });
            const S = plats[s];
            const o = { x: P.x + lado * 4.5, y: P.y, z: P.z };
            if (geiser) {
              n.geiseres!.push({ ...o, fuerza: 24, periodo: 3.2, estrellas: def.tema === "estelar" });
              rec.secretos.push({ tipo: "geiser", k: n.geiseres!.length - 1, destino: s });
            } else {
              n.corrientes!.push({ ...o, radio: 1.2, alto: 11 });
              rec.secretos.push({ tipo: "corriente", k: n.corrientes!.length - 1, destino: s });
            }
            n.monedas.push(...linea({ x: o.x, y: o.y + 2, z: o.z }, { x: o.x, y: S.y, z: o.z }, 3));
            n.cristales.push({ x: S.x, y: S.y, z: S.z - 0.5, nombre: geiser ? "Cristal del géiser" : "Cristal de la corriente" });
            n.corazones.push({ x: S.x + 1, y: S.y, z: S.z + 0.8 });
            n.letreros.push({ ...en(P, lado * 0.45, 0.75), titulo: geiser ? "Géiser" : "Corriente", texto: geiser ? "Cuando burbujea, párate encima: te lanza a una islita secreta." : "Planea dentro de la corriente para subir a una islita secreta.", teclas: [geiser ? "Esperar las burbujas" : "Mantén Espacio"] });
          }
        }
        ultimo = p;
        break;
      }
    }
  }
  // la meta: una isla con la Puerta Estrella
  const a = plats[ultimo];
  const m = agregar(despues(a, 12, 10, { alto: 3 }, 0, a.forma === "caja" ? 0.4 : undefined));
  conectar(ultimo, m);
  const M = plats[m];
  n.puerta = { x: M.x, y: M.y, z: M.z - 2 };
  n.banderas.push(en(M, -0.6, 0.6));
  n.arboles.push(en(M, -0.85, -0.3), en(M, 0.85, -0.3));
  n.monedas.push(...linea({ x: M.x, y: M.y, z: M.z + 3 }, { x: M.x, y: M.y, z: M.z }, 3));
  // si faltan cristales o nubotines, en la meta
  while (n.cristales.length < 3) n.cristales.push({ ...en(M, n.cristales.length % 2 ? 0.6 : -0.6, -0.5), nombre: "Cristal de la meta" });
  while (n.nubotines.length < 3) n.nubotines.push({ ...en(M, 0.6, 0.5 - n.nubotines.length * 0.3), nombre: nombresNubotin[(reino + nubotin++) % nombresNubotin.length] });
  if (!n.corazones.length) n.corazones.push(en(M, 0.3, 0.6));
  if (ventarronDesde >= 0) n.letreros.push({ ...en(INICIO, -0.4, -0.7), titulo: "Ventarrón", texto: "Más adelante sopla viento de lado a ratos. Salta en la calma.", teclas: [] });
  RECORRIDOS.set(n, rec);
  return n;
}
