import type { Jogador } from "./Jogador.ts";

/**
 * O que todo personagem jogável tem além do que vem de Jogador:
 * um nome para o ataque básico e uma habilidade especial que gasta energia.
 */
export interface ComHabilidade {
    readonly classe: string;
    readonly nomeAtaque: string;
    readonly nomeHabilidade: string;
    readonly custoHabilidade: number;
    podeUsarHabilidade(): boolean;
    /** Usa a habilidade e devolve o dano causado (0 se não tiver energia ou alguém estiver derrotado). */
    usarHabilidade(alvo: Jogador): number;
}

/** Um personagem jogável: herda de Jogador e tem habilidade. */
export type Personagem = Jogador & ComHabilidade;

/** Devolve um número em [0, 1). Pode ser trocado nos testes para deixar o crítico previsível. */
export type GeradorAleatorio = () => number;

/**
 * Jogador.receberDano sempre desconta a defesa do alvo.
 * Somando a defesa antes, o desconto se anula e o dano passa inteiro.
 */
export function causarDanoIgnorandoDefesa(alvo: Jogador, dano: number): number {
    return alvo.receberDano(dano + alvo.defesa);
}
