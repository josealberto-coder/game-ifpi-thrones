import { Jogador } from "../Jogador.js";
import type { ComHabilidade } from "../habilidades.js";

/**
 * Sobrevivência em batalhas longas.
 * Vantagens: recupera vida a cada ataque e fica mais perigoso com pouca vida (Sede de Sangue).
 * Fraquezas: defesa física baixa, só se cura atacando, a habilidade gasta energia
 * e sofre contra dano explosivo (morre antes de conseguir se curar).
 * Habilidade: Roubo de Vida, golpe mais forte que recupera metade do dano causado.
 */
export class Vampiro extends Jogador implements ComHabilidade {

    /** Fração do dano recuperada em todo ataque básico. */
    static readonly ROUBO_MORDIDA = 0.25;
    /** Fração do dano recuperada com a habilidade Roubo de Vida. */
    static readonly ROUBO_HABILIDADE = 0.5;
    static readonly MULTIPLICADOR_ROUBO_DE_VIDA = 1.5;
    /** Com a vida neste percentual ou abaixo, entra em Sede de Sangue. */
    static readonly LIMITE_SEDE_DE_SANGUE = 0.3;
    /** Bônus de ataque durante a Sede de Sangue. */
    static readonly BONUS_SEDE_DE_SANGUE = 1.5;

    readonly classe = "Vampiro";
    readonly nomeAtaque = "Mordida";
    readonly nomeHabilidade = "Roubo de Vida";
    readonly custoHabilidade = 30;

    constructor(nome: string) {
        // vida, ataque, defesa, velocidade, energia
        super(nome, 120, 14, 5, 5, 60);
    }

    estaComSedeDeSangue(): boolean {
        return this.vida <= this.vidaMaxima * Vampiro.LIMITE_SEDE_DE_SANGUE;
    }

    calcularDano(): number {
        const bonus = this.estaComSedeDeSangue() ? Vampiro.BONUS_SEDE_DE_SANGUE : 1;
        return Math.round(this.ataque * bonus);
    }

    /** Todo ataque básico recupera parte do dano causado. */
    override atacar(alvo: Jogador): number {
        const dano = super.atacar(alvo);
        this.roubarVida(dano, Vampiro.ROUBO_MORDIDA);
        return dano;
    }

    podeUsarHabilidade(): boolean {
        return this.energia >= this.custoHabilidade;
    }

    usarHabilidade(alvo: Jogador): number {
        if (!this.estaVivo() || !alvo.estaVivo() || !this.gastarEnergia(this.custoHabilidade)) {
            return 0;
        }

        const dano = alvo.receberDano(Math.round(this.calcularDano() * Vampiro.MULTIPLICADOR_ROUBO_DE_VIDA));
        this.roubarVida(dano, Vampiro.ROUBO_HABILIDADE);
        return dano;
    }

    /** Arredonda para baixo: a cura é sempre menor que o dano, então dois vampiros não se curam para sempre. */
    private roubarVida(dano: number, fracao: number): void {
        this.recuperarVida(Math.floor(dano * fracao));
    }

}