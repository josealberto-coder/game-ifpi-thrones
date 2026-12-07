import { EquipeVaziaError, PersonagemDuplicadoError, PersonagemMortoError, BatalhaFinalizadaError, PersonagemNaoEncontradoNaBatalhaError, LimiteDeTurnosError } from "./erros.js";
import type { Personagem } from "./models/habilidades.js";
import { executarAcao, type ResultadoTurno, type TipoAcao } from "./turno.js";

export interface Equipe {
    nome: string;
    membros: readonly Personagem[];
}

/**
 * Duelo entre duas equipes de qualquer tamanho.
 * A cada rodada, todos os vivos agem uma vez, do mais rápido para o mais lento
 * (no empate, a equipe A primeiro e depois a ordem dentro da equipe). Quem morre perde a vez.
 * A interface mostra `vezDe`, deixa o jogador escolher a ação e um alvo de `alvosPossiveis` e chama `jogar`.
 */
export class BatalhaEmEquipe {

    readonly equipeA: Equipe;
    readonly equipeB: Equipe;
    private fila: Personagem[] = [];
    private _rodada = 0;
    private readonly _registro: ResultadoTurno[] = [];

    constructor(equipeA: Equipe, equipeB: Equipe) {
        const todos = [...equipeA.membros, ...equipeB.membros];
        if (equipeA.membros.length === 0 || equipeB.membros.length === 0) {
            throw new EquipeVaziaError();
        }
        if (new Set(todos).size !== todos.length) {
            throw new PersonagemDuplicadoError();
        }
        if (todos.some((p) => !p.estaVivo())) {
            throw new PersonagemMortoError();
        }
        this.equipeA = equipeA;
        this.equipeB = equipeB;
        this.proximaRodada();
    }

    get rodada(): number {
        return this._rodada;
    }

    /** Quem joga agora. */
    get vezDe(): Personagem {
        if (this.terminou) {
            throw new BatalhaFinalizadaError();
        }
        return this.fila[0]!;
    }

    get equipeDaVez(): Equipe {
        return this.equipeDe(this.vezDe);
    }

    get equipeAdversaria(): Equipe {
        return this.equipeDaVez === this.equipeA ? this.equipeB : this.equipeA;
    }

    /** Inimigos vivos que o personagem da vez pode atacar. */
    get alvosPossiveis(): Personagem[] {
        return vivos(this.equipeAdversaria);
    }

    get terminou(): boolean {
        return vivos(this.equipeA).length === 0 || vivos(this.equipeB).length === 0;
    }

    /** A equipe que ainda tem alguém de pé, ou null enquanto a batalha não terminou. */
    get equipeVencedora(): Equipe | null {
        if (!this.terminou) {
            return null;
        }
        return vivos(this.equipeA).length > 0 ? this.equipeA : this.equipeB;
    }

    get registro(): readonly ResultadoTurno[] {
        return this._registro;
    }

    equipeDe(personagem: Personagem): Equipe {
        if (this.equipeA.membros.includes(personagem)) {
            return this.equipeA;
        }
        if (this.equipeB.membros.includes(personagem)) {
            return this.equipeB;
        }
        throw new PersonagemNaoEncontradoNaBatalhaError(personagem.nome);
    }

    /** O personagem da vez faz a ação contra o alvo escolhido, e a vez passa para o próximo. */
    jogar(tipo: TipoAcao, alvo: Personagem): ResultadoTurno {
        if (this.terminou) {
            throw new BatalhaFinalizadaError();
        }
        if (!this.alvosPossiveis.includes(alvo)) {
            throw new PersonagemNaoEncontradoNaBatalhaError(alvo.nome);
        }

        const resultado = executarAcao(this.vezDe, alvo, tipo);
        this._registro.push(resultado);
        this.fila.shift();
        this.avancar();
        return resultado;
    }

    /** Escolha automática: habilidade se houver energia, mirando o inimigo com menos vida. */
    jogarAutomatico(): ResultadoTurno {
        const alvo = this.alvosPossiveis.reduce((menor, p) => (p.vida < menor.vida ? p : menor));
        return this.jogar(this.vezDe.podeUsarHabilidade() ? "habilidade" : "ataque", alvo);
    }

    /** Tira da fila quem morreu e, se todos já jogaram, começa outra rodada. */
    private avancar(): void {
        this.fila = this.fila.filter((p) => p.estaVivo());
        if (this.fila.length === 0 && !this.terminou) {
            this.proximaRodada();
        }
    }

    private proximaRodada(): void {
        this._rodada++;
        // O sort é estável: no empate de velocidade fica a equipe A primeiro e a ordem dentro da equipe.
        this.fila = [...vivos(this.equipeA), ...vivos(this.equipeB)].sort((x, y) => y.velocidade - x.velocidade);
    }

}

function vivos(equipe: Equipe): Personagem[] {
    return equipe.membros.filter((p) => p.estaVivo());
}

export interface RelatorioEquipes {
    vencedora: Equipe;
    perdedora: Equipe;
    rodadas: number;
    registro: readonly ResultadoTurno[];
}

/** Duelo de equipe inteiro no automático. O limite de turnos evita laço infinito se ninguém causar dano. */
export function duelarEmEquipe(a: Equipe, b: Equipe, limiteDeTurnos = 5000): RelatorioEquipes {
    const batalha = new BatalhaEmEquipe(a, b);
    while (!batalha.terminou) {
        if (batalha.registro.length >= limiteDeTurnos) {
            throw new LimiteDeTurnosError(a.nome, b.nome, limiteDeTurnos);
        }
        batalha.jogarAutomatico();
    }

    const vencedora = batalha.equipeVencedora!;
    return {
        vencedora,
        perdedora: vencedora === a ? b : a,
        rodadas: batalha.rodada,
        registro: batalha.registro,
    };
}
