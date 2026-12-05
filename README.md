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
