/**
 * Postprocesado (el «acabado de consola»):
 *  1. oclusión ambiental (GTAO): sombritas suaves donde las cosas se tocan, para que todo se vea asentado;
 *  2. bloom: brillan las monedas, los cristales, la cara de Cinnabot y los rayos;
 *  3. tilt-shift: desenfoca arriba y abajo de la pantalla, como una maqueta o un juguete fotografiado;
 *  4. color y viñeta: un poco más de color, sombras levemente lilas y bordes más oscuros.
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
  },
  vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse; uniform float saturacion; uniform float contraste; uniform float vineta; uniform vec3 tinte;
    uniform float uT; uniform float rayos;
    varying vec2 vUv;
    float ruido(float x){ return fract(sin(x * 91.7) * 4375.85); }
    void main(){
      vec4 c = texture2D(tDiffuse, vUv);
      float l = dot(c.rgb, vec3(0.299, 0.587, 0.114));
      vec3 col = mix(vec3(l), c.rgb, saturacion);
      // curva de contraste suave (en S) alrededor del gris medio: quita el velo lechoso
      col = clamp((col - 0.48) * contraste + 0.48, 0.0, 1.0);
      col = col * col * (3.0 - 2.0 * col) * 0.22 + col * 0.78;
      // sombras con un toque lila, luces cálidas
      col = mix(col * tinte, col, smoothstep(0.15, 0.7, l));
      col = mix(col, col * vec3(1.03, 1.0, 0.96), smoothstep(0.6, 1.0, l));
      // rayos de sol diagonales que entran desde arriba a la izquierda y respiran despacio
      float diag = vUv.x * 0.8 + vUv.y;
      float bandas = 0.0;
      for (int i = 0; i < 5; i++) {
        float fi = float(i);
        float centro = 0.35 + fi * 0.27 + sin(uT * 0.05 + fi * 1.7) * 0.05;
        float ancho = 0.025 + ruido(fi) * 0.05;
        bandas += smoothstep(ancho, 0.0, abs(diag - centro)) * (0.5 + 0.5 * sin(uT * 0.35 + fi * 2.1));
      }
      col += rayos * bandas * smoothstep(0.0, 0.9, vUv.y) * vec3(1.0, 0.97, 0.88) * 0.1;
      // resplandor del sol arriba a la izquierda (como en las ilustraciones)
      float sol = pow(max(0.0, 1.0 - length((vUv - vec2(0.02, 1.02)) * vec2(1.0, 1.35)) / 0.75), 2.2);
      col += rayos * sol * vec3(1.0, 0.93, 0.78) * 0.45;
      vec2 d = vUv - 0.5;
      col *= 1.0 - vineta * smoothstep(0.35, 0.85, length(d * vec2(1.1, 1.0)));
      gl_FragColor = vec4(col, c.a);
    }`,
};

export class Post {
  readonly composer: EffectComposer | null = null;
  private gtao?: GTAOPass;
  private bloom?: UnrealBloomPass;
  private hTilt?: ShaderPass;
  private vTilt?: ShaderPass;
  private color?: ShaderPass;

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
    if (this.hTilt) this.hTilt.uniforms.h.value = 0.75 / w;
    if (this.vTilt) this.vTilt.uniforms.v.value = 0.75 / h;
  }

  /** En el título no hay tilt-shift (la vista es de lejos, no de maqueta). */
  modoTitulo(si: boolean) {
    if (this.hTilt) this.hTilt.enabled = !si;
    if (this.vTilt) this.vTilt.enabled = !si;
  }

  /** Cuánto se ven el sol y sus rayos (0 = nada, en la tormenta de la cinemática). */
  rayos(k: number) {
    if (this.color) this.color.uniforms.rayos.value = k;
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
