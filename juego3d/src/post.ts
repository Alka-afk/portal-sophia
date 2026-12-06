/**
 * Postprocesado (el «acabado de consola»):
 *  1. oclusión ambiental (GTAO): sombritas suaves donde las cosas se tocan, para que todo se vea asentado;
 *  2. bloom: brillan las monedas, los cristales, la cara de Cinnabot y los rayos;
 *  3. tilt-shift: desenfoca arriba y abajo de la pantalla, como una maqueta o un juguete fotografiado;
 *  4. rayos de sol: luz que se cuela entre las nubes y las cosas, desde el sol (arriba a la izquierda);
 *  5. color: tono cálido en las luces y frío en las sombras, el sol con su resplandor y destellos de lente,
 *     y una viñeta suave.
 *
 * Tres niveles de calidad: «alta» (todo), «media» (bloom y color) y «baja» (sin postprocesado).
 */
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { GTAOPass } from "three/examples/jsm/postprocessing/GTAOPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { HorizontalTiltShiftShader } from "three/examples/jsm/shaders/HorizontalTiltShiftShader.js";
import { VerticalTiltShiftShader } from "three/examples/jsm/shaders/VerticalTiltShiftShader.js";

export type Calidad = "alta" | "media" | "baja";

const ColorShader = {
  uniforms: {
    tDiffuse: { value: null },
    saturacion: { value: 1.12 },
    contraste: { value: 1.15 },
    vineta: { value: 0.32 },
    tinte: { value: new THREE.Color(0.97, 0.95, 1.04) },
    uT: { value: 0 },
    rayos: { value: 1 },
    aspecto: { value: 16 / 9 },
  },
  vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse; uniform float saturacion; uniform float contraste; uniform float vineta; uniform vec3 tinte;
    uniform float uT; uniform float rayos; uniform float aspecto;
    varying vec2 vUv;
    float ruido(float x){ return fract(sin(x * 91.7) * 4375.85); }
    void main(){
      vec4 c = texture2D(tDiffuse, vUv);
      float l = dot(c.rgb, vec3(0.299, 0.587, 0.114));
      vec3 col = mix(vec3(l), c.rgb, saturacion);
      // curva de contraste suave (en S) alrededor del gris medio: quita el velo lechoso
      col = clamp((col - 0.48) * contraste + 0.48, 0.0, 1.0);
      col = col * col * (3.0 - 2.0 * col) * 0.22 + col * 0.78;
      // separación de tonos: sombras frías (azul lila) y luces cálidas (dorado), como al atardecer temprano
      col = mix(col * vec3(0.9, 0.94, 1.08), col, smoothstep(0.1, 0.6, l));
      col = mix(col, col * vec3(1.04, 1.0, 0.93), smoothstep(0.45, 1.0, l));
      col = mix(col * tinte, col, smoothstep(0.15, 0.7, l));
      // un poco más de contraste local en los medios tonos (que no se vea lavado)
      col = mix(col, col * col * (3.0 - 2.0 * col), 0.18);
      // rayos de sol diagonales que entran desde arriba a la izquierda y respiran despacio
      float diag = vUv.x * 0.8 + vUv.y;
      float bandas = 0.0;
      for (int i = 0; i < 5; i++) {
        float fi = float(i);
        float centro = 0.35 + fi * 0.27 + sin(uT * 0.05 + fi * 1.7) * 0.05;
        float ancho = 0.025 + ruido(fi) * 0.05;
        bandas += smoothstep(ancho, 0.0, abs(diag - centro)) * (0.5 + 0.5 * sin(uT * 0.35 + fi * 2.1));
      }
      col += rayos * bandas * smoothstep(0.0, 0.9, vUv.y) * vec3(1.0, 0.97, 0.88) * 0.06;
      // resplandor del sol arriba a la izquierda (como en las ilustraciones)
      vec2 posSol = vec2(-0.04, 1.06);
      vec2 aSol = (vUv - posSol) * vec2(aspecto, 1.0);
      float dSol = length(aSol);
      float halo = pow(max(0.0, 1.0 - dSol / 1.25), 2.4);
      float nucleo = pow(max(0.0, 1.0 - dSol / 0.32), 3.0);
      col += rayos * (halo * vec3(1.0, 0.9, 0.7) * 0.2 + nucleo * vec3(1.0, 0.97, 0.88) * 0.9);
      // destellos de lente: círculos tenues en la línea del sol al centro
      vec2 haciaC = vec2(0.5) - posSol;
      for (int k = 0; k < 4; k++) {
        float f = 0.55 + float(k) * 0.38;
        vec2 g = (vUv - (posSol + haciaC * f)) * vec2(aspecto, 1.0);
        float r = 0.03 + float(k) * 0.022;
        float aro = smoothstep(r, r * 0.6, length(g));
        col += rayos * aro * 0.05 * vec3(k == 1 ? 0.7 : 1.0, 0.9, k == 2 ? 1.0 : 0.75);
      }
      vec2 d = vUv - 0.5;
      col *= 1.0 - vineta * smoothstep(0.35, 0.85, length(d * vec2(1.1, 1.0)));
      gl_FragColor = vec4(col, c.a);
    }`,
};

/**
 * Rayos de sol en pantalla («luz volumétrica»): cada píxel mira hacia el sol y suma lo brillante que
 * encuentra en el camino (cielo y nubes); las islas y los árboles lo tapan, así que quedan rayos y sombras
 * de luz entre las nubes. Va después del tono final (trabaja con los colores ya listos para la pantalla).
 */
const RayosShader = {
  defines: { MUESTRAS: 48 },
  uniforms: {
    tDiffuse: { value: null },
    sol: { value: new THREE.Vector2(-0.04, 1.06) },
    fuerza: { value: 0.32 },
    aspecto: { value: 16 / 9 },
  },
  vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse; uniform vec2 sol; uniform float fuerza; uniform float aspecto;
    varying vec2 vUv;
    void main(){
      vec4 base = texture2D(tDiffuse, vUv);
      vec2 paso = (vUv - sol) / float(MUESTRAS) * 0.9;
      vec2 uv = vUv;
      float decae = 1.0, luz = 0.0;
      for (int i = 0; i < MUESTRAS; i++) {
        uv -= paso;
        vec3 c = texture2D(tDiffuse, clamp(uv, 0.001, 0.999)).rgb;
        float l = dot(c, vec3(0.299, 0.587, 0.114));
        // solo lo muy claro (cielo y nubes) deja pasar luz; lo demás la tapa
        luz += smoothstep(0.8, 0.98, l) * decae;
        decae *= 0.962;
      }
      luz /= float(MUESTRAS);
      float cerca = 1.0 - smoothstep(0.0, 1.5, length((vUv - sol) * vec2(aspecto, 1.0)));
      base.rgb += vec3(1.0, 0.88, 0.66) * luz * fuerza * (0.35 + 1.4 * cerca);
      gl_FragColor = base;
    }`,
};

export class Post {
  readonly composer: EffectComposer | null = null;
  private gtao?: GTAOPass;
  private bloom?: UnrealBloomPass;
  private hTilt?: ShaderPass;
  private vTilt?: ShaderPass;
  private color?: ShaderPass;
  private rayosPass?: ShaderPass;

  constructor(
    private renderer: THREE.WebGLRenderer,
    private escena: THREE.Scene,
    private camara: THREE.PerspectiveCamera,
    readonly calidad: Calidad,
  ) {
    if (calidad === "baja") return;
    const w = renderer.domElement.clientWidth || window.innerWidth,
      h = renderer.domElement.clientHeight || window.innerHeight;
    const objetivo = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: calidad === "alta" ? 4 : 0 });
    const c = new EffectComposer(renderer, objetivo);
    c.addPass(new RenderPass(escena, camara));
    if (calidad === "alta") {
      this.gtao = new GTAOPass(escena, camara, w, h);
      this.gtao.output = GTAOPass.OUTPUT.Default;
      this.gtao.blendIntensity = 0.85;
      this.gtao.updateGtaoMaterial({ radius: 0.9, distanceExponent: 1.5, thickness: 1.2, scale: 1.1, samples: 12 });
      this.gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 });
      // lo transparente (sombritas, halos, marcas, anillos) no debe hacer sombra de oclusión
      const g = this.gtao as unknown as { _overrideVisibility: () => void; _visibilityCache: THREE.Object3D[] };
      const original = g._overrideVisibility.bind(g);
      g._overrideVisibility = () => {
        original();
        escena.traverse((o) => {
          const m = (o as THREE.Mesh).material as THREE.Material | undefined;
          if (o.visible && ((o as THREE.Sprite).isSprite || o.userData.sinAO || (m && !Array.isArray(m) && m.transparent))) {
            o.visible = false;
            g._visibilityCache.push(o);
          }
        });
      };
      c.addPass(this.gtao);
    }
    // umbral alto: solo brilla lo que de verdad emite luz (monedas, cristales, ojos, ventanas, rayos), no las nubes
    this.bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0.55, 0.5, 1.45);
    c.addPass(this.bloom);
    c.addPass(new OutputPass());
    this.rayosPass = new ShaderPass(RayosShader);
    if (calidad === "media") this.rayosPass.material.defines.MUESTRAS = 28;
    c.addPass(this.rayosPass);
    if (calidad === "alta") {
      this.hTilt = new ShaderPass(HorizontalTiltShiftShader);
      this.vTilt = new ShaderPass(VerticalTiltShiftShader);
      this.hTilt.uniforms.r.value = 0.5;
      this.vTilt.uniforms.r.value = 0.5;
      c.addPass(this.hTilt);
      c.addPass(this.vTilt);
    }
    this.color = new ShaderPass(ColorShader);
    c.addPass(this.color);
    (this as { composer: EffectComposer }).composer = c;
    this.redimensionar(w, h);
  }

  redimensionar(w: number, h: number) {
    if (!this.composer) return;
    this.composer.setPixelRatio(this.renderer.getPixelRatio());
    this.composer.setSize(w, h);
    // el desenfoque del tilt-shift se mide en píxeles: así se ve igual en cualquier pantalla
    if (this.hTilt) this.hTilt.uniforms.h.value = 0.9 / w;
    if (this.vTilt) this.vTilt.uniforms.v.value = 0.9 / h;
    if (this.rayosPass) this.rayosPass.uniforms.aspecto.value = w / h;
    if (this.color) this.color.uniforms.aspecto.value = w / h;
  }

  /** En el título no hay tilt-shift (la vista es de lejos, no de maqueta). */
  modoTitulo(si: boolean) {
    if (this.hTilt) this.hTilt.enabled = !si;
    if (this.vTilt) this.vTilt.enabled = !si;
  }

  /** Cuánto se ven el sol y sus rayos (0 = nada, en la tormenta de la cinemática). */
  /** Saturación de los colores (1,12 por defecto; Cinnaria la sube). */
  saturacion(s: number) {
    if (this.color) this.color.uniforms.saturacion.value = s;
  }
  rayos(k: number) {
    if (this.color) this.color.uniforms.rayos.value = k;
    if (this.rayosPass) this.rayosPass.uniforms.fuerza.value = 0.32 * k;
  }

  /** Tiempo para animar los rayos de sol. */
  tiempo(t: number) {
    if (this.color) this.color.uniforms.uT.value = t;
  }

  render() {
    if (this.composer) this.composer.render();
    else this.renderer.render(this.escena, this.camara);
  }

  destruir() {
    this.composer?.dispose();
  }
}
