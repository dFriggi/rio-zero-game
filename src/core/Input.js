// Teclado e mouse: estado contínuo (isDown, mouseDown), "apertou neste frame" (wasPressed, mouseClicked)
// e o movimento do mouse com o ponteiro travado na tela (pointer lock), usado pela câmera em primeira pessoa.
const BLOCKED = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space']);
const LIMITE_MOVIMENTO = 300;   // alguns navegadores mandam saltos enormes no movementX; esses são ignorados

export class Input {
  constructor() {
    this.down = new Set();
    this.pressed = new Set();
    this.mouse = { dx: 0, dy: 0, roda: 0, botoes: new Set(), apertou: new Set() };

    window.addEventListener('keydown', (e) => {
      if (BLOCKED.has(e.code) && e.preventDefault) e.preventDefault();
      if (!this.down.has(e.code)) this.pressed.add(e.code);
      this.down.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.down.delete(e.code));
    window.addEventListener('blur', () => this.limpar());

    window.addEventListener('mousedown', (e) => {
      if (!this.travado) return;
      this.mouse.botoes.add(e.button);
      this.mouse.apertou.add(e.button);
    });
    window.addEventListener('mouseup', (e) => this.mouse.botoes.delete(e.button));
    window.addEventListener('mousemove', (e) => {
      if (!this.travado) return;
      if (Math.abs(e.movementX) > LIMITE_MOVIMENTO || Math.abs(e.movementY) > LIMITE_MOVIMENTO) return;
      this.mouse.dx += e.movementX;
      this.mouse.dy += e.movementY;
    });
    window.addEventListener('wheel', (e) => { if (this.travado) this.mouse.roda += Math.sign(e.deltaY); }, { passive: true });
    window.addEventListener('contextmenu', (e) => { if (this.travado) e.preventDefault(); });
    document.addEventListener('pointerlockchange', () => { if (!this.travado) this.limpar(); });
  }

  // O ponteiro está travado na tela (o jogador está mirando com o mouse).
  get travado() {
    return !!document.pointerLockElement;
  }

  limpar() {
    this.down.clear();
    this.mouse.botoes.clear();
    this.mouse.dx = this.mouse.dy = 0;
  }

  isDown(...codes) {
    return codes.some((c) => this.down.has(c));
  }

  wasPressed(code) {
    return this.pressed.has(code);
  }

  // botão: 0 = esquerdo, 2 = direito
  mouseDown(botao) {
    return this.mouse.botoes.has(botao);
  }

  mouseClicked(botao) {
    return this.mouse.apertou.has(botao);
  }

  // Chamar uma vez por frame, depois do update.
  endFrame() {
    this.pressed.clear();
    this.mouse.apertou.clear();
    this.mouse.dx = this.mouse.dy = 0;
    this.mouse.roda = 0;
  }
}
