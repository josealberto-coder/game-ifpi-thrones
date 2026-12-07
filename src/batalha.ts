import { MesmoPersonagemError, PersonagemMortoError, BatalhaFinalizadaError, LimiteDeTurnosError } from "./erros.js";
import type { Personagem } from "./models/habilidades.js";
import { executarAcao, type ResultadoTurno, type TipoAcao } from "./turno.js";

/**
 * Duelo 1x1, turno a turno.
 * Quem é mais rápido começa; se empatarem, começa o primeiro passado no construtor.
 * A interface pergunta `vezDe`, oferece as ações (desabilitando a habilidade se `podeUsarHabilidade()` for falso)
 * e chama `jogar` com a escolha do jogador.
 */
export class Batalha {

    private readonly ordem: [Personagem, Personagem];
    private indiceDaVez: 0 | 1 = 0;
    private readonly _registro: ResultadoTurno[] = [];

    constructor(a: Personagem, b: Personagem) {
        if (a === b) {
            throw new MesmoPersonagemError();
        }
        if (!a.estaVivo() || !b.estaVivo()) {
            throw new PersonagemMortoError();
        }
        this.ordem = b.velocidade > a.velocidade ? [b, a] : [a, b];
    }

    /** Quem joga agora. */
    get vezDe(): Personagem {
        return this.ordem[this.indiceDaVez];
    }

    /** Quem vai receber a próxima ação. */
    get oponente(): Personagem {
        return this.ordem[this.indiceDaVez === 0 ? 1 : 0];
    }

    get terminou(): boolean {
        return !this.ordem[0].estaVivo() || !this.ordem[1].estaVivo();
    }

    /** O sobrevivente, ou null enquanto a batalha não terminou. */
    get vencedor(): Personagem | null {
        if (!this.terminou) {
            return null;
        }
        return this.ordem[0].estaVivo() ? this.ordem[0] : this.ordem[1];
    }

    get registro(): readonly ResultadoTurno[] {
        return this._registro;
    }

    /** O jogador da vez faz a ação escolhida contra o oponente, e a vez passa para o outro. */
    jogar(tipo: TipoAcao): ResultadoTurno {
        if (this.terminou) {
            throw new BatalhaFinalizadaError();
        }

        const resultado = executarAcao(this.vezDe, this.oponente, tipo);
        this._registro.push(resultado);
        this.indiceDaVez = this.indiceDaVez === 0 ? 1 : 0;
        return resultado;
    }

    /** Escolha automática (para o computador ou simulações): habilidade se houver energia, senão ataque. */
    jogarAutomatico(): ResultadoTurno {
        return this.jogar(this.vezDe.podeUsarHabilidade() ? "habilidade" : "ataque");
    }

}

export interface RelatorioDuelo {
    vencedor: Personagem;
    perdedor: Personagem;
    registro: readonly ResultadoTurno[];
}

/**
 * Batalha inteira no automático, até um ser derrotado.
 * O limite de turnos evita laço infinito: em Jogador o dano pode ser 0 (defesa maior ou igual ao dano).
 */
export function duelar(a: Personagem, b: Personagem, limiteDeTurnos = 1000): RelatorioDuelo {
    const batalha = new Batalha(a, b);
    while (!batalha.terminou) {
        if (batalha.registro.length >= limiteDeTurnos) {
            throw new LimiteDeTurnosError(a.nome, b.nome, limiteDeTurnos);
        }
        batalha.jogarAutomatico();
    }

    const vencedor = batalha.vencedor!;
    return { vencedor, perdedor: vencedor === a ? b : a, registro: batalha.registro };
}