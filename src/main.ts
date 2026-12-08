import { Elenco } from "./index.js";
import { iniciarArena } from "./ui/arena.js";
import { EstadoUI } from "./ui/estado.js";
import { iniciarEquipe } from "./ui/equipe.js";
import { iniciarLuta } from "./ui/luta.js";
import { iniciarModos } from "./ui/modos.js";
import { irPara, ligarNavegacao } from "./ui/navegacao.js";
import { iniciarTorneio } from "./ui/torneio.js";

const elenco = new Elenco();
const estado = new EstadoUI();

// Combatentes iniciais, para dar para jogar logo de cara.
const iniciais: readonly (readonly [string, string, string])[] = [
    ["01", "Aldric", "Guerreiro"],
    ["02", "Elara", "Mago"],
    ["03", "Kael", "Arqueiro"],
    ["04", "Nyx", "Assassino"],
    ["05", "Vlad", "Vampiro"],
];
for (const [id, nome, classe] of iniciais) {
    elenco.recrutar(id, nome, classe);
    estado.incluir(id);
}

ligarNavegacao();
iniciarEquipe(elenco, estado);
iniciarModos(elenco, estado);
iniciarTorneio(estado);
iniciarArena(estado);
iniciarLuta(estado);
irPara("inicio");
