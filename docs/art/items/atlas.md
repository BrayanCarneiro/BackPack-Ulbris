# Atlas dos equipamentos

As artes compartilham dois atlas. Cada recorte é identificado pelo ID do item; cópias e rotações reutilizam a mesma textura.

![Prévia das artes gerais](items-general-preview.png)

![Prévia das artes do Arthur](items-arthur-preview.png)

## Arquivos usados pelo jogo

- **Arthur**: [WebP](../../../public/assets/atlases/items-arthur.webp), [PNG](../../../public/assets/atlases/items-arthur.png) e [JSON](../../../public/assets/atlases/items-arthur.json).
- **Geral**: [WebP](../../../public/assets/atlases/items-general.webp), [PNG](../../../public/assets/atlases/items-general.png) e [JSON](../../../public/assets/atlases/items-general.json).

`src/data/itemAtlases.js` inclui o mapa dos recortes no JavaScript. O carregador tenta WebP e usa PNG se necessário; o modo de qualidade Baixa dispensa essas texturas.

`src/utils/itemArt.js` resolve o atlas e o recorte para loja, organização, batalha, catálogo, fichas e mochila vencedora. O jogo mantém o carregamento inicial das artes e reutiliza as texturas nas próximas telas.

## Fontes de geração

Os PNGs individuais ficam em `docs/art/items/prepared/`, fora da pasta pública. São necessários para recriar os atlas, mas não são baixados durante o jogo nem copiados para `dist/`.

Execute `node scripts/prepare-item-art.mjs` para preparar fontes a partir dos originais e `npm run assets:items` para empacotá-las. O empacotamento respeita o grupo de classe, não redimensiona nem gira as artes e limita cada atlas a 2048 pixels por dimensão.

O gerador usa MaxRects e inclui extensão das bordas e margem transparente entre recortes. `tests/ItemAtlas.test.js` confere as dimensões e a ausência de sobreposição. As dimensões de encaixe continuam definidas pelos dados dos itens.
