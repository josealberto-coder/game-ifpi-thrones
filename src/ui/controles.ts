import { entradaVazia, type EntradaLuta } from "../index.js";

type Comando = keyof EntradaLuta;

/** Teclas de cada lutador (event.code, que não muda com o layout do teclado). */
export const TECLAS_J1: Readonly<Record<Comando, readonly string[]>> = {
    esquerda: ["KeyA"],
    direita: ["KeyD"],
    cima: ["KeyW"],
    baixo: ["KeyS"],
    ataque: ["KeyF"],
    forte: ["KeyG"],
    habilidade: ["KeyH"],
    bloqueio: ["ShiftLeft", "KeyR"],
};

export const TECLAS_J2: Readonly<Record<Comando, readonly string[]>> = {
    esquerda: ["ArrowLeft"],
    direita: ["ArrowRight"],
    cima: ["ArrowUp"],
    baixo: ["ArrowDown"],
    ataque: ["Comma", "Numpad1"],
    forte: ["Period", "Numpad2"],
    habilidade: ["Slash", "Numpad3"],
    bloqueio: ["ShiftRight", "Numpad0"],
};

const COMANDOS: readonly Comando[] = ["esquerda", "direita", "cima", "baixo", "ataque", "forte", "habilidade", "bloqueio"];

function ehComando(valor: string | undefined): valor is Comando {
    return valor !== undefined && (COMANDOS as readonly string[]).includes(valor);
}

/**
 * Lê o teclado e os botões de toque e entrega, a cada quadro, o que cada lutador está apertando.
 * Só captura as teclas enquanto `capturando()` for verdadeiro (a luta na tela), para não atrapalhar o resto do site.
 */
export class Controles {

    private readonly teclas = new Set<string>();
    private readonly toque = new Set<Comando>();
    /**
     * Teclas e botões apertados desde o último passo da simulação. Um toque curto pode começar e terminar
     * entre dois quadros (celular lento, aba pesada); assim ele vale por pelo menos um passo e não se perde.
     */
    private readonly tocadas = new Set<string>();
    private readonly tocadosNaTela = new Set<Comando>();

    constructor(
        private readonly capturando: () => boolean,
        private readonly aoPausar: () => void,
    ) {}

    ligar(): void {
        window.addEventListener("keydown", (evento) => {
            if (!this.capturando() || this.emCampoDeTexto(evento)) {
                return;
            }
            if (evento.code === "Escape" || evento.code === "KeyP") {
                if (!evento.repeat) {
                    this.aoPausar();
                }
                evento.preventDefault();
                return;
            }
            if (this.ehDoJogo(evento.code)) {
                this.teclas.add(evento.code);
                if (!evento.repeat) {
                    this.tocadas.add(evento.code);
                }
                evento.preventDefault();
            }
        });
        window.addEventListener("keyup", (evento) => {
            this.teclas.delete(evento.code);
        });
        window.addEventListener("blur", () => this.soltarTudo());

        // Botões na tela, para celular e tablet.
        const painel = document.getElementById("luta-toque");
        painel?.addEventListener("contextmenu", (evento) => evento.preventDefault());
        painel?.querySelectorAll<HTMLElement>("[data-comando]").forEach((botao) => {
            const comando = botao.dataset["comando"];
            if (!ehComando(comando)) {
                return;
            }
            const soltar = (evento: Event): void => {
                this.toque.delete(comando);
                botao.classList.remove("on");
                evento.preventDefault();
            };
            botao.addEventListener("pointerdown", (evento) => {
                this.toque.add(comando);
                this.tocadosNaTela.add(comando);
                botao.classList.add("on");
                botao.setPointerCapture(evento.pointerId);
                evento.preventDefault();
            });
            botao.addEventListener("pointerup", soltar);
            botao.addEventListener("pointercancel", soltar);
        });
    }

    /** Avisa que um passo da simulação já leu o que foi apertado. */
    fimDoPasso(): void {
        this.tocadas.clear();
        this.tocadosNaTela.clear();
    }

    soltarTudo(): void {
        this.teclas.clear();
        this.toque.clear();
        this.tocadas.clear();
        this.tocadosNaTela.clear();
        document.querySelectorAll("#luta-toque .on").forEach((botao) => botao.classList.remove("on"));
    }

    /** Teclado do Jogador 1 (WASD). */
    jogador1(): EntradaLuta {
        return this.ler(TECLAS_J1);
    }

    /** Teclado do Jogador 2 (setas). */
    jogador2(): EntradaLuta {
        return this.ler(TECLAS_J2);
    }

    /** Quando só uma pessoa joga, vale qualquer um dos dois teclados e os botões de toque. */
    jogadorUnico(): EntradaLuta {
        const a = this.ler(TECLAS_J1);
        const b = this.ler(TECLAS_J2);
        const entrada = entradaVazia();
        for (const comando of COMANDOS) {
            entrada[comando] = a[comando] || b[comando] || this.toque.has(comando) || this.tocadosNaTela.has(comando);
        }
        return entrada;
    }

    private ler(mapa: Readonly<Record<Comando, readonly string[]>>): EntradaLuta {
        const entrada = entradaVazia();
        for (const comando of COMANDOS) {
            entrada[comando] = mapa[comando].some((tecla) => this.teclas.has(tecla) || this.tocadas.has(tecla));
        }
        // Esquerda e direita juntas se anulam, como em qualquer jogo de luta.
        if (entrada.esquerda && entrada.direita) {
            entrada.esquerda = false;
            entrada.direita = false;
        }
        return entrada;
    }

    private ehDoJogo(codigo: string): boolean {
        return COMANDOS.some((c) => TECLAS_J1[c].includes(codigo) || TECLAS_J2[c].includes(codigo));
    }

    private emCampoDeTexto(evento: KeyboardEvent): boolean {
        const alvo = evento.target;
        return alvo instanceof HTMLInputElement || alvo instanceof HTMLTextAreaElement || alvo instanceof HTMLSelectElement;
    }

}
