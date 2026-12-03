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
    vineta: { value: 0.32 },
    tinte: { value: new THREE.Color(0.97, 0.95, 1.04) },
    uT: { value: 0 },
    rayos: { value: 1 },
  },
  vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse; uniform float saturacion; uniform float vineta; uniform vec3 tinte;
    uniform float uT; uniform float rayos;
    varying vec2 vUv;
    float ruido(float x){ return fract(sin(x * 91.7) * 4375.85); }
    void main(){
      vec4 c = texture2D(tDiffuse, vUv);
      float l = dot(c.rgb, vec3(0.299, 0.587, 0.114));
      vec3 col = mix(vec3(l), c.rgb, saturacion);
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
      col += rayos * bandas * smoothstep(0.0, 0.9, vUv.y) * vec3(1.0, 0.97, 0.88) * 0.07;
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
    this.bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0.22, 0.5, 0.98);
    c.addPass(this.bloom);
    c.addPass(new OutputPass());
    if (calidad === "alta") {
      this.hTilt = new ShaderPass(HorizontalTiltShiftShader);
      this.vTilt = new ShaderPass(VerticalTiltShiftShader);
      this.hTilt.uniforms.r.value = 0.52;
      this.vTilt.uniforms.r.value = 0.52;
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
    if (this.hTilt) this.hTilt.uniforms.h.value = 1.1 / w;
    if (this.vTilt) this.vTilt.uniforms.v.value = 1.1 / h;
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
