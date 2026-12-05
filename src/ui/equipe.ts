
import { CLASSES, type Elenco } from "../index.js";
import { criarCard, el } from "./dom.js";
import type { EstadoUI } from "./estado.js";
import { mostrarErro } from "./mensagens.js";
import { aoAbrirTela } from "./navegacao.js";

/** Tela "Selecionar equipe": recruta combatentes e escolhe quem fica na equipe. */
export function iniciarEquipe(elenco: Elenco, estado: EstadoUI): void {
    const formulario = document.getElementById("form-recrutar");
    const campoClasse = document.getElementById("campo-classe");
    const lista = document.getElementById("lista-combatentes");
    const contagem = document.getElementById("contagem-equipe");

    if (
        !(formulario instanceof HTMLFormElement) ||
        !(campoClasse instanceof HTMLSelectElement) ||
        lista === null ||
        contagem === null
    ) {
        return;
    }

    campoClasse.replaceChildren(...CLASSES.map((classe) => new Option(classe, classe)));

    const desenhar = (): void => {
        const todos = elenco.todos;
        const naEquipe = todos.filter((c) => estado.estaNaEquipe(c.id)).length;

        contagem.textContent = `${todos.length} combatentes · ${naEquipe} na equipe`;

        lista.replaceChildren(...todos.map(({ id, personagem }) => {
            const selecionado = estado.estaNaEquipe(id);

            const botao = el(
                "button",
                selecionado ? "btn pri" : "btn",
                selecionado ? "Na equipe" : "Selecionar"
            );

            botao.type = "button";
            botao.dataset["id"] = id;
            botao.setAttribute("aria-pressed", String(selecionado));

            const card = criarCard(personagem, false, botao);
            card.querySelector(".col")?.prepend(el("span", "sub", `ID ${id}`));

            if (selecionado) {
                card.classList.add("selecionado");
            }

            return card;
        }));
    };

    formulario.addEventListener("submit", (evento) => {
        evento.preventDefault();

        const dados = new FormData(formulario);
        const id = String(dados.get("id") ?? "");

        try {
            elenco.recrutar(
                id,
                String(dados.get("nome") ?? ""),
                String(dados.get("classe") ?? "")
            );

            estado.incluir(id.trim());
            formulario.reset();
            desenhar();
        } catch (erro) {
            mostrarErro(erro);
        }
    });

    lista.addEventListener("click", (evento) => {
        const botao = evento.target instanceof Element
            ? evento.target.closest<HTMLButtonElement>("button[data-id]")
            : null;

        const id = botao?.dataset["id"];

        if (id !== undefined) {
            estado.alternar(id);
            desenhar();
        }
    });

    // Ao abrir a tela, apenas atualiza a exibição.
    // A renovação dos personagens acontece na criação de uma nova sessão.
    aoAbrirTela("equipe", desenhar);

    desenhar();
}
