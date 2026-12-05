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
