import type { ClasseDePersonagem } from "./models/Elenco.js";
import type { Personagem } from "./models/habilidades.js";

/**
 * Golpes do Duelo Mortal (luta em tempo real).
 *
 * Aqui só ficam os números de tempo e alcance de cada golpe. O DANO continua vindo do personagem:
 * `atacar()` e `usarHabilidade()` (crítico, defesa ignorada, roubo de vida, Sede de Sangue...).
 * Tempos em quadros (60 por segundo), antes do ajuste pela velocidade do personagem.
 */

/** Altura em que o golpe acerta: alta passa por cima de quem está agachado, baixa só pega quem está de pé ou agachado. */
export type ZonaDoGolpe = "alta" | "media" | "baixa";

export type IdGolpe = "ataque" | "forte" | "baixo" | "ascendente" | "aereo" | "habilidade";

export type TipoProjetil = "fogo" | "flecha" | "flechaPrecisa";

export interface DefinicaoProjetil {
    readonly tipo: TipoProjetil;
    /** Pixels por quadro. */
    readonly velocidade: number;
    /** Altura do centro do projétil em relação ao chão. */
    readonly alturaDoVoo: number;
    readonly largura: number;
    readonly altura: number;
}

export interface Golpe {
    readonly id: IdGolpe;
    readonly nome: string;
    /** Quadros de preparação, antes de acertar. */
    readonly inicio: number;
    /** Quadros em que o golpe acerta. */
    readonly ativo: number;
    /** Quadros de recuperação, em que quem golpeou fica aberto. */
    readonly recuperacao: number;
    /** Distância, a partir do centro do lutador, até a ponta do golpe. */
    readonly alcance: number;
    readonly zona: ZonaDoGolpe;
    /** Multiplica o dano que o personagem causaria. */
    readonly fator: number;
    /** Quanto o alvo é empurrado (em pixels). */
    readonly empurrao: number;
    /** Quadros em que o alvo atingido não consegue agir. */
    readonly atordoamento: number;
    readonly derruba: boolean;
    /** Quanto o lutador avança (em pixels) enquanto prepara e executa o golpe. */
    readonly avanco: number;
    /** Se não for nulo, o golpe dispara um projétil em vez de acertar de perto. */
    readonly projetil: DefinicaoProjetil | null;
}

export interface PerfilDeLuta {
    /** Resumo do estilo de luta, para a tela. */
    readonly resumo: string;
    /** Nome da finalização (quando o vencedor acaba com o oponente). */
    readonly finalizacao: string;
    readonly golpes: Readonly<Record<IdGolpe, Golpe>>;
}

const BASE: Omit<Golpe, "id" | "nome"> = {
    inicio: 6,
    ativo: 3,
    recuperacao: 12,
    alcance: 44,
    zona: "media",
    fator: 1,
    empurrao: 6,
    atordoamento: 16,
    derruba: false,
    avanco: 0,
    projetil: null,
};

function golpe(id: IdGolpe, nome: string, ajustes: Partial<Omit<Golpe, "id" | "nome">> = {}): Golpe {
    return { ...BASE, id, nome, ...ajustes };
}

const FOGO: DefinicaoProjetil = { tipo: "fogo", velocidade: 4.2, alturaDoVoo: 38, largura: 22, altura: 20 };
const FLECHA: DefinicaoProjetil = { tipo: "flecha", velocidade: 6.5, alturaDoVoo: 40, largura: 22, altura: 5 };
const FLECHA_PRECISA: DefinicaoProjetil = { tipo: "flechaPrecisa", velocidade: 10, alturaDoVoo: 40, largura: 30, altura: 6 };

/** Os nomes de `ataque` e `habilidade` são os do personagem (nomeAtaque, nomeHabilidade). Aqui valem como padrão. */
export const PERFIS: Readonly<Record<ClasseDePersonagem, PerfilDeLuta>> = {
    Guerreiro: {
        resumo: "Resistência e força: golpes pesados e muita vida, mas é o mais lento e só tem energia para uma habilidade por rodada.",
        finalizacao: "Sentença do Rei",
        golpes: {
            ataque: golpe("ataque", "Espadada", { inicio: 7, ativo: 4, recuperacao: 13, alcance: 58, empurrao: 8, atordoamento: 17 }),
            forte: golpe("forte", "Talho pesado", { inicio: 12, ativo: 4, recuperacao: 22, alcance: 62, zona: "alta", fator: 1.6, empurrao: 18, atordoamento: 26, derruba: true }),
            baixo: golpe("baixo", "Corte baixo", { inicio: 6, ativo: 3, recuperacao: 12, alcance: 50, zona: "baixa", fator: 0.75, empurrao: 4, atordoamento: 15 }),
            ascendente: golpe("ascendente", "Talho ascendente", { inicio: 9, ativo: 4, recuperacao: 22, alcance: 44, fator: 1.4, empurrao: 12, atordoamento: 30, derruba: true }),
            aereo: golpe("aereo", "Mergulho de espada", { inicio: 3, ativo: 16, recuperacao: 0, alcance: 40, atordoamento: 18 }),
            habilidade: golpe("habilidade", "Golpe Poderoso", { inicio: 16, ativo: 5, recuperacao: 30, alcance: 70, empurrao: 30, atordoamento: 40, derruba: true, avanco: 22 }),
        },
    },
    Mago: {
        resumo: "Dano mágico: o ataque ignora a defesa e a Bola de Fogo cruza a arena, mas tem pouca vida e defesa física baixa.",
        finalizacao: "Tempestade Arcana",
        golpes: {
            ataque: golpe("ataque", "Ataque mágico", { alcance: 44 }),
            forte: golpe("forte", "Explosão arcana", { inicio: 13, ativo: 4, recuperacao: 22, alcance: 54, zona: "alta", fator: 1.5, empurrao: 20, atordoamento: 24, derruba: true }),
            baixo: golpe("baixo", "Varrida de cajado", { alcance: 42, zona: "baixa", fator: 0.75, empurrao: 4, atordoamento: 15 }),
            ascendente: golpe("ascendente", "Coluna de luz", { inicio: 10, ativo: 5, recuperacao: 22, alcance: 36, fator: 1.4, empurrao: 12, atordoamento: 30, derruba: true }),
            aereo: golpe("aereo", "Raio arcano", { inicio: 3, ativo: 16, recuperacao: 0, alcance: 38, atordoamento: 18 }),
            habilidade: golpe("habilidade", "Bola de Fogo", { inicio: 14, ativo: 1, recuperacao: 18, alcance: 0, empurrao: 14, atordoamento: 28, projetil: FOGO }),
        },
    },
    Arqueiro: {
        resumo: "Precisão: atira de longe e acerta críticos (30% de chance), mas tem pouca vida e defesa e sofre de perto.",
        finalizacao: "Chuva de Flechas",
        golpes: {
            ataque: golpe("ataque", "Flechada", { inicio: 10, ativo: 1, recuperacao: 24, alcance: 0, empurrao: 6, atordoamento: 14, projetil: FLECHA }),
            forte: golpe("forte", "Coice do arco", { inicio: 8, ativo: 3, recuperacao: 18, alcance: 40, fator: 1.3, empurrao: 24, atordoamento: 22 }),
            baixo: golpe("baixo", "Rasteira", { inicio: 6, ativo: 3, recuperacao: 14, alcance: 40, zona: "baixa", fator: 0.75, empurrao: 4, atordoamento: 15 }),
            ascendente: golpe("ascendente", "Arco ascendente", { inicio: 9, ativo: 4, recuperacao: 22, alcance: 34, fator: 1.4, empurrao: 12, atordoamento: 30, derruba: true }),
            aereo: golpe("aereo", "Chute aéreo", { inicio: 3, ativo: 16, recuperacao: 0, alcance: 34, atordoamento: 18 }),
            habilidade: golpe("habilidade", "Flecha Precisa", { inicio: 12, ativo: 1, recuperacao: 22, alcance: 0, empurrao: 16, atordoamento: 26, derruba: true, projetil: FLECHA_PRECISA }),
        },
    },
    Assassino: {
        resumo: "Velocidade: o mais rápido da arena, com críticos pesados e um Ataque Sombrio que ignora a defesa. Frágil.",
        finalizacao: "Dança das Sombras",
        golpes: {
            ataque: golpe("ataque", "Punhalada", { inicio: 5, ativo: 3, recuperacao: 13, alcance: 36, atordoamento: 12 }),
            forte: golpe("forte", "Corte cruzado", { inicio: 11, ativo: 4, recuperacao: 21, alcance: 46, zona: "alta", fator: 1.5, empurrao: 16, atordoamento: 24, derruba: true }),
            baixo: golpe("baixo", "Rasteira sombria", { inicio: 5, ativo: 3, recuperacao: 10, alcance: 42, zona: "baixa", fator: 0.75, empurrao: 4, atordoamento: 14 }),
            ascendente: golpe("ascendente", "Salto da lâmina", { inicio: 8, ativo: 4, recuperacao: 20, alcance: 34, fator: 1.4, empurrao: 12, atordoamento: 30, derruba: true }),
            aereo: golpe("aereo", "Mergulho sombrio", { inicio: 3, ativo: 16, recuperacao: 0, alcance: 36, atordoamento: 18 }),
            habilidade: golpe("habilidade", "Ataque Sombrio", { inicio: 10, ativo: 7, recuperacao: 26, alcance: 46, empurrao: 16, atordoamento: 30, derruba: true, avanco: 90 }),
        },
    },
    Vampiro: {
        resumo: "Sobrevivência: cura vida ao atacar e fica mais perigoso com pouca vida (Sede de Sangue), mas a defesa é baixa.",
        finalizacao: "Banquete Carmesim",
        golpes: {
            ataque: golpe("ataque", "Mordida", { inicio: 6, recuperacao: 11, alcance: 42, atordoamento: 18 }),
            forte: golpe("forte", "Garra sombria", { inicio: 11, ativo: 4, recuperacao: 20, alcance: 52, zona: "alta", fator: 1.6, empurrao: 18, atordoamento: 24, derruba: true }),
            baixo: golpe("baixo", "Arranhão", { alcance: 38, zona: "baixa", fator: 0.75, empurrao: 4, atordoamento: 15 }),
            ascendente: golpe("ascendente", "Voo noturno", { inicio: 9, ativo: 4, recuperacao: 22, alcance: 36, fator: 1.4, empurrao: 12, atordoamento: 30, derruba: true }),
            aereo: golpe("aereo", "Mergulho de morcego", { inicio: 3, ativo: 16, recuperacao: 0, alcance: 36, atordoamento: 18 }),
            habilidade: golpe("habilidade", "Roubo de Vida", { inicio: 10, ativo: 4, recuperacao: 22, alcance: 48, empurrao: 10, atordoamento: 34, avanco: 40 }),
        },
    },
};

/** Perfil da classe do personagem (uma classe nova, ainda sem perfil, luta como Guerreiro). */
export function perfilDe(classe: string): PerfilDeLuta {
    return (PERFIS as Readonly<Record<string, PerfilDeLuta>>)[classe] ?? PERFIS.Guerreiro;
}

/** Quanto mais rápido o personagem, menores o preparo e a recuperação dos golpes (Assassino 0,9 e Guerreiro 1,25). */
export function fatorDeTempo(velocidade: number): number {
    return Math.min(1.3, Math.max(0.9, 1.4 - 0.05 * velocidade));
}

/** Pixels por quadro ao andar e ao pular. */
export function velocidadeDeAndar(velocidade: number): number {
    return 0.9 + 0.22 * velocidade;
}

/** Nome do golpe na tela: o ataque e a habilidade usam os nomes do próprio personagem. */
export function nomeDoGolpe(personagem: Personagem, id: IdGolpe): string {
    if (id === "ataque") {
        return personagem.nomeAtaque;
    }
    if (id === "habilidade") {
        return personagem.nomeHabilidade;
    }
    return perfilDe(personagem.classe).golpes[id].nome;
}
