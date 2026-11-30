# Artes de itens

As artes registradas em `src/data/itemArt.js` são empacotadas nos atlas geral e exclusivo do Arthur. O jogo carrega os atlas em WebP, com PNG de fallback.

As fontes de geração ficam fora de `public/`, para não serem copiadas para a publicação do jogo.

## Arquivos

- `docs/art/items/<id>-source.png`: originais gerados, usados para preparar as artes.
- `docs/art/items/prepared/<id>.png`: fontes recortadas e dimensionadas, usadas para gerar os atlas.
- `public/assets/atlases/`: atlas PNG/WebP e mapas JSON usados pelo jogo.
- `src/data/itemAtlases.js`: registro gerado dos atlas.
- `*-prompts.json` e `*-prompt.txt`: prompts de criação e edição das artes.

As imagens individuais em WebP e as propostas de mochilas que ficavam em `public/assets/items/` não eram carregadas pelo jogo e foram removidas. Os originais de criação permanecem nesta pasta.

## Gerar as artes

Execute `node scripts/prepare-item-art.mjs` para preparar os PNGs a partir dos originais. Para atualizar somente alguns itens, informe os IDs como argumentos, por exemplo: `node scripts/prepare-item-art.mjs spear sword`.

Em seguida, execute `npm run assets:items` para recriar os atlas. Os dois scripts usam Edge headless; `EDGE_PATH` permite indicar outro caminho para o executável.

O gerador separa os itens por classe, preserva dimensões e transparência e não gira os recortes. As regras de colisão, estrelas e rotação continuam no catálogo do jogo.

## Consulta

- [Atlas, mapa de recortes e prévia geral](atlas.md).
- [Prévia das artes do Arthur](items-arthur-preview.png).
- As mochilas usam desenho de células no jogo; as propostas originais são referências de criação.
- A Lança ocupa quatro espaços e mantém a arte alongada ao girar. O original atual é `spear-source.png`; `spear-v1-source.png` registra a versão anterior.

## Validação

`npm test` verifica recortes, dimensões, classes e ausência de sobreposição. `npm run build` gera o pacote. Com o Vite ativo, `node scripts/smoke-item-art.mjs` e `node scripts/smoke-item-art.mjs --png` conferem a arte em WebP e no fallback PNG.
