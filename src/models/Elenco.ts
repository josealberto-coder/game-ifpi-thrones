import { JogadorDuplicadoError, JogadorNaoEncontradoError, DadosObrigatoriosError, ClasseDesconhecidaError } from "../erros.js";
import type { Personagem } from "./habilidades.js";
import { Arqueiro } from "./personagens/Arqueiro.js";
import { Assassino } from "./personagens/Assassino.js";
import { Guerreiro } from "./personagens/Guerreiro.js";
import { Mago } from "./personagens/Mago.js";
import { Vampiro } from "./personagens/Vampiro.js";

export const CLASSES = ["Guerreiro", "Mago", "Arqueiro", "Assassino", "Vampiro"] as const;
export type ClasseDePersonagem = (typeof CLASSES)[number];

function ehClasse(valor: string): valor is ClasseDePersonagem {
    return (CLASSES as readonly string[]).includes(valor);
}

function criar(classe: ClasseDePersonagem, nome: string): Personagem {
    switch (classe) {
        case "Guerreiro": return new Guerreiro(nome);
        case "Mago": return new Mago(nome);
        case "Arqueiro": return new Arqueiro(nome);
        case "Assassino": return new Assassino(nome);
        case "Vampiro": return new Vampiro(nome);
    }
}

interface Registro {
    readonly id: string;
    readonly nome: string;
    readonly classe: ClasseDePersonagem;
    personagem: Personagem;
}

/** Cadastro de combatentes por ID. Não conhece a interface: só guarda e cria personagens. */
export class Elenco {

    private readonly _registros = new Map<string, Registro>();

    recrutar(id: string, nome: string, classe: string): Personagem {
        const idLimpo = id.trim();
        const nomeLimpo = nome.trim();
        if (idLimpo === "" || nomeLimpo === "") {
            throw new DadosObrigatoriosError();
        }
        if (this._registros.has(idLimpo)) {
            throw new JogadorDuplicadoError(idLimpo);
        }
        if (!ehClasse(classe)) {
            throw new ClasseDesconhecidaError(classe);
        }

        const personagem = criar(classe, nomeLimpo);
        this._registros.set(idLimpo, { id: idLimpo, nome: nomeLimpo, classe, personagem });
        return personagem;
    }

    obter(id: string): Personagem {
        return this.registro(id).personagem;
    }

    /** Troca o personagem por uma cópia nova (vida e energia cheias), porque Jogador não recupera energia. */
    renovar(id: string): Personagem {
        const registro = this.registro(id);
        registro.personagem = criar(registro.classe, registro.nome);
        return registro.personagem;
    }

    get todos(): readonly { id: string; personagem: Personagem }[] {
        return [...this._registros.values()].map((r) => ({ id: r.id, personagem: r.personagem }));
    }

    private registro(id: string): Registro {
        const registro = this._registros.get(id);
        if (registro === undefined) {
            throw new JogadorNaoEncontradoError(id);
        }
        return registro;
    }

}
