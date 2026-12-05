import { Arqueiro, Assassino, Guerreiro, Mago, Torneio, Vampiro } from "./index.js";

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
