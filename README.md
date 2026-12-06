# game-ifpi-thrones

O Grande Torneio dos Tronos, no Reino de IFPI: combatentes de várias classes disputam o Trono do Conhecimento em duelos, batalhas de equipe e torneios.

## Execução

```bash
npm install
npm run build        # compila src/ para dist/
npm run serve        # abre o jogo em um servidor local (abra o endereço mostrado)
```

O jogo carrega módulos ES, então precisa ser aberto por um servidor (não funciona com duplo clique no `index.html`).

Para testar a mecânica sem a interface:

```bash
npm run teste:equipe
npm run teste:torneio
```

## Estrutura

```
index.html, styles.css   interface web (todas as telas na mesma página)
assets/                  arte da tela inicial e retratos das classes
src/index.ts             ponto de entrada da mecânica
src/models/              Jogador, habilidades, Elenco e as classes de personagens
src/turno.ts             uma ação (ataque ou habilidade)
src/batalha.ts           duelo 1x1
src/batalha_equipe.ts    batalha entre equipes
src/torneio.ts           torneio eliminatório
src/erros.ts             exceções personalizadas
src/ui/                  telas e eventos (não têm regras de batalha)
src/main.ts              liga a interface à mecânica
```

A interface só chama as classes da mecânica (`Batalha`, `BatalhaEmEquipe`, `Torneio`, `Elenco`) e mostra o `message` dos erros lançados.

## Publicação

O fluxo `.github/workflows/pages.yml` compila o projeto e publica no GitHub Pages a cada push na `main`.
No repositório, em Settings > Pages, escolha "GitHub Actions" como fonte.


## Duelo arcade em tempo real

O modo Duelo agora funciona em tempo real, com movimentação lateral, salto, soco, chute, defesa e habilidade especial. O primeiro lutador é controlado pelo jogador e o segundo possui comportamento automático de aproximação, defesa e ataque. Os atributos e as habilidades continuam vindo das classes originais dos personagens.

### Controles do Duelo

- **A / D:** mover para a esquerda e direita
- **W:** pular
- **S:** defender (segure)
- **J:** soco
- **K:** chute
- **L:** habilidade especial

Em dispositivos com tela sensível ao toque, use os botões exibidos na parte inferior da arena.

## Atualização do modo Duelo — mecânica e apresentação 16-bit

O modo Duelo recebeu melhorias de movimentação e feedback de combate:

- aceleração e desaceleração com inércia, limite de velocidade e colisão entre lutadores;
- salto com gravidade, dash por `Shift` ou toque duplo em `A`/`D`;
- defesa com redução de dano, hitstun, knockback, hitstop e tremor de câmera;
- combos por acertos consecutivos e regeneração gradual de energia durante a luta;
- habilidades especiais com alcance visual e efeitos específicos para Mago, Arqueiro, Vampiro, Assassino e Guerreiro;
- projéteis visuais para Bola de Fogo e Flecha Precisa;
- renderização pixel-perfect dos sprites RGBA com pivô bottom-center, sombras de contato e ciclos de movimento;
- controles por teclado e botões de toque.

Controles: `A/D` ou setas para mover, `W`/seta para cima para pular, `S`/seta para baixo para defender, `J` soco, `K` chute, `L` especial e `Shift` (ou toque duplo para os lados) para dash.

A regeneração de energia no modo Duelo é específica por classe: Guerreiro 1, Mago 4, Arqueiro 2, Vampiro 2 e Assassino 3 pontos por segundo, sempre limitada ao máximo original. Mago e Arqueiro podem acertar ataques básicos à distância; seus chutes continuam corpo a corpo. A IA também ajusta distância, aproximação e frequência de habilidades de acordo com a classe. Os valores-base de vida, ataque, defesa, velocidade, dano das habilidades e custos continuam definidos pelas classes originais.

### Identidade de combate por classe

- **Guerreiro:** investidas curtas e arcos de corte dourados, com foco em pressão corpo a corpo.
- **Mago:** ataques mágicos à distância, partículas arcanas e maior regeneração de energia.
- **Arqueiro:** flechas básicas e especiais à distância, com preferência por manter espaço do adversário.
- **Vampiro:** efeitos rubros e ataques de roubo de vida, com pressão em combates prolongados.
- **Assassino:** dash mais agressivo, rastros sombrios e maior mobilidade para surpreender o oponente.
