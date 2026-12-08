import { limparErro } from "./mensagens.js";

export type Tela = "inicio" | "menu" | "equipe" | "modos" | "torneio" | "arena" | "regras";

const TELAS: readonly string[] = ["inicio", "menu", "equipe", "modos", "torneio", "arena", "regras"];

function ehTela(valor: string | undefined): valor is Tela {
    return valor !== undefined && TELAS.includes(valor);
}

export function irPara(tela: Tela): void {
    limparErro();
    document.querySelectorAll<HTMLElement>("[data-tela]").forEach((secao) => {
        secao.hidden = secao.dataset["tela"] !== tela;
    });
    const topo = document.getElementById("topo");
    if (topo !== null) {
        topo.hidden = tela === "inicio";
    }
    document.querySelectorAll<HTMLElement>(".tab[data-ir]").forEach((aba) => {
        const ativa = aba.dataset["ir"] === tela;
        aba.classList.toggle("on", ativa);
        if (ativa) {
            aba.setAttribute("aria-current", "page");
        } else {
            aba.removeAttribute("aria-current");
        }
    });
    window.scrollTo(0, 0);
    document.dispatchEvent(new CustomEvent<Tela>("tela-aberta", { detail: tela }));
}

/** Qualquer elemento com data-ir="tela" leva à tela indicada. */
export function ligarNavegacao(): void {
    document.addEventListener("click", (evento) => {
        const alvo = evento.target instanceof Element ? evento.target.closest<HTMLElement>("[data-ir]") : null;
        if (alvo === null || (alvo instanceof HTMLButtonElement && alvo.disabled)) {
            return;
        }
        const destino = alvo.dataset["ir"];
        if (ehTela(destino)) {
            irPara(destino);
        }
    });
}

export function aoAbrirTela(tela: Tela, acao: () => void): void {
    document.addEventListener("tela-aberta", (evento) => {
        if ((evento as CustomEvent<Tela>).detail === tela) {
            acao();
        }
    });
}
