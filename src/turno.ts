import { EnergiaInsuficienteError } from "./erros.js";
import type { Personagem } from "./models/habilidades.js";

export type TipoAcao = "ataque" | "habilidade";

/** Tudo o que aconteceu em um turno, pronto para a interface mostrar. */
export interface ResultadoTurno {
    atacante: string;
    alvo: string;
    tipo: TipoAcao;
    /** Nome do ataque básico ou da habilidade usada. */
    acao: string;
    dano: number;
    /** Vida que o atacante recuperou no turno (roubo de vida). */
    cura: number;
    alvoDerrotado: boolean;
    descricao: string;
}

/** Faz a ação do atacante contra o alvo e descreve o que aconteceu. Usado no duelo 1x1 e no de equipe. */
export function executarAcao(atacante: Personagem, alvo: Personagem, tipo: TipoAcao): ResultadoTurno {
    if (tipo === "habilidade" && !atacante.podeUsarHabilidade()) {
        throw new EnergiaInsuficienteError(atacante.nome, atacante.nomeHabilidade);
    }

    const vidaAntes = atacante.vida;
    const dano = tipo === "habilidade" ? atacante.usarHabilidade(alvo) : atacante.atacar(alvo);
    const cura = atacante.vida - vidaAntes;
    const acao = tipo === "habilidade" ? atacante.nomeHabilidade : atacante.nomeAtaque;

    let descricao = `${atacante.nome} usou ${acao} em ${alvo.nome}: ${dano} de dano`;
    if (cura > 0) {
        descricao += `, recuperando ${cura} de vida`;
    }
    if (!alvo.estaVivo()) {
        descricao += `. ${alvo.nome} foi derrotado`;
    }

    return {
        atacante: atacante.nome,
        alvo: alvo.nome,
        tipo,
        acao,
        dano,
        cura,
        alvoDerrotado: !alvo.estaVivo(),
        descricao: `${descricao}.`,
    };
}
