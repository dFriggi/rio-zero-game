// =============================================================================================
// PROJEÇÃO PERSPECTIVA: onde a matriz é DEFINIDA
// =============================================================================================
// A matriz de projeção leva um ponto do espaço da câmera (olhando para -z) para o espaço de recorte.
// Com f = 1 / tan(fov / 2):
//
//   | f/aspecto  0   0                            0                          |
//   | 0          f   0                            0                          |
//   | 0          0   (longe+perto)/(perto-longe)  2·longe·perto/(perto-longe) |
//   | 0          0   -1                           0                          |
//
// A última linha faz w = -z (a distância até a câmera). Depois do vértice, a GPU divide x, y e z por w:
// é essa divisão que deixa menor o que está longe.
// [PROJEÇÃO] onde a matriz é APLICADA: o render envia camera.projectionMatrix para o shader de vértice de cada
// material, que calcula gl_Position = projectionMatrix * modelViewMatrix * posição.
import * as THREE from 'three';

export function matrizPerspectiva(fovGraus, aspecto, perto, longe, zoom = 1, destino = new THREE.Matrix4()) {
  const f = zoom / Math.tan(THREE.MathUtils.degToRad(fovGraus) / 2);
  return destino.set(
    f / aspecto, 0, 0, 0,
    0, f, 0, 0,
    0, 0, (longe + perto) / (perto - longe), (2 * longe * perto) / (perto - longe),
    0, 0, -1, 0,
  );
}

// Câmera perspectiva que monta a própria matriz com a função acima, em vez da do three.js.
export class CameraPerspectiva extends THREE.PerspectiveCamera {
  updateProjectionMatrix() {
    matrizPerspectiva(this.fov, this.aspect, this.near, this.far, this.zoom, this.projectionMatrix);
    this.projectionMatrixInverse.copy(this.projectionMatrix).invert();
  }
}

// Confere a nossa matriz com a que o three.js calcularia (Matrix4.makePerspective), para o painel.
const referencia = new THREE.Matrix4();
export function conferirComThree(camera) {
  const topo = (camera.near * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2)) / camera.zoom;
  const altura = 2 * topo;
  const largura = camera.aspect * altura;
  referencia.makePerspective(-largura / 2, largura / 2, topo, topo - altura, camera.near, camera.far);
  let maior = 0;
  for (let i = 0; i < 16; i++) maior = Math.max(maior, Math.abs(referencia.elements[i] - camera.projectionMatrix.elements[i]));
  return maior < 1e-6;
}
