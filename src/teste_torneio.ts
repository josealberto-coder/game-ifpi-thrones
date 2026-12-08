import {
    Arqueiro, Assassino, Chaveamento, Guerreiro, Luta, Mago, Torneio, Vampiro,
    nomeDaRodada, simularLuta, type Personagem,
} from "./index.js";

// Os participantes se enfrentam em pares, na ordem da lista (1º x 2º, 3º x 4º...).
const participantes = [
    new Guerreiro("Aldric"),
    new Mago("Elara"),
    new Arqueiro("Kael"),
    new Assassino("Nyx"),
    new Vampiro("Vlad"),
];

// ---------------------------------------------------------------------------------------------

const torneio = new Torneio(participantes);

// Aqui cada partida roda no automático. Na interface, o jogador usaria torneio.partidaAtual.jogar("ataque" | "habilidade").
let rodadaMostrada = 0;
while (!torneio.terminou) {
    if (torneio.rodada !== rodadaMostrada) {
        rodadaMostrada = torneio.rodada;
        console.log(`\n=== Rodada ${rodadaMostrada} ===`);
        const folga = torneio.folgas.find((f) => f.rodada === rodadaMostrada);
        if (folga) {
            console.log(`${folga.personagem.nome} folga e passa direto.`);
        }
    }

    const partida = torneio.partidaAtual!;
    const titulo = `${partida.vezDe.nome} (${partida.vezDe.classe}) x ${partida.oponente.nome} (${partida.oponente.classe})`;
    while (!partida.terminou) {
        partida.jogarAutomatico();
    }
    const v = partida.vencedor!;
    console.log(`${titulo}: venceu ${v.nome} em ${partida.registro.length} turnos (sobrou vida ${v.vida}/${v.vidaMaxima}, energia ${v.energia}/${v.energiaMaxima}).`);
    torneio.avancar();
}

console.log(`\n🏆 Campeão: ${torneio.campeao!.nome} (${torneio.campeao!.classe})`);

// ---------------------------------------------------------------------------------------------
// A mesma ideia com a chave sorteada e as partidas resolvidas no motor arcade (o do Duelo Mortal).
// `Chaveamento` não sabe nada de combate: aqui ele trabalha com inscritos que sabem se criar.
// ---------------------------------------------------------------------------------------------

interface Inscrito {
    readonly nome: string;
    readonly criar: () => Personagem;
}

const inscritos: Inscrito[] = [
    { nome: "Aldric", criar: () => new Guerreiro("Aldric") },
    { nome: "Elara", criar: () => new Mago("Elara") },
    { nome: "Kael", criar: () => new Arqueiro("Kael") },
    { nome: "Nyx", criar: () => new Assassino("Nyx") },
    { nome: "Vlad", criar: () => new Vampiro("Vlad") },
];

const chave = new Chaveamento(inscritos, { sortear: true });
console.log(`\n=== Torneio arcade (chave sorteada) ===`);
console.log(`Ordem sorteada: ${chave.participantes.map((i) => i.nome).join(" · ")}`);

while (!chave.terminou) {
    const confronto = chave.confrontoAtual!;
    const etapa = nomeDaRodada(confronto.rodada, chave.competidoresDaRodada.length, chave.totalDeRodadas);
    const luta = new Luta(confronto.a.criar, confronto.b.criar);
    const resultado = simularLuta(luta, "normal");
    const vencedor = resultado.vencedor === 0 ? confronto.a : confronto.b;
    const placar = `${luta.vitorias[resultado.vencedor]} a ${luta.vitorias[resultado.vencedor === 0 ? 1 : 0]}`;
    console.log(`${etapa}: ${confronto.a.nome} x ${confronto.b.nome} — venceu ${vencedor.nome} por ${placar}.`);
    chave.registrar(vencedor);
}

console.log(`\n🏆 Campeão do torneio arcade: ${chave.campeao!.nome}`);
