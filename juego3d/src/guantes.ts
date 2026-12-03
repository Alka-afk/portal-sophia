/**
 * Guantes Resorte (el primer poder, al estilo de Astro Bot): con E el puño sale disparado unido por un
 * resorte, apunta solo al blanco más cercano que haya adelante (enemigos, cajas, jaulas, pelotas o
 * argollas) y vuelve. Si toca una argolla dorada, se agarra y tira de Cinnabot hacia ella.
 */
import * as THREE from "three";

export type EstadoPuno = "guardado" | "ida" | "agarrado" | "vuelta";

const VEL_IDA = 40;
const VEL_VUELTA = 48;
const ESPIRAS = 14;

export class PunoResorte {
  readonly grupo = new THREE.Group();
  estado: EstadoPuno = "guardado";
  readonly pos = new THREE.Vector3();
  id = 0;
  /** Lo que se enganchó (para soltarlo al llegar). */
  agarre: unknown = null;
  private destino = new THREE.Vector3();
  private puno: THREE.Group;
  private espiras: THREE.Mesh[] = [];
  private t = 0;
  private alcance = 0;
  private blancoArgolla = false;

  constructor() {
    this.puno = new THREE.Group();
    const geo = new THREE.SphereGeometry(0.3, 22, 16);
    geo.scale(1, 0.95, 1.15);
    const mat = new THREE.MeshPhysicalMaterial({ color: 0xff6fa8, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.12 });
    const mano = new THREE.Mesh(geo, mat);
    mano.castShadow = true;
    const pulgar = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 8), mat);
    pulgar.position.set(0.24, 0.06, 0.1);
    const puno = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.2, 18), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 }));
    puno.rotation.x = Math.PI / 2;
    puno.position.z = -0.32;
    this.puno.add(mano, pulgar, puno);
    const geoEspira = new THREE.TorusGeometry(0.1, 0.025, 6, 14);
    const matEspira = new THREE.MeshStandardMaterial({ color: 0xffd54a, metalness: 0.8, roughness: 0.3 });
    for (let i = 0; i < ESPIRAS; i++) {
      const e = new THREE.Mesh(geoEspira, matEspira);
      this.espiras.push(e);
      this.grupo.add(e);
    }
    this.grupo.add(this.puno);
    this.grupo.visible = false;
  }

  get libre() {
    return this.estado === "guardado";
  }

  /** Dispara el puño desde la mano hacia `destino`. */
  lanzar(mano: THREE.Vector3, destino: THREE.Vector3, id: number, argolla: boolean, agarre: unknown = null) {
    this.estado = "ida";
    this.pos.copy(mano);
    this.destino.copy(destino);
    this.alcance = mano.distanceTo(destino);
    this.id = id;
    this.t = 0;
    this.blancoArgolla = argolla;
    this.agarre = agarre;
    this.grupo.visible = true;
  }

  /** Vuelve antes de tiempo (por ejemplo, al chocar con algo). */
  volver() {
    if (this.estado === "ida" || this.estado === "agarrado") this.estado = "vuelta";
  }

  /**
   * Avanza. Devuelve «llego» el cuadro en que el puño alcanza una argolla, «listo» cuando vuelve a la mano.
   */
  actualizar(dt: number, mano: THREE.Vector3): "llego" | "listo" | null {
    if (this.estado === "guardado") return null;
    this.t += dt;
    let evento: "llego" | "listo" | null = null;
    if (this.estado === "ida") {
      const d = new THREE.Vector3().subVectors(this.destino, this.pos);
      const l = d.length();
      const paso = VEL_IDA * dt;
      if (l <= paso) {
        this.pos.copy(this.destino);
        if (this.blancoArgolla) {
          this.estado = "agarrado";
          evento = "llego";
        } else this.estado = "vuelta";
      } else this.pos.addScaledVector(d, paso / l);
      if (this.t > this.alcance / VEL_IDA + 0.3) this.estado = "vuelta";
    } else if (this.estado === "vuelta") {
      const d = new THREE.Vector3().subVectors(mano, this.pos);
      const l = d.length();
      const paso = VEL_VUELTA * dt;
      if (l <= Math.max(paso, 0.35)) {
        this.estado = "guardado";
        this.grupo.visible = false;
        evento = "listo";
      } else this.pos.addScaledVector(d, paso / l);
    }
    // el puño mira hacia afuera; el resorte va de la mano al puño con un zigzag
    const dir = new THREE.Vector3().subVectors(this.pos, mano);
    const largo = dir.length();
    if (largo > 0.001) dir.divideScalar(largo);
    this.puno.position.copy(this.pos);
    this.puno.lookAt(this.pos.clone().add(dir));
    this.puno.rotateY(Math.PI); // la parte de la muñeca hacia la mano
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
    this.espiras.forEach((e, i) => {
      const k = (i + 0.5) / ESPIRAS;
      e.position.copy(mano).addScaledVector(dir, largo * k);
      const lado = Math.sin(k * Math.PI * 7) * 0.04;
      e.position.y += lado;
      e.quaternion.copy(q);
      e.visible = largo > 0.4;
    });
    return evento;
  }
}
