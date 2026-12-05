/**
 * El mapa del mundo en 3D: una ISLA GIGANTE que flota sobre un mar de nubes, con los ocho reinos como
 * biomas repartidos por ella (sin bordes rectos: se mezclan de a poco). El terreno, los ríos, los lagos y
 * el camino salen de `mapaIsla.ts`; los bosques, los pueblos, el castillo, el volcán y lo demás, de
 * `mapaDecor.ts`. Este archivo arma la escena (luz con sombras, cielo, mar de nubes, niebla), pone los
 * 21 niveles sobre el camino y maneja el panel:
 *  - vista del mundo → clic en un bioma descubierto → zoom → se elige el nivel;
 *  - los biomas sin descubrir están cubiertos de NUBES espesas (cúmulos) con un «?»; al derrotar al jefe,
 *    las nubes del siguiente se abren y la cámara va a mostrarlo.
 * Usa su propio lienzo y renderizador.
 */
import * as THREE from "three";
import { geoCumulo, matNube } from "./nubesBonitas";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { REINOS } from "./niveles";
import { caritaFeliz, crearBot } from "./objetos";
import { BIOMAS, h2, prepararIsla, type Isla } from "./mapaIsla";
import { decorarIsla } from "./mapaDecor";
import { crearCinnaria } from "./mapaCinnaria";
import { crearGuarida, GUARIDA } from "./mapaGuarida";

export interface OpcionesMapa {
  /** Hasta qué nivel (1…) se puede jugar. */
  avance: number;
  /** El nivel elegido al abrir (1…). */
  actual: number;
  /** Cuántos reinos ya se vieron descubiertos (para animar los nuevos). */
  vistos: number;
  alJugar(n: number): void;
  /** Entrar caminando a Cinnaria (la ciudad de Cinnabot, con los amigos rescatados). */
  alEntrarCinnaria?(): void;
  alVer(reinosAbiertos: number): void;
  /**
   * Para el final de la cinemática: un vuelo sin botones desde la guarida del Barón, que cruza todos los
   * reinos (que se van cubriendo de nubes) hasta Cinnabot. Al terminar llama a `alTerminar`.
   */
  vuelo?: { alTerminar(): void; subtitulo(texto: string | null): void; fundido(k: number): void };
}
export interface Mapa {
  cerrar(): void;
}

/** Empieza a armar la isla de a poco (sin congelar el juego), para que el mapa abra al tiro. */
export function prepararMapa() {
  void prepararIsla();
}

const mat = (color: number, o: { emisivo?: number; brillo?: number; rugosidad?: number } = {}) => new THREE.MeshStandardMaterial({ color, roughness: o.rugosidad ?? 0.6, emissive: o.emisivo ?? 0, emissiveIntensity: o.brillo ?? 1 });

/** Nubes espesas sobre un bioma sin descubrir (cúmulos apretados que se mecen) y un «?». */
function niebla(isla: Isla, i: number) {
  const g = new THREE.Group();
  const B = BIOMAS[i];
  const tinte = [0xfffbf6, 0xfff6ee, 0xfff4fa, 0xf6faff, 0xfcf6ff, 0xfbf1f4, 0xf3f0ff, 0xfff3f6][i];
  const material = matNube({ luz: tinte, sombra: 0xaab2e0 });
  const copos: { base: THREE.Vector3; fase: number; dir: THREE.Vector3; s: number; giro: number; cual: number; i: number }[] = [];
  const dentro = (x: number, z: number) => isla.bioma(x, z) === i && isla.altura(x, z) > -1;
  // cúmulos solo donde manda su bioma (para no tapar a los vecinos ya descubiertos), sin amontonarse
  const porForma = [0, 0];
  for (let intento = 0; intento < 6000 && copos.length < 64; intento++) {
    const a = intento * 2.399,
      r = Math.sqrt(((intento * 0.618) % 1) + 0.01) * B.r * 1.7;
    const x = B.x + Math.cos(a) * r,
      z = B.z + Math.sin(a) * r;
    if (!dentro(x, z) || !dentro(x + 7, z) || !dentro(x - 7, z) || !dentro(x, z + 7) || !dentro(x, z - 7)) continue;
    if (copos.some((c) => (c.base.x - x) ** 2 + (c.base.z - z) ** 2 < 12 * 12)) continue;
    const k = copos.length;
    const tam = 11 + ((k * 7) % 5) * 1.6 + h2(x, z) * 5;
    const cual = k % 2;
    copos.push({ base: new THREE.Vector3(x, Math.max(0.5, isla.altura(x, z)) - 1 + (k % 3) * 2.5, z), fase: k * 0.7, dir: new THREE.Vector3(x - B.x, 0, z - B.z).normalize(), s: tam, giro: h2(z, x) * Math.PI * 2, cual, i: porForma[cual]++ });
  }
  const mallas = [0, 1].map((f) => {
    const m = new THREE.InstancedMesh(geoCumulo(i + f * 3, "plana", "bajo", 0.45), material, Math.max(1, porForma[f]));
    m.count = porForma[f];
    m.receiveShadow = true;
    m.frustumCulled = false;
    g.add(m);
    return m;
  });
  const cv = document.createElement("canvas");
  cv.width = cv.height = 128;
  const c = cv.getContext("2d")!;
  c.font = "bold 100px 'Baloo 2', sans-serif";
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.lineWidth = 10;
  c.strokeStyle = "#ffffff";
  c.strokeText("?", 64, 70);
  c.fillStyle = "#8f86d8";
  c.fillText("?", 64, 70);
  const signo = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthTest: false }));
  signo.scale.setScalar(10);
  const alto = isla.altura(B.x, B.z) + 24;
  signo.position.set(B.x, alto, B.z);
  signo.renderOrder = 10;
  g.add(signo);
  return { g, copos, mallas, material, signo, alto, disipando: -1, cubriendo: -1 };
}

/** Abre el mapa 3D dentro de `contenedor`; `panel` muestra el mundo o el bioma elegido con sus niveles. */
export function dibujarMapa(contenedor: HTMLElement, panel: HTMLElement, o: OpcionesMapa): Mapa {
  // la isla se arma por partes (si no estaba lista): mientras tanto, un aviso
  contenedor.innerHTML = `<div class="mapa-cargando">Dibujando el mundo…</div>`;
  panel.innerHTML = `<div><small>Mapa del mundo</small><b>Un momento…</b></div>`;
  let real: Mapa | null = null;
  let cerrado = false;
  prepararIsla().then((isla) => {
    if (!cerrado) real = armarMapa(contenedor, panel, o, isla);
  });
  return {
    cerrar() {
      cerrado = true;
      real?.cerrar();
      contenedor.innerHTML = "";
    },
  };
}

function armarMapa(contenedor: HTMLElement, panel: HTMLElement, o: OpcionesMapa, isla: Isla): Mapa {
  contenedor.innerHTML = "";
  const lienzo = document.createElement("canvas");
  lienzo.className = "mapa-lienzo3d";
  contenedor.append(lienzo);
  const etiquetas = document.createElement("div");
  etiquetas.className = "mapa-etiquetas";
  contenedor.append(etiquetas);

  const renderer = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  const escena = new THREE.Scene();
  escena.fog = new THREE.Fog(0xc4dcff, 480, 1100);
  const camara = new THREE.PerspectiveCamera(36, 1, 0.8, 2400);
  // luz del cielo suave (reflejos) + luz de cielo/suelo + el sol de la tarde con sombras grandes
  const pmrem = new THREE.PMREMGenerator(renderer);
  const ambiente = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  escena.environment = ambiente;
  escena.environmentIntensity = 0.35;
  escena.add(new THREE.HemisphereLight(0xd8ecff, 0xb8a0b0, 0.9));
  const sol = new THREE.DirectionalLight(0xfff0d8, 3.4);
  const desdeSol = new THREE.Vector3(-0.55, 0.72, 0.42).normalize();
  sol.castShadow = true;
  sol.shadow.mapSize.set(4096, 4096);
  // la sombra sigue a la cámara: en la vista del mundo cubre toda la isla, en el zoom solo el reino (más nítida)
  let spanSombra = 0;
  const ponerSombra = (span: number) => {
    if (Math.abs(span - spanSombra) < 1) return;
    spanSombra = span;
    Object.assign(sol.shadow.camera, { left: -span, right: span, top: span, bottom: -span, near: 10, far: span * 2 + 260 });
    sol.shadow.camera.updateProjectionMatrix();
  };
  ponerSombra(270);
  sol.shadow.bias = -0.0004;
  sol.shadow.normalBias = 0.05;
  sol.shadow.radius = 3;
  escena.add(sol, sol.target);

  // cielo con degradado
  escena.add(
    new THREE.Mesh(
      new THREE.SphereGeometry(1500, 32, 16),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: `varying vec3 vD; void main(){ float y = vD.y;
          vec3 c = mix(vec3(0.78,0.86,1.0), mix(vec3(0.72,0.86,1.0), vec3(0.28,0.52,0.96), smoothstep(0.02,0.75,y)), smoothstep(-0.4,0.05,y));
          // resplandor del sol
          vec3 s = normalize(vec3(-0.55, 0.62, 0.45)); c += vec3(1.0,0.85,0.6) * pow(max(dot(vD, s), 0.0), 24.0) * 0.5;
          gl_FragColor = vec4(c,1.0); }`,
      }),
    ),
  );

  // la isla (el suelo, el agua y la roca de abajo)
  const suelo = isla.suelo;
  escena.add(suelo, ...isla.agua);
  const animar: ((t: number) => void)[] = [(t) => isla.animar(t)];
  // lo de encima de cada bioma (escondido mientras el bioma está bajo la niebla)
  const decorados = REINOS.map(() => new THREE.Group());
  const fuera = new THREE.Group();
  escena.add(...decorados, fuera);
  decorarIsla(isla, decorados, animar, fuera);
  // Cinnaria, la ciudad de Cinnabot: muy arriba, tapada por nubes (el botón «Cinnaria» sube a verla)
  const cinnaria = crearCinnaria(animar);
  cinnaria.revelar(0);
  escena.add(cinnaria.grupo);
  // la guarida del Barón Granizo, más allá de la orilla norte
  const guarida = crearGuarida(animar);
  escena.add(guarida.grupo);
  const vuelo = o.vuelo;

  // mar de nubes alrededor y debajo: cúmulos (cuatro formas) que giran despacito
  const nMar = 360;
  const matMar = matNube({ sombra: 0xb0b8e4 });
  const mares = [0, 1, 2, 3].map((f) => new THREE.InstancedMesh(geoCumulo(f, "plana", "bajo", 0.4), matMar, Math.ceil(nMar / 4)));
  const datosMar: { a: number; r: number; y: number; s: number; v: number; giro: number }[] = [];
  for (let k = 0; k < nMar; k++) {
    const lejos = Math.random();
    const s = 18 + Math.random() * 18 + lejos * 28;
    datosMar.push({ a: Math.random() * Math.PI * 2, r: 250 + lejos * 380, y: -50 - Math.random() * 22 - lejos * 22 - s * 0.25, s, v: 0.002 + Math.random() * 0.006, giro: Math.random() * Math.PI * 2 });
  }
  for (const im of mares) {
    im.frustumCulled = false;
    escena.add(im);
  }
  const qMar = new THREE.Quaternion(),
    arribaMar = new THREE.Vector3(0, 1, 0);
  // un piso de nubes muy abajo (se pierde en la neblina)
  const piso = new THREE.Mesh(new THREE.CircleGeometry(2000, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xe6eeff, fog: true }));
  piso.position.y = -90;
  escena.add(piso);

  // los niveles y el camino que los une
  const abiertos = Math.min(REINOS.length, Math.floor((o.avance - 1) / 3) + 1);
  const yaVistos = o.vuelo ? REINOS.length : Math.min(o.vistos, abiertos);
  const nodos: THREE.Group[] = [];
  const puntos = isla.niveles;
  puntos.forEach((p, k) => {
    const n = k + 1;
    const jefe = k % 3 === 2;
    const hecho = n < o.avance,
      abierto = n <= o.avance;
    const g = new THREE.Group();
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(jefe ? 0.75 : 0.55, jefe ? 0.85 : 0.65, 0.35, 24),
      mat(hecho ? 0xffd04a : abierto ? 0xff6fb0 : 0xe2e4f2, { rugosidad: 0.3, emisivo: hecho ? 0xffb020 : abierto ? 0xff4f98 : 0, brillo: 0.35 }),
    );
    base.position.y = 0.18;
    base.castShadow = true;
    const borde = new THREE.Mesh(new THREE.TorusGeometry(jefe ? 0.8 : 0.6, 0.06, 6, 32), mat(0xffffff));
    borde.rotation.x = Math.PI / 2;
    borde.position.y = 0.36;
    g.add(base, borde);
    if (jefe) {
      const oro = mat(0xffd25a, { emisivo: 0xffb020, brillo: 0.6, rugosidad: 0.3 });
      oro.side = THREE.DoubleSide;
      const corona = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.33, 0.32, 8, 1, true), oro);
      corona.position.y = 0.75;
      g.add(corona);
      for (let q = 0; q < 5; q++) {
        const punta = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.24, 6), oro);
        const a = (q / 5) * Math.PI * 2;
        punta.position.set(Math.cos(a) * 0.36, 1.03, Math.sin(a) * 0.36);
        g.add(punta);
      }
    } else if (hecho) {
      const est = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), mat(0xffe066, { emisivo: 0xffc020, brillo: 0.7 }));
      est.position.y = 0.75;
      g.add(est);
    }
    // el número del nivel en un globito (se ve al hacer zoom al bioma)
    const cv = document.createElement("canvas");
    cv.width = cv.height = 96;
    const cx2 = cv.getContext("2d")!;
    cx2.fillStyle = hecho ? "#ffb020" : abierto ? "#ff5fa8" : "#b8bed8";
    cx2.beginPath();
    cx2.arc(48, 44, 38, 0, Math.PI * 2);
    cx2.fill();
    cx2.lineWidth = 6;
    cx2.strokeStyle = "#fff";
    cx2.stroke();
    cx2.fillStyle = "#fff";
    cx2.font = "bold 46px 'Baloo 2', sans-serif";
    cx2.textAlign = "center";
    cx2.textBaseline = "middle";
    cx2.fillText(jefe ? "♛" : `${(k % 3) + 1}`, 48, 47);
    const globo = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), transparent: true }));
    globo.scale.setScalar(0.9);
    globo.position.y = jefe ? 1.75 : 1.45;
    globo.visible = false;
    g.add(globo);
    g.userData.globo = globo;
    g.position.copy(p);
    g.scale.setScalar(1.7);
    g.userData.nivel = n;
    escena.add(g);
    nodos.push(g);
  });
  // niebla espesa sobre los biomas sin descubrir
  const nieblas = REINOS.map((_, i) => {
    const n = niebla(isla, i);
    isla.ponerNiebla(i, i < yaVistos ? 0 : 1);
    if (i < yaVistos) n.g.visible = false;
    else decorados[i].visible = false;
    escena.add(n.g);
    return n;
  });

  // nombres de los biomas
  const nombres = REINOS.map((r, i) => {
    const et = document.createElement("div");
    et.className = "mapa-etiqueta";
    et.textContent = i < yaVistos ? r.nombre : "???";
    etiquetas.append(et);
    return et;
  });

  // Cinnabot en el nivel elegido
  const bot = crearBot(0xffffff, 2);
  bot.visor.map = caritaFeliz();
  escena.add(bot.grupo);

  // cámara
  const vistaMundo = { pos: new THREE.Vector3(-26, 360, 300), mira: new THREE.Vector3(-26, -12, -14) };
  const camPos = vistaMundo.pos.clone(),
    camMira = vistaMundo.mira.clone();
  const meta = { pos: vistaMundo.pos.clone(), mira: vistaMundo.mira.clone() };
  const esfera = new THREE.Spherical(),
    desplazo = new THREE.Vector3(),
    miraFinal = vistaMundo.mira.clone();
  let biomaAbierto = -1;
  let elegido = Math.min(o.actual, o.avance);
  // cámara libre: lo que la persona mueve encima de la vista que toca (arrastrar, acercar, girar).
  // `ajuste` es lo pedido y `suave` lo sigue sin saltos; se vuelve a cero al cambiar de vista.
  const ajuste = { pan: new THREE.Vector3(), zoom: 1, giro: 0, inclina: 0 };
  const suave = { pan: new THREE.Vector3(), zoom: 1, giro: 0, inclina: 0 };
  // lo que tenía la vista base en el último cuadro (para los límites)
  const base = { radio: 400, phi: 0.9 };
  let tocado = false;
  function reiniciarVista() {
    ajuste.pan.set(0, 0, 0);
    ajuste.zoom = 1;
    ajuste.giro = 0;
    ajuste.inclina = 0;
    tocado = false;
  }
  const t0 = performance.now();

  // Cinnaria: al pasar el cursor por el botón la cámara sube y las nubes se abren; con un clic se queda
  let enCinnaria = false,
    fijada = false,
    revela = 0;
  // el viaje a Cinnaria va por tiempo (sube con un arranque y una llegada suaves); las nubes se abren en la segunda mitad
  const viaje = { u: 0, desde: new THREE.Vector3(), desdeMira: new THREE.Vector3() };
  const btnCinnaria = document.createElement("button");
  btnCinnaria.className = "boton chico mapa-cinnaria";
  btnCinnaria.innerHTML = "☁️ Cinnaria";
  if (!o.vuelo) contenedor.append(btnCinnaria);
  function irCinnaria(si: boolean) {
    if (si === enCinnaria) return;
    enCinnaria = si;
    reiniciarVista();
    btnCinnaria.classList.toggle("activo", si);
    if (si) {
      viaje.u = 0;
      viaje.desde.copy(camPos);
      viaje.desdeMira.copy(camMira);
    }
    if (si) {
      panel.innerHTML = "";
      const info = document.createElement("div");
      info.innerHTML = `<small>Entre las nubes</small><b>Cinnaria</b><span>La ciudad de Cinnabot</span>`;
      const volver = document.createElement("button");
      volver.className = "boton suave chico";
      volver.textContent = "🌍 Volver al mapa";
      volver.onclick = () => {
        fijada = false;
        irCinnaria(false);
      };
      if (o.alEntrarCinnaria) {
        const entrar = document.createElement("button");
        entrar.className = "boton chico";
        entrar.textContent = "🏠 Entrar a Cinnaria";
        entrar.onclick = () => o.alEntrarCinnaria?.();
        panel.append(info, entrar, volver);
      } else panel.append(info, volver);
    } else if (biomaAbierto >= 0) elegir(elegido, false);
    else verMundo();
  }
  btnCinnaria.onpointerenter = (e) => {
    if (e.pointerType === "mouse") irCinnaria(true);
  };
  btnCinnaria.onpointerleave = (e) => {
    if (e.pointerType === "mouse" && !fijada) irCinnaria(false);
  };
  btnCinnaria.onclick = () => {
    fijada = !fijada || !enCinnaria;
    irCinnaria(fijada);
  };

  function ponerBot(n: number) {
    bot.grupo.userData.meta = puntos[n - 1].clone().add(new THREE.Vector3(0, 0.7, 0));
  }
  function verMundo() {
    reiniciarVista();
    biomaAbierto = -1;
    meta.pos.copy(vistaMundo.pos);
    meta.mira.copy(vistaMundo.mira);
    panel.innerHTML = `<div><small>Vista del mundo</small><b>Elige un reino</b><span>${abiertos} de ${REINOS.length} reinos descubiertos</span></div>`;
  }
  function verBioma(i: number) {
    reiniciarVista();
    biomaAbierto = i;
    // se encuadran los tres niveles del reino
    const c = new THREE.Vector3();
    for (let k = 0; k < 3; k++) c.add(puntos[i * 3 + k]);
    c.divideScalar(3);
    let lejos = 0;
    for (let k = 0; k < 3; k++) lejos = Math.max(lejos, Math.hypot(puntos[i * 3 + k].x - c.x, puntos[i * 3 + k].z - c.z));
    const d = 14 + lejos * 0.72;
    meta.pos.set(c.x + 1, c.y + d, c.z + d * 1.05);
    meta.mira.set(c.x, c.y + 0.5, c.z + 1);
    elegir(Math.floor((elegido - 1) / 3) === i ? elegido : Math.min(o.avance, i * 3 + 1), false);
  }
  function elegir(n: number, mover = true) {
    if (n > o.avance) return;
    elegido = n;
    ponerBot(n);
    const i = Math.floor((n - 1) / 3);
    if (mover && biomaAbierto !== i) return verBioma(i);
    const r = REINOS[i];
    panel.innerHTML = "";
    const info = document.createElement("div");
    info.innerHTML = `<small>Elige un nivel</small><b>${r.nombre.replace(/^Reino (del |de (las |los |la |el )?)?/, "")}</b>`;
    const lista = document.createElement("div");
    lista.className = "mapa-niveles";
    r.niveles.forEach((nv, k) => {
      const num = i * 3 + k + 1;
      const b = document.createElement("button");
      b.className = `boton chico ${num === n ? "" : "suave"}`;
      b.disabled = num > o.avance;
      b.innerHTML = `${num < o.avance ? "★ " : k === 2 ? "♛ " : ""}${nv.nombre}<small>${k === 2 ? `Jefe: ${nv.arena?.jefe}` : `Nivel ${k + 1}`}</small>`;
      b.onclick = () => elegir(num);
      lista.append(b);
    });
    const jugar = document.createElement("button");
    jugar.className = "boton";
    jugar.textContent = n < o.avance ? "Jugar otra vez" : "¡Jugar!";
    jugar.onclick = () => o.alJugar(n);
    const volver = document.createElement("button");
    volver.className = "boton suave chico";
    volver.textContent = "🌍 Ver el mundo";
    volver.onclick = verMundo;
    panel.append(info, lista, jugar, volver);
  }

  // clic: un nivel (pedestal) o un bioma (donde se toque el suelo)
  const ray = new THREE.Raycaster();
  const puntero = new THREE.Vector2();
  const aPuntero = (x: number, y: number) => {
    const r = lienzo.getBoundingClientRect();
    return puntero.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
  };
  function tocar(x: number, y: number) {
    if (enCinnaria) return;
    ray.setFromCamera(aPuntero(x, y), camara);
    const nodo = ray.intersectObjects(nodos, true)[0];
    if (nodo) {
      let ob: THREE.Object3D | null = nodo.object;
      while (ob && !ob.userData.nivel) ob = ob.parent;
      const n = ob?.userData.nivel as number;
      if (n && n <= o.avance) return elegir(n);
    }
    const toque = ray.intersectObject(suelo)[0];
    if (!toque) return;
    const i = isla.bioma(toque.point.x, toque.point.z);
    if (i < abiertos) verBioma(i);
  }

  /* ---- mover la cámara: arrastrar (clic izquierdo o un dedo), rueda o pellizco (acercar), clic
   * derecho o dos dedos (girar); doble clic vuelve a la vista de siempre ---- */
  const ayuda = document.createElement("div");
  ayuda.className = "mapa-ayuda";
  ayuda.textContent = matchMedia("(pointer: coarse)").matches
    ? "☝️ Arrastra para moverte · pellizca para acercar y girar"
    : "🖱️ Arrastra para moverte · rueda para acercar · clic derecho para girar · doble clic para volver";
  if (!o.vuelo) contenedor.append(ayuda);
  const quitarAyuda = () => ayuda.classList.add("oculta");
  setTimeout(quitarAyuda, 9000);
  const LIMITE_PAN = () => (enCinnaria ? 260 : 340);
  const RADIOS = () => (enCinnaria ? [45, 650] : [16, 760]);
  const PHI: [number, number] = [0.08, 1.45];
  const derecha = new THREE.Vector3(),
    adelante = new THREE.Vector3();
  function arrastrar(dx: number, dy: number) {
    // lo que se toca sigue al dedo: la cámara se mueve al revés, sobre el plano del suelo
    const porPixel = (base.radio * suave.zoom * 2 * Math.tan(THREE.MathUtils.degToRad(camara.fov / 2))) / Math.max(1, lienzo.clientHeight);
    derecha.setFromMatrixColumn(camara.matrixWorld, 0).setY(0).normalize();
    adelante.set(derecha.z, 0, -derecha.x);
    const inclinado = 1 / Math.max(0.35, Math.cos(THREE.MathUtils.clamp(base.phi + suave.inclina, PHI[0], PHI[1])));
    ajuste.pan.addScaledVector(derecha, -dx * porPixel).addScaledVector(adelante, dy * porPixel * inclinado);
    ajuste.pan.clampLength(0, LIMITE_PAN());
  }
  function girar(dGiro: number, dInclina: number) {
    ajuste.giro += dGiro;
    ajuste.inclina = THREE.MathUtils.clamp(ajuste.inclina + dInclina, PHI[0] - base.phi, PHI[1] - base.phi);
  }
  const plano = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const bajoCursor = new THREE.Vector3();
  function acercar(factor: number, x?: number, y?: number) {
    const [rMin, rMax] = RADIOS();
    const antes = ajuste.zoom;
    ajuste.zoom = THREE.MathUtils.clamp(ajuste.zoom * factor, rMin / base.radio, rMax / base.radio);
    // se acerca hacia donde apunta el cursor (no solo al centro)
    if (x !== undefined && y !== undefined) {
      ray.setFromCamera(aPuntero(x, y), camara);
      plano.constant = -miraFinal.y;
      if (ray.ray.intersectPlane(plano, bajoCursor)) {
        const k = 1 - ajuste.zoom / antes;
        ajuste.pan.x += (bajoCursor.x - miraFinal.x) * k;
        ajuste.pan.z += (bajoCursor.z - miraFinal.z) * k;
        ajuste.pan.clampLength(0, LIMITE_PAN());
      }
    }
  }
  const dedos = new Map<number, { x: number; y: number }>();
  let boton = -1,
    movido = 0,
    inicio = { x: 0, y: 0 },
    pellizco = { d: 0, a: 0, x: 0, y: 0 };
  const entreDedos = () => {
    const [p1, p2] = [...dedos.values()];
    return { d: Math.hypot(p2.x - p1.x, p2.y - p1.y), a: Math.atan2(p2.y - p1.y, p2.x - p1.x), x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };
  };
  lienzo.addEventListener("contextmenu", (e) => e.preventDefault());
  lienzo.addEventListener("pointerdown", (e) => {
    lienzo.setPointerCapture(e.pointerId);
    dedos.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (dedos.size === 1) {
      boton = e.button;
      movido = 0;
      inicio = { x: e.clientX, y: e.clientY };
    } else if (dedos.size === 2) {
      pellizco = entreDedos();
      movido = 99; // con dos dedos ya no es un toque
    }
  });
  lienzo.addEventListener("pointermove", (e) => {
    const antes = dedos.get(e.pointerId);
    if (!antes) return;
    const dx = e.clientX - antes.x,
      dy = e.clientY - antes.y;
    dedos.set(e.pointerId, { x: e.clientX, y: e.clientY });
    movido = Math.max(movido, Math.hypot(e.clientX - inicio.x, e.clientY - inicio.y));
    if (movido < 5) return;
    tocado = true;
    quitarAyuda();
    lienzo.classList.add("moviendo");
    if (dedos.size >= 2) {
      const p = entreDedos();
      if (pellizco.d > 0 && p.d > 0) acercar(pellizco.d / p.d);
      girar(-(p.a - pellizco.a), 0);
      arrastrar(p.x - pellizco.x, p.y - pellizco.y);
      pellizco = p;
    } else if (boton === 2) girar(-dx * 0.006, -dy * 0.004);
    else if (boton === 0 || e.pointerType !== "mouse") arrastrar(dx, dy);
  });
  const soltar = (e: PointerEvent) => {
    if (!dedos.has(e.pointerId)) return;
    dedos.delete(e.pointerId);
    if (dedos.size === 1) {
      // queda un dedo: sigue arrastrando desde donde está
      const [p] = [...dedos.values()];
      inicio = { x: p.x, y: p.y };
    }
    if (dedos.size === 0) {
      lienzo.classList.remove("moviendo");
      if (e.type === "pointerup" && movido < 5 && boton === 0) tocar(e.clientX, e.clientY);
      boton = -1;
    }
  };
  lienzo.addEventListener("pointerup", soltar);
  lienzo.addEventListener("pointercancel", soltar);
  lienzo.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      tocado = true;
      quitarAyuda();
      const paso = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY;
      acercar(Math.exp(THREE.MathUtils.clamp(paso, -200, 200) * 0.0015), e.clientX, e.clientY);
    },
    { passive: false },
  );
  lienzo.addEventListener("dblclick", () => reiniciarVista());
  contenedor.onkeydown = (e) => {
    if (e.key === "ArrowRight" || e.key === "ArrowUp") elegir(Math.min(o.avance, elegido + 1));
    else if (e.key === "ArrowLeft" || e.key === "ArrowDown") elegir(Math.max(1, elegido - 1));
    else if (e.key === "Enter") {
      if (biomaAbierto >= 0) o.alJugar(elegido);
      else verBioma(Math.floor((elegido - 1) / 3));
    } else if (e.key === "Escape" && enCinnaria) {
      fijada = false;
      irCinnaria(false);
    } else if (e.key === "Escape" && biomaAbierto >= 0) verMundo();
  };

  // biomas recién descubiertos: se ve el mundo, la niebla se disipa y la cámara va a mostrarlo
  const nuevos: number[] = [];
  for (let i = yaVistos; i < abiertos; i++) nuevos.push(i);
  ponerBot(elegido);
  if (vuelo) {
    // nada: la cámara la maneja el vuelo
  } else if (nuevos.length) {
    verMundo();
    nuevos.forEach((i, k) =>
      setTimeout(
        () => {
          nieblas[i].disipando = 0;
          decorados[i].visible = true;
          nombres[i].textContent = REINOS[i].nombre;
          nombres[i].classList.add("nuevo");
        },
        1000 + k * 1800,
      ),
    );
    setTimeout(
      () => {
        o.alVer(abiertos);
        verBioma(nuevos[nuevos.length - 1]);
      },
      1000 + nuevos.length * 1800 + 1800,
    );
  } else {
    o.alVer(abiertos);
    verBioma(Math.floor((elegido - 1) / 3));
  }

  /* ---- el vuelo del final de la cinemática ----
   * 0–3,6 s: la guarida del Barón de cerca. Después (con un corte a negro) la cámara está en el suelo, en
   * el último nivel del camino, y lo recorre al revés, nivel por nivel, bajita como la cámara del juego y mirando hacia atrás
   * (hacia la guarida): pasa por todos los reinos y cada uno, cuando ya lo dejó atrás, se cubre de nubes.
   * Al final queda detrás de Cinnabot, en el Reino de las Nubes (el único despejado), mirando hacia el norte. */
  const DUR_VUELO = 30;
  const L = GUARIDA;
  const nodo1 = puntos[0];
  const T_GUARIDA = 3.6,
    T_BAJA = 3.6,
    T_LLEGA = 27;
  // el camino de los niveles al revés (del último al primero), y un poco más allá de Cinnabot, al sur
  const ruta = [...puntos].reverse().map((p) => new THREE.Vector3(p.x, 0, p.z));
  const FIN = new THREE.Vector3(nodo1.x + 2.5, 0, nodo1.z + 12);
  ruta.push(FIN.clone());
  const curva = new THREE.CatmullRomCurve3(ruta, false, "centripetal");
  const largo = curva.getLength();
  // dónde queda (en metros del camino) el primer nivel de cada reino: pasado eso (y un poco), el reino quedó atrás
  const muestras = curva.getSpacedPoints(1200);
  const metroDe = (q: THREE.Vector3) => {
    let mejor = 0,
      d = Infinity;
    muestras.forEach((m, i) => {
      const e = Math.hypot(m.x - q.x, m.z - q.z);
      if (e < d) (d = e), (mejor = i);
    });
    return (mejor / 1200) * largo;
  };
  const dejaAtras = BIOMAS.map((_, i) => metroDe(puntos[i * 3]) + 28);
  const pisoV = (x: number, z: number) => Math.max(0.5, isla.altura(x, z));
  /** El suelo más alto alrededor (para no meterse en cerros ni en el volcán). */
  const sueloAlto = (x: number, z: number) => {
    let h = pisoV(x, z);
    for (let k = 0; k < 8; k++) h = Math.max(h, pisoV(x + Math.cos(k * 0.785) * 9, z + Math.sin(k * 0.785) * 9));
    return h;
  };
  /** Un punto del camino a `metros` del comienzo; antes del comienzo, sigue derecho hacia la guarida. */
  const inicioRuta = curva.getPointAt(0);
  const haciaGuarida = new THREE.Vector3(L.x - inicioRuta.x, 0, L.z - inicioRuta.z).normalize();
  const enRuta = (metros: number, out: THREE.Vector3) => {
    if (metros <= 0) return out.copy(inicioRuta).addScaledVector(haciaGuarida, -metros);
    return out.copy(curva.getPointAt(Math.min(1, metros / largo)));
  };
  const SUBS_VUELO: [number, number, string][] = [
    [0.6, 3.5, "Lejos, más allá de las nubes, el Barón Granizo espera en su guarida…"],
    [7.5, 14.5, "Su Tormenta Gris va cubriendo, uno por uno, todos los reinos del Reino Nublar."],
    [16, 23.5, "Para llegar hasta él, Cinnabot tendrá que despejarlos de nuevo…"],
    [26, 29.8, "…¡y su aventura empieza aquí!"],
  ];
  let subVuelo = "";
  let terminado = false;
  const miraVuelo = new THREE.Vector3();
  const posVuelo = new THREE.Vector3();
  let altoCam = -1;
  const pr = new THREE.Vector3(),
    pm = new THREE.Vector3();
  /** La cámara del recorrido (a `metros` del comienzo del camino), bajita y mirando hacia atrás. */
  function enElCamino(metros: number, dt: number, pos: THREE.Vector3, mira: THREE.Vector3) {
    enRuta(metros, pr);
    const llegada = THREE.MathUtils.smoothstep(metros / largo, 0.9, 1);
    // altura: unos 10 sobre el suelo (suave, para que no salte con cada lomita); al llegar baja a la de Cinnabot
    const objetivo = sueloAlto(pr.x, pr.z) + THREE.MathUtils.lerp(10, 5.4, llegada);
    altoCam = altoCam < 0 ? objetivo : altoCam + (objetivo - altoCam) * (1 - Math.exp(-dt * 2.2));
    pos.set(pr.x, Math.max(altoCam, pisoV(pr.x, pr.z) + 3.5), pr.z);
    // mira hacia atrás por el camino (y la guarida al fondo); al llegar, por encima de Cinnabot hacia el norte
    enRuta(metros - 42, pm);
    mira.set(pm.x, pisoV(pm.x, pm.z) + 3, pm.z);
    mira.lerp(nodo1.clone().add(new THREE.Vector3(0, 2.2, -40)), llegada);
  }
  function volar(t: number, dt: number) {
    const tv = Math.min(t, DUR_VUELO);
    // el avance por el camino (casi parejo, con arranque y llegada suaves)
    const f = THREE.MathUtils.clamp((tv - T_BAJA) / (T_LLEGA - T_BAJA), 0, 1);
    const u = 0.75 * f + 0.25 * f * f * (3 - 2 * f);
    const metros = u * largo;
    if (tv < T_GUARIDA) {
      // la guarida de cerca, girando despacio
      const g = tv / T_GUARIDA;
      camara.position.set(L.x + 70 * Math.cos(0.75 + g * 0.3), L.y + 85 - g * 12, L.z + 70 * Math.sin(0.75 + g * 0.3));
      camara.lookAt(L.x, L.y + 50, L.z);
      altoCam = -1;
    } else {
      enElCamino(metros, dt, posVuelo, miraVuelo);
      camara.position.copy(posVuelo);
      // se mece un poquito, como cámara en mano
      camara.position.y += Math.sin(t * 1.3) * 0.25;
      camara.lookAt(miraVuelo);
    }
    const final = THREE.MathUtils.smoothstep(tv, T_LLEGA - 2, T_LLEGA);
    ponerSombra(80);
    sol.target.position.copy(final > 0.5 ? nodo1 : camara.position.clone().setY(0));
    sol.position.copy(sol.target.position).addScaledVector(desdeSol, spanSombra + 120);
    // los reinos que ya dejó atrás se cubren de nubes (menos el de las Nubes, donde empieza Cinnabot)
    BIOMAS.forEach((_, i) => {
      const n = nieblas[i];
      if (i === 0 || n.g.visible || tv < T_BAJA || metros < dejaAtras[i]) return;
      n.g.visible = true;
      n.cubriendo = 0;
      nombres[i].style.display = "none";
    });
    // Cinnabot salta en su lugar, mirando hacia el norte (hacia la guarida)
    bot.grupo.position.copy(nodo1).add(new THREE.Vector3(0, 0.7 + Math.abs(Math.sin(t * 4)) * 0.3, 0));
    bot.grupo.rotation.y = Math.PI + Math.sin(t * 1.5) * 0.3;
    // subtítulos y fundidos (entra de negro y termina en negro)
    const sub = SUBS_VUELO.find(([a, b]) => tv >= a && tv < b)?.[2] ?? "";
    if (sub !== subVuelo) {
      subVuelo = sub;
      vuelo!.subtitulo(sub || null);
    }
    // entra de negro, corta a negro entre la guarida y el camino, y termina en negro
    const corte = tv < T_GUARIDA ? THREE.MathUtils.smoothstep(tv, T_GUARIDA - 0.45, T_GUARIDA) : 1 - THREE.MathUtils.smoothstep(tv, T_GUARIDA + 0.1, T_GUARIDA + 0.7);
    vuelo!.fundido(Math.max(t < 0.9 ? 1 - t / 0.9 : 0, corte, THREE.MathUtils.smoothstep(t, DUR_VUELO - 0.5, DUR_VUELO + 0.2)));
    if (t >= DUR_VUELO + 0.25 && !terminado) {
      terminado = true;
      setTimeout(() => vuelo!.alTerminar(), 0);
    }
  }

  // cuadro a cuadro
  let vivo = true;
  let antes = performance.now();
  const q = new THREE.Quaternion();
  const m4 = new THREE.Matrix4();
  const v = new THREE.Vector3();
  const sv = new THREE.Vector3();
  function cuadro() {
    if (!vivo) return;
    requestAnimationFrame(cuadro);
    const ahora = performance.now();
    const dt = Math.min(0.05, (ahora - antes) / 1000);
    antes = ahora;
    const t = (ahora - t0) / 1000;
    const w = contenedor.clientWidth,
      h = contenedor.clientHeight;
    const pr = renderer.getPixelRatio();
    if (lienzo.width !== Math.floor(w * pr) || lienzo.height !== Math.floor(h * pr)) {
      renderer.setSize(w, h, false);
      camara.aspect = w / Math.max(1, h);
      camara.updateProjectionMatrix();
    }
    // mar de nubes que gira despacito alrededor de la isla
    datosMar.forEach((d, k) => {
      const a = d.a + t * d.v;
      v.set(Math.cos(a) * d.r, d.y + Math.sin(t * 0.4 + k) * 0.35, Math.sin(a) * d.r * 0.85);
      sv.setScalar(d.s);
      qMar.setFromAxisAngle(arribaMar, d.giro - a);
      mares[k % 4].setMatrixAt(k >> 2, m4.compose(v, qMar, sv));
    });
    for (const im of mares) im.instanceMatrix.needsUpdate = true;
    animar.forEach((f) => f(t));
    // la niebla se mueve; la que se disipa se aparta, sube y se desvanece
    for (const [i, n] of nieblas.entries()) {
      if (!n.g.visible) continue;
      let k = n.disipando < 0 ? 0 : Math.min(1, (n.disipando += dt) / 2.8);
      let e = 1 - Math.pow(1 - k, 3);
      if (n.cubriendo >= 0) {
        // al revés: las nubes llegan de afuera y de arriba, crecen y lo tapan todo
        const c = Math.min(1, (n.cubriendo += dt) / 2.6);
        e = Math.pow(1 - c, 2);
        k = 0;
        isla.ponerNiebla(i, 1 - e);
        if (c >= 1) {
          n.cubriendo = -1;
          decorados[i].visible = false;
        }
      }
      // se mecen; al disiparse se abren hacia afuera, suben, se achican y se deshacen
      for (const c of n.copos) {
        v.set(c.base.x + Math.sin(t * 0.3 + c.fase) * 1.2 + c.dir.x * e * 40, c.base.y + Math.sin(t * 0.5 + c.fase) * 0.5 + e * 12, c.base.z + Math.cos(t * 0.25 + c.fase) * 1.2 + c.dir.z * e * 40);
        qMar.setFromAxisAngle(arribaMar, c.giro + Math.sin(t * 0.1 + c.fase) * 0.08);
        const f = c.s * (1 - e * 0.35);
        sv.setScalar(f);
        n.mallas[c.cual].setMatrixAt(c.i, m4.compose(v, qMar, sv));
      }
      for (const m of n.mallas) m.instanceMatrix.needsUpdate = true;
      n.material.uniforms.opacidad.value = 1 - e;
      n.signo.material.opacity = vuelo ? 0 : 1 - Math.min(1, k * 3);
      if (n.disipando >= 0) isla.ponerNiebla(nieblas.indexOf(n), 1 - e);
      n.signo.position.y = n.alto + Math.sin(t * 2) * 0.3;
      if (k >= 1) n.g.visible = false;
    }
    // Cinnabot salta hacia su nivel
    const mb = bot.grupo.userData.meta as THREE.Vector3 | undefined;
    if (mb) {
      const lejos = bot.grupo.position.distanceTo(mb);
      bot.grupo.position.lerp(mb, 1 - Math.exp(-dt * 5));
      bot.grupo.position.y = mb.y + Math.abs(Math.sin(t * 4)) * 0.3 + Math.min(4, lejos * 0.35);
      bot.grupo.rotation.y = Math.sin(t * 1.5) * 0.4;
    }
    if (vuelo) {
      volar(t, dt);
      renderer.render(escena, camara);
      return;
    }
    if (enCinnaria) {
      // sube hasta Cinnaria: mira enseguida hacia la isla (tapada por nubes) y las nubes se abren al llegar
      viaje.u = Math.min(1, viaje.u + dt / 3.6);
      const u = viaje.u;
      const e = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
      camPos.lerpVectors(viaje.desde, cinnaria.vista.pos, e);
      camPos.x += Math.sin(t * 0.15) * 12 * e;
      camMira.lerpVectors(viaje.desdeMira, cinnaria.vista.mira, 1 - Math.pow(1 - Math.min(1, u * 1.8), 3));
      revela = THREE.MathUtils.smoothstep(u, 0.5, 0.95);
    } else {
      // cámara suave (en la vista del mundo se mece un poquito)
      const mp = meta.pos.clone();
      if (biomaAbierto < 0 && !tocado) mp.x += Math.sin(t * 0.12) * 20;
      camPos.lerp(mp, 1 - Math.exp(-dt * 2.2));
      camMira.lerp(meta.mira, 1 - Math.exp(-dt * 2.6));
      revela = Math.max(0, revela - dt * 0.7);
    }
    cinnaria.revelar(revela);
    // lo que movió la persona, encima de la vista base (suave)
    const kS = 1 - Math.exp(-dt * 14);
    suave.pan.lerp(ajuste.pan, kS);
    suave.zoom += (ajuste.zoom - suave.zoom) * kS;
    suave.giro += (ajuste.giro - suave.giro) * kS;
    suave.inclina += (ajuste.inclina - suave.inclina) * kS;
    esfera.setFromVector3(desplazo.subVectors(camPos, camMira));
    base.radio = esfera.radius;
    base.phi = esfera.phi;
    const [rMin, rMax] = RADIOS();
    esfera.theta += suave.giro;
    esfera.phi = THREE.MathUtils.clamp(esfera.phi + suave.inclina, PHI[0], PHI[1]);
    esfera.radius = THREE.MathUtils.clamp(esfera.radius * suave.zoom, Math.min(rMin, base.radio), Math.max(rMax, base.radio));
    miraFinal.copy(camMira).add(suave.pan);
    camara.position.copy(miraFinal).add(desplazo.setFromSpherical(esfera));
    camara.lookAt(miraFinal);
    const lejosCam = esfera.radius;
    ponerSombra(Math.min(270, Math.max(70, lejosCam * 1.25)));
    sol.target.position.copy(miraFinal);
    sol.position.copy(miraFinal).addScaledVector(desdeSol, spanSombra + 120);
    nodos.forEach((g, k) => {
      const globo = g.userData.globo as THREE.Sprite;
      globo.visible = Math.floor(k / 3) === biomaAbierto && !enCinnaria;
      globo.position.y = (k % 3 === 2 ? 1.75 : 1.45) + Math.sin(t * 2 + k) * 0.08;
    });
    // nombres sobre cada bioma (en el zoom, solo el del bioma abierto)
    BIOMAS.forEach((B, i) => {
      v.set(B.x, isla.altura(B.x, B.z) + (i < yaVistos || nieblas[i].disipando >= 0 ? 8 : 27), B.z).project(camara);
      const et = nombres[i];
      et.style.display = v.z < 1 && !enCinnaria && !vuelo && (biomaAbierto < 0 || biomaAbierto === i) ? "" : "none";
      et.style.transform = `translate(-50%, -50%) translate(${((v.x + 1) / 2) * w}px, ${((1 - v.y) / 2) * h}px)`;
    });
    renderer.render(escena, camara);
  }
  cuadro();

  return {
    cerrar() {
      vivo = false;
      // la isla (suelo y agua) se guarda para la próxima vez; lo demás se libera
      const guardar = new Set<THREE.Object3D>([isla.suelo, ...isla.agua]);
      escena.remove(...guardar);
      escena.traverse((ob) => (ob as THREE.Mesh).geometry?.dispose());
      ambiente.dispose();
      pmrem.dispose();
      renderer.dispose();
      contenedor.innerHTML = "";
    },
  };
}

