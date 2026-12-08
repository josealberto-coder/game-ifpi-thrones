/** O desenho da luta é feito em 480 x 270 e ampliado pela tela, para manter o visual de pixels. */
export const LARGURA_TELA = 480;
export const ALTURA_TELA = 270;
/** Linha do chão (onde ficam os pés dos lutadores). */
export const CHAO = 238;

const TOCHAS: readonly (readonly [number, number])[] = [[84, 92], [396, 92], [214, 70], [266, 70]];

function retangulo(c: CanvasRenderingContext2D, x: number, y: number, l: number, a: number, cor: string): void {
    c.fillStyle = cor;
    c.fillRect(Math.round(x), Math.round(y), Math.round(l), Math.round(a));
}

/** Número pseudoaleatório fixo, para o cenário ser sempre igual. */
function ruido(i: number): number {
    const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
}

function parede(c: CanvasRenderingContext2D): void {
    retangulo(c, 0, 0, LARGURA_TELA, 210, "#1F1B26");
    const altura = 12;
    const largura = 26;
    const tons = ["#2A2630", "#2E2A35", "#252130", "#2B2733"];
    for (let linha = 0; linha * altura < 210; linha++) {
        const deslocamento = linha % 2 === 0 ? 0 : -largura / 2;
        for (let coluna = 0; coluna * largura + deslocamento < LARGURA_TELA; coluna++) {
            const x = coluna * largura + deslocamento;
            const tom = tons[Math.floor(ruido(linha * 40 + coluna) * tons.length)] ?? "#2A2630";
            retangulo(c, x + 1, linha * altura + 1, largura - 1, altura - 1, tom);
            retangulo(c, x + 1, linha * altura + 1, largura - 1, 1, "rgba(255,255,255,0.04)");
        }
    }
}

function nicho(c: CanvasRenderingContext2D): void {
    // Arco central iluminado onde fica o trono.
    const cx = 240;
    c.save();
    c.beginPath();
    c.rect(cx - 60, 60, 120, 150);
    c.arc(cx, 60, 60, Math.PI, 0);
    c.clip();
    const brilho = c.createRadialGradient(cx, 130, 6, cx, 130, 110);
    brilho.addColorStop(0, "#9A5A1A");
    brilho.addColorStop(0.45, "#4A2A14");
    brilho.addColorStop(1, "#16101A");
    c.fillStyle = brilho;
    c.fillRect(cx - 62, 0, 124, 212);
    c.restore();
    // Moldura de pedra do arco.
    c.strokeStyle = "#0E0C12";
    c.lineWidth = 4;
    c.beginPath();
    c.arc(cx, 60, 62, Math.PI, 0);
    c.lineTo(cx + 62, 210);
    c.moveTo(cx - 62, 60);
    c.lineTo(cx - 62, 210);
    c.stroke();
    c.strokeStyle = "#4A4555";
    c.lineWidth = 2;
    c.beginPath();
    c.arc(cx, 60, 60, Math.PI, 0);
    c.stroke();
}

function trono(c: CanvasRenderingContext2D): void {
    const cx = 240;
    const ouro = "#E3A62F";
    const luz = "#F6D88B";
    const sombra = "#A8741A";
    // Encosto, assento e braços.
    retangulo(c, cx - 22, 86, 44, 70, "#0E0C12");
    retangulo(c, cx - 20, 84, 40, 70, ouro);
    retangulo(c, cx - 20, 84, 40, 4, luz);
    retangulo(c, cx - 14, 96, 28, 50, "#8E2420");
    retangulo(c, cx - 14, 96, 28, 3, "#B3302B");
    retangulo(c, cx - 28, 138, 56, 8, ouro);
    retangulo(c, cx - 28, 138, 56, 2, luz);
    retangulo(c, cx - 28, 146, 56, 14, sombra);
    retangulo(c, cx - 24, 146, 8, 20, ouro);
    retangulo(c, cx + 16, 146, 8, 20, ouro);
    // Pontas do encosto.
    for (const dx of [-20, -8, 4, 16]) {
        retangulo(c, cx + dx, 78, 4, 6, luz);
    }
    retangulo(c, cx - 4, 72, 8, 12, ouro);
}

function plataforma(c: CanvasRenderingContext2D): void {
    // Três degraus de pedra com o tapete vermelho descendo.
    const degraus: readonly (readonly [number, number, number])[] = [[166, 160, 148], [146, 176, 188], [124, 194, 232]];
    degraus.forEach(([x, y, l], i) => {
        retangulo(c, x - 12, y + 2, l + 24, 16, "#0E0C12");
        retangulo(c, x - 10, y, l + 20, 14, i === 0 ? "#3A3640" : "#34303B");
        retangulo(c, x - 10, y, l + 20, 2, "#5A5566");
        retangulo(c, 240 - 34 - i * 6, y, 68 + i * 12, 14, "#8E2420");
        retangulo(c, 240 - 34 - i * 6, y, 68 + i * 12, 2, "#B3302B");
    });
}

function coluna(c: CanvasRenderingContext2D, x: number): void {
    retangulo(c, x - 18, 0, 36, 212, "#0E0C12");
    retangulo(c, x - 16, 0, 32, 212, "#3A3640");
    retangulo(c, x - 16, 0, 6, 212, "#5A5566");
    retangulo(c, x + 8, 0, 8, 212, "#26222C");
    for (let y = 8; y < 200; y += 22) {
        retangulo(c, x - 16, y, 32, 1, "#1E1B22");
    }
    // Capitel e base.
    retangulo(c, x - 22, 0, 44, 14, "#4A4555");
    retangulo(c, x - 22, 12, 44, 3, "#1E1B22");
    retangulo(c, x - 22, 196, 44, 16, "#4A4555");
    retangulo(c, x - 22, 196, 44, 3, "#6E6A78");
}

function estandarte(c: CanvasRenderingContext2D, x: number): void {
    retangulo(c, x - 14, 40, 28, 70, "#0E0C12");
    retangulo(c, x - 12, 38, 24, 70, "#7A1F1F");
    retangulo(c, x - 12, 38, 3, 70, "#A02A28");
    retangulo(c, x - 12, 38, 24, 3, "#E3A62F");
    // Ponta em V.
    for (let i = 0; i < 12; i++) {
        retangulo(c, x - 12 + i, 108 + i * 0.6, 1, 8 - i * 0.6, "#7A1F1F");
        retangulo(c, x + 11 - i, 108 + i * 0.6, 1, 8 - i * 0.6, "#7A1F1F");
    }
    // Coroa dourada.
    retangulo(c, x - 7, 66, 14, 8, "#E3A62F");
    retangulo(c, x - 7, 60, 3, 7, "#E3A62F");
    retangulo(c, x - 1, 56, 3, 11, "#E3A62F");
    retangulo(c, x + 4, 60, 3, 7, "#E3A62F");
    retangulo(c, x - 7, 66, 14, 2, "#F6D88B");
}

function chao(c: CanvasRenderingContext2D): void {
    retangulo(c, 0, 210, LARGURA_TELA, 60, "#221E29");
    // Linhas horizontais que se afastam (perspectiva).
    const linhas = [210, 220, 232, 247, 266];
    linhas.forEach((y, i) => {
        retangulo(c, 0, y, LARGURA_TELA, i === 0 ? 3 : 2, i === 0 ? "#0E0C12" : "#17141C");
    });
    // Linhas verticais que convergem para o fundo.
    for (let i = -8; i <= 8; i++) {
        c.strokeStyle = "#17141C";
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(240 + i * 18, 210);
        c.lineTo(240 + i * 46, 270);
        c.stroke();
    }
    // Pedras mais claras, só para variar.
    for (let i = 0; i < 40; i++) {
        const x = ruido(i + 5) * LARGURA_TELA;
        const y = 214 + ruido(i + 90) * 54;
        retangulo(c, x, y, 6 + ruido(i) * 10, 2, "rgba(255,255,255,0.035)");
    }
    // Tapete.
    c.fillStyle = "#6E1B1B";
    c.beginPath();
    c.moveTo(196, 210);
    c.lineTo(284, 210);
    c.lineTo(366, 270);
    c.lineTo(114, 270);
    c.closePath();
    c.fill();
    c.strokeStyle = "#E3A62F";
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(202, 210);
    c.lineTo(122, 270);
    c.moveTo(278, 210);
    c.lineTo(358, 270);
    c.stroke();
}

function suporteDaTocha(c: CanvasRenderingContext2D, x: number, y: number): void {
    retangulo(c, x - 3, y, 6, 22, "#0E0C12");
    retangulo(c, x - 2, y + 2, 4, 18, "#5A4426");
    retangulo(c, x - 6, y - 2, 12, 5, "#A8741A");
}

/** Monta o fundo uma vez só (tudo, menos o fogo das tochas, que se mexe). */
export function criarCenario(): HTMLCanvasElement {
    const tela = document.createElement("canvas");
    tela.width = LARGURA_TELA;
    tela.height = ALTURA_TELA;
    const c = tela.getContext("2d");
    if (c === null) {
        return tela;
    }
    parede(c);
    nicho(c);
    trono(c);
    estandarte(c, 148);
    estandarte(c, 332);
    plataforma(c);
    coluna(c, 66);
    coluna(c, 414);
    for (const [x, y] of TOCHAS) {
        suporteDaTocha(c, x, y);
    }
    chao(c);

    // Escurece as bordas.
    const vinheta = c.createRadialGradient(240, 130, 90, 240, 130, 330);
    vinheta.addColorStop(0, "rgba(0,0,0,0)");
    vinheta.addColorStop(1, "rgba(0,0,0,0.6)");
    c.fillStyle = vinheta;
    c.fillRect(0, 0, LARGURA_TELA, ALTURA_TELA);
    return tela;
}

/** Fogo das tochas e o brilho que elas jogam na parede. */
export function desenharTochas(c: CanvasRenderingContext2D, tempo: number): void {
    TOCHAS.forEach(([x, y], i) => {
        const piscar = Math.sin(tempo * 0.25 + i * 1.7) * 0.5 + Math.sin(tempo * 0.61 + i) * 0.5;
        const brilho = c.createRadialGradient(x, y - 4, 2, x, y - 4, 52 + piscar * 6);
        brilho.addColorStop(0, "rgba(255,170,60,0.34)");
        brilho.addColorStop(1, "rgba(255,120,20,0)");
        c.fillStyle = brilho;
        c.fillRect(x - 70, y - 70, 140, 140);

        const altura = 14 + Math.round(piscar * 3);
        retangulo(c, x - 4, y - altura, 8, altura, "#C8382E");
        retangulo(c, x - 3, y - altura + 3, 6, altura - 3, "#F08A24");
        retangulo(c, x - 2, y - altura + 6, 4, altura - 6, "#FFD36B");
        retangulo(c, x - 1, y - altura - 3 + (Math.round(tempo / 4 + i) % 2), 2, 4, "#F08A24");
    });
}
