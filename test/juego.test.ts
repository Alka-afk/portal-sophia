/*
 * Juego «Cinnabot y el Reino Nublar» (juego3d/): la física de Cinnabot y el capítulo 1.
 * Se simula a Cinnabot corriendo y saltando (sin dibujar nada) para comprobar que cada salto del camino
 * principal se puede hacer con lo básico (saltar + planear) y que los secretos piden el movimiento indicado.
 */
import assert from "node:assert/strict";
import { Jugador } from "../juego3d/src/jugador.ts";
import type { Mandos } from "../juego3d/src/entrada.ts";
import { PlatViva } from "../juego3d/src/objetos.ts";
import * as THREE from "three";
import { NIVEL_1 } from "../juego3d/src/nivel1.ts";
import { ALTURA_BOCA, dentroDe, puntoDeBandera, type NivelDef, type P3, type Suelo } from "../juego3d/src/tipos.ts";
import { Tierra } from "../juego3d/src/terreno.ts";
import { NIVEL_2 } from "../juego3d/src/nivel2.ts";
import { NIVEL_3 } from "../juego3d/src/nivel3.ts";
import { NIVEL_4 } from "../juego3d/src/nivel4.ts";
import { NIVEL_5 } from "../juego3d/src/nivel5.ts";
import { NIVEL_6 } from "../juego3d/src/nivel6.ts";
import { NIVEL_7 } from "../juego3d/src/nivel7.ts";
import { NIVEL_8 } from "../juego3d/src/nivel8.ts";
import { NIVELES, REINOS } from "../juego3d/src/niveles.ts";
import { RECORRIDOS, type Paso } from "../juego3d/src/generador.ts";
import { Geiser, Ventarron } from "../juego3d/src/mecanicas.ts";
import { Erizo, Escudero } from "../juego3d/src/bichos.ts";
import { ComandanteGranizo, SargentoVentisca } from "../juego3d/src/jefes.ts";
import type { Mundo } from "../juego3d/src/enemigos.ts";
import type { Ataque } from "../juego3d/src/tipos.ts";

let n = 0;
const ok = (m: string) => console.log(`  ✅ ${++n}. ${m}`);
const H = 1 / 120;
const nada: Mandos = { x: 0, z: 0, salto: false, golpe: false, agacha: false, pausa: false };

const plats = NIVEL_1.plataformas.map((p, i) => new PlatViva(p, i));
const indice = (x: number, y: number, z: number) => NIVEL_1.plataformas.findIndex((p) => p.x === x && p.y === y && p.z === z);

type Plan = "planeo" | "salto" | "largo" | "largo+planeo" | "voltereta" | "bomba";
/**
 * Pone a Cinnabot en la isla A (a `atras` del borde que mira a B), corre hacia el centro de B, salta en la
 * orilla y mantiene el salto (planeo). Devuelve el índice de la plataforma donde cae (o −1 si cae al vacío).
 */
function intentar(a: number, b: number, plan: Plan = "planeo", lista: PlatViva[] = plats): number {
  const plats = lista;
  const A = plats[a];
  const B = plats[b];
  const j = new Jugador();
  // punto de partida: desde el centro de A hacia B, justo antes del borde
  const dx = B.x - A.x,
    dz = B.z - A.z;
  const l = Math.hypot(dx, dz);
  const ux = dx / l,
    uz = dz / l;
  let r = 0;
  while (A.contiene(A.x + ux * (r + 0.1), A.z + uz * (r + 0.1), -0.3)) r += 0.1;
  const atras = plan.startsWith("largo") ? 5 : plan === "voltereta" || plan === "bomba" ? 0.6 : 3;
  j.colocar(A.x + ux * Math.max(0, r - atras), A.top, A.z + uz * Math.max(0, r - atras), Math.atan2(ux, uz));
  j.paso(H, nada, plats); // se para en el suelo
  let reboto: PlatViva | null = null;
  j.alEvento = (e) => {
    if (e.tipo === "rebote") reboto = e.suelo as PlatViva;
  };
  let salto = false,
    t = 0,
    despego = false,
    tSalto = 0;
  while (t < 6) {
    t += H;
    const m: Mandos = { ...nada };
    const enBorde = !A.contiene(j.pos.x + ux * 0.55, j.pos.z + uz * 0.55, -0.1);
    if (plan === "voltereta" || plan === "bomba") {
      // quieto en la orilla: agacharse y saltar; luego avanzar hacia B
      if (!salto) {
        m.agacha = true;
        if (t > 0.1) {
          m.salto = true;
          salto = true;
          tSalto = t;
        }
      } else {
        m.salto = true;
        if (t - tSalto > 0.25) {
          m.x = ux;
          m.z = uz;
        }
      }
      if (plan === "bomba") {
        // en vez de voltereta: saltar, bomba, y saltar justo al caer
        m.agacha = false;
        if (t < 0.1) m.salto = false;
        else if (t < 0.3) m.salto = true;
        else if (t < 0.55) {
          m.salto = false;
          m.agacha = t > 0.42;
        } else if (j.enSuelo || j.estado === "bombaCae" || j.estado === "bomba") {
          m.salto = j.estado === "aterriza";
        } else {
          m.salto = true;
          m.x = ux;
          m.z = uz;
        }
      }
    } else {
      m.x = ux;
      m.z = uz;
      if (plan.startsWith("largo") && !salto && enBorde) m.agacha = true;
      if (enBorde || salto) {
        m.salto = !salto || plan !== "salto" ? true : t - tSalto < 0.3;
        if (plan === "largo") m.salto = !salto;
        if (!salto) (salto = true), (tSalto = t);
      }
    }
    // como haría una persona: ya encima de B, suelta todo y cae
    if (salto && !j.enSuelo && B.contiene(j.pos.x, j.pos.z, -0.6) && j.pos.y > (B as PlatViva).top - 0.2 && !(plan === "bomba" && t < 0.6)) {
      m.x = m.z = 0;
      m.salto = false;
    } else if (salto && (m.x || m.z)) {
      const ddx = B.x - j.pos.x,
        ddz = B.z - j.pos.z;
      const dl = Math.hypot(ddx, ddz) || 1;
      m.x = ddx / dl;
      m.z = ddz / dl;
    }
    j.entrada(m);
    j.paso(H, m, plats);
    if (!j.enSuelo) despego = true;
    if (reboto) return plats.indexOf(reboto);
    if (despego && j.enSuelo && j.suelo && t - tSalto > 0.15) {
      if (j.suelo === A && plan !== "bomba") return a;
      if (j.suelo !== A) return plats.indexOf(j.suelo as PlatViva);
    }
    if (j.pos.y < A.top - 12) return -1;
  }
  return plats.indexOf(j.suelo as PlatViva);
}

// 1. alturas y distancias de los saltos (lo que define el diseño de niveles)
{
  const piso = new PlatViva({ x: 0, y: 0, z: 0, w: 400, d: 400, forma: "caja" }, 1);
  const altura = (m: Partial<Mandos>, pasos = 240, antes?: (j: Jugador) => void) => {
    const j = new Jugador();
    j.colocar(0, 0, 0);
    j.paso(H, nada, [piso]);
    antes?.(j);
    let max = 0;
    for (let i = 0; i < pasos; i++) {
      const mm = { ...nada, ...(i < 3 ? m : { salto: m.salto, agacha: false }) };
      j.entrada(mm);
      j.paso(H, mm, [piso]);
      max = Math.max(max, j.pos.y);
    }
    return max;
  };
  const normal = altura({ salto: true });
  const volteo = altura({ salto: true, agacha: true }, 240, (j) => {
    const m = { ...nada, agacha: true };
    j.entrada(m);
    j.paso(H, m, [piso]);
  });
  assert.ok(normal > 1.9 && normal < 2.6, `salto normal ${normal}`);
  assert.ok(volteo > 3.3, `voltereta ${volteo}`);
  assert.ok(volteo > normal + 1.2);
  ok(`salto normal ≈ ${normal.toFixed(2)} y voltereta ≈ ${volteo.toFixed(2)} de alto`);
}

// 2. camino principal: cada salto se puede hacer con saltar + planear
const tramos: [number, number, string][] = [
  [indice(0, 0, 0), indice(0, 0, -13.5), "pueblo → islita 1"],
  [indice(0, 0, -13.5), indice(3, 0.6, -19), "islita 1 → 2"],
  [indice(3, 0.6, -19), indice(0, 1.2, -24.5), "islita 2 → 3"],
  [indice(0, 1.2, -24.5), indice(1, 1.2, -40.5), "islita 3 → prado (planeo)"],
  [indice(1, 1.2, -40.5), indice(2, 1.5, -57.75), "prado → puente"],
  [indice(2, 1.5, -57.75), indice(4, 1.5, -73), "puente → claro del giro"],
  [indice(0, 2, -100), indice(0, 2.3, -111), "campo → nube rebote"],
  [indice(0, 7.5, -116), indice(-3, 7.5, -121.5), "nube que cae 1 → 2"],
  [indice(-3, 7.5, -121.5), indice(0.5, 8, -127), "nube que cae 2 → 3"],
  [indice(0.5, 8, -127), indice(0, 8, -135), "nube que cae 3 → mirador"],
  [indice(0, 8, -135), indice(0, 8, -145.5), "mirador → puente"],
  [indice(0, 8, -145.5), indice(0, 8, -164), "puente → arena"],
];
for (const [a, b, nombre] of tramos) {
  assert.ok(a >= 0 && b >= 0, nombre);
  assert.equal(intentar(a, b), b, `no se puede: ${nombre}`);
}
ok(`los ${tramos.length} saltos del camino principal se hacen saltando y planeando`);

// 3. el hueco de la islita 3 al prado pide planear (sin planeo no alcanza)
assert.notEqual(intentar(indice(0, 1.2, -24.5), indice(1, 1.2, -40.5), "salto"), indice(1, 1.2, -40.5));
ok("el primer hueco grande enseña a planear: sin planeo no se llega");

// 4. el cristal del salto largo: con salto largo + planeo sí; con salto normal + planeo no
const claro = indice(4, 1.5, -73),
  islaCristal = indice(25, 0.6, -73);
assert.equal(intentar(claro, islaCristal, "largo+planeo"), islaCristal, "salto largo + planeo");
assert.notEqual(intentar(claro, islaCristal, "planeo"), islaCristal, "salto normal + planeo no debería alcanzar");
ok("la islita del cristal se alcanza con salto largo y no con un salto normal");

// 5. la terraza alta pide voltereta
const terraza1 = indice(-10, 2.2, -50),
  terraza2 = indice(-12.5, 5.4, -57);
assert.notEqual(intentar(terraza1, terraza2, "planeo"), terraza2, "un salto normal no sube la terraza");
assert.equal(intentar(terraza1, terraza2, "voltereta"), terraza2, "con voltereta sí");
ok("la terraza del Nubotín Nieve pide voltereta");

// 6. el mirador lateral pide salto bomba
const mirador = indice(6.5, 7.5, -121),
  alto = indice(9.5, 11.1, -125);
assert.notEqual(intentar(mirador, alto, "planeo"), alto);
assert.equal(intentar(mirador, alto, "bomba"), alto, "salto bomba");
ok("el Nubotín Lunita se alcanza con salto bomba");

// 7. la nube rebote lanza hasta las nubes que se caen
{
  const rebote = plats[indice(0, 2.3, -111)];
  const j = new Jugador();
  j.colocar(rebote.x, rebote.top + 3, rebote.z);
  let max = 0;
  for (let i = 0; i < 240; i++) {
    j.paso(H, nada, plats);
    max = Math.max(max, j.pos.y);
  }
  assert.ok(max > plats[indice(0, 7.5, -116)].top + 0.5, `rebote llega a ${max}`);
  ok(`la nube rebote lanza a Cinnabot hasta y = ${max.toFixed(1)} (las nubes que caen están en 7,5)`);
}

// 8. el barranco de las argollas: sin guantes no se cruza; enganchándose de las dos argollas, sí
{
  const claroI = indice(4, 1.5, -73),
    campo = indice(0, 2, -100);
  assert.notEqual(intentar(claroI, campo, "planeo"), campo, "sin guantes no se debería cruzar");
  const [a1, a2] = NIVEL_1.argollas!.map((a) => new THREE.Vector3(a.x, a.y, a.z));
  const j = new Jugador();
  j.colocar(4, 1.5, -78.5, Math.PI);
  j.paso(H, nada, plats);
  let llego = -1;
  let fase = 0;
  for (let t = 0; t < 5 && llego < 0; t += H) {
    // en el juego el puño tarda ~0,15 s en llegar a la argolla: aquí se engancha directo
    if (fase === 0) {
      j.engancharA(a1);
      fase = 1;
    } else if (fase === 1 && !j.enganchado && t > 0.2) {
      // ya suelto de la primera: a la segunda (si está a tiro del puño, 10,5)
      assert.ok(j.pos.distanceTo(a2) < 10.5, `la segunda argolla queda a ${j.pos.distanceTo(a2).toFixed(1)}`);
      j.engancharA(a2);
      fase = 2;
    }
    const m = fase === 2 && !j.enganchado ? { ...nada, z: -1 } : nada;
    j.entrada(m);
    j.paso(H, m, plats);
    if (fase === 2 && !j.enganchado && j.enSuelo) llego = plats.indexOf(j.suelo as PlatViva);
    if (j.pos.y < -10) break;
  }
  assert.equal(llego, campo, "enganchado de las argollas llega al campo de los Graniceros");
  ok("el barranco de las argollas pide los Guantes Resorte y con ellos se cruza");
}

// 9. la corriente de aire sube planeando hasta la islita del Cristal del viento
{
  const c = NIVEL_1.corrientes![0];
  const alta = indice(11, 9.8, -49);
  const sim = (conViento: boolean) => {
    const j = new Jugador();
    j.colocar(c.x, c.y, c.z);
    j.paso(H, nada, plats);
    for (let t = 0; t < 7; t += H) {
      const arriba = j.pos.y > plats[alta].top + 1;
      // salta y planea en la columna; ya arriba, se va hacia la islita
      const m = { ...nada, salto: t < 0.05 || !arriba || !j.enSuelo, x: arriba ? 0.7 : 0, z: arriba ? -0.7 : 0 };
      if (arriba && plats[alta].contiene(j.pos.x, j.pos.z, -0.5)) (m.x = 0), (m.z = 0), (m.salto = false);
      const d = Math.hypot(j.pos.x - c.x, j.pos.z - c.z);
      j.viento = conViento && d < c.radio && j.pos.y < c.y + c.alto + 0.5 ? 0.9 : 0;
      j.entrada(m);
      j.paso(H, m, plats);
      if (t > 0.5 && j.enSuelo && j.suelo === plats[alta]) return true;
      if (j.pos.y < -10) return false;
    }
    return false;
  };
  assert.ok(sim(true), "con la corriente se llega arriba");
  assert.ok(!sim(false), "sin la corriente no");
  ok("la corriente de aire lleva planeando a la islita del Cristal del viento");
}

// 10. rodar: agachado + golpe sale disparado y golpea
{
  const piso = new PlatViva({ x: 0, y: 0, z: 0, w: 400, d: 400, forma: "caja" }, 1);
  const j = new Jugador();
  j.colocar(0, 0, 0, 0);
  j.paso(H, nada, [piso]);
  const ag = { ...nada, agacha: true };
  for (let i = 0; i < 10; i++) (j.entrada(ag), j.paso(H, ag, [piso]));
  const g = { ...nada, agacha: true, golpe: true };
  j.entrada(g);
  j.paso(H, g, [piso]);
  assert.equal(j.estado, "rueda");
  assert.ok(j.rapidez > 10 && j.ataques.length > 0);
  ok("agachado + golpe = rodar (rápido y con golpe)");
}

// 11. nada del nivel queda fuera de su isla
{
  const sobre = (p: { x: number; y: number; z: number }) => plats.some((s) => Math.abs(s.top - p.y) < 0.01 && s.contiene(p.x, p.z, -0.2));
  for (const c of [...NIVEL_1.nubotines, ...NIVEL_1.cajas, ...NIVEL_1.banderas, ...NIVEL_1.letreros, ...NIVEL_1.arboles, ...NIVEL_1.casas, ...NIVEL_1.corazones, ...NIVEL_1.marcas, ...(NIVEL_1.potenciadores ?? []), ...(NIVEL_1.corrientes ?? []), ...(NIVEL_1.botones ?? []), ...(NIVEL_1.pelotas ?? []), ...(NIVEL_1.canones ?? []), ...(NIVEL_1.canones ?? []).map((c) => c.hacia)])
    assert.ok(sobre(c), `fuera de su isla: ${JSON.stringify(c)}`);
  for (const e of NIVEL_1.enemigos) assert.ok(sobre(e), `enemigo fuera: ${JSON.stringify(e)}`);
  assert.ok(sobre(NIVEL_1.amigo) && sobre(NIVEL_1.inicio));
  ok("cada objeto, enemigo y letrero está parado sobre su isla");
}

// 12. los cañones de nube: la islita del cañón se alcanza saltando y cada cañón deja a Cinnabot en su isla
{
  const prado = indice(1, 1.2, -40.5);
  const islita = indice(-11.5, 1.2, -37.8);
  assert.equal(intentar(prado, islita, "planeo"), islita, "del prado a la islita del cañón saltando");
  assert.equal(intentar(islita, prado, "planeo"), prado, "y de vuelta");
  for (const c of NIVEL_1.canones ?? []) {
    const j = new Jugador();
    j.colocar(c.x, c.y, c.z);
    j.paso(H, nada, plats);
    let llego = false;
    j.alEvento = (e) => {
      if (e.tipo === "llega") llego = true;
    };
    const tomadas = new Set<number>();
    j.lanzar({ x: c.x, y: c.y + ALTURA_BOCA, z: c.z }, { x: c.hacia.x, y: c.hacia.y + 0.5, z: c.hacia.z }, c.alto, c.dur ?? 1.7);
    let t = 0;
    while (t < 5 && !(llego && j.enSuelo)) {
      t += H;
      j.entrada(nada);
      j.paso(H, nada, plats);
      NIVEL_1.monedas.forEach((m, i) => Math.hypot(m.x - j.pos.x, m.y - (j.pos.y + 0.5), m.z - j.pos.z) < 1.05 && tomadas.add(i));
    }
    assert.ok(llego && j.enSuelo, `el cañón en (${c.x}, ${c.z}) no aterriza`);
    assert.ok(Math.abs(j.pos.y - c.hacia.y) < 0.05 && Math.hypot(j.pos.x - c.hacia.x, j.pos.z - c.hacia.z) < 1, `cae lejos del destino: ${j.pos.toArray()}`);
    assert.ok(tomadas.size >= 5, `las monedas del vuelo no quedan en el camino (${tomadas.size})`);
  }
  // la Isla Arcoíris no se alcanza saltando: solo con el cañón
  const arcoiris = indice(-27, 11, -50);
  for (const desde of [prado, indice(-10, 2.2, -50), indice(-12.5, 5.4, -57), islita]) for (const plan of ["planeo", "largo+planeo", "voltereta", "bomba"] as Plan[]) assert.notEqual(intentar(desde, arcoiris, plan), arcoiris, `la isla secreta se alcanza con ${plan}`);
  ok("los cañones de nube vuelan a su isla (con monedas en el camino) y la Isla Arcoíris solo se alcanza con el cañón");
}

// 13. las banderas: al reaparecer, Cinnabot queda adentro de su isla (antes la última del capítulo 1 lo tiraba al vacío)
for (const n of NIVELES) {
  const tierra = n.tierra ? new Tierra(n.tierra) : null;
  for (const b of n.banderas) {
    const r = puntoDeBandera(b, n.plataformas);
    const enTierra = !!tierra && tierra.contiene(r.x, r.z, -0.6) && Math.abs(tierra.alturaEn(r.x, r.z)! - r.y) < 0.05;
    assert.ok(
      enTierra || n.plataformas.some((p) => Math.abs(p.y - r.y) < 0.05 && dentroDe(p, r.x, r.z, -0.6)),
      `capítulo ${n.numero}: la bandera ${JSON.stringify(b)} hace reaparecer fuera de la isla (${JSON.stringify(r)})`,
    );
  }
}
ok("en todos los capítulos, cada bandera hace reaparecer a Cinnabot adentro de su isla");

/** Comprueba un capítulo completo: objetos sobre sus islas, camino principal, enredaderas y cañones. */
function revisarCapitulo(n: NivelDef, camino: [number, number, Plan?, { dx?: number; dy?: number; dz?: number }?][]) {
  const lista: Suelo[] = n.plataformas.map((p, i) => new PlatViva(p, i));
  if (n.tierra) lista.push(new Tierra(n.tierra));
  // 1) todo sobre su isla (o sobre la tierra firme)
  const sobre = (p: { x: number; y: number; z: number }) =>
    lista.some((s) => {
      const top = s.alturaEn ? s.alturaEn(p.x, p.z) : s.top;
      return top != null && Math.abs(top - p.y) < 0.01 && s.contiene(p.x, p.z, -0.2);
    });
  for (const c of [...n.nubotines, ...n.cajas, ...n.banderas, ...n.letreros, ...n.arboles, ...n.casas, ...n.corazones, ...(n.pelotas ?? []), ...(n.canones ?? []), ...(n.canones ?? []).map((c) => c.hacia), ...(n.arcos ?? []), ...(n.baldosas ?? []), ...(n.botones ?? []), ...(n.corrientes ?? []), ...(n.rocas ?? [])])
    assert.ok(sobre(c), `capítulo ${n.numero}: fuera de su isla: ${JSON.stringify(c)}`);
  for (const e of n.enemigos) assert.ok(sobre(e), `capítulo ${n.numero}: enemigo fuera: ${JSON.stringify(e)}`);
  assert.ok((!n.amigo || sobre(n.amigo)) && (!n.puerta || sobre(n.puerta)) && sobre(n.inicio), `capítulo ${n.numero}: amigo, puerta o inicio fuera`);
  // 2) cada salto del camino principal (las plataformas que se mueven, en la punta que toca)
  for (const [a, b, plan, mover] of camino) {
    const copia = mover
      ? (lista as PlatViva[]).map((p, i) => {
          if (i !== a && i !== b) return p;
          const d = n.plataformas[i];
          if (!d.mueve) return p;
          return new PlatViva({ ...d, x: d.x + (mover.dx ?? 0), y: d.y + (mover.dy ?? 0), z: d.z + (mover.dz ?? 0), mueve: undefined }, i);
        })
      : lista;
    assert.equal(intentar(a, b, plan ?? "planeo", copia as PlatViva[]), b, `capítulo ${n.numero}: no se llega de ${a} a ${b} (${plan ?? "planeo"})`);
  }
  // 3) cada enredadera se trepa de abajo hasta la isla de arriba
  for (const e of n.enredaderas ?? []) {
    const j = new Jugador();
    const nx = Math.sin(e.giro),
      nz = Math.cos(e.giro);
    j.trepables = [{ x: e.x, z: e.z, y0: e.y, y1: e.y + e.alto, nx, nz, ancho: e.ancho ?? 1.6 }];
    j.colocar(e.x + nx * 1.6, e.y, e.z + nz * 1.6, Math.atan2(-nx, -nz));
    const hacia = { ...nada, x: -nx, z: -nz };
    let t = 0;
    let trepo = false;
    while (t < 8) {
      t += H;
      j.entrada(hacia);
      j.paso(H, hacia, lista);
      if (j.trepando) trepo = true;
      if (trepo && j.enSuelo && j.pos.y > e.y + e.alto - 0.1) break;
    }
    assert.ok(trepo, `capítulo ${n.numero}: no se agarra a la enredadera en ${e.x}, ${e.z}`);
    assert.ok(j.enSuelo && Math.abs(j.pos.y - (e.y + e.alto)) < 0.05, `capítulo ${n.numero}: la enredadera en ${e.x}, ${e.z} no deja arriba (${j.pos.toArray()})`);
    // y sin trepar no se llega: ni con el salto más alto
    const k = new Jugador();
    k.colocar(e.x + nx * 1.2, e.y, e.z + nz * 1.2);
    k.paso(H, nada, lista);
    let maxY = 0;
    for (let i = 0; i < 240; i++) {
      const m = { ...nada, salto: true, agacha: i < 3 };
      k.entrada(m);
      k.paso(H, m, lista);
      maxY = Math.max(maxY, k.pos.y);
    }
    assert.ok(maxY < e.y + e.alto - 0.5, `capítulo ${n.numero}: la terraza de ${e.x}, ${e.z} se alcanza saltando`);
  }
  // 4) los cañones dejan sobre su isla
  for (const c of n.canones ?? []) {
    const j = new Jugador();
    j.colocar(c.x, c.y, c.z);
    j.paso(H, nada, lista);
    j.lanzar({ x: c.x, y: c.y + ALTURA_BOCA, z: c.z }, { x: c.hacia.x, y: c.hacia.y + 0.5, z: c.hacia.z }, c.alto, c.dur ?? 1.7);
    let t = 0;
    while (t < 5 && (j.volando || !j.enSuelo)) {
      t += H;
      j.entrada(nada);
      j.paso(H, nada, lista);
    }
    assert.ok(j.enSuelo && Math.abs(j.pos.y - c.hacia.y) < 0.05, `capítulo ${n.numero}: el cañón en ${c.x}, ${c.z} no deja en su isla`);
  }
}

// 14. capítulo 2: claro → (trepar) terraza → islita → viajera → islita → prado de la pelota → puente → baldosas
//     → (trepar dos veces) torre → islita → nubes que caen → mirador → puente → arena
revisarCapitulo(NIVEL_2, [
  [1, 2],
  [2, 3],
  [3, 4, "planeo", { dx: 7 }],
  [4, 5],
  [5, 6],
  [6, 7],
  [9, 10],
  [10, 11],
  [11, 12],
  [12, 13],
  [13, 14],
  [14, 19],
  [19, 20],
  [20, 21],
  [21, 22],
  [22, 23],
  [23, 24],
  [24, 15],
  [13, 17],
]);
ok("capítulo 2 (Bosque de Algodón): todo sobre su isla, el camino se hace, las tres enredaderas se trepan (y saltando no se llega) y los cañones aterrizan");

// 15. capítulo 3: orilla → islita → ascensor (abajo) → (arriba) isla alta → puente → lago; torre → islita → ascensor que baja → prado → mirador → arena
revisarCapitulo(NIVEL_3, [
  [0, 1],
  [1, 2],
  [2, 3, "planeo", { dy: 6 }],
  [3, 4],
  [4, 5],
  [9, 10],
  [10, 11],
  [11, 12, "planeo", { dy: -6 }],
  [12, 13],
  [13, 14],
  [14, 15],
  [15, 17],
  [18, 19],
  [19, 20],
  [20, 21],
  [21, 22],
  [22, 16],
]);
ok("capítulo 3 (Lago del Rocío): todo sobre su isla, el camino se hace (con los ascensores en su punta), la enredadera se trepa y la cadena de cañones aterriza");

// 16. capítulo 3: la corriente de aire del lago sube planeando a la islita del Cristal del viento
{
  const lista = NIVEL_3.plataformas.map((p, i) => new PlatViva(p, i));
  const c = NIVEL_3.corrientes![0];
  const alta = lista[6];
  const j = new Jugador();
  j.colocar(c.x, c.y, c.z);
  j.paso(H, nada, lista);
  let llego = false;
  for (let t = 0; t < 8 && !llego; t += H) {
    const arriba = j.pos.y > alta.top + 1;
    const dx = alta.x - j.pos.x,
      dz = alta.z - j.pos.z;
    const l = Math.hypot(dx, dz) || 1;
    const m = { ...nada, salto: t < 0.05 || !arriba || !j.enSuelo, x: arriba ? dx / l : 0, z: arriba ? dz / l : 0 };
    if (arriba && alta.contiene(j.pos.x, j.pos.z, -0.5)) (m.x = 0), (m.z = 0), (m.salto = false);
    const d = Math.hypot(j.pos.x - c.x, j.pos.z - c.z);
    j.viento = d < c.radio && j.pos.y < c.y + c.alto + 0.5 ? 0.9 : 0;
    j.entrada(m);
    j.paso(H, m, lista);
    if (t > 0.5 && j.enSuelo && j.suelo === alta) llego = true;
  }
  assert.ok(llego, "la corriente del capítulo 3 no lleva a la islita");
  ok("capítulo 3: la corriente de aire lleva planeando a la islita del Cristal del viento");
}


// 17. capítulo 3: el géiser lanza a Cinnabot a la isla alta (y saltando no se llega)
{
  const lista = NIVEL_3.plataformas.map((p, i) => new PlatViva(p, i));
  for (const [gi, destino] of [
    [0, 18],
    [1, 23],
  ] as const) {
    const g = new Geiser(NIVEL_3.geiseres![gi]);
    const alta = lista[destino];
    const j = new Jugador();
    j.colocar(g.d.x, g.d.y, g.d.z);
    j.paso(H, nada, lista);
    let llego = false;
    for (let t = 0; t < 10 && !llego; t += H) {
      g.actualizar(H, j, { emitir() {} } as never, () => {});
      const arriba = j.pos.y > alta.top + 0.6;
      const dx = alta.x - j.pos.x,
        dz = alta.z - j.pos.z;
      const l = Math.hypot(dx, dz) || 1;
      const m = { ...nada, salto: !j.enSuelo, x: arriba ? dx / l : 0, z: arriba ? dz / l : 0 };
      if (arriba && alta.contiene(j.pos.x, j.pos.z, -0.6)) (m.x = 0), (m.z = 0);
      j.entrada(m);
      j.paso(H, m, lista);
      if (j.enSuelo && j.suelo === alta) llego = true;
    }
    assert.ok(llego, `el géiser ${gi} del capítulo 3 no lleva a la isla ${destino}`);
  }
  // sin géiser no se llega a la isla alta
  const k = new Jugador();
  const g0 = NIVEL_3.geiseres![0];
  k.colocar(g0.x, g0.y, g0.z);
  k.paso(H, nada, lista);
  let maxY = 0;
  for (let i = 0; i < 240; i++) {
    const m = { ...nada, salto: true, agacha: i < 3 };
    k.entrada(m);
    k.paso(H, m, lista);
    maxY = Math.max(maxY, k.pos.y);
  }
  assert.ok(maxY < lista[18].top - 0.3, "la isla alta del capítulo 3 se alcanza saltando");
  ok("capítulo 3: los géiseres lanzan a la isla alta y a la islita secreta (saltando no se llega)");
}

// 18. capítulo 2: el ventarrón empuja de lado cuando sopla y no en la calma
{
  const lista = NIVEL_2.plataformas.map((p, i) => new PlatViva(p, i));
  const v = new Ventarron({ ...NIVEL_2.ventarrones![0], fase: 0, fuerza: 4 });
  const j = new Jugador();
  j.colocar(-3, 15, -148);
  j.paso(H, nada, lista);
  const x0 = j.pos.x;
  for (let t = 0; t < 1.5; t += H) {
    v.actualizar(H, j, { emitir() {} } as never);
    j.entrada(nada);
    j.paso(H, nada, lista);
    j.empuje.set(0, 0);
  }
  assert.ok(j.pos.x - x0 > 3, `el ventarrón no empujó (${j.pos.x - x0})`);
  // en la calma no empuja (sopla 2,4 s y se calma 1,6 s)
  for (let t = 1.5; t < 2.45; t += H) {
    v.actualizar(H, j, { emitir() {} } as never);
    j.entrada(nada);
    j.paso(H, nada, lista);
    j.empuje.set(0, 0);
  }
  const x1 = j.pos.x;
  for (let t = 0; t < 1.4; t += H) {
    v.actualizar(H, j, { emitir() {} } as never);
    j.entrada(nada);
    j.paso(H, nada, lista);
    j.empuje.set(0, 0);
  }
  assert.ok(j.pos.x - x1 < 1.2, `el ventarrón empujó en la calma (${j.pos.x - x1})`);
  ok("capítulo 2: el ventarrón empuja de lado al soplar y se calma");
}

// 19. enemigos nuevos y jefes: cada uno se derrota a su manera
{
  const lista = NIVEL_3.plataformas.map((p, i) => new PlatViva(p, i));
  const j = new Jugador();
  let derrotado = false;
  const mundo = {
    escena: new THREE.Scene(),
    jugador: j,
    particulas: { emitir() {} },
    ondas: {},
    sonido: { tocar() {}, cancion() {} },
    t: 0,
    alturaSuelo: (x: number, z: number, y: number) => {
      const s = lista.filter((p) => p.contiene(x, z) && p.top <= y + 0.5).sort((a, b) => b.top - a.top)[0];
      return s ? s.top : null;
    },
    soltarMonedas() {},
    sacudir() {},
    pausaGolpe() {},
    jefeVida() {},
    jefeDerrotado: () => (derrotado = true),
    texto3D() {},
    rayo() {},
  } as unknown as Mundo;
  let id = 1000;
  const golpe = (x: number, y: number, z: number, extra: Partial<Ataque> = {}): Ataque => ({ tipo: "golpe", x, y, z, radio: 0.9, id: id++, ...extra });
  const correr = (e: { actualizar(dt: number, m: Mundo): void }, s: number, hasta?: () => boolean) => {
    for (let t = 0; t < s; t += 1 / 60) {
      (mundo as { t: number }).t += 1 / 60;
      e.actualizar(1 / 60, mundo);
      if (hasta?.()) return true;
    }
    return false;
  };

  // erizo: el golpe normal lo aturde (sin púas), el remate lo derrota
  j.colocar(-5, 14, -150);
  const er = new Erizo(-5, 14, -153);
  correr(er, 0.1);
  er.recibir(golpe(er.x, 14.6, er.z), mundo);
  assert.ok(er.activo && !er.pinchudo, "el golpe normal debería aturdir al erizo (y esconder las púas)");
  correr(er, 3);
  assert.ok(er.pinchudo, "el erizo debería volver a sacar las púas");
  er.recibir(golpe(er.x, 14.6, er.z, { fuerte: true }), mundo);
  assert.ok(!er.activo, "el remate debería derrotar al erizo");

  // escudero: de frente el escudo bloquea; por la espalda cae
  j.colocar(-5, 14, -150);
  const es = new Escudero(-5, 14, -155);
  correr(es, 2);
  es.recibir(golpe(es.x, 14.8, es.z + 1), mundo);
  assert.ok(es.activo, "el escudo debería parar el golpe de frente");
  j.colocar(-5, 14, -158);
  es.recibir(golpe(es.x, 14.8, es.z - 1), mundo);
  assert.ok(!es.activo, "el golpe por la espalda debería derrotar al escudero");

  // Comandante Granizo: solo se le pega devolviéndole una bomba
  j.colocar(-5, 17, -222);
  const gr = new ComandanteGranizo(-5, 17, -228, 13, "Comandante Granizo");
  gr.despertar(mundo);
  gr.recibir(golpe(gr.x, 18, gr.z), mundo);
  assert.equal(gr.vida, 4, "el comandante no debería recibir golpes flotando");
  const bombas = (gr as unknown as { bombas: { modo: string; malla: THREE.Mesh }[] }).bombas;
  assert.ok(
    correr(gr, 12, () => bombas.some((b) => b.modo === "suelo")),
    "el comandante debería tirar una bomba",
  );
  const b = bombas.find((k) => k.modo === "suelo")!;
  assert.equal(gr.alcanza(golpe(b.malla.position.x, b.malla.position.y, b.malla.position.z)), false);
  assert.ok(
    correr(gr, 3, () => gr.mareado),
    "la bomba devuelta debería marear al comandante",
  );
  gr.recibir(golpe(gr.x, 17.6, gr.z), mundo);
  assert.equal(gr.vida, 3, "mareado, el golpe debería quitarle vida");

  // Sargento Ventisca: después de su picada queda clavado (mareado)
  j.colocar(-5, 17, -222);
  j.invulnerable = 1e9;
  const ve = new SargentoVentisca(-5, 17, -228, 13, "Sargento Ventisca");
  ve.despertar(mundo);
  assert.ok(
    correr(ve, 20, () => ve.mareado),
    "el sargento debería quedar clavado después de la picada",
  );
  ve.pisado(mundo);
  assert.equal(ve.vida, 2, "pisarlo clavado debería quitarle vida");
  ok("Erizo, Escudero, Comandante Granizo y Sargento Ventisca se derrotan cada uno a su manera");
  void derrotado;
}


// 20. capítulos 4 a 7 (un reino cada uno): todo sobre su isla y el camino principal se hace
revisarCapitulo(NIVEL_4, [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [7, 8], [8, 9], [9, 10], [10, 11], [11, 12], [12, 13, "planeo", { dy: -6 }], [13, 14], [14, 15], [15, 16], [16, 17]]);
revisarCapitulo(NIVEL_5, [[0, 1], [1, 2], [2, 3, "planeo", { dx: 7 }], [3, 4], [4, 5], [5, 6], [7, 8], [8, 9], [9, 10], [10, 11], [11, 12], [12, 13, "planeo", { dx: -10 }], [13, 14], [14, 15], [15, 16]]);
revisarCapitulo(NIVEL_6, [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 8], [8, 9, "planeo", { dy: 6 }], [9, 10], [10, 11], [11, 12], [12, 14], [14, 15], [15, 16], [16, 17, "planeo", { dx: 6 }], [17, 18], [18, 19], [19, 20]]);
revisarCapitulo(NIVEL_7, [[0, 1], [1, 2], [2, 3], [3, 4], [5, 6], [6, 7], [7, 8, "planeo", { dx: 8 }], [8, 9], [9, 11], [11, 12, "planeo", { dy: -6 }], [12, 13], [13, 14], [14, 15], [15, 16], [16, 17], [17, 18], [18, 19]]);
// el capítulo 8 es el 7 en espejo (la viajera va hacia el otro lado)
revisarCapitulo(NIVEL_8, [[0, 1], [1, 2], [2, 3], [3, 4], [5, 6], [6, 7], [7, 8, "planeo", { dx: -8 }], [8, 9], [9, 11], [11, 12, "planeo", { dy: -6 }], [12, 13], [13, 14], [14, 15], [15, 16], [16, 17], [17, 18], [18, 19]]);
ok("capítulos 4 a 8 (nieve, castillo, volcán, estrellas y cerezos): todo sobre su isla, el camino se hace, la enredadera se trepa y los cañones aterrizan");

// 21. los géiseres y las corrientes de los reinos nuevos llevan a sus islas
{
  const casos: [NivelDef, "geiser" | "corriente", number, number][] = [
    [NIVEL_6, "corriente", 0, 7],
    [NIVEL_6, "geiser", 4, 13],
    [NIVEL_7, "geiser", 0, 5],
    [NIVEL_7, "corriente", 0, 10],
    [NIVEL_8, "geiser", 0, 5],
    [NIVEL_8, "corriente", 0, 10],
  ];
  for (const [n, tipo, k, destino] of casos) {
    const lista = n.plataformas.map((p, i) => new PlatViva(p, i));
    const alta = lista[destino];
    const j = new Jugador();
    const g = tipo === "geiser" ? new Geiser(n.geiseres![k]) : null;
    const c = tipo === "corriente" ? n.corrientes![k] : null;
    const o = g ? g.d : c!;
    j.colocar(o.x, o.y, o.z);
    j.paso(H, nada, lista);
    let llego = false;
    for (let t = 0; t < 10 && !llego; t += H) {
      g?.actualizar(H, j, { emitir() {} } as never, () => {});
      const arriba = j.pos.y > alta.top + (g ? 0.6 : 1);
      const dx = alta.x - j.pos.x,
        dz = alta.z - j.pos.z;
      const l = Math.hypot(dx, dz) || 1;
      const m = { ...nada, salto: g ? !j.enSuelo : t < 0.05 || !arriba || !j.enSuelo, x: arriba ? dx / l : 0, z: arriba ? dz / l : 0 };
      if (arriba && alta.contiene(j.pos.x, j.pos.z, -0.6)) (m.x = 0), (m.z = 0), (m.salto = false);
      if (c) j.viento = Math.hypot(j.pos.x - c.x, j.pos.z - c.z) < c.radio && j.pos.y < c.y + c.alto + 0.5 ? 0.9 : 0;
      j.entrada(m);
      j.paso(H, m, lista);
      if (t > 0.3 && j.enSuelo && j.suelo === alta) llego = true;
    }
    assert.ok(llego, `capítulo ${n.numero}: ${tipo} ${k} no lleva a la isla ${destino}`);
  }
  ok("los géiseres y corrientes de los capítulos 6, 7 y 8 llevan a sus islas");
}

// 22. el hielo resbala y las llamaradas queman
{
  const frenar = (hielo: boolean) => {
    const lista = [new PlatViva({ x: 0, y: 0, z: 0, w: 40, d: 40, tipo: "pasto", hielo }, 1)];
    const j = new Jugador();
    j.colocar(0, 0, 10);
    j.paso(H, nada, lista);
    for (let t = 0; t < 1.5; t += H) {
      const m = { ...nada, z: -1 };
      j.entrada(m);
      j.paso(H, m, lista);
    }
    const z0 = j.pos.z;
    for (let t = 0; t < 2; t += H) {
      j.entrada(nada);
      j.paso(H, nada, lista);
    }
    return z0 - j.pos.z;
  };
  const enPasto = frenar(false),
    enHielo = frenar(true);
  assert.ok(enHielo > enPasto * 3, `en el hielo debería resbalar más (pasto ${enPasto.toFixed(2)}, hielo ${enHielo.toFixed(2)})`);
  const lista = NIVEL_6.plataformas.map((p, i) => new PlatViva(p, i));
  const g = new Geiser(NIVEL_6.geiseres![0]);
  const j = new Jugador();
  j.colocar(g.d.x, g.d.y, g.d.z);
  j.paso(H, nada, lista);
  const vidas = j.vidas;
  for (let t = 0; t < 3.5; t += H) {
    g.actualizar(H, j, { emitir() {} } as never, () => {});
    j.entrada(nada);
    j.paso(H, nada, lista);
  }
  assert.ok(j.vidas < vidas, "la llamarada debería quemar");
  ok("el hielo resbala (frena mucho más lento) y las llamaradas queman");
}


// 23. los niveles de camino de los reinos (armados por generador.ts): un viaje largo por tierra firme.
//     Todo está sobre el suelo, cada tramo del camino se hace (a pie, o saltando y planeando), las
//     enredaderas se trepan, los cañones aterrizan y los géiseres y corrientes llevan a su islita.
/** El suelo más alto en (x, z) (o null). */
function pisoEn(lista: Suelo[], x: number, z: number): number | null {
  let h: number | null = null;
  for (const s of lista) {
    if (!s.activa) continue;
    const t = s.alturaEn ? s.alturaEn(x, z) : s.contiene(x, z, -0.05) ? s.top : null;
    if (t != null && (h == null || t > h)) h = t;
  }
  return h;
}
/** Hace un tramo del camino como lo haría una persona. Devuelve "" si llega, o por qué no. */
function hacerPaso(n: NivelDef, tierra: Tierra, paso: Paso): string {
  const { desde, hasta, modo, mover } = paso;
  const lista: Suelo[] = n.plataformas.map((p, k) => (mover && k === mover.k ? new PlatViva({ ...p, x: p.x + (mover.dx ?? 0), y: p.y + (mover.dy ?? 0), mueve: undefined }, k) : new PlatViva(p, k)));
  lista.push(tierra);
  const j = new Jugador();
  j.colocar(desde.x, desde.y, desde.z, Math.atan2(hasta.x - desde.x, hasta.z - desde.z));
  j.paso(H, nada, lista);
  if (!j.enSuelo) return "no parte sobre el suelo";
  let salto = false,
    tSalto = 0,
    t = 0;
  const limite = Math.hypot(hasta.x - desde.x, hasta.z - desde.z) / 3.5 + 5;
  while (t < limite) {
    t += H;
    const dx = hasta.x - j.pos.x,
      dz = hasta.z - j.pos.z;
    const d = Math.hypot(dx, dz) || 1e-6;
    const m: Mandos = { ...nada };
    if (d > 0.3) (m.x = dx / d), (m.z = dz / d);
    if (modo === "salto") {
      // en la orilla (o frente a un escalón alto) salta y mantiene el salto para planear
      const h = pisoEn(lista, j.pos.x + (dx / d) * 0.6, j.pos.z + (dz / d) * 0.6);
      const parejo = h != null && h <= j.pos.y + 0.4 && h >= j.pos.y - 0.6;
      if (!salto && j.enSuelo && !parejo && d > 0.8) (salto = true), (tSalto = t);
      if (salto) m.salto = true;
      // ya encima del destino: suelta todo y cae
      const abajo = pisoEn(lista, j.pos.x, j.pos.z);
      if (salto && !j.enSuelo && d < 3 && abajo != null && Math.abs(abajo - hasta.y) < 0.5 && j.pos.y > abajo + 0.1) (m.x = m.z = 0), (m.salto = false);
    } else if (d < 0.5) m.x = m.z = 0;
    j.entrada(m);
    j.paso(H, m, lista);
    if (j.enSuelo && d < 1.3 && Math.abs(j.pos.y - hasta.y) < 0.45) return "";
    if (j.pos.y < Math.min(desde.y, hasta.y) - 10) return `se cae cerca de (${j.pos.x.toFixed(1)}, ${j.pos.z.toFixed(1)})`;
  }
  return `no llega: queda en (${j.pos.x.toFixed(1)}, ${j.pos.y.toFixed(1)}, ${j.pos.z.toFixed(1)})`;
}
let tramosGen = 0,
  largoGen = 0;
for (const r of REINOS)
  for (const n of r.niveles.slice(0, 2)) {
    const rec = RECORRIDOS.get(n)!;
    assert.ok(n.tierra?.length, `${n.nombre}: sin tierra firme`);
    const tierra = new Tierra(n.tierra!);
    revisarCapitulo(n, []);
    // el camino va de seguido desde el inicio hasta la puerta
    const pasos = rec.pasos;
    assert.ok(Math.hypot(pasos[0].desde.x - n.inicio.x, pasos[0].desde.z - n.inicio.z) < 2, `${n.nombre}: el camino no parte en el inicio`);
    for (let i = 1; i < pasos.length; i++) {
      const a = pasos[i - 1].hasta,
        b = pasos[i].desde;
      assert.ok(Math.hypot(a.x - b.x, a.z - b.z) < 0.01 || pasos[i].mover || pasos[i - 1].mover || Math.hypot(a.x - b.x, a.z - b.z) < 0.6, `${n.nombre}: el camino se corta entre el tramo ${i - 1} y el ${i}`);
    }
    const fin = pasos[pasos.length - 1].hasta;
    assert.ok(Math.hypot(fin.x - n.puerta!.x, fin.z - n.puerta!.z) < 6, `${n.nombre}: el camino no llega a la puerta`);
    pasos.forEach((p, i) => {
      const r = hacerPaso(n, tierra, p);
      assert.equal(r, "", `${n.nombre}: tramo ${i} (${p.modo}) de (${p.desde.x.toFixed(1)}, ${p.desde.z.toFixed(1)}) a (${p.hasta.x.toFixed(1)}, ${p.hasta.z.toFixed(1)}): ${r}`);
    });
    tramosGen += pasos.length;
    // a los recovecos de la cuesta del granizo se llega caminando (para esconderse de las bolas)
    rec.refugios.forEach((p, i) => {
      const r = hacerPaso(n, tierra, p);
      assert.equal(r, "", `${n.nombre}: no se llega al recoveco ${i} de la cuesta: ${r}`);
    });
    // rocas de oro y cajas para romper: las rocas, sobre el suelo y lejos del camino
    assert.ok((n.rocas?.length ?? 0) >= 2, `${n.nombre}: pocas rocas de oro`);
    for (const r of n.rocas ?? []) {
      assert.ok(Math.abs((tierra.alturaEn(r.x, r.z) ?? -99) - r.y) < 0.01, `${n.nombre}: roca en el aire`);
      for (const p of pasos) {
        const vx = p.hasta.x - p.desde.x,
          vz = p.hasta.z - p.desde.z;
        const l2 = vx * vx + vz * vz || 1;
        const t = Math.max(0, Math.min(1, ((r.x - p.desde.x) * vx + (r.z - p.desde.z) * vz) / l2));
        assert.ok(Math.hypot(r.x - (p.desde.x + vx * t), r.z - (p.desde.z + vz * t)) > (r.grande ? 1.9 : 1.4), `${n.nombre}: una roca tapa el camino en (${r.x.toFixed(1)}, ${r.z.toFixed(1)})`);
      }
    }
    // las chimeneas se suben saltando de pared en pared
    for (const ch of rec.chimeneas) {
      const j = new Jugador();
      const l: Suelo[] = [tierra];
      j.colocar(ch.base.x, ch.base.y, ch.base.z, 0);
      j.paso(H, nada, l);
      let hacia: number = ch.hacia,
        prev = false,
        llego = false;
      for (let k = 0; k < 120 * 8 && !llego; k++) {
        let salto = k > 2 && k < 8;
        if (j.estado === "pared" && j.tEstado > 0.03 && !prev) (salto = true), (hacia = -hacia);
        const m = { ...nada, z: hacia, salto };
        prev = salto;
        j.entrada(m);
        j.paso(H, m, l);
        if (j.enSuelo && Math.abs(j.pos.y - ch.cima.y) < 0.3) llego = true;
      }
      assert.ok(llego, `${n.nombre}: la chimenea no se sube saltando de pared en pared`);
      assert.ok(ch.cima.y - ch.base.y > 5, `${n.nombre}: la chimenea es tan baja que se sube sin saltar de pared`);
    }
    for (const c of n.cristales.filter((c) => c.oculto === "roca")) assert.ok(n.rocas!.some((r) => r.guarda === "cristal" && Math.hypot(r.x - c.x, r.z - c.z) < 2.5), `${n.nombre}: un cristal escondido sin su roca`);
    largoGen = Math.max(largoGen, -fin.z);
    for (const s of rec.secretos) {
      const lista: Suelo[] = n.plataformas.map((p, i) => new PlatViva(p, i));
      lista.push(tierra);
      const alta = lista[s.destino] as PlatViva;
      const j = new Jugador();
      const g = s.tipo === "geiser" ? new Geiser(n.geiseres![s.k]) : null;
      const c = s.tipo === "corriente" ? n.corrientes![s.k] : null;
      const o: P3 = g ? g.d : c!;
      j.colocar(o.x, o.y, o.z);
      j.paso(H, nada, lista);
      let llego = false;
      for (let t = 0; t < 10 && !llego; t += H) {
        g?.actualizar(H, j, { emitir() {} } as never, () => {});
        const arriba = j.pos.y > alta.top + (g ? 0.6 : 1);
        const dx = alta.x - j.pos.x,
          dz = alta.z - j.pos.z;
        const l = Math.hypot(dx, dz) || 1;
        const m = { ...nada, salto: g ? !j.enSuelo : t < 0.05 || !arriba || !j.enSuelo, x: arriba ? dx / l : 0, z: arriba ? dz / l : 0 };
        if (arriba && alta.contiene(j.pos.x, j.pos.z, -0.6)) (m.x = 0), (m.z = 0), (m.salto = false);
        if (c) j.viento = Math.hypot(j.pos.x - c.x, j.pos.z - c.z) < c.radio && j.pos.y < c.y + c.alto + 0.5 ? 0.9 : 0;
        j.entrada(m);
        j.paso(H, m, lista);
        if (t > 0.3 && j.enSuelo && j.suelo === alta) llego = true;
      }
      assert.ok(llego, `${n.nombre}: ${s.tipo} ${s.k} no lleva a su islita`);
    }
  }
ok(`los ${REINOS.length * 2} niveles de camino de los reinos (tierra firme, hasta ${Math.round(largoGen)} m de largo): todo sobre el suelo, los ${tramosGen} tramos del camino se hacen y los secretos se alcanzan`);

// 24. pared y cornisa (de Super Mario Odyssey): contra un acantilado alto, Cinnabot se desliza lento y salta
//     de la pared hacia afuera; si le falta poquito para subir un borde, se agarra y sube.
{
  // un llano bajo y, al norte (−z), una meseta alta: el borde queda en z ≈ −6
  const muro = (alto: number) => new Tierra([
    { tipo: "llano", x: 0, z: 10, w: 30, d: 32, y: 0, forma: "caja", orilla: 0 },
    { tipo: "llano", x: 0, z: -16, w: 30, d: 20, y: alto, forma: "caja", orilla: 0 },
  ]);
  const t = muro(9);
  const j = new Jugador();
  const lista: Suelo[] = [t];
  j.colocar(0, t.alturaEn(0, -3.5)!, -3.5, Math.PI);
  j.paso(H, nada, lista);
  const haciaMuro: Mandos = { ...nada, z: -1 };
  let vioPared = false,
    caidaMax = 0;
  for (let k = 0; k < 240; k++) {
    const m = { ...haciaMuro, salto: k < 30 };
    j.entrada(m);
    j.paso(H, m, lista);
    if (j.estado === "pared") {
      vioPared = true;
      if (j.tEstado > 0.05) caidaMax = Math.min(caidaMax, j.vel.y);
    }
    if (vioPared && j.tEstado > 0.15) break;
  }
  assert.ok(vioPared, "contra la pared se desliza");
  assert.ok(caidaMax > -3.6, `se desliza despacio (${caidaMax.toFixed(1)})`);
  // salto de pared: sale hacia afuera (+z) y hacia arriba
  const salto = { ...haciaMuro, salto: true };
  j.entrada(salto);
  j.paso(H, salto, lista);
  assert.equal(j.estado, "mortal", "salta de la pared");
  assert.ok(j.vel.z > 6 && j.vel.y > 12, "hacia afuera y hacia arriba");

  // cornisa: un borde a 2,7 (al salto normal le faltan unos 0,5): se agarra y sube
  const t2 = muro(2.7);
  const k2 = new Jugador();
  const l2: Suelo[] = [t2];
  k2.colocar(0, t2.alturaEn(0, -3)!, -3, Math.PI);
  k2.paso(H, nada, l2);
  let colgo = false,
    arriba = false;
  for (let k = 0; k < 600 && !arriba; k++) {
    const m = { ...haciaMuro, salto: k > 2 && k < 60 };
    k2.entrada(m);
    k2.paso(H, m, l2);
    if (k2.estado === "cornisa") colgo = true;
    if (colgo && k2.enSuelo && Math.abs(k2.pos.y - (t2.alturaEn(k2.pos.x, k2.pos.z) ?? 0)) < 0.01 && k2.pos.y > 2.5) arriba = true;
  }
  assert.ok(colgo, "se agarra del borde");
  assert.ok(arriba, "y sube arriba");
  // pero un borde de 3,5 no se alcanza con el salto normal (sigue pidiendo voltereta)
  const t3 = muro(3.5);
  const k3 = new Jugador();
  const l3: Suelo[] = [t3];
  k3.colocar(0, t3.alturaEn(0, -3)!, -3, Math.PI);
  k3.paso(H, nada, l3);
  let subio = false;
  for (let k = 0; k < 400; k++) {
    const m = { ...haciaMuro, salto: k > 2 && k < 60 };
    k3.entrada(m);
    k3.paso(H, m, l3);
    if (k3.estado === "cornisa" || k3.pos.y > 3.3) subio = true;
  }
  assert.ok(!subio, "un borde alto no se agarra con un salto normal");
}
ok("pared y cornisa: se desliza lento, salta de la pared hacia afuera, y se agarra de un borde que le faltó poquito");

// 25. los movimientos nuevos: planchazo (la picada termina deslizándose de panza) y salto de panza, salto
//     rodante, tobogán en las bajadas, empujar paredes y moverse colgado de una cornisa.
{
  const llano = new Tierra([{ tipo: "llano", x: 0, z: 0, w: 80, d: 80, y: 0, forma: "caja", orilla: 0 }]);
  const jugar = (t: Tierra, x: number, z: number, pasos: number, mandos: (k: number, j: Jugador) => Mandos) => {
    const j = new Jugador();
    const l: Suelo[] = [t];
    j.colocar(x, t.alturaEn(x, z)!, z, Math.PI);
    j.paso(H, nada, l);
    const vistos = new Set<string>();
    for (let k = 0; k < pasos; k++) {
      const m = mandos(k, j);
      j.entrada(m);
      j.paso(H, m, l);
      vistos.add(j.estado);
    }
    return { j, vistos };
  };
  // planchazo: correr, saltar, golpe en el aire (picada) → cae de panza y se desliza; saltar ahí = voltereta
  {
    let salto2 = false;
    const r = jugar(llano, 0, 0, 400, (k, j) => {
      const m = { ...nada, z: -1, salto: k > 60 && k < 70, golpe: k === 93 };
      if (j.estado === "panza" && j.tEstado > 0.1 && !salto2) (m.salto = true), (salto2 = true);
      return m;
    });
    assert.ok(r.vistos.has("panza"), "la picada termina de panza");
    assert.ok(r.vistos.has("mortal"), "saltar de panza da un saltito con voltereta");
  }
  // salto rodante: rodar y saltar va más lejos que un salto normal corriendo (distancia en el aire)
  {
    const enElAire = (mandos: (k: number) => Mandos) => {
      let z0 = NaN,
        d = 0;
      jugar(llano, 0, 30, 200, (k, j) => {
        if (!j.enSuelo && Number.isNaN(z0) && k > 30) z0 = j.pos.z;
        if (j.enSuelo && !Number.isNaN(z0) && !d) d = z0 - j.pos.z;
        return mandos(k);
      });
      return d;
    };
    const normal = enElAire((k) => ({ ...nada, z: -1, salto: k > 40 && k < 46 }));
    const rodante = enElAire((k) => ({ ...nada, z: -1, agacha: k > 30 && k < 41, golpe: k === 36, salto: k > 40 && k < 46 }));
    assert.ok(rodante > normal + 2 && rodante > 6, `el salto rodante va más lejos (${rodante.toFixed(1)} contra ${normal.toFixed(1)})`);
  }
  // tobogán: agachado en una rampa baja deslizándose y toma velocidad
  {
    const rampa = new Tierra([{ tipo: "camino", puntos: [{ x: 0, z: 0, y: 6 }, { x: 0, z: -30, y: 0 }, { x: 0, z: -40, y: 0 }], ancho: 6 }]);
    let vmax = 0;
    const r = jugar(rampa, 0, -2, 420, (_k, j) => {
      vmax = Math.max(vmax, j.rapidez);
      return { ...nada, agacha: true };
    });
    assert.ok(r.vistos.has("tobogan"), "agachado en la bajada se desliza");
    assert.ok(vmax > 8 && r.j.pos.z < -15, `toma velocidad cuesta abajo (${vmax.toFixed(1)})`);
  }
  // empujar: caminando contra una pared alta pone la pose de empujar
  {
    const muro = new Tierra([
      { tipo: "llano", x: 0, z: 10, w: 30, d: 32, y: 0, forma: "caja", orilla: 0 },
      { tipo: "llano", x: 0, z: -16, w: 30, d: 20, y: 5, forma: "caja", orilla: 0 },
    ]);
    const r = jugar(muro, 0, -3, 200, () => ({ ...nada, z: -1 }));
    assert.ok(r.vistos.has("empuja"), "contra la pared empuja");
  }
  // cornisa: colgado, se mueve de lado a lo largo del borde
  {
    const muro = new Tierra([
      { tipo: "llano", x: 0, z: 10, w: 30, d: 32, y: 0, forma: "caja", orilla: 0 },
      { tipo: "llano", x: 0, z: -16, w: 30, d: 20, y: 2.7, forma: "caja", orilla: 0 },
    ]);
    let x0 = NaN,
      colgadoX = NaN;
    jugar(muro, 0, -3, 500, (k, j) => {
      if (j.estado === "cornisa" && Number.isNaN(x0)) x0 = j.pos.x;
      if (j.estado === "cornisa") colgadoX = j.pos.x;
      return Number.isNaN(x0) ? { ...nada, z: -1, salto: k > 2 && k < 60 } : { ...nada, x: 1 };
    });
    assert.ok(!Number.isNaN(x0) && colgadoX - x0 > 1, "colgado se mueve a lo largo del borde");
  }
}
ok("movimientos nuevos: planchazo y salto de panza, salto rodante, tobogán, empujar y moverse colgado");

// 26. Cinnaria por dentro: la ciudad del mapa agrandada se camina, lo de la visita está libre de casas y
//     sobre el suelo, la escalera del palacio se sube a pie hasta su cañón, los dos cañones dejan en su
//     destino, y al jardín se llega saltando desde su escalera
{
  // crearCinnaria dibuja texturas en un lienzo: en las pruebas, un lienzo de mentira
  const lienzo2d = new Proxy({}, { get: (_t, k) => (k === "createRadialGradient" || k === "createLinearGradient" ? () => ({ addColorStop() {} }) : k === "getImageData" ? () => ({ data: new Uint8ClampedArray(4) }) : k === "measureText" ? () => ({ width: 100 }) : () => {}), set: () => true });
  const g = globalThis as unknown as { document?: unknown };
  const habia = g.document;
  g.document = { createElement: () => ({ width: 0, height: 0, getContext: () => lienzo2d, style: {} }) };
  const { crearCinnaria } = await import("../juego3d/src/mapaCinnaria.ts");
  const { SueloCinnaria, ESCALERAS_CINNARIA, ESC_CINNARIA: S, aJuego, alturaCinnaria } = await import("../juego3d/src/sueloCinnaria.ts");
  const { nivelCinnaria, LUGARES_CINNARIA: LC, AMIGOS, lugar } = await import("../juego3d/src/nivelCinnaria.ts");
  const L = crearCinnaria([]).lugares;
  const { VisitaCinnaria } = await import("../juego3d/src/visitaCinnaria.ts");
  const visita = new VisitaCinnaria({ amigos: [true, true, false, false, false, false, false, false], abiertos: [true, true, true, false, false, false, false, false], reinos: REINOS.map((r) => r.nombre), nubotines: 7, cristales: 0 }, true);
  g.document = habia;
  // las escaleras del suelo son las mismas que se dibujan
  assert.deepEqual(
    L.escaleras.map((e) => [e.desde.x, e.desde.y, e.hacia.x, e.hacia.y, e.sube, e.ancho]),
    ESCALERAS_CINNARIA.map((e) => [e.desde[0], e.desde[1], e.hacia[0], e.hacia[1], e.sube, e.ancho]),
  );
  const solidos = L.solidos.map((s) => ({ ...aJuego(s.x, s.z, s.y), r: s.r * S }));
  const libre = (p: P3, r: number, que: string) => {
    const h = alturaCinnaria(p.x, p.z);
    assert.ok(h != null && Math.abs(h - p.y) < 0.05, `${que}: no está sobre el suelo (${h} contra ${p.y})`);
    const s = solidos.find((o) => Math.hypot(o.x - p.x, o.z - p.z) < o.r + r);
    assert.ok(!s, `${que}: choca con una casa o un árbol en ${s?.x.toFixed(1)}, ${s?.z.toFixed(1)}`);
  };
  const avance = { amigos: [true, true, false, false, false, false, false, false], abiertos: [true, true, true, false, false, false, false, false], reinos: REINOS.map((r) => r.nombre), nubotines: 7, cristales: 13 };
  const n = nivelCinnaria(avance);
  libre(n.inicio, 1.5, "el inicio");
  libre(n.puerta!, 1.5, "la Puerta Estrella");
  libre(lugar(LC.maquina), 2.2, "la Máquina de la Suerte");
  for (const l of n.letreros) libre(l, 0.6, `el letrero «${l.titulo}»`);
  for (const p of n.pelotas ?? []) libre(p, 1, "una pelota");
  for (const c of n.canones ?? []) {
    libre(c, 1, "un cañón");
    libre(c.hacia, 1.5, "el destino de un cañón");
  }
  // los adornos (calesita, puestos, jardineras, bancas) no tapan el inicio, la puerta, la máquina ni los letreros
  for (const [p, r, que] of [
    [n.inicio, 1.5, "el inicio"],
    [n.puerta!, 1.5, "la Puerta Estrella"],
    [lugar(LC.maquina), 2.5, "la máquina"],
    [lugar([LC.maquina[0], LC.maquina[1] + 1.6, LC.maquina[2]]), 1, "el frente de la máquina"],
    ...n.letreros.map((l) => [l, 0.6, `el letrero «${l.titulo}»`] as const),
  ] as const) {
    const o = visita.obstaculos.slice(solidos.length).find((o) => Math.hypot(o.x - p.x, o.z - p.z) < o.r + r);
    assert.ok(!o || Math.hypot(o.x - lugar(LC.maquina).x, o.z - lugar(LC.maquina).z) < 0.01, `un adorno tapa ${que}`);
  }
  // la ronda de los amigos: en la plaza y libre
  const ronda = lugar(LC.ronda);
  AMIGOS.forEach((_, i) => {
    const a = Math.PI / 2 + (i / AMIGOS.length) * Math.PI * 2;
    libre({ x: ronda.x + Math.cos(a) * LC.radioRonda * S, y: ronda.y, z: ronda.z + Math.sin(a) * LC.radioRonda * S }, 0.6, `el lugar de ${AMIGOS[i].nombre}`);
  });
  const suelo = new SueloCinnaria();
  const lista: Suelo[] = [suelo];
  const caminar = (x: number, z: number, pasos: number, mandos: (k: number, j: Jugador) => Mandos) => {
    const j = new Jugador();
    j.colocar(x, alturaCinnaria(x, z)!, z, Math.PI);
    j.paso(H, nada, lista);
    for (let k = 0; k < pasos; k++) {
      const m = mandos(k, j);
      j.entrada(m);
      j.paso(H, m, lista);
    }
    return j;
  };
  // la escalera del palacio se sube caminando hasta su cañón
  {
    const e = ESCALERAS_CINNARIA[0];
    const a = aJuego(e.desde[0] - (e.hacia[0] - e.desde[0]) * 0.15, e.desde[1] - (e.hacia[1] - e.desde[1]) * 0.15);
    const c = n.canones![0];
    const d = Math.hypot(c.x - a.x, c.z - a.z);
    const j = caminar(a.x, a.z, 900, (_k, j) => {
      const dx = c.x - j.pos.x,
        dz = c.z - j.pos.z;
      const l = Math.hypot(dx, dz);
      return l < 0.4 ? nada : { ...nada, x: dx / l, z: dz / l };
    });
    assert.ok(Math.hypot(c.x - j.pos.x, c.z - j.pos.z) < 0.85 && Math.abs(j.pos.y - c.y) < 0.3, `la escalera no llega al cañón (${d.toFixed(1)} m; quedó en ${j.pos.toArray().map((v) => v.toFixed(1))})`);
  }
  // los cañones dejan en su destino
  for (const c of n.canones ?? []) {
    const j = new Jugador();
    j.colocar(c.x, c.y, c.z);
    j.paso(H, nada, lista);
    let llego = false;
    j.alEvento = (ev) => {
      if (ev.tipo === "llega") llego = true;
    };
    j.lanzar({ x: c.x, y: c.y + ALTURA_BOCA, z: c.z }, { x: c.hacia.x, y: c.hacia.y + 0.5, z: c.hacia.z }, c.alto, c.dur ?? 1.7);
    let t = 0;
    while (t < 6 && !(llego && j.enSuelo)) {
      t += H;
      j.entrada(nada);
      j.paso(H, nada, lista);
    }
    assert.ok(llego && j.enSuelo && Math.abs(j.pos.y - c.hacia.y) < 0.1 && Math.hypot(j.pos.x - c.hacia.x, j.pos.z - c.hacia.z) < 1.5, `el cañón de ${c.x.toFixed(0)}, ${c.z.toFixed(0)} no deja en su destino (${j.pos.toArray().map((v) => v.toFixed(1))})`);
  }
  // al jardín: desde lo alto de su escalera, saltando (dos saltitos: el último tramo es la pared)
  {
    const e = ESCALERAS_CINNARIA[1];
    const a = aJuego(e.desde[0] + (e.hacia[0] - e.desde[0]) * 0.6, e.desde[1] + (e.hacia[1] - e.desde[1]) * 0.6);
    const dx = e.hacia[0] - e.desde[0],
      dz = e.hacia[1] - e.desde[1];
    const l = Math.hypot(dx, dz);
    const alto = 5 * S;
    // corre hacia la pared del jardín y salta justo antes de llegar
    let kSalto = -1;
    const j = caminar(a.x, a.z, 500, (k, j) => {
      if (j.enSuelo && j.pos.y > alto - 0.2) return nada;
      const adelante = alturaCinnaria(j.pos.x + (dx / l) * 1.3, j.pos.z + (dz / l) * 1.3);
      if (kSalto < 0 && j.enSuelo && adelante != null && adelante > j.pos.y + 1) kSalto = k;
      return { ...nada, x: dx / l, z: dz / l, salto: kSalto >= 0 && (k - kSalto) % 90 < 50 };
    });
    assert.ok(j.enSuelo && j.pos.y > alto - 0.1, `al jardín no se llega desde su escalera (quedó a ${j.pos.y.toFixed(1)})`);
  }
  // caerse por la orilla: no hay suelo más allá de la isla
  assert.equal(alturaCinnaria(0, -260), null);
}
ok("Cinnaria por dentro: se camina, lo de la visita está libre y sobre el suelo, la escalera lleva al cañón del palacio y los cañones dejan en su destino");

// 27. Máquina de la Suerte: 6 cristales = 1 ficha, cada cristal cuenta una vez (y los niveles con la misión
//     de cristales, completos), un repetido devuelve 2, y la garra baja, agarra una esfera, la lleva a la
//     salida y la abre (con dos fallos seguidos agarra seguro; lejos de las esferas sale vacía)
{
  const { Billetera, guardarCristal, cristalesJuntados, agarra, premioDe, PREMIOS, CRISTALES_POR_FICHA, ALCANCE_GARRA } = await import("../juego3d/src/canje.ts");
  const { PantallaGarra, POZO } = await import("../juego3d/src/pantallaGarra.ts");
  const datos = new Map<string, string>();
  const almacen = { leer: (c: string) => datos.get(c) ?? null, escribir: (c: string, v: string) => void datos.set(c, v) };
  const niveles = [
    { nombre: "A", cristales: [1, 2, 3, 4, 5] },
    { nombre: "B", cristales: [1, 2, 3] },
  ];
  assert.equal(guardarCristal("A", 0, almacen), true);
  assert.equal(guardarCristal("A", 0, almacen), false, "un cristal no cuenta dos veces");
  guardarCristal("A", 3, almacen);
  datos.set("reino:misiones:B", JSON.stringify(["meta", "cristales"]));
  assert.equal(cristalesJuntados(niveles, almacen), 2 + 3, "los niveles con la misión de cristales cuentan completos");
  assert.equal(guardarCristal("B", 1, almacen), false, "en un nivel que ya contaba completo, no suma");
  let b = new Billetera(14, almacen);
  assert.equal(b.cristales, 14);
  assert.ok(b.canjear() && b.canjear() && !b.canjear(), "14 cristales alcanzan para 2 fichas");
  assert.equal(b.fichas, 2);
  assert.equal(b.cristales, 14 - 2 * CRISTALES_POR_FICHA);
  assert.ok(b.usarFicha());
  const r1 = b.ganar("nube");
  const r2 = b.ganar("nube");
  assert.ok(r1.nuevo && !r2.nuevo && r2.devuelve === 2 && Number(b.cristales) === 4, "un repetido devuelve 2 cristales");
  b = new Billetera(14, almacen);
  assert.ok(b.fichas === 1 && b.cuantos("nube") === 2 && b.tiros === 1, "lo canjeado y la colección quedan guardados");
  // los premios de cada rareza existen, y casi siempre sale uno nuevo
  for (const rz of ["comun", "rara", "epica", "legendaria"] as const) assert.equal(premioDe(rz, b, 0.99, 0.1).rareza, rz);
  assert.notEqual(premioDe("comun", b, 0, 0.1).id, "nube", "si faltan premios de la rareza, sale uno nuevo");
  assert.ok(new Set(PREMIOS.map((p) => p.id)).size === PREMIOS.length);
  // la garra: lejos no agarra; centrada y con dos fallos seguidos, siempre
  assert.equal(agarra(ALCANCE_GARRA + 0.01, "comun", 5, 0), "nada");
  assert.equal(agarra(0.1, "legendaria", 2, 0.999), "firme");
  assert.equal(agarra(0, "comun", 0, 0.5), "firme");
  // el pozo se llena: las esferas quedan apiladas, sin salirse ni meterse unas en otras
  const azar = (() => {
    let x = 0.37;
    return () => (x = (x * 9301 + 0.49297) % 1);
  })();
  const pozo = new PantallaGarra({ sonido() {}, aviso() {}, premio() {}, fallo() {} }, { esferas: 120, sombras: false, azar });
  const md = pozo.medidas();
  assert.ok(md.fuera < 0.01 && md.encima < 0.03, `las esferas se salen (${md.fuera.toFixed(3)}) o se meten unas en otras (${md.encima.toFixed(3)})`);
  assert.ok(md.alto > POZO.r * 4 && md.alto < POZO.alto, `el montón no se ve lleno (${md.alto.toFixed(2)} m)`);
  assert.ok(pozo.arriba().some((e) => e.rareza === "legendaria"), "hay una esfera legendaria a la vista");
  // un tiro completo: la garra sobre una esfera de arriba, bajar, agarrar, llevarla a la salida y abrirla
  const tiro = (p: InstanceType<typeof PantallaGarra>, x: number, z: number, fallos: number) => {
    let premio: string | null = null,
      fallo = false;
    p.fallos = fallos;
    p.empezar();
    p.ponerGarra(x, z);
    let t = 0;
    while (t < 40 && p.fase !== "premio" && !(fallo && p.fase === "libre")) {
      t += 1 / 60;
      p.actualizar(1 / 60, 0, 0, t > 0.5 && t < 0.52);
    }
    return { premio, fallo, fase: p.fase };
  };
  {
    let premio: string | null = null,
      fallo = false;
    const p = new PantallaGarra({ sonido() {}, aviso() {}, premio: (rz) => (premio = rz), fallo: () => (fallo = true) }, { esferas: 120, sombras: false, azar });
    const meta = p.arriba().filter((e) => e.x > 0).sort((a, c) => c.y - a.y)[0];
    const antes = p.enPozo();
    const r = tiro(p, meta.x, meta.z, 2);
    assert.ok(!fallo && r.fase === "premio", `la garra no trajo la esfera (fase ${r.fase})`);
    assert.equal(premio, meta.rareza, "el premio es de la rareza de la esfera que se agarró");
    p.cerrarPremio();
    for (let k = 0; k < 240; k++) p.actualizar(1 / 60, 0, 0, false);
    assert.equal(p.enPozo(), antes, "entra una esfera nueva por la que salió");
    assert.ok(p.medidas().fuera < 0.01, "la esfera nueva cae adentro del pozo");
  }
  {
    let fallo = false,
      premio = false;
    const p = new PantallaGarra({ sonido() {}, aviso() {}, premio: () => (premio = true), fallo: () => (fallo = true) }, { esferas: 120, sombras: false, azar });
    // sobre la salida no hay esferas: la garra sale vacía
    const r = tiro(p, (POZO.salida.x0 + POZO.salida.x1) / 2, (POZO.salida.z0 + POZO.salida.z1) / 2, 0);
    assert.ok(fallo && !premio && r.fase === "libre", "sobre la salida (sin esferas) la garra sale vacía");
  }
}
ok("Máquina de la Suerte: 6 cristales = 1 ficha, cada cristal cuenta una vez, un repetido devuelve 2, y la garra agarra, lleva y abre la esfera");
