import { Jogador } from "../Jogador.js";
import { causarDanoIgnorandoDefesa, type ComHabilidade } from "../habilidades.js";

/**
 * Dano mágico.
 * Vantagem: ataques especiais de alto dano, e magia passa pela defesa física.
 * Fraqueza: pouca vida e baixa defesa física.
 * Habilidade: Bola de Fogo, dano mágico 2,4 vezes maior.
 */
export class Mago extends Jogador implements ComHabilidade {

    static readonly MULTIPLICADOR_BOLA_DE_FOGO = 2.4;

    readonly classe = "Mago";
    readonly nomeAtaque = "Ataque mágico";
    readonly nomeHabilidade = "Bola de Fogo";
    readonly custoHabilidade = 30;

    constructor(nome: string) {
        // vida, ataque, defesa, velocidade, energia
        super(nome, 80, 17, 3, 5, 90);
    }

    calcularDano(): number {
        return this.ataque;
    }

    /** O ataque do Mago é mágico: ignora a defesa física do alvo. */
    override atacar(alvo: Jogador): number {
        if (!this.estaVivo() || !alvo.estaVivo()) {
            return 0;
        }

        return causarDanoIgnorandoDefesa(alvo, this.calcularDano());
    }

    podeUsarHabilidade(): boolean {
        return this.energia >= this.custoHabilidade;
    }

    usarHabilidade(alvo: Jogador): number {
        if (!this.estaVivo() || !alvo.estaVivo() || !this.gastarEnergia(this.custoHabilidade)) {
            return 0;
        }

        return causarDanoIgnorandoDefesa(alvo, Math.round(this.ataque * Mago.MULTIPLICADOR_BOLA_DE_FOGO));
    }

}
