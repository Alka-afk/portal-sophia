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
import { ALTURA_BOCA } from "../juego3d/src/tipos.ts";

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
function intentar(a: number, b: number, plan: Plan = "planeo"): number {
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
