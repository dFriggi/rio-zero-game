"""Gera as imagens de textura do Rio Zero (pasta assets/texturas/).

São as 18 imagens da entrega 3 (calçadão, asfalto, areia, reboco, concreto, madeira, telha, lataria, tronco, jeans,
couro, malha, camisa rasgada, os dois rostos, a grade UV e os relevos), retrabalhadas para o visual do jogo final:
as cores, a escala e o acabamento das texturas que o jogo desenhava em canvas, no mesmo tamanho ou menor.

Tudo é desenhado por este script, sem foto nem arte de terceiros, e sem sangue. Cada textura que se repete emenda
sem costura: o ruído é periódico, então a borda da direita continua na da esquerda e a de cima na de baixo.

Cada textura com relevo sai em duas imagens: a cor e o relevo (mapa de altura em cinza, "_relevo.png"). O jogo lê o
relevo e monta dele o mapa normal (o relevo que reage à luz) e o de aspereza, como fazia com o canvas.

Uso:  python ferramentas/gerar_texturas.py          (precisa de numpy e Pillow)
      python ferramentas/gerar_texturas.py --folha  (também a folha com todas lado a lado, em dev/retrabalho/texturas)
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

RAIZ = Path(__file__).resolve().parent.parent
PASTA = RAIZ / "assets" / "texturas"
PASTA.mkdir(parents=True, exist_ok=True)


# ------------------------------------------------------------------------------------------------
# Ruídos periódicos (emendam nas bordas)
# ------------------------------------------------------------------------------------------------
def ruido(n, celulas, semente):
    """Ruído de valor suave, n x n pixels, com 'celulas' pontos sorteados por lado (entre 0 e 1)."""
    rng = np.random.default_rng(semente)
    g = rng.random((celulas, celulas))
    coord = np.arange(n) * celulas / n
    i0 = np.floor(coord).astype(int)
    f = coord - i0
    f = f * f * (3 - 2 * f)
    i1 = (i0 + 1) % celulas
    a = g[np.ix_(i0, i0)]
    b = g[np.ix_(i0, i1)]
    c = g[np.ix_(i1, i0)]
    d = g[np.ix_(i1, i1)]
    fy = f[:, None]
    fx = f[None, :]
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy


def fbm(n, celulas, oitavas, semente):
    """Soma de ruídos cada vez mais finos (resultado entre 0 e 1)."""
    total = np.zeros((n, n))
    peso, soma = 1.0, 0.0
    for o in range(oitavas):
        total += ruido(n, celulas * 2**o, semente + o) * peso
        soma += peso
        peso *= 0.5
    return total / soma


def worley(n, celulas, semente):
    """Células irregulares (pedrinhas): devolve F1, F2 e o centro da célula mais próxima."""
    rng = np.random.default_rng(semente)
    c = n / celulas
    jit = rng.random((celulas, celulas, 2)) * 0.8 + 0.1
    ys, xs = np.mgrid[0:n, 0:n].astype(float) + 0.5
    cy = np.floor(ys / c).astype(int)
    cx = np.floor(xs / c).astype(int)
    f1 = np.full((n, n), 1e9)
    f2 = np.full((n, n), 1e9)
    centro_x = np.zeros((n, n))
    centro_y = np.zeros((n, n))
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            ny, nx = cy + dy, cx + dx
            j = jit[ny % celulas, nx % celulas]
            px = (nx + j[..., 0]) * c
            py = (ny + j[..., 1]) * c
            d = np.hypot(xs - px, ys - py)
            menor = d < f1
            f2 = np.where(menor, f1, np.minimum(f2, d))
            centro_x = np.where(menor, px % n, centro_x)
            centro_y = np.where(menor, py % n, centro_y)
            f1 = np.where(menor, d, f1)
    return f1, f2, centro_x, centro_y


def cor(hexa):
    """'#9a6a3a' ou (154, 106, 58) → cor entre 0 e 1."""
    if isinstance(hexa, str):
        hexa = tuple(int(hexa[i:i + 2], 16) for i in (1, 3, 5))
    return np.array(hexa, dtype=float) / 255.0


def suave(a, b, x):
    """Transição suave de 0 (x <= a) a 1 (x >= b), sem borda dura."""
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def tingir(lum, rgb):
    return lum[..., None] * cor(rgb)[None, None, :]


def grade(n):
    ys, xs = np.mgrid[0:n, 0:n]
    return xs, ys


def para_imagem(img):
    img = np.clip(img, 0, 1)
    if img.ndim == 2:
        return Image.fromarray((img * 255).round().astype(np.uint8), "L")
    return Image.fromarray((img * 255).round().astype(np.uint8), "RGB")


def de_imagem(im):
    return np.asarray(im).astype(float) / 255.0


def salvar(nome, img, qualidade=90):
    im = img if isinstance(img, Image.Image) else para_imagem(img)
    caminho = PASTA / nome
    if caminho.suffix == ".jpg":
        im.convert("RGB").save(caminho, quality=qualidade, optimize=True)
    else:
        im.save(caminho, optimize=True)
    print(f"{nome:28s} {im.width}x{im.height}  {caminho.stat().st_size / 1024:6.1f} KB")
    return im


def rabisco(desenho, pontos, n, cor_linha, largura):
    """Linha que dá a volta na imagem: os trechos que saem por uma borda entram pela do outro lado."""
    for ox in (-n, 0, n):
        for oy in (-n, 0, n):
            desenho.line([(x + ox, y + oy) for x, y in pontos], fill=cor_linha, width=largura)


def caminhada(rng, passos, dx, dy, n):
    """Rachadura: um passeio aleatório a partir de um ponto sorteado (dx, dy: quanto anda a cada passo)."""
    x, y = rng.random() * n, rng.random() * n
    pontos = [(x, y)]
    for _ in range(passos):
        x += dx(rng)
        y += dy(rng)
        pontos.append((x, y))
    return pontos


def marcar_altura(alt, pontos, valor, n):
    """Grava a altura de uma rachadura (o fundo do sulco) ao longo dos pontos, dando a volta na borda."""
    im = Image.new("L", (n, n), 0)
    rabisco(ImageDraw.Draw(im), pontos, n, 255, 1)
    m = np.asarray(im) > 0
    alt[m] = valor


# ------------------------------------------------------------------------------------------------
# Cenário
# ------------------------------------------------------------------------------------------------
def calcadao():
    """Calçadão de Copacabana (2,5 m por imagem, como o canvas): as mesmas 4 ondas pretas e brancas por imagem,
    agora em pedrinhas portuguesas de 5 a 7 cm com rejunte. Cada pedra é inteira preta ou inteira branca."""
    n = 256
    f1, f2, cxp, cyp = worley(n, 34, 11)
    h = n / 4
    # a mesma onda do canvas: faixa preta de meia fileira, que sobe e desce duas vezes por imagem
    fase = (cyp - h * 0.25 - np.sin(cxp / n * np.pi * 4) * h * 0.2) % h
    preta = fase < h * 0.5
    var = ruido(n, 34, 3)[cyp.astype(int) % n, cxp.astype(int) % n]   # tom de cada pedra
    branco = cor("#f2efe8")[None, None, :] * (0.94 + 0.06 * var)[..., None]
    preto = cor("#1b1b1f")[None, None, :] * (0.8 + 0.35 * var)[..., None]
    base = np.where(preta[..., None], preto, branco)
    c = n / 34
    abaulado = 1 - 0.12 * np.clip(f1 / (c * 0.75), 0, 1) ** 2   # cada pedra é abaulada
    rejunte = suave(0.15, 0.9, f2 - f1)                           # o rejunte entre elas é fundo e escuro
    sujeira = fbm(n, 4, 4, 21)
    rgb = base * (abaulado * (0.94 + 0.1 * sujeira))[..., None]
    junta = np.where(preta[..., None], cor((44, 42, 40)), cor((200, 194, 182))) * (0.8 + 0.25 * sujeira)[..., None]   # rejunte puxa o tom da faixa
    rgb = rgb * rejunte[..., None] + junta * (1 - rejunte[..., None])
    salvar("calcadao.png", rgb)
    salvar("calcadao_relevo.png", 0.25 + 0.75 * abaulado * rejunte)


def asfalto():
    """Asfalto (4 m por imagem): grão escuro, brita, manchas de óleo e rachaduras, nos tons do canvas."""
    n = 256
    rng = np.random.default_rng(5)
    grao = ruido(n, 64, 31)
    mancha = fbm(n, 4, 3, 32)
    v = 72 + grao * 30 + (rng.random((n, n)) - 0.5) * 12
    brita = rng.random((n, n)) > 0.988
    v = np.where(brita, v + 22 + rng.random((n, n)) * 16, v)
    oleo = 1 - 0.4 * suave(0.62, 0.72, mancha)
    rgb = np.stack([v * oleo, v * oleo, (v + 3) * oleo], axis=-1) / 255
    alt = 0.5 + grao * 0.25 + np.where(brita, 0.12, 0)
    im = para_imagem(rgb)
    d = ImageDraw.Draw(im, "RGBA")
    for _ in range(5):
        pontos = caminhada(rng, 16, lambda r: (r.random() - 0.5) * 20, lambda r: (r.random() - 0.5) * 20, n)
        rabisco(d, pontos, n, (10, 10, 10, 204), 2)
        marcar_altura(alt, pontos, 0.05, n)
    salvar("asfalto.jpg", im)
    salvar("asfalto_relevo.png", alt)


def areia():
    """Areia (3 m por imagem), na cor da areia dos sacos das barricadas: grãos, tons misturados e marcas de vento."""
    n = 256
    rng = np.random.default_rng(8)
    torcao = fbm(n, 4, 3, 51)
    _, ys = grade(n)
    marcas = 0.5 + 0.5 * np.sin(2 * np.pi * (ys / 32 + 1.6 * torcao))
    lum = 0.95 + 0.05 * (fbm(n, 8, 4, 52) - 0.5) - 0.06 * marcas
    rgb = tingir(lum, "#b8a27a")
    graos = [cor("#a08a64"), cor("#ccb890"), cor("#8a7656")]
    sorteio = rng.random((n, n))
    for k, g in enumerate(graos):
        m = (sorteio > 0.86 + k * 0.045) & (sorteio <= 0.86 + (k + 1) * 0.045)
        rgb[m] = g
    salvar("areia.jpg", rgb)


def reboco():
    """Reboco gasto das fachadas simples e dos Arcos da Lapa: manchas, rachaduras e trechos descascados
    mostrando o tijolo, como no canvas. Claro: a cor de cada prédio tinge a imagem."""
    n = 256
    rng = np.random.default_rng(13)
    n1, n2 = ruido(n, 8, 61), ruido(n, 32, 62)
    casca = ruido(n, 5, 63) * 0.82 + ruido(n, 20, 66) * 0.18 + 0.03   # borda irregular do descascado
    xs, ys = grade(n)
    v = 0.75 + n1 * 0.2 + n2 * 0.08
    # escorrido de chuva bem leve, descendo das manchas (acabamento novo)
    escorre = np.clip(ruido(n, 24, 64)[0:1, :] - 0.6, 0, 1) * (1 - ys / n) * 0.22
    v = v * (1 - escorre)
    borda = np.where(casca > 0.69, 0.2, 0.0)
    rgb = np.stack([230 * v, 222 * v, 208 * v], axis=-1) / 255
    alt = 0.6 + n2 * 0.15 - borda
    # descascado: tijolo por baixo, em fiadas desencontradas de 12 px com junta de 2 px
    fila = ys // 12
    off = np.where(fila % 2 == 1, 12, 0)
    junta = (ys % 12 < 2) | ((xs + off) % 24 < 2)
    tijolo = casca > 0.72
    rgb = np.where((tijolo & junta)[..., None], cor((150, 140, 128)), rgb)
    rgb = np.where((tijolo & ~junta)[..., None], np.stack([150 * v, 80 * v, 60 * v], axis=-1) / 255, rgb)
    alt = np.where(tijolo, np.where(junta, 0.25, 0.45), alt)
    im = para_imagem(rgb)
    d = ImageDraw.Draw(im, "RGBA")
    # rachaduras curtas e tortas saindo da borda do descascado, como no canvas (longas e retas viram listras ao repetir)
    beira = np.argwhere((casca > 0.68) & (casca < 0.72))
    for _ in range(5):
        y0, x0 = beira[rng.integers(len(beira))]
        pontos = [(float(x0), float(y0))]
        for _ in range(9):
            x, y = pontos[-1]
            pontos.append((x + (rng.random() - 0.5) * 14, y + (rng.random() - 0.3) * 9))
        rabisco(d, pontos, n, (60, 50, 40, 120), 1)
        marcar_altura(alt, pontos, 0.1, n)
    salvar("reboco.jpg", im)
    salvar("reboco_relevo.png", alt)


def concreto():
    """Concreto do meio-fio, do entulho e da garagem (128 px como o canvas): cinza com grão, poros e manchas,
    e a junta escura na borda de cada bloco."""
    n = 128
    rng = np.random.default_rng(17)
    lum = 0.56 + 0.06 * (fbm(n, 4, 4, 81) - 0.5)
    pinta = rng.random((n, n))
    lum = np.where(pinta > 0.955, lum * 0.89, np.where(pinta < 0.045, lum * 1.12, lum))   # o grão do canvas
    poros = rng.random((n, n)) > 0.993
    lum = np.where(poros, lum * 0.6, lum)
    mancha = fbm(n, 2, 4, 82)
    lum *= 1 - 0.1 * suave(0.5, 0.7, mancha)
    xs, ys = grade(n)
    borda = (xs < 2) | (ys < 2) | (xs >= n - 2) | (ys >= n - 2)
    rgb = tingir(lum / 0.56, "#8d8f94")   # o cinza do canvas na média
    rgb = np.where(borda[..., None], cor("#6d6f73"), rgb)
    salvar("concreto.jpg", rgb)
    relevo = 0.6 + 0.3 * fbm(n, 12, 4, 83)
    relevo = np.where(poros, 0.15, relevo)
    relevo = np.where(borda, 0.3, relevo)
    salvar("concreto_relevo.png", relevo)


def madeira():
    """Madeira dos quiosques, móveis e coronhas (256 px como o canvas): o mesmo veio horizontal em S do canvas,
    com fibras finas, tom variando e dois nós pequenos."""
    n = 256
    xs, ys = grade(n)
    fibras = ruido(n, 64, 92)
    fibras_finas = np.clip(ruido(n, 128, 93), 0, 1)
    # fibra esticada na horizontal: o ruído de linhas finas repetido ao longo de x
    estica = ruido(n, 4, 94)
    lum = 0.97 + 0.06 * (fbm(n, 4, 3, 95) - 0.5) - 0.05 * (fibras_finas[:, :1] - 0.5) - 0.03 * (fibras - 0.5) * estica
    # dois nós: anéis escuros que entortam o veio em volta
    for (nx_, ny_) in ((70, 150), (190, 40)):
        d = np.hypot(((xs - nx_ + n / 2) % n) - n / 2, (((ys - ny_ + n / 2) % n) - n / 2) * 1.8)
        lum -= 0.18 * np.exp(-d / 5) + 0.04 * (np.sin(d * 1.3) * np.exp(-d / 14))
    rgb = tingir(lum, "#9a6a3a")
    im = para_imagem(rgb)
    d = ImageDraw.Draw(im)
    # o veio do canvas: 20 curvas em S de ponta a ponta (bézier com os pontos de controle 5 px acima e abaixo)
    t = np.linspace(0, 1, 48)
    for i in range(20):
        y = i / 20 * n
        bx = 3 * (1 - t) ** 2 * t * (0.3 * n) + 3 * (1 - t) * t**2 * (0.7 * n) + t**3 * n
        by = (1 - t) ** 3 * y + 3 * (1 - t) ** 2 * t * (y + 5) + 3 * (1 - t) * t**2 * (y - 5) + t**3 * y
        rabisco(d, list(zip(bx, by)), n, (116, 80, 42), 2)
    salvar("madeira.jpg", im)


def telha():
    """Telhado de capa-canal dos casarões (1,4 m por imagem), o mesmo desenho do canvas: fileiras de telha com a
    sombra da ponta de cima, tom variando por telha (barro laranja, marrom ou apagado) e limo."""
    n = 256
    rng = np.random.default_rng(555)
    limo = ruido(n, 5, 101)
    grao = ruido(n, 64, 102)
    tons = 0.8 + rng.random(64) * 0.25
    matiz = rng.random(64)
    xs, ys = grade(n)
    col = xs // 32
    capa = col % 2 == 0
    desloc = np.where(capa, 0, 20)
    fila = (ys + desloc) // 64
    s = (xs % 32) / 32
    ly = (ys + desloc) % 64
    perfil = np.sin(np.pi * s)
    ident = (col * 5 + fila * 3) % 64
    h = np.where(capa, 0.45 + perfil * 0.5, 0.35 - perfil * 0.2)
    v = tons[ident] * (0.92 + grao * 0.12) * np.where(capa, 0.88 + perfil * 0.2, 0.84 + perfil * 0.06)
    ponta = ly > 57   # a ponta da telha de cima faz sombra na de baixo
    v = np.where(ponta, v * np.where(capa, 0.72, 0.84), np.where(ly < 4, v * 1.1, v))
    h = np.where(ponta, h - 0.15, h)
    mt = matiz[ident]
    R = (205 + mt * 25) * v
    G = (118 + mt * 30 - np.where(mt < 0.3, 18, 0)) * v
    B = (84 + mt * 18) * v
    lm = np.clip(limo - 0.62, 0, 1) * 2.2   # limo e fuligem
    R, G, B = R * (1 - lm) + 70 * lm, G * (1 - lm) + 74 * lm, B * (1 - lm) + 56 * lm
    salvar("telha.jpg", np.stack([R, G, B], axis=-1) / 255)
    salvar("telha_relevo.png", np.clip(h, 0, 1))


def lataria():
    """Lataria velha: riscos e ferrugem embaixo. Em cinza claro: a cor vem do carro."""
    n = 256
    rng = np.random.default_rng(31)
    lum = 0.9 + 0.05 * (fbm(n, 4, 4, 111) - 0.5)
    im = para_imagem(lum)
    d = ImageDraw.Draw(im)
    for _ in range(40):
        x, y = rng.random(2) * n
        ang = rng.random() * 0.6 - 0.3
        comp = 20 + rng.random() * 70
        tom = int(255 * (0.6 + 0.35 * rng.random()))
        rabisco(d, [(x, y), (x + comp * np.cos(ang), y + comp * np.sin(ang))], n, tom, 1)
    lum = de_imagem(im)
    _, ys = grade(n)
    ferrugem = np.clip((ys / n - 0.7) * 3, 0, 1) * fbm(n, 8, 4, 112)
    rgb = np.stack([lum] * 3, axis=-1)
    rgb = rgb * (1 - ferrugem[..., None] * 0.85) + cor((112, 62, 34)) * ferrugem[..., None] * 0.85
    salvar("lataria.jpg", rgb)


def tronco():
    """Tronco de coqueiro: os anéis das folhas que caíram e as fibras. Quase branco: a cor do tronco (o marrom
    do material) continua a mesma, e a imagem só desenha os anéis por cima."""
    n = 256
    _, ys = grade(n)
    anel = (ys % 32) / 32   # 8 anéis por imagem: um a cada 15 cm no gomo de 1,2 m
    sulco = np.exp(-((anel - 0.88) ** 2) / 0.003)
    fibras = ruido(n, 48, 121)
    lum = 1.08 - 0.42 * sulco - 0.12 * (fibras - 0.5) - 0.06 * fbm(n, 4, 3, 122) + 0.05 * np.exp(-((anel - 0.95) ** 2) / 0.002)
    salvar("tronco.jpg", np.clip(lum, 0, 1))
    salvar("tronco_relevo.png", np.clip(0.6 - 0.45 * sulco - 0.08 * (fibras - 0.5), 0, 1))


# ------------------------------------------------------------------------------------------------
# Personagens
# ------------------------------------------------------------------------------------------------
def jeans():
    """Brim de sarja (128 px como o canvas): diagonal a cada 6 px e desbotado. Claro: cada calça tinge com a sua."""
    n = 128
    xs, ys = grade(n)
    diag = np.where((xs + ys) % 6 < 3, 0.6, 0.4)
    nuvem = ruido(n, 6, 131)
    rng = np.random.default_rng(37)
    fio = rng.random((n, n)) - 0.5
    v = 0.8 + nuvem * 0.2 + 0.05 * (diag - 0.5) + 0.03 * fio
    rgb = np.stack([225 * v, 225 * v, 230 * v], axis=-1) / 255
    salvar("jeans.jpg", rgb)
    salvar("jeans_relevo.png", diag)


def malha():
    """Malha de algodão das camisas e jaquetas (128 px, a trama do canvas 'tecido'): xadrez de 2 px de fio,
    tom variando. Clara: tinge com a cor da peça."""
    n = 128
    xs, ys = grade(n)
    trama = np.where(((xs % 4) < 2) != ((ys % 4) < 2), 0.62, 0.42)
    v = 0.86 + ruido(n, 5, 151) * 0.14 + 0.02 * (trama - 0.5)
    salvar("malha.jpg", np.stack([235 * v] * 3, axis=-1) / 255)
    salvar("malha_relevo.png", trama)


def couro():
    """Couro gasto (jaqueta): vincos e brilho gasto. Em cinza: tinge com a cor da peça."""
    n = 256
    torcao = fbm(n, 4, 3, 141)
    vinco = np.abs(np.sin(2 * np.pi * (fbm(n, 3, 4, 142) * 3 + torcao)))
    poros = ruido(n, 128, 143)
    lum = 0.78 - 0.16 * (vinco - 0.5) + 0.05 * (poros - 0.5) + np.clip(fbm(n, 5, 3, 144) - 0.5, 0, 1) * 0.5
    salvar("couro.jpg", np.clip(lum, 0, 1))


def camisa_rasgada():
    """Roupa encardida dos zumbis (256 px, o canvas 'encardido'): trama, sujeira em nuvem, marcas de água e
    furinhos escuros com a borda desfiada clara. Sem sangue."""
    n = 256
    xs, ys = grade(n)
    nn, sujo, agua, furo, borra = ruido(n, 18, 161), ruido(n, 6, 162), ruido(n, 11, 163), ruido(n, 14, 164), ruido(n, 4, 165)
    trama = np.where(((xs % 4) < 2) != ((ys % 4) < 2), 0.6, 0.42)
    v = (0.9 + nn * 0.1) * (1 - np.maximum(0, sujo - 0.5) * 0.9) * (1 - np.maximum(0, borra - 0.6) * 0.8)
    marca = np.maximum(0, 1 - np.abs(agua - 0.62) * 40)
    v *= 1 - marca * 0.3
    rgb = np.stack([225 * v, 212 * v, 188 * v], axis=-1) / 255
    alt = trama.copy()
    buraco = furo > 0.86
    fiapo = (furo > 0.83) & ~buraco
    rgb = np.where(buraco[..., None], cor((38, 32, 28)), np.where(fiapo[..., None], cor((235, 228, 205)), rgb))
    alt = np.where(buraco, 0.15, np.where(fiapo, 0.7, alt))
    salvar("camisa_rasgada.png", rgb)
    salvar("camisa_rasgada_relevo.png", alt)


def _rosto_base(pele, semente, n=256):
    rng = np.random.default_rng(semente)
    lum = 1 + 0.05 * (fbm(n, 6, 4, 171) - 0.5) + 0.02 * (rng.random((n, n)) - 0.5)
    return tingir(lum, pele)


def rosto_rafael():
    """Rosto do Rafael (frente da cabeça), na pele do jogo (#e0b48c): sobrancelhas, olheiras, barba por fazer e
    a boca. Os olhos e o nariz são peças do modelo."""
    n = 256
    im = para_imagem(_rosto_base((224, 180, 140), 51, n))
    d = ImageDraw.Draw(im)
    rng = np.random.default_rng(51)
    for _ in range(1500):   # barba por fazer: pontinhos na metade de baixo e nas laterais
        x, y = rng.random() * n, 130 + rng.random() * 126
        if 76 < x < 180 and y < 160:
            continue
        d.point((x, y), fill=(168, 124, 92))
    for cx in (67, 189):   # olheiras em volta de onde ficam os olhos
        d.ellipse([cx - 22, 92, cx + 22, 122], fill=(204, 158, 120))
    d.line([(44, 84), (68, 78), (92, 82)], fill=(43, 27, 18), width=8)   # sobrancelhas, cor do cabelo
    d.line([(164, 82), (188, 78), (212, 84)], fill=(43, 27, 18), width=8)
    d.line([(100, 202), (128, 205), (156, 202)], fill=(138, 78, 64), width=5)
    d.line([(108, 210), (148, 210)], fill=(190, 132, 104), width=3)
    d.rectangle([0, 0, n, 14], fill=(43, 27, 18))   # franja
    salvar("rosto_rafael.png", im)


def rosto_zumbi():
    """Rosto do zumbi caminhante, na pele dele (#8fa391): veias, olhos fundos, boca aberta com dentes e a ferida
    funda e escura na bochecha. Sem sangue (como a pele de zumbi do jogo)."""
    n = 256
    im = para_imagem(_rosto_base((143, 163, 145), 61, n))
    d = ImageDraw.Draw(im)
    rng = np.random.default_rng(61)
    for x0 in (14, 30, 226, 242, 120):   # veias que descem pelas têmporas e bochechas
        x, y = x0 + rng.random() * 8, 20 + rng.random() * 30
        pontos = [(x, y)]
        for _ in range(10):
            x += rng.random() * 6 - 3
            y += 8 + rng.random() * 6
            pontos.append((x, y))
        d.line(pontos, fill=(96, 112, 108), width=2)
    for cx in (67, 189):
        d.ellipse([cx - 26, 86, cx + 26, 128], fill=(64, 58, 66))
    d.line([(46, 80), (90, 86)], fill=(59, 47, 47), width=5)
    d.line([(166, 86), (210, 80)], fill=(59, 47, 47), width=5)
    d.polygon([(88, 190), (168, 188), (160, 222), (96, 224)], fill=(26, 15, 15))   # boca aberta (cor da boca do jogo)
    for i in range(7):
        x = 94 + i * 10
        d.rectangle([x, 190, x + 7, 199], fill=(201, 188, 138))
        d.rectangle([x + 2, 214, x + 8, 222], fill=(186, 172, 126))
    d.ellipse([168, 172, 214, 206], fill=(78, 88, 76))   # ferida funda: pele morta escura em volta e o fundo
    d.ellipse([178, 180, 204, 198], fill=(36, 34, 32))
    d.rectangle([0, 0, n, 12], fill=(59, 47, 47))
    salvar("rosto_zumbi.png", im)


# ------------------------------------------------------------------------------------------------
# Grade UV para a demonstração do mapeamento (modo apresentação, tecla H)
# ------------------------------------------------------------------------------------------------
def grade_uv():
    """Grade 8 x 8 com letra (coluna, eixo u) e número (linha, eixo v). As cores crescem com u (vermelho) e com
    v (verde), então dá para ler a coordenada de qualquer ponto do objeto. Linhas no verde do jogo."""
    n = 256
    img = Image.new("RGB", (n, n))
    d = ImageDraw.Draw(img)
    try:
        fonte = ImageFont.load_default(size=13)
        fonte_peq = ImageFont.load_default(size=10)
    except TypeError:
        fonte = fonte_peq = ImageFont.load_default()
    cel = n // 8
    for linha in range(8):   # linha 0 = v perto de 0 = parte de baixo da imagem
        for col in range(8):
            u, v = (col + 0.5) / 8, (linha + 0.5) / 8
            claro = (col + linha) % 2 == 0
            x0, y0 = col * cel, n - (linha + 1) * cel
            d.rectangle([x0, y0, x0 + cel - 1, y0 + cel - 1], fill=(int(60 + 150 * u), int(60 + 150 * v), 140 if claro else 80))
            d.text((x0 + cel / 2, y0 + cel / 2), f"{'ABCDEFGH'[col]}{linha + 1}", fill=(255, 255, 255), font=fonte, anchor="mm")
    for i in range(9):
        d.line([(i * cel, 0), (i * cel, n)], fill=(183, 255, 59), width=1)
        d.line([(0, i * cel), (n, i * cel)], fill=(183, 255, 59), width=1)
    d.text((n - 4, n - 3), "u →", fill=(255, 255, 255), font=fonte_peq, anchor="rs")
    d.text((4, 4), "v ↑", fill=(255, 255, 255), font=fonte_peq, anchor="lt")
    salvar("grade_uv.png", img)


def folha():
    """Folha com todas as imagens lado a lado (dev/retrabalho/texturas/catalogo.png), para conferir e mostrar."""
    arquivos = sorted(p for p in PASTA.iterdir() if p.suffix in (".png", ".jpg"))
    lado, colunas = 160, 8
    linhas = (len(arquivos) + colunas - 1) // colunas
    im = Image.new("RGB", (colunas * (lado + 14) + 14, linhas * (lado + 34) + 14), (11, 11, 16))
    d = ImageDraw.Draw(im)
    try:
        fonte = ImageFont.load_default(size=12)
    except TypeError:
        fonte = ImageFont.load_default()
    for i, arq in enumerate(arquivos):
        x = 14 + (i % colunas) * (lado + 14)
        y = 14 + (i // colunas) * (lado + 34)
        im.paste(Image.open(arq).convert("RGB").resize((lado, lado)), (x, y))
        d.text((x + lado / 2, y + lado + 6), arq.name, fill=(203, 213, 225), font=fonte, anchor="mt")
    destino = RAIZ / "dev" / "retrabalho" / "texturas"
    destino.mkdir(parents=True, exist_ok=True)
    im.save(destino / "catalogo.png", optimize=True)
    print("folha salva em dev/retrabalho/texturas/catalogo.png")


if __name__ == "__main__":
    for gerar in (calcadao, asfalto, areia, reboco, concreto, madeira, telha, lataria, tronco,
                  jeans, malha, couro, camisa_rasgada, rosto_rafael, rosto_zumbi, grade_uv):
        gerar()
    if "--folha" in sys.argv:
        folha()
