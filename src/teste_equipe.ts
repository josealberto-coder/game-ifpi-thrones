// Duelo de equipe para testar à vontade: troque as equipes e rode  npm run teste:equipe
import { Arqueiro, Assassino, BatalhaEmEquipe, Guerreiro, Mago, Vampiro, type Equipe } from "./index.js";

// Monte as equipes com quantos personagens quiser (Guerreiro, Mago, Arqueiro, Assassino, Vampiro).
const herois: Equipe = { nome: "Heróis", membros: [new Guerreiro("Aldric"), new Mago("Elara")] };
const viloes: Equipe = { nome: "Vilões", membros: [new Assassino("Nyx"), new Vampiro("Vlad")] };

// ---------------------------------------------------------------------------------------------

const batalha = new BatalhaEmEquipe(herois, viloes);

// Aqui tudo roda no automático. Para escolher uma jogada na mão, use por exemplo:
//   batalha.jogar("habilidade", batalha.alvosPossiveis[0]!);
let rodadaMostrada = 0;
while (!batalha.terminou) {
    if (batalha.rodada !== rodadaMostrada) {
        rodadaMostrada = batalha.rodada;
        console.log(`\n--- Rodada ${rodadaMostrada} ---`);
    }
    console.log(batalha.jogarAutomatico().descricao);
}

console.log(`\nVencedora: ${batalha.equipeVencedora!.nome}, em ${batalha.rodada} rodadas.`);
for (const equipe of [herois, viloes]) {
    console.log(`${equipe.nome}:`);
    for (const p of equipe.membros) {
        console.log(`   ${p.nome} (${p.classe}): vida ${p.vida}/${p.vidaMaxima}, energia ${p.energia}/${p.energiaMaxima}`);
    }
}
