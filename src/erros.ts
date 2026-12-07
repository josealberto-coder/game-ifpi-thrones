/** Erros de regra de negócio do cadastro de combatentes. A interface mostra `message` ao jogador. */
export class JogadorDuplicadoError extends Error {
    constructor(readonly id: string) {
        super(`Já existe um combatente com o ID ${id}.`);
        this.name = "JogadorDuplicadoError";
    }
}

export class JogadorNaoEncontradoError extends Error {
    constructor(readonly id: string) {
        super(`Não existe combatente com o ID ${id}.`);
        this.name = "JogadorNaoEncontradoError";
    }
}

export class DadosObrigatoriosError extends Error {
    constructor() {
        super("Informe o ID e o nome do combatente.");
        this.name = "DadosObrigatoriosError";
    }
}

export class ClasseDesconhecidaError extends Error {
    constructor(classe: string) {
        super(`Classe desconhecida: ${classe}.`);
        this.name = "ClasseDesconhecidaError";
    }
}

export class EquipeVaziaError extends Error {
    constructor() {
        super("Cada equipe precisa ter pelo menos um personagem.");
        this.name = "EquipeVaziaError";
    }
}

export class PersonagemDuplicadoError extends Error {
    constructor() {
        super("O mesmo personagem não pode aparecer duas vezes.");
        this.name = "PersonagemDuplicadoError";
    }
}

export class PersonagemMortoError extends Error {
    constructor() {
        super("Todos os personagens precisam estar vivos para começar.");
        this.name = "PersonagemMortoError";
    }
}

export class BatalhaFinalizadaError extends Error {
    constructor() {
        super("A batalha já terminou.");
        this.name = "BatalhaFinalizadaError";
    }
}

export class PersonagemNaoEncontradoNaBatalhaError extends Error {
    constructor(nome: string) {
        super(`${nome} não está nesta batalha.`);
        this.name = "PersonagemNaoEncontradoNaBatalhaError";
    }
}

export class LimiteDeTurnosError extends Error {
    constructor(a: string, b: string, limiteDeTurnos: number) {
        super(`A batalha entre ${a} e ${b} passou de ${limiteDeTurnos} turnos.`);
        this.name = "LimiteDeTurnosError";
    }
}

export class MesmoPersonagemError extends Error {
    constructor() {
        super("Um personagem não pode batalhar contra si mesmo.");
        this.name = "MesmoPersonagemError";
    }
}

export class ParticipantesInsuficientesError extends Error {
    constructor() {
        super("O torneio precisa de pelo menos dois participantes.");
        this.name = "ParticipantesInsuficientesError";
    }
}

export class PersonagemDuplicadoNoTorneioError extends Error {
    constructor() {
        super("O mesmo personagem não pode entrar duas vezes no torneio.");
        this.name = "PersonagemDuplicadoNoTorneioError";
    }
}

export class TorneioFinalizadoError extends Error {
    constructor() {
        super("O torneio já terminou.");
        this.name = "TorneioFinalizadoError";
    }
}

export class PartidaNaoFinalizadaError extends Error {
    constructor() {
        super("A partida atual ainda não terminou.");
        this.name = "PartidaNaoFinalizadaError";
    }
}

export class EnergiaInsuficienteError extends Error {
    constructor(nome: string, habilidade: string) {
        super(`${nome} não tem energia para ${habilidade}.`);
        this.name = "EnergiaInsuficienteError";
    }
}

export class AlvoNaoSelecionadoError extends Error {
    constructor() {
        super("Escolha um inimigo como alvo.");
        this.name = "AlvoNaoSelecionadoError";
    }
}

export class SelecaoDueloInvalidaError extends Error {
    constructor() {
        super("No duelo, escolha exatamente um Lutador 1 e um Lutador 2.");
        this.name = "SelecaoDueloInvalidaError";
    }
}
