import type { Personagem, RodadaDaChave, SlotDeConfronto } from "../index.js";
import { desenharArena } from "./arena.js";
import type { Campeonato, EstatisticaDeCompetidor, RegistroDePartida } from "./campeonato.js";
import { el, retratoDe } from "./dom.js";
import type { EstadoUI } from "./estado.js";
import { mostrarErro } from "./mensagens.js";
import { aoAbrirTela, irPara } from "./navegacao.js";

function obter(id: string): HTMLElement | null {
    return document.getElementById(id);
}

/** Retrato pequeno de uma classe, sem texto alternativo (o nome vem ao lado). */
function miniRetrato(classe: string): HTMLImageElement {
    const imagem = el("img", "mini");
    imagem.src = retratoDe(classe);
    imagem.alt = "";
    imagem.loading = "lazy";
    return imagem;
}

/** Uma linha da chave: um competidor, ou "a definir" quando a rodada ainda não chegou. */
function linhaDaChave(campeonato: Campeonato, id: string | null, vencedor: boolean, perdedor: boolean): HTMLElement {
    const linha = el("div", "chave-slot");
    if (id === null) {
        linha.classList.add("vazio");
        linha.append(el("span", "chave-nome", "A definir"));
        return linha;
    }
    const personagem = campeonato.personagemDe(id);
    if (vencedor) {
        linha.classList.add("venceu");
    }
    if (perdedor) {
        linha.classList.add("perdeu");
    }
    linha.append(miniRetrato(personagem.classe));
    const nome = el("div", "chave-nome");
    nome.append(el("b", undefined, personagem.nome), el("span", "sub", ` · ${personagem.classe}`));
    linha.append(nome);
    if (campeonato.ehSeuCombatente(id)) {
        linha.append(el("span", "chip", "você"));
    }
    return linha;
}

function parDaChave(campeonato: Campeonato, slot: SlotDeConfronto<string>): HTMLElement {
    const par = el("div", "chave-par");
    if (slot.emAndamento) {
        par.classList.add("agora");
    }
    const decidido = slot.vencedor !== null;
    par.append(
        linhaDaChave(campeonato, slot.a, decidido && slot.vencedor === slot.a, decidido && slot.vencedor !== slot.a),
        el("span", "chave-x", "×"),
        linhaDaChave(campeonato, slot.b, decidido && slot.vencedor === slot.b, decidido && slot.vencedor !== slot.b),
    );
    if (slot.emAndamento) {
        par.append(el("span", "chave-marca", "em disputa"));
    }
    return par;
}

function colunaDaChave(campeonato: Campeonato, rodada: RodadaDaChave<string>): HTMLElement {
    const coluna = el("div", "chave-rodada");
    if (rodada.rodada === campeonato.rodada && !campeonato.terminou) {
        coluna.classList.add("atual");
    }
    const cabecalho = el("div", "chave-cab");
    cabecalho.append(el("b", undefined, rodada.nome), el("span", "sub", `Rodada ${rodada.rodada} · ${rodada.competidores} competidores`));
    coluna.append(cabecalho);
    coluna.append(...rodada.confrontos.map((slot) => parDaChave(campeonato, slot)));
    if (rodada.temFolga) {
        const folga = el("div", "chave-folga");
        folga.append(
            el("span", "chip", "folga"),
            el("span", undefined, rodada.folga === null ? "um competidor passa direto" : `${campeonato.nomeDe(rodada.folga)} passa direto`),
        );
        coluna.append(folga);
    }
    return coluna;
}

/** Cartaz do próximo confronto, com os dois lutadores e os atributos de cada um. */
function cartazDoConfronto(campeonato: Campeonato, a: string, b: string): HTMLElement {
    const cartaz = el("div", "torneio-cartaz");
    const lado = (id: string, direita: boolean): HTMLElement => {
        const personagem: Personagem = campeonato.personagemDe(id);
        const bloco = el("div", direita ? "cartaz-lado dir" : "cartaz-lado");
        const retrato = el("img", "pt personagem-sprite");
        retrato.src = retratoDe(personagem.classe);
        retrato.alt = `Personagem ${personagem.classe}: ${personagem.nome}`;
        const info = el("div", "col");
        const titulo = el("div", "cartaz-nome");
        titulo.append(el("b", undefined, personagem.nome));
        if (campeonato.ehSeuCombatente(id)) {
            titulo.append(el("span", "chip", "você"));
        }
        info.append(titulo, el("span", "sub", personagem.classe));
        info.append(el("div", "sub", `Vida ${personagem.vidaMaxima} · Atq ${personagem.ataque} · Def ${personagem.defesa} · Vel ${personagem.velocidade}`));
        info.append(el("div", "sub", `${personagem.nomeHabilidade} · ${personagem.custoHabilidade} de energia`));
        bloco.append(retrato, info);
        return bloco;
    };
    cartaz.append(lado(a, false), el("div", "cartaz-vs", "VS"), lado(b, true));
    return cartaz;
}

function painelDoCampeao(campeonato: Campeonato, id: string): HTMLElement {
    const personagem = campeonato.personagemDe(id);
    const painel = el("div", "campeao-painel");
    const retrato = el("img", "pt personagem-sprite");
    retrato.src = retratoDe(personagem.classe);
    retrato.alt = `Campeão ${personagem.classe}: ${personagem.nome}`;
    const info = el("div", "col");
    info.append(el("div", "campeao-faixa", "🏆 Campeão do Trono do Conhecimento"));
    const nome = el("h2", "campeao-nome", personagem.nome);
    info.append(nome, el("span", "sub", personagem.classe));
    const vitorias = campeonato.historico.filter((p) => p.vencedor === personagem.nome).length;
    const folgas = campeonato.chave.folgas.filter((f) => f.competidor === id).length;
    const resumo = folgas > 0
        ? `${vitorias} ${vitorias === 1 ? "vitória" : "vitórias"} e ${folgas} ${folgas === 1 ? "folga" : "folgas"} em ${campeonato.totalDeRodadas} rodadas.`
        : `${vitorias} ${vitorias === 1 ? "vitória" : "vitórias"} em ${campeonato.totalDeRodadas} rodadas.`;
    info.append(el("p", undefined, resumo));
    painel.append(retrato, info);
    return painel;
}

function tabelaDeHistorico(partidas: readonly RegistroDePartida[]): HTMLElement {
    if (partidas.length === 0) {
        return el("p", "sub", "Nenhuma partida disputada ainda.");
    }
    const tabela = el("table", "tabela");
    const cabecalho = el("thead");
    const linhaCabecalho = el("tr");
    for (const titulo of ["Etapa", "Vencedor", "Derrotado", "Decisão", "Vida"]) {
        linhaCabecalho.append(el("th", undefined, titulo));
    }
    cabecalho.append(linhaCabecalho);
    const corpo = el("tbody");
    for (const partida of partidas) {
        const linha = el("tr");
        const etapa = el("td");
        etapa.append(el("span", undefined, partida.etapa));
        if (partida.simulada) {
            etapa.append(" ", el("span", "chip", "auto"));
        }
        const vencedor = el("td");
        vencedor.append(el("b", undefined, partida.vencedor), el("span", "sub", ` · ${partida.classeDoVencedor}`));
        const perdedor = el("td");
        perdedor.append(el("span", undefined, partida.perdedor), el("span", "sub", ` · ${partida.classeDoPerdedor}`));
        linha.append(etapa, vencedor, perdedor, el("td", undefined, partida.detalhe), el("td", undefined, partida.vida));
        corpo.append(linha);
    }
    tabela.append(cabecalho, corpo);
    return tabela;
}

const SITUACOES: Readonly<Record<EstatisticaDeCompetidor["situacao"], string>> = {
    campeao: "Campeão",
    "na-disputa": "Na disputa",
    eliminado: "Eliminado",
};

/** "nas quartas de final", "na semifinal": o artigo acompanha o nome da etapa. */
function etapaComArtigo(etapa: string): string {
    const nome = etapa.toLowerCase();
    return nome.startsWith("quartas") || nome.startsWith("oitavas") ? `nas ${nome}` : `na ${nome}`;
}

function tabelaDeEstatisticas(estatisticas: readonly EstatisticaDeCompetidor[]): HTMLElement {
    const tabela = el("table", "tabela");
    const cabecalho = el("thead");
    const linhaCabecalho = el("tr");
    for (const titulo of ["Combatente", "V", "D", "Folgas", "Situação"]) {
        linhaCabecalho.append(el("th", undefined, titulo));
    }
    cabecalho.append(linhaCabecalho);
    const corpo = el("tbody");
    // Quem ganhou mais aparece primeiro; no empate, fica a ordem da chave.
    const ordenadas = [...estatisticas].sort((x, y) => y.vitorias - x.vitorias);
    for (const linha of ordenadas) {
        const tr = el("tr");
        if (linha.situacao === "eliminado") {
            tr.classList.add("saiu");
        }
        const combatente = el("td");
        combatente.append(el("b", undefined, linha.nome), el("span", "sub", ` · ${linha.classe}`));
        if (linha.seu) {
            combatente.append(" ", el("span", "chip", "você"));
        }
        const situacao = el("td");
        situacao.append(el("span", undefined, linha.situacao === "eliminado" && linha.etapaDaSaida !== null
            ? `Eliminado ${etapaComArtigo(linha.etapaDaSaida)}`
            : SITUACOES[linha.situacao]));
        tr.append(
            combatente,
            el("td", undefined, String(linha.vitorias)),
            el("td", undefined, String(linha.derrotas)),
            el("td", undefined, String(linha.folgas)),
            situacao,
        );
        corpo.append(tr);
    }
    tabela.append(cabecalho, corpo);
    return tabela;
}

/** Há uma partida começada que ainda não terminou? Então o botão continua de onde parou. */
function partidaEmAberto(estado: EstadoUI): boolean {
    const sessao = estado.sessao;
    if (sessao !== null && sessao.contexto !== undefined && sessao.fase() === "jogando") {
        return true;
    }
    const luta = estado.luta;
    return luta !== null && luta.contexto !== null && !luta.luta.terminou;
}

/** Redesenha a tela do torneio a partir da chave atual. */
export function desenharTorneio(estado: EstadoUI): void {
    const vazio = obter("torneio-vazio");
    const conteudo = obter("torneio-conteudo");
    const titulo = obter("torneio-titulo");
    const etapa = obter("torneio-etapa");
    const confronto = obter("torneio-confronto");
    const cartaz = obter("torneio-cartaz");
    const acoes = obter("torneio-acoes");
    const campeao = obter("torneio-campeao");
    const chave = obter("torneio-chave");
    const historico = obter("torneio-historico");
    const estatisticas = obter("torneio-estatisticas");
    const lutar = obter("btn-torneio-lutar");
    const ateSuaLuta = obter("btn-torneio-ate-sua-luta");
    const simular = obter("btn-torneio-simular");
    const simularTudo = obter("btn-torneio-simular-tudo");
    if (!vazio || !conteudo || !titulo || !etapa || !confronto || !cartaz || !acoes || !campeao
        || !chave || !historico || !estatisticas || !lutar || !simular || !simularTudo) {
        return;
    }

    const campeonato = estado.campeonato;
    vazio.hidden = campeonato !== null;
    conteudo.hidden = campeonato === null;
    if (campeonato === null) {
        return;
    }

    const atual = campeonato.confrontoAtual;
    const vencedorFinal = campeonato.campeao;

    titulo.textContent = campeonato.motor === "arcade" ? "Torneio arcade" : "Torneio por turnos";
    // "Semifinal · rodada 2 de 3", mas sem repetir quando a etapa já se chama "Rodada 2".
    const nomeDaEtapa = campeonato.etapa;
    const contagem = `rodada ${campeonato.rodada} de ${campeonato.totalDeRodadas}`;
    etapa.textContent = vencedorFinal !== null
        ? "Torneio encerrado"
        : nomeDaEtapa.startsWith("Rodada") ? `${nomeDaEtapa} de ${campeonato.totalDeRodadas}` : `${nomeDaEtapa} · ${contagem}`;

    confronto.hidden = atual === null;
    campeao.hidden = vencedorFinal === null;
    if (atual !== null) {
        cartaz.replaceChildren(cartazDoConfronto(campeonato, atual.a, atual.b));
        const folga = campeonato.folga;
        const aviso = acoes.querySelector<HTMLElement>(".torneio-aviso");
        if (aviso !== null) {
            aviso.textContent = folga === null
                ? campeonato.rotuloDoConfronto(atual)
                : `${campeonato.rotuloDoConfronto(atual)} · ${campeonato.nomeDe(folga)} folga nesta rodada`;
        }
        const continuar = partidaEmAberto(estado);
        lutar.textContent = continuar
            ? "Continuar a partida"
            : campeonato.motor === "turnos" ? "Jogar a partida"
                : campeonato.voceJoga ? "Lutar" : "Assistir à luta";
        // Quando o confronto da vez é entre computadores, dá para pular até a sua próxima luta.
        if (ateSuaLuta !== null) {
            ateSuaLuta.hidden = continuar || campeonato.voceJoga || !campeonato.temLutaSua;
        }
    }
    if (vencedorFinal !== null) {
        campeao.replaceChildren(painelDoCampeao(campeonato, vencedorFinal));
    }

    chave.replaceChildren(...campeonato.estrutura.map((rodada) => colunaDaChave(campeonato, rodada)));
    historico.replaceChildren(tabelaDeHistorico(campeonato.historico));
    estatisticas.replaceChildren(tabelaDeEstatisticas(campeonato.estatisticas));
}

/** Liga os botões da tela do torneio. */
export function iniciarTorneio(estado: EstadoUI): void {
    const comCampeonato = (acao: (campeonato: Campeonato) => void): void => {
        const campeonato = estado.campeonato;
        if (campeonato === null) {
            return;
        }
        try {
            acao(campeonato);
        } catch (erro) {
            mostrarErro(erro);
        }
        desenharTorneio(estado);
    };

    obter("btn-torneio-lutar")?.addEventListener("click", () => comCampeonato((campeonato) => {
        if (partidaEmAberto(estado)) {
            irPara("arena");
            return;
        }
        const partida = campeonato.preparar();
        if (partida.motor === "turnos") {
            estado.luta = null;
            estado.sessao = partida.sessao;
            estado.falaJuiz = `${campeonato.rotuloDoConfronto(campeonato.confrontoAtual!)}: que comece o combate!`;
            desenharArena(partida.sessao, estado);
        } else {
            estado.sessao = null;
            estado.luta = partida.luta;
        }
        irPara("arena");
    }));

    obter("btn-torneio-ate-sua-luta")?.addEventListener("click", () => comCampeonato((campeonato) => {
        estado.sessao = null;
        estado.luta = null;
        campeonato.simularAteSuaLuta();
    }));

    obter("btn-torneio-simular")?.addEventListener("click", () => comCampeonato((campeonato) => {
        estado.sessao = null;
        estado.luta = null;
        campeonato.simularPartida();
    }));

    obter("btn-torneio-simular-tudo")?.addEventListener("click", () => comCampeonato((campeonato) => {
        estado.sessao = null;
        estado.luta = null;
        campeonato.simularTorneio();
    }));

    aoAbrirTela("torneio", () => desenharTorneio(estado));
}
