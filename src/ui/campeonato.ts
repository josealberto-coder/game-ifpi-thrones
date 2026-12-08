import {
    Chaveamento,
    Luta,
    duelar,
    simularLuta,
    type Confronto,
    type Dificuldade,
    type Elenco,
    type GeradorAleatorio,
    type Indice,
    type Personagem,
    type RodadaDaChave,
} from "../index.js";
import { SessaoLuta, SessaoPartidaDeTorneio, type QuemJoga, type SessaoBatalha } from "./sessoes.js";

/** Como as partidas do torneio são disputadas. */
export type MotorDeTorneio = "turnos" | "arcade";

export const MOTORES: readonly (readonly [MotorDeTorneio, string])[] = [
    ["turnos", "Por turnos"],
    ["arcade", "Arcade em tempo real"],
];

export interface OpcoesDeCampeonato {
    readonly motor: MotorDeTorneio;
    /** Embaralha a chave em vez de usar a ordem da lista. */
    readonly sortear: boolean;
    /** Id do combatente que você controla no motor arcade; null para assistir a tudo. */
    readonly seuCombatente: string | null;
    /** Quem segura os controles nas partidas do arcade, como no Duelo Mortal. */
    readonly quem: QuemJoga;
    readonly dificuldade: Dificuldade;
    readonly aleatorio?: GeradorAleatorio;
}

/** Uma partida já decidida, pronta para a tabela de histórico. */
export interface RegistroDePartida {
    readonly rodada: number;
    readonly etapa: string;
    readonly numero: number;
    readonly vencedor: string;
    readonly classeDoVencedor: string;
    readonly perdedor: string;
    readonly classeDoPerdedor: string;
    /** Como foi decidida: "7 turnos", "Rodadas 2 a 0"... */
    readonly detalhe: string;
    /** Vida que sobrou para o vencedor. */
    readonly vida: string;
    /** Resolvida no automático, sem o jogador assistir. */
    readonly simulada: boolean;
}

export type SituacaoNoTorneio = "campeao" | "na-disputa" | "eliminado";

export interface EstatisticaDeCompetidor {
    readonly id: string;
    readonly nome: string;
    readonly classe: string;
    readonly vitorias: number;
    readonly derrotas: number;
    readonly folgas: number;
    readonly situacao: SituacaoNoTorneio;
    /** Etapa em que foi eliminado, quando já saiu. */
    readonly etapaDaSaida: string | null;
    /** É o combatente controlado por você. */
    readonly seu: boolean;
}

/** A partida montada para o jogador disputar, em um motor ou no outro. */
export type PartidaPreparada =
    | { readonly motor: "turnos"; readonly sessao: SessaoBatalha }
    | { readonly motor: "arcade"; readonly luta: SessaoLuta };

/**
 * O torneio do jeito que a interface precisa: a chave (`Chaveamento`) mais a escolha do motor de combate.
 * A chave guarda só os ids do elenco, então cada partida começa com personagens renovados
 * (vida e energia cheias), que é a única forma de recuperar energia no jogo.
 */
export class Campeonato {

    readonly chave: Chaveamento<string>;
    readonly motor: MotorDeTorneio;
    readonly dificuldade: Dificuldade;
    /** Quem segura os controles nas partidas do arcade. */
    readonly quem: QuemJoga;
    /** Quem você controla no motor arcade, ou null quando só assiste. */
    readonly seuCombatente: string | null;
    private readonly elenco: Elenco;
    private readonly _historico: RegistroDePartida[] = [];

    constructor(elenco: Elenco, participantes: readonly string[], opcoes: OpcoesDeCampeonato) {
        this.elenco = elenco;
        this.motor = opcoes.motor;
        this.dificuldade = opcoes.dificuldade;
        this.quem = opcoes.quem;
        this.seuCombatente = opcoes.seuCombatente !== null && participantes.includes(opcoes.seuCombatente)
            ? opcoes.seuCombatente
            : null;
        this.chave = new Chaveamento(participantes, {
            sortear: opcoes.sortear,
            aleatorio: opcoes.aleatorio ?? Math.random,
        });
    }

    get rodada(): number {
        return this.chave.rodada;
    }

    get totalDeRodadas(): number {
        return this.chave.totalDeRodadas;
    }

    get terminou(): boolean {
        return this.chave.terminou;
    }

    get campeao(): string | null {
        return this.chave.campeao;
    }

    get confrontoAtual(): Confronto<string> | null {
        return this.chave.confrontoAtual;
    }

    get estrutura(): readonly RodadaDaChave<string>[] {
        return this.chave.estrutura;
    }

    get historico(): readonly RegistroDePartida[] {
        return this._historico;
    }

    /** Nome da etapa em disputa: Final, Semifinal... */
    get etapa(): string {
        return this.nomeDaEtapa(this.chave.rodada);
    }

    /** Quem folga na rodada atual, ou null. */
    get folga(): string | null {
        return this.chave.terminou ? null : this.chave.folgaDaRodada;
    }

    /** Alguém vai segurar os controles nesta partida, ou ela é só de assistir? */
    get voceJoga(): boolean {
        const confronto = this.chave.confrontoAtual;
        if (this.motor !== "arcade" || confronto === null || this.quem === "cpu-cpu") {
            return false;
        }
        // Com dois jogadores, toda partida é disputada por pessoas.
        if (this.quem === "p1-p2") {
            return true;
        }
        return this.seuCombatente !== null
            && (confronto.a === this.seuCombatente || confronto.b === this.seuCombatente);
    }

    personagemDe(id: string): Personagem {
        return this.elenco.obter(id);
    }

    nomeDe(id: string): string {
        return this.elenco.obter(id).nome;
    }

    classeDe(id: string): string {
        return this.elenco.obter(id).classe;
    }

    ehSeuCombatente(id: string): boolean {
        return this.seuCombatente === id;
    }

    nomeDaEtapa(rodada: number): string {
        return this.chave.estrutura.find((r) => r.rodada === rodada)?.nome ?? `Rodada ${rodada}`;
    }

    /** Etapa e número da partida, como aparece na arena: "Semifinal · Partida 1 de 2". */
    rotuloDoConfronto(confronto: Confronto<string>): string {
        const partidas = this.chave.estrutura.find((r) => r.rodada === confronto.rodada)?.confrontos.length ?? 1;
        const etapa = this.nomeDaEtapa(confronto.rodada);
        return partidas > 1 ? `${etapa} · Partida ${confronto.numero} de ${partidas}` : etapa;
    }

    /** Monta a partida atual para o jogador disputar. No arcade, o seu combatente entra sempre pela esquerda. */
    preparar(): PartidaPreparada {
        const confronto = this.exigirConfronto();
        const rotulo = this.rotuloDoConfronto(confronto);

        if (this.motor === "turnos") {
            const a = this.elenco.renovar(confronto.a);
            const b = this.elenco.renovar(confronto.b);
            const sessao = new SessaoPartidaDeTorneio(a, b, {
                rotulo,
                registrar: (vencedor, detalhe) => this.registrar(confronto, confronto.a, confronto.b, vencedor, detalhe, false),
            });
            return { motor: "turnos", sessao };
        }

        // Em "você contra o computador", o seu combatente entra sempre pela esquerda, que é o lado do teclado.
        const trocarLados = this.quem === "p1-cpu" && this.seuCombatente !== null && confronto.b === this.seuCombatente;
        const esquerda = trocarLados ? confronto.b : confronto.a;
        const direita = trocarLados ? confronto.a : confronto.b;
        const quem: QuemJoga = this.voceJoga ? this.quem : "cpu-cpu";
        const luta = new SessaoLuta(
            () => this.elenco.renovar(esquerda),
            () => this.elenco.renovar(direita),
            quem,
            this.dificuldade,
            {
                rotulo,
                registrar: (vencedor, detalhe) => this.registrar(confronto, esquerda, direita, vencedor, detalhe, false),
            },
        );
        return { motor: "arcade", luta };
    }

    /** Resolve a partida atual no automático, sem interface, e devolve o resultado. */
    simularPartida(): RegistroDePartida {
        const confronto = this.exigirConfronto();

        if (this.motor === "turnos") {
            const a = this.elenco.renovar(confronto.a);
            const b = this.elenco.renovar(confronto.b);
            const relatorio = duelar(a, b);
            const turnos = relatorio.registro.length;
            this.registrar(
                confronto, confronto.a, confronto.b,
                relatorio.vencedor === a ? 0 : 1,
                `${turnos} ${turnos === 1 ? "turno" : "turnos"}`,
                true,
            );
        } else {
            const luta = new Luta(() => this.elenco.renovar(confronto.a), () => this.elenco.renovar(confronto.b));
            const resultado = simularLuta(luta, this.dificuldade);
            // O placar sai sempre pelo lado do vencedor, como na tela de fim de luta.
            const rodadasDoVencedor = luta.vitorias[resultado.vencedor];
            const rodadasDoPerdedor = luta.vitorias[resultado.vencedor === 0 ? 1 : 0];
            this.registrar(
                confronto, confronto.a, confronto.b,
                resultado.vencedor,
                resultado.porLimite ? "Decisão dos juízes" : `Rodadas ${rodadasDoVencedor} a ${rodadasDoPerdedor}`,
                true,
            );
        }

        return this._historico.at(-1)!;
    }

    /** Resolve tudo o que falta no automático, até sair o campeão. */
    simularTorneio(): void {
        while (!this.chave.terminou) {
            this.simularPartida();
        }
    }

    /**
     * Resolve no automático as partidas entre computadores até chegar a sua vez de lutar.
     * Para quando você entra em campo, quando o torneio acaba ou quando o seu combatente é eliminado.
     */
    simularAteSuaLuta(): void {
        while (!this.chave.terminou && !this.voceJoga) {
            this.simularPartida();
        }
    }

    /** Ainda há alguma partida sua pela frente? */
    get temLutaSua(): boolean {
        if (this.motor !== "arcade" || this.quem === "cpu-cpu" || this.chave.terminou) {
            return false;
        }
        if (this.quem === "p1-p2") {
            return true;
        }
        // Continua na disputa quem ainda não perdeu nenhuma partida.
        return this.seuCombatente !== null
            && !this.chave.resultados.some((r) => r.perdedor === this.seuCombatente);
    }

    /** Vitórias, derrotas e folgas de cada participante, com a situação na chave. */
    get estatisticas(): readonly EstatisticaDeCompetidor[] {
        const resultados = this.chave.resultados;
        return this.chave.participantes.map((id) => {
            const personagem = this.elenco.obter(id);
            const derrota = resultados.find((r) => r.perdedor === id);
            const situacao: SituacaoNoTorneio = this.chave.campeao === id
                ? "campeao"
                : derrota === undefined ? "na-disputa" : "eliminado";
            return {
                id,
                nome: personagem.nome,
                classe: personagem.classe,
                vitorias: resultados.filter((r) => r.vencedor === id).length,
                derrotas: derrota === undefined ? 0 : 1,
                folgas: this.chave.folgas.filter((f) => f.competidor === id).length,
                situacao,
                etapaDaSaida: derrota === undefined ? null : this.nomeDaEtapa(derrota.rodada),
                seu: this.ehSeuCombatente(id),
            };
        });
    }

    private exigirConfronto(): Confronto<string> {
        const confronto = this.chave.confrontoAtual;
        if (confronto === null) {
            throw new Error("O torneio já terminou: não há mais partidas para disputar.");
        }
        return confronto;
    }

    /**
     * Guarda o resultado e avança a chave.
     * `esquerda` e `direita` são os ids na ordem da sessão, que no arcade pode estar trocada.
     * Chamadas repetidas para uma partida já registrada são ignoradas, porque a interface
     * pode avisar o fim da luta mais de uma vez.
     */
    private registrar(
        confronto: Confronto<string>,
        esquerda: string,
        direita: string,
        vencedor: Indice,
        detalhe: string,
        simulada: boolean,
    ): void {
        const atual = this.chave.confrontoAtual;
        if (atual === null || atual.rodada !== confronto.rodada || atual.numero !== confronto.numero) {
            return;
        }

        const idDoVencedor = vencedor === 0 ? esquerda : direita;
        const idDoPerdedor = idDoVencedor === confronto.a ? confronto.b : confronto.a;
        const campeao = this.elenco.obter(idDoVencedor);
        const perdedor = this.elenco.obter(idDoPerdedor);

        this._historico.push({
            rodada: confronto.rodada,
            etapa: this.nomeDaEtapa(confronto.rodada),
            numero: confronto.numero,
            vencedor: campeao.nome,
            classeDoVencedor: campeao.classe,
            perdedor: perdedor.nome,
            classeDoPerdedor: perdedor.classe,
            detalhe,
            vida: `${campeao.vida}/${campeao.vidaMaxima}`,
            simulada,
        });
        this.chave.registrar(idDoVencedor);
    }

}
