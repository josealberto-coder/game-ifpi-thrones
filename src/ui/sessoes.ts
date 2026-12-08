import {
    Batalha,
    BatalhaEmEquipe,
    ControladorCPU,
    Luta,
    type Dificuldade,
    type Equipe,
    type Indice,
    type Personagem,
    type ResultadoTurno,
    type TipoAcao,
} from "../index.js";

export type FaseSessao = "jogando" | "etapa-encerrada" | "encerrado";

/**
 * Liga uma partida à chave de um torneio.
 * `registrar` recebe o lado que venceu na ordem da própria sessão (0 é o primeiro lutador)
 * e pode ser chamado mais de uma vez: quem implementa ignora as chamadas repetidas.
 */
export interface ContextoDePartida {
    /** Etapa mostrada na arena, por exemplo "Semifinal · Partida 1". */
    readonly rotulo: string;
    registrar(vencedor: Indice, detalhe: string): void;
}

/**
 * O que a tela da arena precisa saber, igual para duelo, equipes e torneio.
 * Cada classe abaixo só adapta Batalha, BatalhaEmEquipe ou Torneio: as regras continuam nelas.
 */
export interface SessaoBatalha {
    readonly titulo: string;
    subtitulo(): string;
    ladoA(): readonly Personagem[];
    ladoB(): readonly Personagem[];
    /** Quem joga agora, ou null se não há ninguém jogando. */
    vezDe(): Personagem | null;
    /** Inimigos que podem receber a ação da vez. */
    alvos(): readonly Personagem[];
    jogar(tipo: TipoAcao, alvo: Personagem | null): ResultadoTurno;
    automatico(): ResultadoTurno;
    fase(): FaseSessao;
    mensagemFinal(): string;
    /** Só faz algo no torneio: passa para a próxima partida. */
    avancar(): string | null;
    /** A partida pertence a um torneio? Então a arena volta para a chave no fim. */
    readonly contexto?: ContextoDePartida;
    /** Chamado pela arena quando a partida termina, para o torneio registrar o resultado. */
    aoEncerrar?(): void;
}

export class SessaoDuelo implements SessaoBatalha {

    readonly titulo = "Duelo";
    private readonly _batalha: Batalha;
    private readonly _a: Personagem;
    private readonly _b: Personagem;

    constructor(a: Personagem, b: Personagem) {
        this._batalha = new Batalha(a, b);
        this._a = a;
        this._b = b;
    }

    subtitulo(): string {
        return `Turno ${this._batalha.registro.length + 1}`;
    }

    ladoA(): readonly Personagem[] {
        return [this._a];
    }

    ladoB(): readonly Personagem[] {
        return [this._b];
    }

    vezDe(): Personagem | null {
        return this._batalha.terminou ? null : this._batalha.vezDe;
    }

    alvos(): readonly Personagem[] {
        return this._batalha.terminou ? [] : [this._batalha.oponente];
    }

    jogar(tipo: TipoAcao): ResultadoTurno {
        return this._batalha.jogar(tipo);
    }

    automatico(): ResultadoTurno {
        return this._batalha.jogarAutomatico();
    }

    fase(): FaseSessao {
        return this._batalha.terminou ? "encerrado" : "jogando";
    }

    mensagemFinal(): string {
        const vencedor = this._batalha.vencedor;
        return vencedor === null ? "" : `${vencedor.nome} venceu o duelo!`;
    }

    avancar(): string | null {
        return null;
    }

}

export class SessaoEquipes implements SessaoBatalha {

    readonly titulo = "Equipes";
    private readonly _batalha: BatalhaEmEquipe;
    private readonly _equipeA: Equipe;
    private readonly _equipeB: Equipe;

    constructor(equipeA: Equipe, equipeB: Equipe) {
        this._batalha = new BatalhaEmEquipe(equipeA, equipeB);
        this._equipeA = equipeA;
        this._equipeB = equipeB;
    }

    subtitulo(): string {
        return `Rodada ${this._batalha.rodada}`;
    }

    ladoA(): readonly Personagem[] {
        return this._equipeA.membros;
    }

    ladoB(): readonly Personagem[] {
        return this._equipeB.membros;
    }

    vezDe(): Personagem | null {
        return this._batalha.terminou ? null : this._batalha.vezDe;
    }

    alvos(): readonly Personagem[] {
        return this._batalha.terminou ? [] : this._batalha.alvosPossiveis;
    }

    jogar(tipo: TipoAcao, alvo: Personagem | null): ResultadoTurno {
        if (alvo === null) {
            throw new Error("Escolha um inimigo como alvo.");
        }
        return this._batalha.jogar(tipo, alvo);
    }

    automatico(): ResultadoTurno {
        return this._batalha.jogarAutomatico();
    }

    fase(): FaseSessao {
        return this._batalha.terminou ? "encerrado" : "jogando";
    }

    mensagemFinal(): string {
        const vencedora = this._batalha.equipeVencedora;
        return vencedora === null ? "" : `${vencedora.nome} venceu a batalha!`;
    }

    avancar(): string | null {
        return null;
    }

}

/**
 * Uma partida do torneio por turnos. É um duelo comum ligado à chave:
 * quando termina, `aoEncerrar` avisa o torneio quem ganhou.
 */
export class SessaoPartidaDeTorneio implements SessaoBatalha {

    readonly titulo = "Torneio";
    private readonly _batalha: Batalha;
    private readonly _a: Personagem;
    private readonly _b: Personagem;

    constructor(a: Personagem, b: Personagem, readonly contexto: ContextoDePartida) {
        this._batalha = new Batalha(a, b);
        this._a = a;
        this._b = b;
    }

    subtitulo(): string {
        return this._batalha.terminou
            ? this.contexto.rotulo
            : `${this.contexto.rotulo} · Turno ${this._batalha.registro.length + 1}`;
    }

    ladoA(): readonly Personagem[] {
        return [this._a];
    }

    ladoB(): readonly Personagem[] {
        return [this._b];
    }

    vezDe(): Personagem | null {
        return this._batalha.terminou ? null : this._batalha.vezDe;
    }

    alvos(): readonly Personagem[] {
        return this._batalha.terminou ? [] : [this._batalha.oponente];
    }

    jogar(tipo: TipoAcao): ResultadoTurno {
        return this._batalha.jogar(tipo);
    }

    automatico(): ResultadoTurno {
        return this._batalha.jogarAutomatico();
    }

    fase(): FaseSessao {
        return this._batalha.terminou ? "encerrado" : "jogando";
    }

    mensagemFinal(): string {
        const vencedor = this._batalha.vencedor;
        return vencedor === null ? "" : `${vencedor.nome} venceu a partida e segue no torneio!`;
    }

    avancar(): string | null {
        return null;
    }

    aoEncerrar(): void {
        const vencedor = this._batalha.vencedor;
        if (vencedor !== null) {
            const turnos = this._batalha.registro.length;
            this.contexto.registrar(vencedor === this._a ? 0 : 1, `${turnos} ${turnos === 1 ? "turno" : "turnos"}`);
        }
    }

}

/** Quem controla cada lutador no Duelo Mortal. */
export type QuemJoga = "p1-cpu" | "p1-p2" | "cpu-cpu";

/**
 * O Duelo Mortal é em tempo real, então não segue o contrato por turnos de SessaoBatalha.
 * Esta classe só junta a Luta (mecânica) com o computador de cada lado, quando houver.
 */
export class SessaoLuta {

    readonly titulo = "Duelo Mortal";
    readonly luta: Luta;
    /** O computador de cada lado, ou null quando é uma pessoa quem joga. */
    readonly cpus: readonly [ControladorCPU | null, ControladorCPU | null];

    constructor(
        private readonly criarA: () => Personagem,
        private readonly criarB: () => Personagem,
        readonly quem: QuemJoga,
        readonly dificuldade: Dificuldade,
        /** Preenchido quando a luta é uma partida de torneio; null numa luta solta. */
        readonly contexto: ContextoDePartida | null = null,
    ) {
        this.luta = new Luta(criarA, criarB);
        this.cpus = [
            quem === "cpu-cpu" ? new ControladorCPU(0, dificuldade) : null,
            quem === "p1-p2" ? null : new ControladorCPU(1, dificuldade),
        ];
    }

    /** Uma luta nova com os mesmos lutadores (revanche). Não vale no torneio: lá cada partida é única. */
    revanche(): SessaoLuta {
        return new SessaoLuta(this.criarA, this.criarB, this.quem, this.dificuldade);
    }

}
