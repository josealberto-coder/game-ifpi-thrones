import type { IdGolpe, LutadorEmCampo } from "../index.js";

/*
 * Desenho de um lutador. Tudo é montado com quadradinhos inteiros (sem suavização) para parecer pixel-art.
 * As coordenadas são do lutador: x cresce para onde ele olha, y cresce para cima, e a origem fica entre os pés.
 */

interface P {
    x: number;
    y: number;
}

const p = (x: number, y: number): P => ({ x, y });
const somar = (a: P, b: P): P => p(a.x + b.x, a.y + b.y);
const misturar = (a: P, b: P, t: number): P => p(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const graus = (g: number): number => (g * Math.PI) / 180;

/** Quantos pontos da tela valem um ponto do jogo (a tela da luta é desenhada em dobro). */
export const ESCALA = 3;
/** Tamanho de cada ponto do desenho do lutador, em pontos do jogo (o lutador é desenhado 1/3 maior que a sua caixa de colisão). */
const PONTO = 2 / ESCALA;

let CONTORNO = "#0B0A0F";
/** Pinta tudo de branco (lutador acabou de levar um golpe). */
let branco = false;

interface Paleta {
    pele: string;
    roupa: string;
    sombra: string;
    luz: string;
    detalhe: string;
    bota: string;
    calca: string;
}

const PALETAS: Readonly<Record<string, Paleta>> = {
    Guerreiro: { pele: "#E0B48A", roupa: "#E8B923", sombra: "#A87414", luz: "#FFE48A", detalhe: "#B3262A", bota: "#C9961E", calca: "#8E5E14" },
    Mago: { pele: "#F0C8A0", roupa: "#2E5FB8", sombra: "#1E3F85", luz: "#5C92E0", detalhe: "#E0C068", bota: "#7A5230", calca: "#1E3F85" },
    Arqueiro: { pele: "#E0B890", roupa: "#3E8E3A", sombra: "#2A6228", luz: "#66B85A", detalhe: "#8A5A2B", bota: "#7A4E26", calca: "#4A7A34" },
    Assassino: { pele: "#C9A27E", roupa: "#2A2A32", sombra: "#16161C", luz: "#494955", detalhe: "#8A8A99", bota: "#16161C", calca: "#202028" },
    Vampiro: { pele: "#E4E2F0", roupa: "#1C1A22", sombra: "#0F0D13", luz: "#3E3848", detalhe: "#C42A2A", bota: "#0F0D13", calca: "#1C1A22" },
};

/** Quando o lutador leva um golpe, pisca de branco. */
const PALETA_BRANCA: Paleta = { pele: "#FFFFFF", roupa: "#FFFFFF", sombra: "#DDDDEE", luz: "#FFFFFF", detalhe: "#FFFFFF", bota: "#DDDDEE", calca: "#EEEEF8" };

/** Ângulos (em graus) da arma: guarda e, para cada golpe, [preparo, golpe]. 0 aponta para a frente, 90 para cima. */
interface ArmaAngulos {
    guarda: number;
    golpes: Partial<Record<IdGolpe, readonly [number, number]>>;
}

const ARMAS: Readonly<Record<string, ArmaAngulos>> = {
    Guerreiro: { guarda: 62, golpes: { ataque: [125, 4], forte: [150, -38], baixo: [20, -18], ascendente: [-40, 112], aereo: [60, -50], habilidade: [165, -42] } },
    Mago: { guarda: 98, golpes: { ataque: [145, 18], forte: [100, 30], baixo: [60, -8], ascendente: [-20, 125], aereo: [90, 12], habilidade: [60, 0] } },
    Arqueiro: { guarda: 90, golpes: { ascendente: [40, 115] } },
    Assassino: { guarda: 28, golpes: { ataque: [70, 0], forte: [120, -24], baixo: [10, -30], ascendente: [-30, 100], aereo: [20, -60], habilidade: [20, 0] } },
    Vampiro: { guarda: 0, golpes: {} },
};

// ---------------------------------------------------------------------------------------------
// Primitivas
// ---------------------------------------------------------------------------------------------

function ret(c: CanvasRenderingContext2D, x: number, y: number, l: number, a: number, cor: string): void {
    c.fillStyle = branco && cor !== CONTORNO ? "#FFFFFF" : cor;
    const x0 = Math.round(x);
    const y0 = Math.round(y);
    c.fillRect(x0, y0, Math.round(x + l) - x0, Math.round(y + a) - y0);
}

/** Retângulo com contorno escuro. */
function retC(c: CanvasRenderingContext2D, x: number, y: number, l: number, a: number, cor: string): void {
    ret(c, x - 1, y - 1, l + 2, a + 2, CONTORNO);
    ret(c, x, y, l, a, cor);
}

/** Linha grossa feita de quadradinhos, sem suavização. */
function linha(c: CanvasRenderingContext2D, a: P, b: P, espessura: number, cor: string): void {
    c.fillStyle = branco && cor !== CONTORNO ? "#FFFFFF" : cor;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const n = Math.max(Math.abs(dx), Math.abs(dy), 1);
    const metade = espessura / 2;
    for (let i = 0; i <= n; i++) {
        c.fillRect(Math.round(a.x + (dx * i) / n - metade), Math.round(a.y + (dy * i) / n - metade), espessura, espessura);
    }
}

function linhaC(c: CanvasRenderingContext2D, a: P, b: P, espessura: number, cor: string): void {
    linha(c, a, b, espessura + 2, CONTORNO);
    linha(c, a, b, espessura, cor);
}

/** Posição da junta (cotovelo ou joelho) de um membro de dois ossos que vai de `a` até `alvo`. */
function ik(a: P, alvo: P, l1: number, l2: number, lado: 1 | -1): { junta: P; fim: P } {
    const dx = alvo.x - a.x;
    const dy = alvo.y - a.y;
    const d = Math.hypot(dx, dy) || 0.001;
    const dc = Math.min(l1 + l2 - 0.5, Math.max(Math.abs(l1 - l2) + 0.5, d));
    const ux = dx / d;
    const uy = dy / d;
    const cos = (l1 * l1 + dc * dc - l2 * l2) / (2 * l1 * dc);
    const angulo = Math.acos(Math.max(-1, Math.min(1, cos)));
    const base = Math.atan2(uy, ux) + lado * angulo;
    return {
        junta: p(a.x + Math.cos(base) * l1, a.y + Math.sin(base) * l1),
        fim: p(a.x + ux * dc, a.y + uy * dc),
    };
}

// ---------------------------------------------------------------------------------------------
// Pose
// ---------------------------------------------------------------------------------------------

interface Pose {
    quadril: P;
    ombro: P;
    cabeca: P;
    maoF: P;
    maoT: P;
    peF: P;
    peT: P;
    /** Rotação do corpo todo em torno do quadril (corpo caindo ou deitado). */
    rot: number;
    armaAng: number;
    /** Quanto a arma ou a flecha está sendo puxada (0 a 1). */
    puxar: number;
    /** O golpe está acertando agora (0 a 1). */
    ext: number;
    id: IdGolpe | null;
    agachado: boolean;
}

const COMPRIMENTO_BRACO = 11;
const COMPRIMENTO_PERNA = 18;

function calcularPose(f: LutadorEmCampo, tempo: number): Pose {
    const classe = f.personagem.classe;
    const armas = ARMAS[classe] ?? ARMAS["Guerreiro"]!;
    const respira = Math.sin(tempo * 0.12 + f.indice * 2);

    let altura = 36 + respira * 0.8;
    let tronco = 24;
    let inclina = 0.06;
    let quadX = 0;
    let peF = p(9, 0);
    let peT = p(-9, 0);
    let guardaF = p(14, -5);
    let guardaT = p(7, -13);
    let cabecaX = 0;
    let cabecaY = 0;
    let rot = 0;
    let armaAng = armas.guarda;
    let puxar = 0;
    let ext = 0;
    let id: IdGolpe | null = null;
    let agachado = false;

    const agachar = (): void => {
        altura = 15;
        tronco = 21;
        inclina = 0.18;
        peF = p(13, 0);
        peT = p(-11, 0);
        guardaF = p(13, -9);
        guardaT = p(6, -15);
        agachado = true;
    };

    switch (f.estado) {
        case "andando": {
            const fase = f.caminhada * 0.22;
            const balanco = Math.sin(fase);
            peF = p(9 + balanco * 9, Math.max(0, Math.cos(fase)) * 3.5);
            peT = p(-9 - balanco * 9, Math.max(0, -Math.cos(fase)) * 3.5);
            altura += Math.abs(balanco) * -1.2;
            break;
        }
        case "agachado":
            agachar();
            break;
        case "bloqueando":
            if (f.agachado) {
                agachar();
            }
            inclina = 0.12;
            guardaF = f.agachado ? p(11, 0) : p(12, 8);
            guardaT = f.agachado ? p(8, -4) : p(8, 2);
            quadX = -1;
            break;
        case "pulando": {
            altura = 30;
            const subindo = f.vy > 0;
            peF = p(10, subindo ? 14 : 7);
            peT = p(-6, subindo ? 10 : 4);
            guardaF = p(13, 3);
            guardaT = p(5, 9);
            break;
        }
        case "ferido":
            inclina = -0.3;
            quadX = -2;
            guardaF = p(-3, 5);
            guardaT = p(-11, -6);
            cabecaX = -4;
            peF = p(11, 0);
            peT = p(-8, 0);
            break;
        case "derrubado":
        case "nocauteado":
            if (f.y > 0) {
                rot = Math.min(1.3, 0.25 + f.quadros * 0.09);
                altura = 30;
                guardaF = p(-6, 6);
                guardaT = p(-10, -4);
                peF = p(12, -2);
                peT = p(2, 6);
            } else {
                rot = Math.PI / 2;
                altura = 7;
                guardaF = p(-8, 8);
                guardaT = p(-4, -8);
                peF = p(12, 0);
                peT = p(-2, 0);
            }
            break;
        case "levantando": {
            const t = Math.min(1, f.quadros / 18);
            rot = (Math.PI / 2) * (1 - t);
            altura = lerp(7, 36, t);
            guardaF = p(10, -4);
            guardaT = p(4, -10);
            break;
        }
        case "de-joelhos":
            altura = 21;
            tronco = 20;
            inclina = 0.5;
            peF = p(15, 0);
            peT = p(-8, 5);
            guardaF = p(5, -21);
            guardaT = p(-2, -21);
            cabecaX = 3;
            cabecaY = -3;
            break;
        case "vitoria":
            altura += Math.abs(Math.sin(f.quadros * 0.18)) * 3;
            guardaF = p(9, 22);
            guardaT = p(-7, 22);
            armaAng = 80;
            inclina = -0.06;
            break;
        case "finalizando":
            inclina = -0.12;
            guardaF = p(15, 20);
            guardaT = p(-9, 19);
            armaAng = 78;
            altura += Math.sin(f.quadros * 0.3) * 1.2;
            break;
        case "atacando":
            if (f.golpe !== null) {
                id = f.golpe.id;
                const q = f.quadros;
                const fimAtivo = f.inicio + f.ativo;
                const raw = q <= f.inicio ? -0.4 * Math.min(1, q / Math.max(1, f.inicio)) : q <= fimAtivo ? 1 : Math.max(0, 1 - (q - fimAtivo) / Math.max(1, f.recuperacao));
                ext = Math.max(0, raw);
                puxar = Math.max(0, -raw) / 0.4;
                const e = ext;
                const prep = puxar;
                const [pre, bat] = armas.golpes[id] ?? [armas.guarda, armas.guarda];
                armaAng = prep > 0 ? lerp(armas.guarda, pre, prep) : lerp(armas.guarda, bat, e);

                switch (id) {
                    case "ataque":
                        if (classe === "Arqueiro") {
                            guardaF = p(18, -2);
                            guardaT = misturar(p(10, -3), p(-5, -1), prep);
                            quadX = -2 * prep;
                            inclina = 0.04;
                            armaAng = 90;
                        } else {
                            quadX = 8 * e - 3 * prep;
                            inclina = 0.06 + 0.14 * e - 0.1 * prep;
                            guardaF = prep > 0 ? misturar(guardaF, p(-6, 2), prep) : misturar(guardaF, p(20, -6), e);
                            cabecaX = classe === "Vampiro" ? 4 * e : 0;
                        }
                        break;
                    case "forte":
                        if (classe === "Arqueiro") {
                            peF = prep > 0 ? misturar(peF, p(2, 20), prep) : misturar(peF, p(34, 50), e);
                            inclina = 0.06 - 0.26 * e;
                            quadX = -3 * e;
                            guardaF = p(10, 3);
                            guardaT = p(-8, 7);
                        } else if (classe === "Guerreiro") {
                            quadX = 6 * e;
                            inclina = prep > 0 ? 0.06 - 0.14 * prep : 0.06 + 0.26 * e;
                            guardaF = prep > 0 ? misturar(guardaF, p(3, 34), prep) : misturar(guardaF, p(19, -24), e);
                            guardaT = prep > 0 ? p(2, 30) : misturar(guardaT, p(12, -20), e);
                        } else {
                            quadX = 7 * e - 3 * prep;
                            inclina = 0.06 + 0.18 * e - 0.1 * prep;
                            guardaF = prep > 0 ? misturar(guardaF, p(-5, 10), prep) : misturar(guardaF, p(21, classe === "Mago" ? 2 : 8), e);
                            guardaT = classe === "Mago" && e > 0 ? misturar(guardaT, p(15, 0), e) : guardaT;
                        }
                        break;
                    case "baixo":
                        agachar();
                        if (classe === "Arqueiro") {
                            peF = misturar(peF, p(31, 3), e);
                        } else {
                            guardaF = prep > 0 ? p(6, -14) : misturar(p(13, -9), p(22, -17), e);
                        }
                        inclina = 0.22 + 0.1 * e;
                        break;
                    case "ascendente": {
                        const sobe = prep > 0 ? 0 : e;
                        altura = lerp(15, 36, sobe);
                        tronco = lerp(21, 24, sobe);
                        inclina = lerp(0.2, -0.06, sobe);
                        peF = p(lerp(13, 9, sobe), 0);
                        peT = p(lerp(-11, -9, sobe), 0);
                        guardaF = misturar(p(11, -22), p(10, 36), sobe);
                        guardaT = misturar(p(6, -16), p(6, 20), sobe);
                        agachado = sobe < 0.5;
                        break;
                    }
                    case "aereo":
                        altura = 30;
                        peF = misturar(p(10, 12), p(24, 5), e);
                        peT = p(-6, 14);
                        guardaF = p(16, -6);
                        guardaT = p(6, 4);
                        inclina = 0.15;
                        break;
                    case "habilidade":
                        poseDeHabilidade(classe, e, prep, (campos) => {
                            quadX = campos.quadX ?? quadX;
                            inclina = campos.inclina ?? inclina;
                            guardaF = campos.guardaF ?? guardaF;
                            guardaT = campos.guardaT ?? guardaT;
                            peF = campos.peF ?? peF;
                            peT = campos.peT ?? peT;
                            cabecaX = campos.cabecaX ?? cabecaX;
                        });
                        break;
                }
            }
            break;
        default:
            break;
    }

    const quadril = p(quadX, altura);
    const ombro = somar(quadril, p(Math.sin(inclina) * tronco, Math.cos(inclina) * tronco));
    const cabeca = somar(ombro, p(Math.sin(inclina) * 8 + 1 + cabecaX, Math.cos(inclina) * 8 + 1 + cabecaY));
    return {
        quadril, ombro, cabeca,
        maoF: somar(ombro, guardaF),
        maoT: somar(ombro, guardaT),
        peF, peT, rot, armaAng, puxar, ext, id, agachado,
    };
}

interface CamposDePose {
    quadX?: number;
    inclina?: number;
    guardaF?: P;
    guardaT?: P;
    peF?: P;
    peT?: P;
    cabecaX?: number;
}

function poseDeHabilidade(classe: string, e: number, prep: number, aplicar: (campos: CamposDePose) => void): void {
    switch (classe) {
        case "Guerreiro":
            aplicar({
                quadX: 12 * e,
                inclina: prep > 0 ? 0.06 - 0.16 * prep : 0.06 + 0.3 * e,
                guardaF: prep > 0 ? misturar(p(14, -5), p(3, 38), prep) : misturar(p(14, -5), p(22, -28), e),
                guardaT: prep > 0 ? misturar(p(7, -13), p(-2, 36), prep) : misturar(p(7, -13), p(14, -24), e),
            });
            break;
        case "Mago":
            aplicar({
                quadX: -2 * prep,
                inclina: 0.1,
                guardaF: misturar(p(14, -5), p(24, -2), Math.max(e, prep * 0.6)),
                guardaT: misturar(p(7, -13), p(18, -5), Math.max(e, prep * 0.6)),
            });
            break;
        case "Arqueiro":
            aplicar({
                quadX: -3 * prep,
                inclina: 0.02,
                guardaF: p(20, -1),
                guardaT: misturar(p(10, -3), p(-7, -1), prep),
            });
            break;
        case "Assassino":
            aplicar({
                quadX: 14 * e - 3 * prep,
                inclina: 0.06 + 0.5 * e - 0.1 * prep,
                peF: misturar(p(9, 0), p(30, 0), e),
                peT: misturar(p(-9, 0), p(-20, 0), e),
                guardaF: misturar(p(14, -5), p(27, -8), e),
                guardaT: misturar(p(7, -13), p(-6, 2), e),
            });
            break;
        default:
            aplicar({
                quadX: 8 * e,
                inclina: 0.06 + 0.4 * e - 0.12 * prep,
                cabecaX: 6 * e,
                guardaF: misturar(p(14, -5), p(24, -4), e),
                guardaT: misturar(p(7, -13), p(18, -9), e),
            });
            break;
    }
}

// ---------------------------------------------------------------------------------------------
// Desenho em alta resolução: o corpo é desenhado com o dobro de pontos (1 ponto = meio pixel do
// jogo), então as coordenadas daqui para baixo são "dobradas" em relação à pose.
// ---------------------------------------------------------------------------------------------

type Tom = readonly [base: string, luz: string, sombra: string];

const OURO: Tom = ["#E8B923", "#FFE9A0", "#A87414"];
const OURO_ESC: Tom = ["#B8841A", "#E8B923", "#7A4F0C"];
const VERM: Tom = ["#B3262A", "#E85A50", "#6E1418"];
const COURO: Tom = ["#6A4A24", "#9A7038", "#35240F"];
const ACO: Tom = ["#C9D0DC", "#FFFFFF", "#7C879A"];
const AZUL: Tom = ["#2E5FB8", "#6A9CE8", "#1B3A7C"];
const VERDE: Tom = ["#3E8E3A", "#72C262", "#25581F"];
const CALCA_VERDE: Tom = ["#4C7C34", "#6EA64C", "#2E5020"];
const MARROM: Tom = ["#7A4E26", "#B07A40", "#43280F"];
const CINZA: Tom = ["#2C2C35", "#55556A", "#15151B"];
const CINZA_CLARO: Tom = ["#5A5A68", "#8A8A9C", "#34343E"];
const CASACA: Tom = ["#1E1B25", "#413A4F", "#0E0C12"];
const PELE: Tom = ["#E8BE94", "#F8DDB8", "#B98A62"];
const PELE_PALIDA: Tom = ["#E6E4F2", "#FFFFFF", "#A9A5C0"];
const BRANCO: Tom = ["#ECECF4", "#FFFFFF", "#A8AABF"];

function poli(c: CanvasRenderingContext2D, pts: readonly P[], cor: string): void {
    let minY = Infinity;
    let maxY = -Infinity;
    for (const q of pts) {
        minY = Math.min(minY, q.y);
        maxY = Math.max(maxY, q.y);
    }
    for (let y = Math.floor(minY); y <= Math.ceil(maxY); y++) {
        const yy = y + 0.5;
        const xs: number[] = [];
        for (let i = 0; i < pts.length; i++) {
            const a = pts[i]!;
            const b = pts[(i + 1) % pts.length]!;
            if ((a.y <= yy && b.y > yy) || (b.y <= yy && a.y > yy)) {
                xs.push(a.x + ((yy - a.y) / (b.y - a.y)) * (b.x - a.x));
            }
        }
        xs.sort((m, n) => m - n);
        for (let k = 0; k + 1 < xs.length; k += 2) {
            ret(c, xs[k]!, y, xs[k + 1]! - xs[k]!, 1, cor);
        }
    }
}

/** Polígono com contorno escuro. */
function poliC(c: CanvasRenderingContext2D, pts: readonly P[], cor: string): void {
    for (let i = 0; i < pts.length; i++) {
        linha(c, pts[i]!, pts[(i + 1) % pts.length]!, 3, CONTORNO);
    }
    poli(c, pts, cor);
}

function fita(c: CanvasRenderingContext2D, pts: readonly P[], esp: number, cor: string): void {
    for (let i = 0; i + 1 < pts.length; i++) {
        linha(c, pts[i]!, pts[i + 1]!, esp, cor);
    }
}

function disco(c: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number, cor: string): void {
    for (let dy = -ry; dy <= ry; dy++) {
        const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (dy * dy) / (ry * ry + 0.01))));
        ret(c, cx - w, cy + dy, 2 * w, 1, cor);
    }
}

function discoC(c: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number, tom: Tom): void {
    disco(c, cx, cy, rx + 1, ry + 1, CONTORNO);
    disco(c, cx, cy, rx, ry, tom[0]);
    disco(c, cx - rx * 0.25, cy + ry * 0.3, rx * 0.6, ry * 0.5, tom[1]);
    disco(c, cx + rx * 0.2, cy - ry * 0.6, rx * 0.7, ry * 0.3, tom[2]);
}

/** Osso de um membro, com luz em cima e sombra embaixo. */
function osso(c: CanvasRenderingContext2D, a: P, b: P, esp: number, t: Tom): void {
    linha(c, a, b, esp + 3, CONTORNO);
    linha(c, a, b, esp, t[0]);
    const f = Math.max(1, Math.round(esp * 0.28));
    linha(c, p(a.x, a.y + esp * 0.28), p(b.x, b.y + esp * 0.28), f, t[1]);
    linha(c, p(a.x, a.y - esp * 0.32), p(b.x, b.y - esp * 0.32), f, t[2]);
}

interface EstiloDeBraco {
    manga: Tom;
    ante: Tom;
    luva: Tom;
    esp: number;
    mao: number;
}

const ESTILO_BRACO: Readonly<Record<string, EstiloDeBraco>> = {
    Guerreiro: { manga: OURO, ante: OURO, luva: COURO, esp: 12, mao: 11 },
    Mago: { manga: AZUL, ante: AZUL, luva: PELE, esp: 12, mao: 8 },
    Arqueiro: { manga: VERDE, ante: MARROM, luva: PELE, esp: 10, mao: 8 },
    Assassino: { manga: CINZA, ante: CINZA_CLARO, luva: CINZA, esp: 10, mao: 8 },
    Vampiro: { manga: CASACA, ante: CASACA, luva: PELE_PALIDA, esp: 10, mao: 8 },
};

function braco(c: CanvasRenderingContext2D, ombro: P, mao: P, classe: string): { fim: P } {
    const e = ESTILO_BRACO[classe] ?? ESTILO_BRACO["Guerreiro"]!;
    const r = ik(ombro, mao, 22, 22, -1);
    osso(c, ombro, r.junta, e.esp, e.manga);
    osso(c, r.junta, r.fim, e.esp - 1, e.ante);
    const m = misturar(r.junta, r.fim, 0.62);
    switch (classe) {
        case "Guerreiro":
            discoC(c, r.junta.x, r.junta.y, 6, 6, OURO);
            retC(c, m.x - 6, m.y - 5, 12, 10, OURO_ESC[0]);
            ret(c, m.x - 5, m.y + 2, 10, 2, OURO[1]);
            break;
        case "Mago":
            // Manga larga com punho dourado.
            retC(c, m.x - 7, m.y - 6, 14, 12, AZUL[0]);
            ret(c, m.x - 6, m.y + 3, 12, 2, AZUL[1]);
            ret(c, m.x - 7, m.y - 6, 14, 2, "#E0C068");
            break;
        case "Arqueiro":
            retC(c, m.x - 6, m.y - 5, 12, 10, MARROM[0]);
            ret(c, m.x - 5, m.y + 1, 10, 1, MARROM[1]);
            ret(c, m.x - 5, m.y - 2, 10, 1, MARROM[2]);
            ret(c, m.x - 1, m.y - 1, 2, 2, "#E0C068");
            break;
        case "Assassino":
            for (let i = 0; i < 3; i++) {
                ret(c, m.x - 6, m.y - 5 + i * 4, 12, 2, CINZA_CLARO[1]);
                ret(c, m.x - 6, m.y - 3 + i * 4, 12, 1, CINZA_CLARO[2]);
            }
            break;
        default:
            retC(c, m.x - 6, m.y - 5, 12, 5, "#D9B66A");
            ret(c, m.x - 6, m.y - 6, 12, 2, "#F2F0F8");
            ret(c, m.x - 6, m.y, 12, 1, "#B3262A");
            break;
    }
    // Mão.
    const h = r.fim;
    const tm = e.mao;
    retC(c, h.x - tm / 2, h.y - tm / 2, tm, tm, e.luva[0]);
    ret(c, h.x - tm / 2 + 1, h.y + tm / 2 - 3, tm - 2, 2, e.luva[1]);
    ret(c, h.x - tm / 2 + 1, h.y - tm / 2 + 1, tm - 2, 1, e.luva[2]);
    if (classe === "Guerreiro" || classe === "Assassino") {
        for (let i = 1; i < 3; i++) {
            ret(c, h.x - tm / 2 + i * (tm / 3), h.y - tm / 2 + 1, 1, tm - 2, e.luva[2]);
        }
    }
    return { fim: r.fim };
}

function bota(c: CanvasRenderingContext2D, pe: P, t: Tom, ponta: number): void {
    poliC(c, [p(pe.x - 7, pe.y + 14), p(pe.x + 7, pe.y + 14), p(pe.x + 8, pe.y + 6), p(pe.x + ponta, pe.y + 3), p(pe.x + ponta + 2, pe.y - 2), p(pe.x + ponta, pe.y - 5), p(pe.x - 8, pe.y - 5)], t[0]);
    ret(c, pe.x - 7, pe.y - 4, ponta + 14, 3, t[2]);
    ret(c, pe.x - 5, pe.y + 10, 10, 2, t[1]);
    ret(c, pe.x + 6, pe.y + 2, ponta - 5, 2, t[1]);
}

function perna(c: CanvasRenderingContext2D, quadril: P, pe: P, esp: number, classe: string): void {
    const r = ik(quadril, pe, 36, 36, 1);
    const calca: Tom = classe === "Guerreiro" ? OURO : classe === "Arqueiro" ? CALCA_VERDE : classe === "Mago" ? AZUL : classe === "Assassino" ? CINZA : CASACA;
    const tBota: Tom = classe === "Guerreiro" ? OURO_ESC : classe === "Arqueiro" ? MARROM : classe === "Mago" ? ["#6E6A74", "#9A96A2", "#3A3840"] : classe === "Assassino" ? CINZA : CASACA;
    osso(c, quadril, r.junta, esp, calca);
    osso(c, r.junta, r.fim, esp - 1, classe === "Guerreiro" ? OURO : calca);
    const baixo = misturar(r.junta, r.fim, 0.55);
    switch (classe) {
        case "Guerreiro":
            discoC(c, r.junta.x + 1, r.junta.y, 8, 8, OURO);
            ret(c, r.junta.x - 1, r.junta.y - 1, 3, 3, "#FFFFFF");
            ret(c, baixo.x - esp / 2, baixo.y - 1, esp, 2, OURO_ESC[2]);
            ret(c, baixo.x - esp / 2 + 2, baixo.y + 3, esp - 4, 1, OURO[1]);
            break;
        case "Arqueiro":
            retC(c, r.fim.x - 8, r.fim.y + 8, 16, 8, MARROM[0]);
            ret(c, r.fim.x - 7, r.fim.y + 13, 14, 2, MARROM[1]);
            ret(c, r.fim.x - 7, r.fim.y + 9, 14, 1, MARROM[2]);
            ret(c, r.fim.x + 2, r.fim.y + 4, 2, 4, "#E8D8B0");
            ret(c, r.fim.x + 2, r.fim.y + 6, 6, 1, "#E8D8B0");
            break;
        case "Assassino":
            for (let i = 0; i < 4; i++) {
                ret(c, r.fim.x - 7, r.fim.y + 7 + i * 4, 14, 2, CINZA_CLARO[1]);
                ret(c, r.fim.x - 7, r.fim.y + 6 + i * 4, 14, 1, CINZA_CLARO[2]);
            }
            break;
        case "Vampiro":
            ret(c, r.fim.x - 7, r.fim.y + 12, 14, 2, "#413A4F");
            retC(c, r.fim.x + 1, r.fim.y + 7, 6, 5, "#C9CED6");
            ret(c, r.fim.x + 3, r.fim.y + 8, 2, 3, "#6A6E7C");
            break;
        default:
            break;
    }
    bota(c, r.fim, tBota, classe === "Assassino" ? 14 : 18);
}

// ---- Torso --------------------------------------------------------------------------------

interface Quadro {
    T: (a: number, b: number) => P;
    len: number;
}

function quadroDoTronco(pose: Pose): Quadro {
    const dx = pose.ombro.x - pose.quadril.x;
    const dy = pose.ombro.y - pose.quadril.y;
    const len = Math.hypot(dx, dy) || 1;
    const u = p(dx / len, dy / len);
    const n = p(u.y, -u.x);
    const q = pose.quadril;
    return { T: (a, b) => p(q.x + n.x * a + u.x * b, q.y + n.y * a + u.y * b), len };
}

function tronco(c: CanvasRenderingContext2D, classe: string, pose: Pose, tempo: number): void {
    const { T, len } = quadroDoTronco(pose);
    const s = len / 48;
    const B = (b: number): number => b * s;
    switch (classe) {
        case "Guerreiro": {
            // Saiote vermelho com barra dourada.
            poliC(c, [T(-12, B(4)), T(13, B(4)), T(14, B(-16)), T(8, B(-20)), T(2, B(-16)), T(-5, B(-21)), T(-12, B(-16))], VERM[0]);
            poli(c, [T(-12, B(4)), T(-6, B(4)), T(-6, B(-18)), T(-12, B(-16))], VERM[2]);
            fita(c, [T(2, B(2)), T(3, B(-14))], 1, VERM[1]);
            fita(c, [T(8, B(2)), T(9, B(-16))], 1, VERM[2]);
            fita(c, [T(-12, B(-15)), T(-5, B(-20)), T(2, B(-15)), T(8, B(-19)), T(14, B(-15))], 2, "#E8B923");
            // Placas da cintura.
            poliC(c, [T(-13, B(2)), T(14, B(2)), T(13, B(13)), T(-12, B(13))], OURO[0]);
            for (const b of [5, 9]) {
                fita(c, [T(-13, B(b)), T(14, B(b))], 1, OURO[2]);
                fita(c, [T(-13, B(b + 1)), T(14, B(b + 1))], 1, OURO[1]);
            }
            // Cinto e fivela.
            poliC(c, [T(-13, B(10)), T(14, B(10)), T(14, B(15)), T(-13, B(15))], COURO[0]);
            discoC(c, T(4, B(12)).x, T(4, B(12)).y, 5, 5, OURO);
            // Peitoral.
            poliC(c, [T(-13, B(14)), T(15, B(14)), T(16, B(34)), T(11, B(45)), T(-9, B(45)), T(-14, B(34))], OURO[0]);
            poli(c, [T(-13, B(14)), T(-4, B(14)), T(-4, B(44)), T(-9, B(45)), T(-14, B(34))], OURO[2]);
            poli(c, [T(7, B(16)), T(14, B(16)), T(15, B(33)), T(11, B(43)), T(7, B(43))], OURO[1]);
            fita(c, [T(3, B(15)), T(3, B(43))], 2, OURO[1]);
            fita(c, [T(-4, B(24)), T(14, B(28))], 1, OURO[2]);
            fita(c, [T(-4, B(32)), T(13, B(35))], 1, OURO[2]);
            // Gravuras do peitoral e rebites.
            fita(c, [T(-4, B(38)), T(8, B(41)), T(14, B(37))], 1, OURO[2]);
            fita(c, [T(-4, B(20)), T(14, B(23))], 1, OURO[1]);
            for (const [a, b] of [[-8, 18], [12, 18], [-8, 40], [12, 36]] as const) {
                ret(c, T(a, B(b)).x, T(a, B(b)).y, 2, 2, "#FFFFFF");
            }
            for (const a of [-9, -3, 9]) {
                ret(c, T(a, B(12)).x, T(a, B(12)).y, 2, 2, OURO[1]);
            }
            fita(c, [T(-2, B(-4)), T(-1, B(-17))], 1, VERM[2]);
            fita(c, [T(5, B(-3)), T(6, B(-17))], 1, VERM[1]);
            // Gola.
            poliC(c, [T(-10, B(43)), T(12, B(43)), T(11, B(52)), T(-8, B(52))], OURO[0]);
            ret(c, T(-6, B(50)).x, T(-6, B(50)).y, 14, 2, OURO[1]);
            ret(c, T(8, B(46)).x, T(8, B(46)).y, 2, 2, "#FFFFFF");
            break;
        }
        case "Mago": {
            // Túnica comprida, com pregas, barra dourada, cinto e fivela.
            const barra = (a: number): P => p(pose.quadril.x + a, pose.quadril.y - 52);
            poliC(c, [T(-11, B(46)), T(12, B(46)), T(14, B(10)), barra(22), barra(-20), T(-14, B(10))], AZUL[0]);
            poli(c, [T(-14, B(10)), T(-5, B(10)), T(-5, B(46)), T(-11, B(46))], AZUL[2]);
            poli(c, [barra(-20), barra(-6), p(pose.quadril.x - 4, pose.quadril.y), T(-14, B(10))], AZUL[2]);
            poli(c, [T(6, B(14)), T(13, B(14)), T(12, B(44)), T(7, B(44))], AZUL[1]);
            for (const a of [-12, -4, 6, 14]) {
                fita(c, [T(a * 0.6, B(8)), barra(a)], 1, AZUL[2]);
            }
            fita(c, [barra(-20), barra(22)], 3, "#E0C068");
            fita(c, [p(barra(-20).x, barra(-20).y + 4), p(barra(22).x, barra(22).y + 4)], 1, "#9A7A30");
            for (let i = 0; i < 9; i++) {
                const q = barra(-18 + i * 4.5);
                ret(c, q.x, q.y + 7, 2, 4, "#E0C068");
                ret(c, q.x - 1, q.y + 9, 4, 1, "#E0C068");
            }
            fita(c, [T(-12, B(30)), T(-10, B(12))], 1, AZUL[2]);
            fita(c, [T(11, B(34)), T(12, B(12))], 1, AZUL[1]);
            poliC(c, [T(-13, B(12)), T(14, B(12)), T(14, B(17)), T(-13, B(17))], MARROM[0]);
            ret(c, T(-13, B(15)).x, T(-13, B(15)).y, 27, 1, MARROM[1]);
            retC(c, T(2, B(11)).x, T(2, B(11)).y, 9, 8, "#C9CED6");
            ret(c, T(4, B(13)).x, T(4, B(13)).y, 5, 4, "#5A4636");
            // Capuz caído sobre os ombros.
            poliC(c, [T(-14, B(43)), T(15, B(43)), T(16, B(52)), T(-12, B(52))], AZUL[1]);
            fita(c, [T(-14, B(44)), T(15, B(44))], 2, "#E0C068");
            break;
        }
        case "Arqueiro": {
            // Túnica verde com barra serrilhada, cinto, bolsa e tira de couro cruzada.
            poliC(c, [T(-12, B(46)), T(12, B(46)), T(13, B(10)), T(14, B(-12)), T(8, B(-8)), T(2, B(-16)), T(-4, B(-9)), T(-10, B(-16)), T(-14, B(-8)), T(-12, B(10))], VERDE[0]);
            poli(c, [T(-13, B(10)), T(-5, B(10)), T(-5, B(46)), T(-12, B(46))], VERDE[2]);
            poli(c, [T(6, B(14)), T(12, B(14)), T(12, B(44)), T(6, B(44))], VERDE[1]);
            fita(c, [T(-1, B(12)), T(0, B(-8))], 1, VERDE[2]);
            fita(c, [T(7, B(10)), T(8, B(-8))], 1, VERDE[2]);
            // Costuras e remendo.
            for (let i = 0; i < 6; i++) {
                ret(c, T(1, B(16 + i * 5)).x, T(1, B(16 + i * 5)).y, 2, 3, VERDE[2]);
            }
            fita(c, [T(-10, B(30)), T(-5, B(26))], 1, VERDE[1]);
            fita(c, [T(-10, B(24)), T(-6, B(21))], 1, VERDE[2]);
            // Cinto, fivela e bolsa.
            poliC(c, [T(-13, B(9)), T(14, B(9)), T(14, B(14)), T(-13, B(14))], MARROM[0]);
            ret(c, T(-13, B(12)).x, T(-13, B(12)).y, 27, 1, MARROM[1]);
            retC(c, T(3, B(9)).x, T(3, B(9)).y, 8, 7, "#E0C068");
            ret(c, T(5, B(11)).x, T(5, B(11)).y, 4, 3, MARROM[2]);
            poliC(c, [T(-11, B(8)), T(-3, B(8)), T(-3, B(-2)), T(-11, B(-2))], MARROM[0]);
            ret(c, T(-11, B(5)).x, T(-11, B(5)).y, 8, 1, MARROM[1]);
            // Tira em diagonal e gola.
            fita(c, [T(-8, B(46)), T(10, B(12))], 5, CONTORNO);
            fita(c, [T(-8, B(46)), T(10, B(12))], 3, MARROM[0]);
            fita(c, [T(-7, B(46)), T(11, B(12))], 1, MARROM[1]);
            poliC(c, [T(-12, B(43)), T(13, B(43)), T(14, B(51)), T(-12, B(51))], VERDE[1]);
            fita(c, [T(-12, B(44)), T(13, B(44))], 2, VERDE[2]);
            break;
        }
        case "Assassino": {
            // Roupa escura em camadas, faixas cruzadas, obi com bolsas e cachecol no pescoço.
            poliC(c, [T(-12, B(46)), T(12, B(46)), T(13, B(8)), T(12, B(-8)), T(-12, B(-8)), T(-13, B(8))], CINZA[0]);
            poli(c, [T(-13, B(8)), T(-5, B(8)), T(-5, B(46)), T(-12, B(46))], CINZA[2]);
            poli(c, [T(7, B(10)), T(12, B(10)), T(12, B(44)), T(7, B(44))], CINZA[1]);
            fita(c, [T(-9, B(46)), T(11, B(8))], 6, CONTORNO);
            fita(c, [T(-9, B(46)), T(11, B(8))], 4, CINZA_CLARO[0]);
            fita(c, [T(-8, B(46)), T(12, B(8))], 1, CINZA_CLARO[1]);
            fita(c, [T(9, B(46)), T(-11, B(10))], 4, CONTORNO);
            fita(c, [T(9, B(46)), T(-11, B(10))], 2, CINZA_CLARO[2]);
            retC(c, T(0, B(28)).x - 2, T(0, B(28)).y - 2, 5, 5, "#8A8A99");
            poliC(c, [T(-13, B(2)), T(14, B(2)), T(14, B(11)), T(-13, B(11))], CINZA[2]);
            ret(c, T(-13, B(9)).x, T(-13, B(9)).y, 27, 1, CINZA[1]);
            retC(c, T(2, B(3)).x, T(2, B(3)).y, 8, 7, "#8A8A99");
            poliC(c, [T(-12, B(0)), T(-4, B(0)), T(-4, B(-10)), T(-12, B(-10))], CINZA[1]);
            fita(c, [T(-10, B(36)), T(-4, B(22))], 1, CINZA[1]);
            fita(c, [T(2, B(40)), T(8, B(26))], 1, CINZA[1]);
            fita(c, [T(-6, B(18)), T(8, B(14))], 1, CINZA[2]);
            for (const a of [-9, 0, 9]) {
                ret(c, T(a, B(4)).x, T(a, B(4)).y, 2, 2, "#B8B8C8");
            }
            poliC(c, [T(-14, B(41)), T(15, B(41)), T(16, B(52)), T(-12, B(52))], CINZA_CLARO[0]);
            fita(c, [T(-14, B(46)), T(16, B(46))], 1, CINZA_CLARO[2]);
            fita(c, [T(-14, B(49)), T(16, B(49))], 1, CINZA_CLARO[1]);
            break;
        }
        default: {
            // Vampiro: casaca preta com bordado dourado, colete vermelho, botões e gravata branca.
            poliC(c, [T(-12, B(47)), T(12, B(47)), T(13, B(8)), T(14, B(-12)), T(8, B(-20)), T(-6, B(-18)), T(-14, B(-14)), T(-13, B(8))], CASACA[0]);
            poli(c, [T(-13, B(8)), T(-4, B(8)), T(-4, B(47)), T(-12, B(47))], CASACA[2]);
            poli(c, [T(8, B(10)), T(13, B(10)), T(12, B(45)), T(8, B(45))], CASACA[1]);
            poliC(c, [T(0, B(46)), T(10, B(46)), T(9, B(8)), T(1, B(8))], VERM[0]);
            poli(c, [T(0, B(46)), T(3, B(46)), T(3, B(8)), T(1, B(8))], VERM[2]);
            fita(c, [T(0, B(46)), T(-1, B(8))], 2, "#D9B66A");
            fita(c, [T(11, B(46)), T(10, B(8))], 2, "#D9B66A");
            fita(c, [T(1, B(8)), T(-4, B(-16))], 1, "#D9B66A");
            for (let i = 0; i < 4; i++) {
                const q = T(5, B(14 + i * 8));
                disco(c, q.x, q.y, 2, 2, "#F2D888");
            }
            // Bordado dourado.
            for (let i = 0; i < 4; i++) {
                fita(c, [T(-10, B(14 + i * 8)), T(-7, B(17 + i * 8)), T(-4, B(14 + i * 8))], 1, "#D9B66A");
            }
            fita(c, [T(-12, B(40)), T(-6, B(44)), T(-2, B(40))], 1, "#D9B66A");
            // Cinto e fivela.
            poliC(c, [T(-13, B(2)), T(14, B(2)), T(14, B(8)), T(-13, B(8))], "#2A2632");
            retC(c, T(2, B(2)).x, T(2, B(2)).y, 8, 6, "#D9B66A");
            // Gravata e broche.
            poliC(c, [T(-2, B(48)), T(12, B(48)), T(10, B(34)), T(4, B(30)), T(0, B(36))], BRANCO[0]);
            fita(c, [T(2, B(46)), T(6, B(34))], 1, BRANCO[2]);
            fita(c, [T(8, B(46)), T(8, B(36))], 1, BRANCO[2]);
            disco(c, T(5, B(37)).x, T(5, B(37)).y, 2, 2, "#C42A2A");
            // Aba da casaca com debrum.
            fita(c, [T(-12, B(-14)), T(-6, B(-17)), T(8, B(-19)), T(14, B(-12))], 2, "#D9B66A");
            break;
        }
    }
    void tempo;
}

function ombreira(c: CanvasRenderingContext2D, classe: string, ombro: P): void {
    if (classe === "Guerreiro") {
        // Ombreira dourada em três lâminas.
        discoC(c, ombro.x + 1, ombro.y - 2, 14, 11, OURO);
        fita(c, [p(ombro.x - 10, ombro.y - 3), p(ombro.x + 12, ombro.y - 3)], 1, OURO[2]);
        fita(c, [p(ombro.x - 9, ombro.y - 8), p(ombro.x + 11, ombro.y - 8)], 1, OURO[2]);
        ret(c, ombro.x - 1, ombro.y + 4, 3, 3, "#FFFFFF");
        disco(c, ombro.x + 8, ombro.y - 2, 1, 1, OURO[1]);
    } else if (classe === "Assassino") {
        retC(c, ombro.x - 9, ombro.y - 8, 20, 10, CINZA_CLARO[0]);
        ret(c, ombro.x - 8, ombro.y - 1, 18, 2, CINZA_CLARO[1]);
        ret(c, ombro.x - 8, ombro.y - 7, 18, 2, CINZA_CLARO[2]);
        ret(c, ombro.x + 6, ombro.y - 5, 2, 2, "#8A8A99");
    } else if (classe === "Vampiro") {
        retC(c, ombro.x - 8, ombro.y - 7, 18, 8, CASACA[0]);
        ret(c, ombro.x - 7, ombro.y - 1, 16, 1, "#D9B66A");
        ret(c, ombro.x - 7, ombro.y - 6, 16, 1, "#D9B66A");
    }
}

// ---- Cabeça -------------------------------------------------------------------------------

function cabeca(c: CanvasRenderingContext2D, classe: string, h: P, tempo: number): void {
    const H = (a: number, b: number): P => p(h.x + a, h.y + b);
    switch (classe) {
        case "Guerreiro": {
            // Pluma vermelha.
            poliC(c, [H(-2, 14), H(4, 24), H(-6, 32), H(-20, 32), H(-30, 24), H(-35, 12), H(-32, 2), H(-26, 10), H(-18, 16), H(-8, 14)], VERM[0]);
            fita(c, [H(-2, 18), H(-12, 26), H(-24, 24), H(-30, 14)], 2, VERM[1]);
            fita(c, [H(-4, 12), H(-16, 18), H(-26, 14)], 1, VERM[2]);
            fita(c, [H(-8, 28), H(-20, 28), H(-28, 20)], 1, VERM[1]);
            // Elmo.
            poliC(c, [H(-14, -12), H(-15, 6), H(-9, 15), H(2, 18), H(11, 14), H(15, 6), H(15, -14), H(10, -16), H(-10, -16)], OURO[0]);
            poli(c, [H(-15, -12), H(-7, -12), H(-8, 14), H(-15, 6)], OURO[2]);
            poli(c, [H(-4, 15), H(8, 14), H(13, 8), H(2, 10)], OURO[1]);
            fita(c, [H(-8, 14), H(2, 17), H(11, 13)], 2, OURO[1]);
            // Viseira com fenda e orifícios.
            poliC(c, [H(0, -1), H(16, -1), H(16, 5), H(1, 6)], "#0E0C12");
            fita(c, [H(2, 5), H(15, 4)], 1, "#2A2630");
            fita(c, [H(16, -2), H(16, -16)], 2, OURO[1]);
            for (const a of [4, 8, 12]) {
                ret(c, h.x + a, h.y - 12, 2, 8, "#0E0C12");
            }
            poli(c, [H(-4, -16), H(15, -16), H(13, -9), H(-4, -9)], OURO[2]);
            ret(c, h.x - 12, h.y - 6, 3, 3, OURO[1]);
            ret(c, h.x - 12, h.y + 2, 3, 3, OURO[1]);
            fita(c, [H(14, 5), H(14, 13)], 2, OURO[1]);
            break;
        }
        case "Mago": {
            // Capuz, rosto zangado e barba longa.
            poliC(c, [H(-26, 2), H(-24, -8), H(-14, -4), H(-12, 12), H(-22, 10)], AZUL[2]);
            poliC(c, [H(-15, -14), H(-15, 8), H(-9, 16), H(2, 19), H(11, 14), H(15, 4), H(14, -14)], AZUL[0]);
            poli(c, [H(-15, -14), H(-9, -14), H(-9, 12), H(-15, 8)], AZUL[2]);
            poli(c, [H(-6, 16), H(4, 18), H(10, 13), H(0, 12)], AZUL[1]);
            // Rosto.
            poliC(c, [H(2, -10), H(13, -10), H(14, 6), H(9, 13), H(2, 12)], PELE[0]);
            poli(c, [H(2, -10), H(5, -10), H(5, 12), H(2, 12)], PELE[2]);
            fita(c, [H(1, -12), H(1, 11), H(9, 15), H(14, 8)], 2, "#E0C068");
            // Sobrancelhas, olhos e nariz.
            poliC(c, [H(4, 7), H(14, 4), H(14, 8), H(5, 10)], BRANCO[0]);
            ret(c, h.x + 4, h.y + 2, 4, 3, "#FFFFFF");
            ret(c, h.x + 5, h.y + 2, 3, 3, "#2A6FB8");
            ret(c, h.x + 5, h.y + 4, 1, 1, "#FFFFFF");
            ret(c, h.x + 10, h.y + 1, 4, 3, "#FFFFFF");
            ret(c, h.x + 11, h.y + 1, 3, 3, "#2A6FB8");
            ret(c, h.x + 11, h.y + 3, 1, 1, "#FFFFFF");
            poliC(c, [H(12, -2), H(18, -3), H(15, 3)], "#D9A47E");
            // Barba.
            poliC(c, [H(0, -2), H(15, -2), H(16, -10), H(13, -26), H(6, -36), H(-1, -30), H(-4, -14)], BRANCO[0]);
            for (const [a, b, d] of [[2, -8, -28], [6, -6, -32], [10, -8, -24], [13, -8, -18]] as const) {
                fita(c, [H(a, b), H(a - 1, (b + d) / 2), H(a - 2, d)], 1, BRANCO[2]);
            }
            fita(c, [H(8, -6), H(9, -26)], 1, "#FFFFFF");
            fita(c, [H(4, -12), H(5, -30)], 1, BRANCO[2]);
            fita(c, [H(11, -12), H(10, -24)], 1, "#FFFFFF");
            fita(c, [H(2, 13), H(8, 16), H(13, 11)], 1, "#F4D68A");
            ret(c, h.x + 9, h.y - 1, 1, 1, "#0B0A0F");
            poliC(c, [H(4, -2), H(17, 0), H(18, -5), H(11, -8), H(5, -6)], "#FFFFFF");
            break;
        }
        case "Arqueiro": {
            // Capuz pontudo caído para trás, franja castanha e olhos verdes.
            poliC(c, [H(-10, 12), H(-22, 18), H(-34, 14), H(-38, 6), H(-28, 4), H(-16, -2)], VERDE[0]);
            fita(c, [H(-12, 12), H(-24, 14), H(-33, 9)], 1, VERDE[1]);
            poliC(c, [H(-15, -12), H(-15, 8), H(-9, 15), H(1, 19), H(10, 14), H(14, 5), H(14, -12)], VERDE[0]);
            poli(c, [H(-15, -12), H(-8, -12), H(-8, 12), H(-15, 8)], VERDE[2]);
            fita(c, [H(-8, 15), H(1, 18), H(9, 13)], 2, VERDE[1]);
            poliC(c, [H(2, -10), H(13, -10), H(14, 4), H(10, 9), H(2, 9)], PELE[0]);
            poli(c, [H(2, -10), H(5, -10), H(5, 9), H(2, 9)], PELE[2]);
            fita(c, [H(1, -12), H(1, 8)], 2, VERDE[1]);
            // Franja.
            poliC(c, [H(1, 4), H(14, 5), H(13, 11), H(8, 13), H(2, 11)], MARROM[0]);
            fita(c, [H(3, 10), H(8, 6)], 1, MARROM[1]);
            fita(c, [H(-8, 14), H(-2, 17), H(6, 15)], 1, VERDE[1]);
            fita(c, [H(-14, 2), H(-10, 8)], 1, VERDE[2]);
            ret(c, h.x + 9, h.y + 12, 3, 1, MARROM[2]);
            fita(c, [H(8, 11), H(12, 6)], 1, MARROM[1]);
            // Olhos e rosto.
            ret(c, h.x + 4, h.y + 1, 5, 3, "#5A3A1C");
            ret(c, h.x + 10, h.y - 1, 4, 5, "#FFFFFF");
            ret(c, h.x + 11, h.y, 3, 4, "#2FA05A");
            ret(c, h.x + 12, h.y + 1, 1, 2, "#0B0A0F");
            ret(c, h.x + 13, h.y + 3, 1, 1, "#FFFFFF");
            ret(c, h.x + 4, h.y - 7, 6, 1, PELE[2]);
            ret(c, h.x + 13, h.y - 4, 2, 2, "#C99870");
            ret(c, h.x + 5, h.y - 8, 5, 2, "#B0705A");
            break;
        }
        case "Assassino": {
            // Capuz e máscara negros: só os olhos brilham.
            poliC(c, [H(-24, 2), H(-22, -8), H(-14, -4), H(-12, 8), H(-20, 10)], CINZA[2]);
            fita(c, [H(-22, 4), H(-14, 0)], 1, CINZA[1]);
            poliC(c, [H(-15, -14), H(-15, 8), H(-9, 16), H(2, 19), H(11, 14), H(15, 4), H(15, -14)], CINZA[0]);
            poli(c, [H(-15, -14), H(-8, -14), H(-8, 12), H(-15, 8)], CINZA[2]);
            fita(c, [H(-8, 16), H(2, 18), H(10, 13)], 2, CINZA[1]);
            poliC(c, [H(1, -12), H(14, -12), H(15, 7), H(10, 11), H(1, 11)], "#07070B");
            poli(c, [H(1, -12), H(15, -12), H(15, -4), H(1, -4)], CINZA[2]);
            fita(c, [H(2, -5), H(15, -5)], 1, CINZA[1]);
            fita(c, [H(2, 5), H(14, 7)], 2, CINZA[2]);
            fita(c, [H(-12, 10), H(-4, 15), H(6, 12)], 1, CINZA[1]);
            fita(c, [H(-12, -6), H(-6, -2)], 1, CINZA[1]);
            const pisca = tempo % 180 > 172 ? 1 : 3;
            for (const a of [3, 9]) {
                ret(c, h.x + a, h.y, 5, pisca, "#FFFFFF");
                ret(c, h.x + a + 1, h.y + 1, 3, Math.max(1, pisca - 1), "#CFF3FF");
            }
            break;
        }
        default: {
            // Vampiro: gola alta, cabelo penteado para trás, olhos rubros e presas.
            poliC(c, [H(-6, -16), H(-12, 18), H(-24, 28), H(-28, 2), H(-22, -14)], CASACA[0]);
            poli(c, [H(-9, -12), H(-13, 14), H(-21, 22), H(-23, 2), H(-17, -12)], VERM[0]);
            fita(c, [H(-12, 10), H(-22, 20)], 1, VERM[1]);
            poliC(c, [H(-9, -14), H(-10, 6), H(-6, 14), H(4, 16), H(11, 11), H(14, 1), H(12, -6), H(8, -14)], PELE_PALIDA[0]);
            poli(c, [H(6, -14), H(12, -6), H(8, -4), H(4, -14)], PELE_PALIDA[2]);
            // Cabelo.
            poliC(c, [H(-12, 0), H(-11, 12), H(-4, 18), H(7, 18), H(13, 11), H(9, 10), H(6, 7), H(2, 10), H(-3, 6), H(-8, -4)], "#0B0A10");
            fita(c, [H(-8, 14), H(2, 15), H(9, 12)], 1, "#3A3445");
            fita(c, [H(-9, 8), H(-3, 11)], 1, "#3A3445");
            fita(c, [H(-6, 3), H(2, 6)], 1, "#3A3445");
            fita(c, [H(2, -8), H(9, -10)], 1, PELE_PALIDA[2]);
            ret(c, h.x + 7, h.y + 3, 1, 1, "#FF9A90");
            // Sobrancelhas, olhos, nariz e boca.
            fita(c, [H(2, 7), H(13, 5)], 2, "#0B0A10");
            ret(c, h.x + 4, h.y + 1, 4, 3, "#E03A32");
            ret(c, h.x + 10, h.y, 4, 3, "#E03A32");
            ret(c, h.x + 4, h.y + 2, 1, 1, "#FFC0B8");
            ret(c, h.x + 10, h.y + 1, 1, 1, "#FFC0B8");
            fita(c, [H(12, -1), H(14, -5)], 1, PELE_PALIDA[2]);
            ret(c, h.x + 5, h.y - 9, 8, 2, "#7A2A3A");
            ret(c, h.x + 6, h.y - 11, 2, 3, "#FFFFFF");
            ret(c, h.x + 11, h.y - 11, 2, 3, "#FFFFFF");
            ret(c, h.x - 2, h.y - 4, 4, 1, PELE_PALIDA[2]);
            // Gola dianteira.
            poliC(c, [H(0, -26), H(14, -22), H(18, -10), H(10, -14), H(2, -16)], CASACA[0]);
            fita(c, [H(2, -22), H(14, -18)], 2, VERM[0]);
            break;
        }
    }
}

// ---- Costas: capas, cachecol, aljava -------------------------------------------------------

function costas(c: CanvasRenderingContext2D, classe: string, f: LutadorEmCampo, pose: Pose, tempo: number): void {
    const { ombro, quadril } = pose;
    const v = (Math.sin(tempo * 0.14 + f.indice) * 2 - f.vx * f.direcao * 2) * 2;
    switch (classe) {
        case "Guerreiro": {
            const b = (x: number, y: number): P => p(quadril.x + x + v * (y < -30 ? 1.2 : 0.6), quadril.y + y);
            poliC(c, [p(ombro.x + 2, ombro.y + 4), p(ombro.x - 12, ombro.y + 6), b(-22, -4), b(-38, -34), b(-24, -44), b(-12, -38), b(-2, -42), b(6, -30), b(4, -8)], VERM[0]);
            poli(c, [p(ombro.x - 12, ombro.y + 6), b(-22, -4), b(-38, -34), b(-30, -36), b(-18, -6)], VERM[2]);
            fita(c, [p(ombro.x - 4, ombro.y), b(-16, -20), b(-18, -38)], 1, VERM[1]);
            fita(c, [p(ombro.x - 8, ombro.y + 2), b(-26, -22), b(-30, -40)], 1, VERM[2]);
            fita(c, [b(-38, -34), b(-24, -44), b(-12, -38), b(-2, -42), b(6, -30)], 2, "#E8B923");
            discoC(c, ombro.x - 6, ombro.y + 2, 4, 4, OURO);
            break;
        }
        case "Vampiro": {
            const b = (x: number, y: number): P => p(quadril.x + x + v * (y < -30 ? 1.3 : 0.6), quadril.y + y);
            poliC(c, [p(ombro.x + 4, ombro.y + 2), p(ombro.x - 14, ombro.y + 8), b(-24, -6), b(-44, -40), b(-28, -52), b(-14, -44), b(-2, -50), b(8, -40), b(6, -10)], CASACA[0]);
            poli(c, [b(-44, -40), b(-28, -52), b(-14, -44), b(-2, -50), b(8, -40), b(2, -36), b(-14, -38), b(-28, -44), b(-40, -34)], VERM[0]);
            fita(c, [b(-40, -38), b(-28, -48), b(-14, -41), b(-2, -46), b(6, -38)], 1, VERM[1]);
            fita(c, [p(ombro.x - 6, ombro.y + 2), b(-20, -20), b(-34, -38)], 1, CASACA[1]);
            fita(c, [p(ombro.x - 2, ombro.y), b(-8, -24), b(-12, -40)], 1, CASACA[2]);
            fita(c, [p(ombro.x + 2, ombro.y + 2), b(2, -20), b(4, -38)], 1, CASACA[1]);
            break;
        }
        case "Assassino": {
            // Cachecol ao vento, em duas pontas.
            const o = p(ombro.x - 8, ombro.y + 2);
            for (const [k, esp] of [[0, 9], [1, 7]] as const) {
                const pts: P[] = [o];
                for (let i = 1; i <= 6; i++) {
                    pts.push(p(o.x - i * 8 + v * i * 0.45, o.y + Math.sin(tempo * 0.2 + i * 0.9 + k * 1.7) * 5 - k * 6 - i * 1.4));
                }
                for (let i = 0; i + 1 < pts.length; i++) {
                    const w = Math.max(3, esp - i);
                    linha(c, pts[i]!, pts[i + 1]!, w + 3, CONTORNO);
                }
                for (let i = 0; i + 1 < pts.length; i++) {
                    const w = Math.max(3, esp - i);
                    linha(c, pts[i]!, pts[i + 1]!, w, i % 2 === 0 ? CINZA_CLARO[0] : CINZA[0]);
                    linha(c, p(pts[i]!.x, pts[i]!.y + 1), p(pts[i + 1]!.x, pts[i + 1]!.y + 1), 1, CINZA_CLARO[1]);
                }
            }
            break;
        }
        case "Arqueiro": {
            // Aljava de couro com flechas emplumadas.
            const base = p(ombro.x - 18, ombro.y - 28);
            const topo = p(ombro.x - 8, ombro.y + 10);
            for (const [dx, dy, pena] of [[-5, 3, "#3FA05A"], [0, 6, "#EDEDF2"], [5, 3, "#72C262"]] as const) {
                fita(c, [p(topo.x + dx, topo.y), p(topo.x + dx, topo.y + 8 + dy)], 2, "#C9B890");
                poliC(c, [p(topo.x + dx - 3, topo.y + 9 + dy), p(topo.x + dx + 3, topo.y + 9 + dy), p(topo.x + dx + 2, topo.y + 16 + dy), p(topo.x + dx - 2, topo.y + 16 + dy)], pena);
            }
            fita(c, [base, topo], 13, CONTORNO);
            fita(c, [base, topo], 11, MARROM[0]);
            fita(c, [p(base.x - 3, base.y), p(topo.x - 3, topo.y)], 2, MARROM[2]);
            fita(c, [p(base.x + 3, base.y), p(topo.x + 3, topo.y)], 2, MARROM[1]);
            fita(c, [misturar(base, topo, 0.35), p(misturar(base, topo, 0.35).x + 1, misturar(base, topo, 0.35).y)], 12, MARROM[2]);
            break;
        }
        default:
            break;
    }
    void quadril;
}

// ---- Escudo e armas -----------------------------------------------------------------------

function escudo(c: CanvasRenderingContext2D, mao: P): void {
    const x = mao.x + 8;
    const y = mao.y;
    poliC(c, [p(x - 12, y + 18), p(x + 12, y + 18), p(x + 14, y + 4), p(x + 10, y - 12), p(x, y - 20), p(x - 10, y - 12), p(x - 14, y + 4)], "#5E6F7C");
    poli(c, [p(x - 14, y + 4), p(x - 12, y + 18), p(x - 6, y + 18), p(x - 6, y - 14), p(x - 10, y - 12)], "#9AA7B2");
    poli(c, [p(x - 8, y + 14), p(x + 9, y + 14), p(x + 11, y + 4), p(x + 8, y - 9), p(x, y - 15), p(x - 8, y - 9), p(x - 10, y + 4)], "#3A4650");
    poli(c, [p(x - 8, y + 14), p(x + 2, y + 14), p(x - 2, y - 14), p(x - 8, y - 9), p(x - 10, y + 4)], "#4A5864");
    fita(c, [p(x - 8, y + 14), p(x + 9, y + 14)], 1, "#9AA7B2");
    discoC(c, x, y, 5, 5, OURO);
    ret(c, x - 1, y + 1, 2, 2, "#FFFFFF");
    for (const [dx, dy] of [[-10, 14], [10, 14], [-12, 0], [12, 0], [-8, -10], [8, -10]] as const) {
        ret(c, x + dx - 1, y + dy - 1, 2, 2, "#E8B923");
    }
}

function arma(c: CanvasRenderingContext2D, classe: string, mao: P, ang: number, pose: Pose, tempo: number): void {
    const a = graus(ang);
    const dir = p(Math.cos(a), Math.sin(a));
    const perp = p(-dir.y, dir.x);
    const ponto = (d: number, l = 0): P => p(mao.x + dir.x * d + perp.x * l, mao.y + dir.y * d + perp.y * l);
    switch (classe) {
        case "Guerreiro": {
            // Espada larga: lâmina com friso, guarda curva, empunhadura de couro e pomo.
            poliC(c, [ponto(10, 4.5), ponto(62, 4.5), ponto(76, 0), ponto(62, -4.5), ponto(10, -4.5)], ACO[0]);
            poli(c, [ponto(12, 0.5), ponto(62, 0.5), ponto(74, 0), ponto(62, 4), ponto(12, 4)], ACO[1]);
            poli(c, [ponto(12, -4), ponto(62, -4), ponto(72, -0.5), ponto(12, -1)], ACO[2]);
            fita(c, [ponto(14, 0), ponto(60, 0)], 1, "#5A6578");
            poliC(c, [ponto(7, 16), ponto(11, 14), ponto(12, 5), ponto(12, -5), ponto(11, -14), ponto(7, -16), ponto(5, -9), ponto(5, 9)], OURO[0]);
            fita(c, [ponto(10, 13), ponto(10, -13)], 1, OURO[1]);
            fita(c, [ponto(6, 13), ponto(6, -13)], 1, OURO[2]);
            fita(c, [ponto(-12, 0), ponto(5, 0)], 6, CONTORNO);
            fita(c, [ponto(-12, 0), ponto(5, 0)], 4, COURO[0]);
            for (let i = 0; i < 5; i++) {
                fita(c, [ponto(-10 + i * 3.5, 2), ponto(-9 + i * 3.5, -2)], 1, COURO[2]);
            }
            discoC(c, ponto(-16).x, ponto(-16).y, 5, 5, OURO);
            break;
        }
        case "Mago": {
            // Cajado de madeira retorcida com garras e um cristal facetado, rodeado de faíscas.
            const base = ponto(-30);
            const topo = ponto(74);
            fita(c, [base, topo], 8, CONTORNO);
            fita(c, [base, topo], 6, MARROM[0]);
            fita(c, [ponto(-28, 1.5), ponto(72, 1.5)], 1, MARROM[1]);
            fita(c, [ponto(-28, -1.5), ponto(72, -1.5)], 1, MARROM[2]);
            for (let i = 0; i < 8; i++) {
                const q = ponto(-20 + i * 12);
                ret(c, q.x - 3, q.y - 1, 6, 2, MARROM[2]);
            }
            const cx = Math.round(topo.x + dir.x * 14);
            const cy = Math.round(topo.y + dir.y * 14);
            fita(c, [topo, p(cx - 9, cy - 4)], 3, MARROM[0]);
            fita(c, [topo, p(cx + 9, cy - 4)], 3, MARROM[0]);
            fita(c, [topo, p(cx - 8, cy + 4)], 2, MARROM[1]);
            const g = c.createRadialGradient(cx, cy, 2, cx, cy, 34);
            g.addColorStop(0, "rgba(95,212,240,0.6)");
            g.addColorStop(1, "rgba(95,212,240,0)");
            c.fillStyle = branco ? "#FFFFFF" : g;
            c.fillRect(cx - 34, cy - 34, 68, 68);
            poliC(c, [p(cx, cy + 20), p(cx + 9, cy + 6), p(cx + 9, cy - 6), p(cx, cy - 14), p(cx - 9, cy - 6), p(cx - 9, cy + 6)], "#2E8FD8");
            poli(c, [p(cx, cy + 20), p(cx - 9, cy + 6), p(cx - 9, cy - 6), p(cx - 2, cy - 2), p(cx - 2, cy + 8)], "#7FE4FF");
            poli(c, [p(cx + 2, cy + 10), p(cx + 9, cy + 6), p(cx + 9, cy - 6), p(cx, cy - 14)], "#1E6FB8");
            fita(c, [p(cx - 5, cy + 8), p(cx - 5, cy - 2)], 1, "#FFFFFF");
            for (let i = 0; i < 9; i++) {
                if ((Math.floor(tempo / 7) + i) % 3 === 0) {
                    continue;
                }
                const ang2 = tempo * 0.04 + i * 0.7;
                const rr = 16 + (i % 3) * 8;
                ret(c, cx + Math.cos(ang2) * rr, cy + 3 + Math.sin(ang2 * 1.3) * rr, 2 + (i % 2) * 2, 2 + (i % 2) * 2, i % 2 === 0 ? "#FFFFFF" : "#5FD4F0");
            }
            break;
        }
        case "Arqueiro": {
            // O arco é desenhado de pé, girado para o ângulo da arma.
            const giro = graus(ang - 90);
            const girar = (x: number, y: number): P => p(mao.x + x * Math.cos(giro) - y * Math.sin(giro), mao.y + x * Math.sin(giro) + y * Math.cos(giro));
            const arco: P[] = [];
            for (let i = -10; i <= 10; i++) {
                const t = i / 10;
                arco.push(girar(-2 + 20 * (1 - t * t), t * 42));
            }
            fita(c, arco, 8, CONTORNO);
            fita(c, arco, 6, MARROM[0]);
            fita(c, arco.map((q) => p(q.x, q.y + 1.5)), 1, MARROM[1]);
            fita(c, arco.map((q) => p(q.x, q.y - 2)), 1, MARROM[2]);
            const g0 = girar(18, 0);
            fita(c, [girar(18, 9), girar(18, -9)], 7, CONTORNO);
            fita(c, [girar(18, 9), girar(18, -9)], 5, "#3A2614");
            for (let i = 0; i < 4; i++) {
                fita(c, [girar(16, 7 - i * 4), girar(20, 6 - i * 4)], 1, MARROM[1]);
            }
            ret(c, girar(-2, 42).x - 2, girar(-2, 42).y - 2, 4, 4, "#D8CDA8");
            ret(c, girar(-2, -42).x - 2, girar(-2, -42).y - 2, 4, 4, "#D8CDA8");
            const puxada = pose.id === "ataque" || pose.id === "habilidade" ? pose.puxar * 18 : 0;
            fita(c, [girar(-2, 42), girar(-puxada, 0), girar(-2, -42)], 1, "#EDE6C8");
            if (pose.id === null || pose.puxar > 0.05) {
                const preciso = pose.id === "habilidade";
                const ponta = girar(36, 0);
                const cauda = girar(-puxada - 2, 0);
                fita(c, [cauda, ponta], 3, CONTORNO);
                fita(c, [cauda, ponta], 2, preciso ? "#BFF3FF" : "#D8C8A0");
                poliC(c, [ponta, girar(30, 4), girar(30, -4)], preciso ? "#5FD4F0" : "#C9CED6");
                poliC(c, [girar(-puxada - 4, 0), girar(-puxada + 8, 5), girar(-puxada + 8, 2), girar(-puxada - 4, 0)], "#3FA05A");
                poliC(c, [girar(-puxada - 4, 0), girar(-puxada + 8, -5), girar(-puxada + 8, -2)], "#EDEDF2");
                ret(c, g0.x, g0.y, 0, 0, "#000");
            }
            break;
        }
        case "Assassino": {
            // Adaga curva, de lâmina prateada com fio e cabo enrolado.
            const fora: P[] = [];
            const dentro: P[] = [];
            const meio: P[] = [];
            for (let i = 0; i <= 10; i++) {
                const t = i / 10;
                const d = 10 + t * 50;
                const curva = t * t * 26;
                const larg = 6.5 * Math.pow(1 - t, 0.6);
                fora.push(ponto(d, curva + larg));
                dentro.push(ponto(d, curva - larg));
                meio.push(ponto(d, curva));
            }
            poliC(c, [...fora, ...dentro.reverse()], ACO[0]);
            fita(c, meio, 1, ACO[1]);
            fita(c, fora.map((q) => p(q.x, q.y - 1)), 1, ACO[2]);
            poliC(c, [ponto(8, 9), ponto(12, 7), ponto(12, -7), ponto(8, -9)], "#8A8A99");
            fita(c, [ponto(-10, 0), ponto(8, 0)], 7, CONTORNO);
            fita(c, [ponto(-10, 0), ponto(8, 0)], 5, CINZA[0]);
            for (let i = 0; i < 5; i++) {
                fita(c, [ponto(-8 + i * 4, 2.5), ponto(-6 + i * 4, -2.5)], 1, CINZA_CLARO[1]);
            }
            discoC(c, ponto(-13).x, ponto(-13).y, 4, 4, CINZA_CLARO);
            break;
        }
        default:
            // Vampiro: cálice de vinho na mão; garras ao atacar.
            if (pose.ext > 0.2) {
                for (const dy of [-4, 0, 4]) {
                    fita(c, [p(mao.x + 4, mao.y + dy), p(mao.x + 16, mao.y + dy + dy)], 2, "#FFFFFF");
                }
            } else {
                const bx = mao.x + 5;
                const by = mao.y + 12;
                poliC(c, [p(bx - 9, by + 12), p(bx + 9, by + 12), p(bx + 8, by + 2), p(bx + 3, by - 4), p(bx - 3, by - 4), p(bx - 8, by + 2)], "#D8DEE8");
                poli(c, [p(bx - 7, by + 6), p(bx + 7, by + 6), p(bx + 6, by + 2), p(bx + 2, by - 2), p(bx - 2, by - 2), p(bx - 6, by + 2)], "#B3162A");
                fita(c, [p(bx - 6, by + 7), p(bx + 6, by + 7)], 1, "#E85A50");
                ret(c, bx - 7, by + 7, 2, 4, "#FFFFFF");
                ret(c, bx - 1, by - 12, 3, 9, "#D8DEE8");
                poliC(c, [p(bx - 7, by - 12), p(bx + 8, by - 12), p(bx + 5, by - 15), p(bx - 4, by - 15)], "#D8DEE8");
            }
            break;
    }
}

/** Faixa de luz que acompanha o golpe com arma. */
function arcoDoGolpe(c: CanvasRenderingContext2D, classe: string, f: LutadorEmCampo, pose: Pose): void {
    const g = f.golpe;
    if (g === null || f.faseDoGolpe !== "ativo" || g.projetil !== null || g.id === "aereo") {
        return;
    }
    const cor = classe === "Mago" ? "#BFF3FF" : classe === "Vampiro" ? "#FF6A5E" : classe === "Guerreiro" ? "#FFF1C4" : "#FFFFFF";
    const faixas: Readonly<Record<string, readonly [number, number]>> = {
        ataque: [55, -22], forte: [105, -40], baixo: [-4, -48], ascendente: [-35, 112], habilidade: [125, -50],
    };
    const [a0, a1] = faixas[g.id] ?? [50, -20];
    const centro = somar(pose.quadril, p(8, g.id === "baixo" ? 28 : 88));
    const raio = Math.max(36, g.alcance * 2 * (g.id === "habilidade" ? 0.9 : 0.78));
    const progresso = Math.min(1, (f.quadros - f.inicio) / Math.max(1, f.ativo));
    const passos = 22;
    const ultimo = Math.max(4, Math.round(passos * Math.min(1, 0.45 + progresso * 0.7)));
    c.save();
    for (let i = 0; i < ultimo; i++) {
        const t = i / passos;
        const ang = graus(lerp(a0, a1, t));
        const alcance = raio + (g.id === "habilidade" ? 12 : 0);
        c.globalAlpha = 0.15 + 0.85 * (i / ultimo);
        const tam = i > ultimo - 5 ? 5 : 3;
        ret(c, centro.x + Math.cos(ang) * alcance, centro.y + Math.sin(ang) * alcance, tam, tam, cor);
    }
    c.restore();
}

function brilhoDeEnergia(c: CanvasRenderingContext2D, classe: string, mao: P, intensidade: number): void {
    if (intensidade <= 0) {
        return;
    }
    const cor = classe === "Mago" ? "95,212,240" : "255,70,60";
    const raio = 16 + intensidade * 20;
    const g = c.createRadialGradient(mao.x, mao.y, 2, mao.x, mao.y, raio);
    g.addColorStop(0, `rgba(${cor},${0.8 * intensidade})`);
    g.addColorStop(1, `rgba(${cor},0)`);
    c.fillStyle = g;
    c.fillRect(mao.x - raio, mao.y - raio, raio * 2, raio * 2);
}

function dobrar(q: Pose): Pose {
    const d = (a: P): P => p(a.x * 2, a.y * 2);
    return { ...q, quadril: d(q.quadril), ombro: d(q.ombro), cabeca: d(q.cabeca), maoF: d(q.maoF), maoT: d(q.maoT), peF: d(q.peF), peT: d(q.peT) };
}

// ---------------------------------------------------------------------------------------------

/**
 * Desenha o lutador com os pés em (x, yDoChao). `brilho` pinta de branco (acabou de ser atingido).
 * O contexto deve estar sem rotação e com escala ESCALA (a tela da luta tem mais pontos que o jogo).
 */
export function desenharLutador(c: CanvasRenderingContext2D, f: LutadorEmCampo, yDoChao: number, tempo: number, brilho: boolean): void {
    const classe = f.personagem.classe;
    const pose = dobrar(calcularPose(f, tempo));
    branco = brilho;
    CONTORNO = "#0B0A0F";

    if (!brilho) {
        // Sombra no chão, que encolhe quando o lutador pula.
        c.save();
        c.globalAlpha = Math.max(0.12, 0.42 - f.y * 0.006);
        c.fillStyle = "#050308";
        const larg = Math.max(8, 22 - f.y * 0.12);
        c.beginPath();
        c.ellipse(Math.round(f.x), yDoChao + 1, larg, 3.4, 0, 0, Math.PI * 2);
        c.fill();
        c.restore();
    }
    c.save();
    c.translate(Math.round(f.x), Math.round(yDoChao - f.y));
    c.scale(f.direcao * PONTO, -PONTO);
    if (pose.rot !== 0) {
        c.translate(pose.quadril.x, pose.quadril.y);
        c.rotate(pose.rot);
        c.translate(-pose.quadril.x, -pose.quadril.y);
    }

    if (classe === "Vampiro" && !brilho) {
        // Aura rubra em volta do vampiro.
        const centroAura = somar(pose.quadril, p(0, 44));
        const aura = c.createRadialGradient(centroAura.x, centroAura.y, 10, centroAura.x, centroAura.y, 120);
        aura.addColorStop(0, "rgba(224,40,40,0.38)");
        aura.addColorStop(0.55, "rgba(200,30,40,0.16)");
        aura.addColorStop(1, "rgba(200,30,40,0)");
        c.fillStyle = aura;
        c.fillRect(centroAura.x - 120, centroAura.y - 120, 240, 240);
    }
    const ombroT = somar(pose.ombro, p(-4, -2));
    const ombroF = somar(pose.ombro, p(6, -2));
    const quadrilT = somar(pose.quadril, p(-4, 0));
    const quadrilF = somar(pose.quadril, p(4, 0));
    const espPerna = classe === "Guerreiro" ? 14 : classe === "Mago" ? 11 : 12;

    costas(c, classe, f, pose, tempo);
    // Braço e perna de trás.
    braco(c, ombroT, pose.maoT, classe);
    // No Guerreiro (saiote) e no Mago (túnica), as pernas ficam por trás da roupa.
    const roupaPorCima = classe === "Guerreiro" || classe === "Mago";
    perna(c, quadrilT, pose.peT, espPerna, classe);
    if (roupaPorCima) {
        perna(c, quadrilF, pose.peF, espPerna, classe);
    }
    tronco(c, classe, pose, tempo);
    ombreira(c, classe, ombroT);
    if (classe === "Guerreiro") {
        escudo(c, pose.maoT);
    }
    cabeca(c, classe, pose.cabeca, tempo);
    if (!roupaPorCima) {
        perna(c, quadrilF, pose.peF, espPerna, classe);
    }
    const maoF = braco(c, ombroF, pose.maoF, classe).fim;
    ombreira(c, classe, ombroF);

    arma(c, classe, maoF, pose.armaAng, pose, tempo);
    if (!brilho) {
        if (f.estado === "atacando" && pose.id === "habilidade" && (classe === "Mago" || classe === "Vampiro")) {
            brilhoDeEnergia(c, classe, maoF, Math.max(pose.ext, pose.puxar));
        }
        arcoDoGolpe(c, classe, f, pose);
    }
    c.restore();
    branco = false;
    CONTORNO = "#0B0A0F";
}

/** Silhueta usada pelo desenho para saber onde fica o centro de um lutador (para efeitos). */
export function centroDoCorpo(f: LutadorEmCampo): P {
    return p(f.x, f.y + (f.agachado ? 22 : 40));
}
