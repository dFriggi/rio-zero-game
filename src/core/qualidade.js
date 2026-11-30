import * as THREE from 'three';
// Qualidade gráfica: 'baixa' para placa integrada (Intel, Mesa, renderização por software) e 'alta' para o resto.
// Pode ser forçada com ?qualidade=alta ou ?qualidade=baixa no endereço (fica guardada no navegador).
//   baixa: sem brilho nas luzes, sombra menor e mais simples, resolução 1x
//   alta:  brilho em 1/4 da resolução, sombra média, resolução até 1,5x
let atual = 'alta';

export function definirQualidade(renderer) {
  const pedida = new URLSearchParams(location.search).get('qualidade');
  try {
    if (pedida === 'alta' || pedida === 'baixa') localStorage.setItem('rz-qualidade', pedida);
    const guardada = localStorage.getItem('rz-qualidade');
    if (guardada) { atual = guardada; return atual; }
  } catch { /* sem storage: decide pela placa */ }
  if (pedida === 'alta' || pedida === 'baixa') { atual = pedida; return atual; }
  try {
    const gl = renderer.getContext();
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const nome = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    atual = /intel|uhd|iris|mesa|swiftshader|llvmpipe|microsoft basic/i.test(nome) ? 'baixa' : 'alta';
  } catch { atual = 'baixa'; }
  return atual;
}

export const qualidade = () => atual;
export const baixa = () => atual === 'baixa';

// Objetos pequenos (lixo, entulho, garrafas, caixinhas) não projetam sombra: quase não aparece e custa caro,
// porque cada malha que projeta sombra é desenhada de novo no mapa de sombra.
export function aliviarSombras(raiz, raio = baixa() ? 0.9 : 0.5) {
  const esfera = new THREE.Sphere();
  raiz.traverse((o) => {
    if (!o.isMesh || !o.castShadow) return;
    if (o.isInstancedMesh) { o.castShadow = false; return; }
    if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
    esfera.copy(o.geometry.boundingSphere);
    const s = o.getWorldScale(new THREE.Vector3());
    if (esfera.radius * Math.max(s.x, s.y, s.z) < raio) o.castShadow = false;
  });
}
