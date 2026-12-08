import type { EventoLuta, Luta, LutadorEmCampo, Projetil } from "../index.js";
import { ALTURA_TELA, CHAO, LARGURA_TELA, criarCenario, desenharTochas } from "./luta_cenario.js";
import { ESCALA, desenharLutador } from "./luta_lutador.js";

interface Particula {
    x: number;
    y: number;
    vx: number;
    vy: number;
    /** Gravidade (positivo cai). */
    g: number;
    vida: number;
    max: number;
    cor: string;
    tam: number;
}

interface Texto {
    x: number;
    y: number;
    texto: string;
    cor: string;
    tam: number;
    vida: number;
    max: number;
}

const COR_DA_CLASSE: Readonly<Record<string, string>> = {
    Guerreiro: "#F6D88B",
    Mago: "#5FD4F0",
    Arqueiro: "#E8E0C0",
    Assassino: "#FFFFFF",
    Vampiro: "#E03A32",
};

/** Número pseudoaleatório fixo a partir de uma semente (efeitos que não podem piscar à toa). */
function ruido(i: number): number {
    const x = Math.sin(i * 91.3 + 17.7) * 43758.5453;
    return x - Math.floor(x);
}

/**
 * Desenha a luta num canvas de 480 x 270 e cuida dos efeitos (faíscas, poeira, números de dano, tremor).
 * Não tem regra nenhuma: só lê o estado da Luta e os eventos de cada quadro.
 */
export class DesenhoDaLuta {

    private readonly c: CanvasRenderingContext2D;
    private readonly cenario: HTMLCanvasElement;
    private readonly reiEly: HTMLImageElement;
    private particulas: Particula[] = [];
    private textos: Texto[] = [];
    private tempo = 0;
    private tremor = 0;
    private clarao = 0;
    private clarearCor = "255,255,255";
    private readonly brilhoAte: [number, number] = [0, 0];
    private pulverizado = false;
    /** Para quem prefere menos movimento: sem tremor de tela nem clarões. */
    movimentoReduzido = false;

    constructor(private readonly canvas: HTMLCanvasElement) {
        const contexto = canvas.getContext("2d");
        if (contexto === null) {
            throw new Error("Este navegador não consegue desenhar a luta (canvas indisponível).");
        }
        this.c = contexto;
        this.c.imageSmoothingEnabled = false;
        this.cenario = criarCenario();
        this.reiEly = new Image();
        this.reiEly.src = "assets/personagens/professor-ely-trono.png";
    }

    /** Limpa efeitos de uma luta anterior. */
    reiniciar(): void {
        this.particulas = [];
        this.textos = [];
        this.tremor = 0;
        this.clarao = 0;
        this.brilhoAte[0] = 0;
        this.brilhoAte[1] = 0;
        this.pulverizado = false;
    }

    /** Transforma o que aconteceu no quadro em efeitos visuais. */
    processar(eventos: readonly EventoLuta[], luta: Luta): void {
        for (const e of eventos) {
            switch (e.tipo) {
                case "golpe": {
                    if (e.bloqueado) {
                        this.faiscas(e.x, e.y, 7, "#BFE3FF", 1.6, 2);
                        this.texto(e.x, e.y + 12, e.dano > 0 ? `-${e.dano}` : "DEFENDEU", "#9FC8FF", 9);
                        this.tremor = Math.max(this.tremor, 1);
                    } else {
                        this.brilhoAte[e.alvo] = this.tempo + 5;
                        const n = e.critico ? 22 : e.derrubou ? 14 : 9;
                        this.faiscas(e.x, e.y, n, e.critico ? "#FF9A3C" : "#FFE08A", e.critico ? 3.4 : 2.4, e.critico ? 3 : 2);
                        this.faiscas(e.x, e.y, Math.ceil(n / 3), "#FFFFFF", 2, 2);
                        this.texto(e.x, e.y + 14, e.critico ? `CRÍTICO -${e.dano}` : `-${e.dano}`, e.critico ? "#FFD36B" : "#FFFFFF", e.critico ? 12 : 10);
                        this.tremor = Math.max(this.tremor, e.critico ? 6 : e.derrubou ? 4 : 2);
                        if (e.critico) {
                            this.clarao = 0.35;
                            this.clarearCor = "255,200,120";
                        }
                    }
                    break;
                }
                case "choque":
                    this.faiscas(e.x, e.y, 12, "#FFFFFF", 2.6, 2);
                    break;
                case "pouso":
                    this.poeira(e.x, 5);
                    break;
                case "queda":
                    this.poeira(e.x, 12);
                    this.tremor = Math.max(this.tremor, 3);
                    break;
                case "ko":
                    this.clarao = 0.8;
                    this.clarearCor = "255,255,255";
                    this.tremor = 9;
                    break;
                case "sede-de-sangue": {
                    const l = luta.lutadores[e.autor];
                    this.texto(l.x, l.y + 96, "SEDE DE SANGUE", "#FF5A4E", 10);
                    break;
                }
                case "sem-energia": {
                    const l = luta.lutadores[e.autor];
                    this.texto(l.x, l.y + 92, "SEM ENERGIA", "#8FB8FF", 9);
                    break;
                }
                case "fatalidade":
                    this.clarao = 0.7;
                    this.clarearCor = "255,60,40";
                    break;
                default:
                    break;
            }
        }
    }

    desenhar(luta: Luta): void {
        const c = this.c;
        this.tempo++;
        // A tela tem o dobro de pontos (960x540) para os lutadores ficarem detalhados; o resto do jogo continua em 480x270.
        c.setTransform(ESCALA, 0, 0, ESCALA, 0, 0);
        c.globalAlpha = 1;
        c.fillStyle = "#000";
        c.fillRect(0, 0, LARGURA_TELA, ALTURA_TELA);

        if (this.movimentoReduzido) {
            this.tremor = 0;
            this.clarao = Math.min(this.clarao, 0.15);
        }
        const tremer = this.tremor > 0 ? this.tremor : 0;
        c.save();
        if (tremer > 0) {
            c.translate(Math.round((Math.random() - 0.5) * tremer), Math.round((Math.random() - 0.5) * tremer));
            this.tremor = Math.max(0, this.tremor - 0.5);
        }
        c.drawImage(this.cenario, 0, 0);
        // Professor Ely permanece sentado no trono ao fundo, preservando o visual original.
        if (this.reiEly.complete && this.reiEly.naturalWidth > 0) {
            c.imageSmoothingEnabled = false;
            c.drawImage(this.reiEly, 216, 94, 48, 58);
        }
        desenharTochas(c, this.tempo);

        const fatalidade = luta.fatalidade;
        const emFatalidade = luta.fase === "fatalidade" && fatalidade !== null;
        const q = luta.quadroDaFase;
        const perdedorFatal = emFatalidade ? luta.lutadores[fatalidade.autor === 0 ? 1 : 0] : null;
        if (!emFatalidade) {
            this.pulverizado = false;
        }

        // Quem sofre a fatalidade vira pó no quadro 60.
        if (emFatalidade && perdedorFatal !== null && q >= 60 && !this.pulverizado) {
            const vencedor = luta.lutadores[fatalidade.autor];
            this.pulverizar(perdedorFatal, perdedorFatal.x >= vencedor.x ? 1 : -1, COR_DA_CLASSE[fatalidade.classe] ?? "#FFFFFF");
            this.pulverizado = true;
            this.tremor = 10;
        }

        for (const l of luta.lutadores) {
            this.sombra(l);
        }
        // Quem está caído fica atrás; quem está golpeando, na frente.
        const ordem = [...luta.lutadores].sort((a, b) => this.prioridade(a) - this.prioridade(b));
        for (const l of ordem) {
            if (perdedorFatal === l && this.pulverizado) {
                continue;
            }
            if (l.sedeDeSangue) {
                this.auraDeSangue(l);
            }
            const tremerPerdedor = perdedorFatal === l && q > 30;
            if (tremerPerdedor) {
                c.save();
                c.translate(Math.round(Math.sin(this.tempo * 2) * 1.5), 0);
            }
            desenharLutador(c, l, CHAO, this.tempo, this.tempo < this.brilhoAte[l.indice] || (tremerPerdedor && this.tempo % 6 < 2));
            if (tremerPerdedor) {
                c.restore();
            }
        }

        for (const p of luta.projeteis) {
            this.projetil(p);
        }

        if (emFatalidade && perdedorFatal !== null) {
            this.efeitoDeFatalidade(fatalidade.classe, perdedorFatal, q);
        }

        this.atualizarParticulas();
        this.desenharParticulas();
        this.desenharTextos();
        c.restore();

        if (emFatalidade) {
            const escuro = Math.min(0.5, q / 40) * (q > 170 ? Math.max(0, 1 - (q - 170) / 50) : 1);
            c.fillStyle = `rgba(8,0,6,${escuro})`;
            c.fillRect(0, 0, LARGURA_TELA, ALTURA_TELA);
        }
        if (this.clarao > 0.01) {
            c.fillStyle = `rgba(${this.clarearCor},${this.clarao})`;
            c.fillRect(0, 0, LARGURA_TELA, ALTURA_TELA);
            this.clarao *= 0.86;
        }
    }

    // ---------------------------------------------------------------------------------------
    // Pedaços do desenho
    // ---------------------------------------------------------------------------------------

    private prioridade(l: LutadorEmCampo): number {
        if (l.estado === "derrubado" || l.estado === "nocauteado" || l.estado === "levantando") {
            return 0;
        }
        return l.estado === "atacando" || l.estado === "finalizando" ? 2 : 1;
    }

    private sombra(l: LutadorEmCampo): void {
        const c = this.c;
        const largura = Math.max(12, 38 - l.y * 0.22);
        c.fillStyle = `rgba(0,0,0,${Math.max(0.12, 0.4 - l.y * 0.003)})`;
        c.fillRect(Math.round(l.x - largura / 2), CHAO, Math.round(largura), 3);
        c.fillRect(Math.round(l.x - largura / 2 + 3), CHAO + 3, Math.round(largura - 6), 1);
    }

    private auraDeSangue(l: LutadorEmCampo): void {
        const c = this.c;
        const pulso = 0.28 + Math.sin(this.tempo * 0.25) * 0.1;
        const y = CHAO - l.y - 38;
        const g = c.createRadialGradient(l.x, y, 4, l.x, y, 52);
        g.addColorStop(0, `rgba(255,50,40,${pulso})`);
        g.addColorStop(1, "rgba(255,50,40,0)");
        c.fillStyle = g;
        c.fillRect(l.x - 52, y - 52, 104, 104);
        if (this.tempo % 4 === 0) {
            this.particulas.push({ x: l.x + (Math.random() - 0.5) * 24, y: y + 30, vx: 0, vy: -0.7 - Math.random() * 0.6, g: 0, vida: 30, max: 30, cor: "#E03A32", tam: 2 });
        }
    }

    private projetil(p: Projetil): void {
        const c = this.c;
        const y = Math.round(CHAO - p.y);
        const x = Math.round(p.x);
        const sentido = p.vx >= 0 ? 1 : -1;

        if (p.tipo === "fogo") {
            const t = this.tempo;
            const g = c.createRadialGradient(x, y, 2, x, y, 24);
            g.addColorStop(0, "rgba(255,160,50,0.55)");
            g.addColorStop(1, "rgba(255,90,20,0)");
            c.fillStyle = g;
            c.fillRect(x - 26, y - 26, 52, 52);
            const r = 10 + (t % 4 < 2 ? 1 : 0);
            c.fillStyle = "#C8382E";
            c.fillRect(x - r, y - r + 2, r * 2, r * 2 - 4);
            c.fillRect(x - r + 2, y - r, r * 2 - 4, r * 2);
            c.fillStyle = "#F08A24";
            c.fillRect(x - 7, y - 7, 14, 14);
            c.fillStyle = "#FFE08A";
            c.fillRect(x - 4, y - 4, 8, 8);
            c.fillStyle = "#FFFFFF";
            c.fillRect(x - 1, y - 1, 3, 3);
            if (t % 2 === 0) {
                this.particulas.push({ x: x - sentido * 8, y: y + (Math.random() - 0.5) * 10, vx: -sentido * 0.6, vy: -0.2 - Math.random() * 0.4, g: 0, vida: 18, max: 18, cor: Math.random() < 0.5 ? "#F08A24" : "#C8382E", tam: 3 });
            }
            return;
        }

        const preciso = p.tipo === "flechaPrecisa";
        const comprimento = preciso ? 30 : 22;
        const cauda = x - sentido * comprimento;
        if (preciso || p.critico) {
            const g = c.createLinearGradient(cauda, y, x, y);
            g.addColorStop(0, "rgba(95,212,240,0)");
            g.addColorStop(1, preciso ? "rgba(191,243,255,0.9)" : "rgba(255,210,100,0.8)");
            c.fillStyle = g;
            c.fillRect(Math.min(cauda, x), y - 3, comprimento, 6);
        }
        c.fillStyle = preciso ? "#BFF3FF" : "#D8D0B0";
        c.fillRect(Math.min(cauda, x), y - (preciso ? 1 : 0), comprimento, preciso ? 3 : 2);
        c.fillStyle = preciso ? "#5FD4F0" : "#C9CED6";
        c.fillRect(x - (sentido > 0 ? 4 : 0), y - 2, 4, 4);
        c.fillStyle = "#8A5A2B";
        c.fillRect(cauda - (sentido < 0 ? 4 : 0), y - 2, 4, 1);
        c.fillRect(cauda - (sentido < 0 ? 4 : 0), y + 1, 4, 1);
        if (preciso && this.tempo % 2 === 0) {
            this.particulas.push({ x: cauda, y, vx: -sentido * 0.4, vy: 0, g: 0, vida: 12, max: 12, cor: "#BFF3FF", tam: 2 });
        }
    }

    /** Efeito de cada finalização, antes de o perdedor virar pó. */
    private efeitoDeFatalidade(classe: string, alvo: LutadorEmCampo, q: number): void {
        const c = this.c;
        const x = Math.round(alvo.x);
        const meio = CHAO - 36;
        if (q < 14 || q > 95) {
            return;
        }
        const forca = Math.sin(((q - 14) / 81) * Math.PI);
        switch (classe) {
            case "Guerreiro": {
                // Coluna de luz dourada e onda de choque no chão.
                c.fillStyle = `rgba(246,216,139,${0.35 * forca})`;
                c.fillRect(x - 14, 0, 28, CHAO);
                c.fillStyle = `rgba(255,255,255,${0.5 * forca})`;
                c.fillRect(x - 5, 0, 10, CHAO);
                const raio = (q - 14) * 1.6;
                c.fillStyle = `rgba(246,216,139,${0.7 * forca})`;
                c.fillRect(x - raio, CHAO - 2, raio * 2, 3);
                break;
            }
            case "Mago": {
                for (let i = 0; i < 3; i++) {
                    if ((q + i) % 3 === 0) {
                        continue;
                    }
                    let px = x + (i - 1) * 40;
                    let py = 0;
                    c.fillStyle = i === 1 ? "#FFFFFF" : "#8FE6FF";
                    const passos = 9;
                    for (let k = 1; k <= passos; k++) {
                        const nx = k === passos ? x : px + ((x - px) / (passos - k + 1)) + (ruido(q * 7 + i * 13 + k) - 0.5) * 30;
                        const ny = (meio * k) / passos;
                        const dx = nx - px;
                        const dy = ny - py;
                        const n = Math.max(Math.abs(dx), Math.abs(dy), 1);
                        for (let s = 0; s <= n; s += 1) {
                            c.fillRect(Math.round(px + (dx * s) / n), Math.round(py + (dy * s) / n), 2, 2);
                        }
                        px = nx;
                        py = ny;
                    }
                }
                break;
            }
            case "Arqueiro": {
                for (let i = 0; i < 16; i++) {
                    const prog = ((q * 7 + i * 41) % 130) / 130;
                    const ax = x - 46 + ((i * 29) % 92) + prog * 12;
                    const ay = prog * (CHAO + 10) - 10;
                    c.fillStyle = "#D8D0B0";
                    c.fillRect(Math.round(ax - 3), Math.round(ay - 12), 2, 12);
                    c.fillStyle = "#C9CED6";
                    c.fillRect(Math.round(ax - 4), Math.round(ay), 4, 3);
                }
                break;
            }
            case "Assassino": {
                c.fillStyle = `rgba(0,0,0,${0.45 * forca})`;
                c.fillRect(0, 0, LARGURA_TELA, ALTURA_TELA);
                if (q % 6 < 4) {
                    for (let i = 0; i < 3; i++) {
                        const o = ruido(Math.floor(q / 6) * 5 + i);
                        const sx = x - 50 + o * 100;
                        const sy = meio - 40 + ruido(Math.floor(q / 6) * 3 + i * 9) * 70;
                        c.strokeStyle = "#FFFFFF";
                        c.lineWidth = 2;
                        c.beginPath();
                        c.moveTo(sx - 20, sy - 22);
                        c.lineTo(sx + 20, sy + 22);
                        c.stroke();
                    }
                }
                break;
            }
            default: {
                const g = c.createRadialGradient(x, meio, 6, x, meio, 70);
                g.addColorStop(0, `rgba(190,20,30,${0.65 * forca})`);
                g.addColorStop(1, "rgba(190,20,30,0)");
                c.fillStyle = g;
                c.fillRect(x - 70, meio - 70, 140, 140);
                if (q % 2 === 0) {
                    this.particulas.push({ x: x + (Math.random() - 0.5) * 40, y: CHAO - Math.random() * 60, vx: (Math.random() - 0.5) * 0.6, vy: -1 - Math.random(), g: 0, vida: 40, max: 40, cor: "#B3181F", tam: 3 });
                }
                break;
            }
        }
    }

    // ---------------------------------------------------------------------------------------
    // Partículas
    // ---------------------------------------------------------------------------------------

    /** Faíscas saindo de um ponto (x, y estão na altura do jogo: y cresce para cima). */
    private faiscas(x: number, y: number, quantidade: number, cor: string, velocidade: number, tam: number): void {
        for (let i = 0; i < quantidade; i++) {
            const ang = Math.random() * Math.PI * 2;
            const v = velocidade * (0.4 + Math.random() * 0.8);
            this.particulas.push({ x, y: CHAO - y, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v - 0.6, g: 0.12, vida: 14 + Math.random() * 10, max: 24, cor, tam });
        }
    }

    private poeira(x: number, quantidade: number): void {
        for (let i = 0; i < quantidade; i++) {
            const lado = i % 2 === 0 ? 1 : -1;
            this.particulas.push({ x: x + lado * 6, y: CHAO, vx: lado * (0.4 + Math.random() * 1.1), vy: -0.2 - Math.random() * 0.5, g: 0.01, vida: 18 + Math.random() * 10, max: 28, cor: "#8A8294", tam: 3 });
        }
    }

    private texto(x: number, y: number, texto: string, cor: string, tam: number): void {
        this.textos.push({ x: Math.min(LARGURA_TELA - 30, Math.max(30, x)), y: CHAO - y, texto, cor, tam, vida: 46, max: 46 });
    }

    /** Desenha o sprite do perdedor fora da tela e transforma cada pixel numa partícula que se espalha. */
    private pulverizar(l: LutadorEmCampo, sentido: 1 | -1, cor: string): void {
        const lado = document.createElement("canvas");
        lado.width = 140 * ESCALA;
        lado.height = 150 * ESCALA;
        const ctx = lado.getContext("2d", { willReadFrequently: true });
        if (ctx === null) {
            return;
        }
        ctx.imageSmoothingEnabled = false;
        ctx.scale(ESCALA, ESCALA);
        ctx.translate(70 - l.x, 0);
        desenharLutador(ctx, l, 130, this.tempo, false);
        const dados = ctx.getImageData(0, 0, lado.width, lado.height).data;
        for (let y = 0; y < lado.height; y += 2 * ESCALA) {
            for (let x = 0; x < lado.width; x += 2 * ESCALA) {
                const i = (y * lado.width + x) * 4;
                if ((dados[i + 3] ?? 0) < 128) {
                    continue;
                }
                const alto = (130 - y / ESCALA) / 130;
                this.particulas.push({
                    x: l.x - 70 + x / ESCALA,
                    y: CHAO - 130 + y / ESCALA,
                    vx: sentido * (0.3 + Math.random() * 1.8) + (x - 55) * 0.01,
                    vy: -(0.2 + Math.random() * 1.4 + alto * 0.8),
                    g: -0.004,
                    vida: 60 + Math.random() * 70,
                    max: 130,
                    cor: Math.random() < 0.22 ? cor : `rgb(${dados[i]},${dados[i + 1]},${dados[i + 2]})`,
                    tam: 2,
                });
            }
        }
    }

    private atualizarParticulas(): void {
        for (const p of this.particulas) {
            p.x += p.vx;
            p.y += p.vy;
            p.vy += p.g;
            p.vida--;
        }
        this.particulas = this.particulas.filter((p) => p.vida > 0 && p.y < ALTURA_TELA + 10);
        for (const t of this.textos) {
            t.y -= 0.5;
            t.vida--;
        }
        this.textos = this.textos.filter((t) => t.vida > 0);
    }

    private desenharParticulas(): void {
        const c = this.c;
        for (const p of this.particulas) {
            c.globalAlpha = Math.min(1, (p.vida / p.max) * 1.6);
            c.fillStyle = p.cor;
            c.fillRect(Math.round(p.x), Math.round(p.y), p.tam, p.tam);
        }
        c.globalAlpha = 1;
    }

    private desenharTextos(): void {
        const c = this.c;
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.lineJoin = "round";
        for (const t of this.textos) {
            c.globalAlpha = Math.min(1, (t.vida / t.max) * 2);
            c.font = `600 ${t.tam}px Oswald, Arial, sans-serif`;
            c.lineWidth = 3;
            c.strokeStyle = "#0B0A0F";
            c.strokeText(t.texto, Math.round(t.x), Math.round(t.y));
            c.fillStyle = t.cor;
            c.fillText(t.texto, Math.round(t.x), Math.round(t.y));
        }
        c.globalAlpha = 1;
    }

}
