# Arquivos públicos do DreamerTV e do DreamerTube

Dois usos, cada um no seu lugar:

| Pasta | Para que serve | Quem usa |
| --- | --- | --- |
| [`android/`](android/versao.json) | Atualização do DreamerTV: versão disponível e instalador assinado | TV Box |
| [`tizen/`](tizen/versao.json) | Atualização do DreamerTV: versão disponível e arquivos do app | TVs Samsung |
| [`roku/`](roku/versao.json) | Atualização do DreamerTV: versão disponível e pacote | `Instalar.bat` da Roku, no computador |
| [`dreamertube/`](dreamertube/versao.json) | Atualização do DreamerTube: bloqueio de anúncios | TVs Samsung |
| [`docs/`](docs) | Páginas abertas pelos apps, publicadas pelo GitHub Pages | Ver "Páginas" |

## Atualizações

Cada pasta tem um `versao.json`, que o app consulta, e uma subpasta com a versão atual. As pastas são gravadas pelos publicadores do projeto DreamerTV, que apagam a versão anterior da própria pasta e não mexem nas outras.

Quem ainda usa o Android anterior à 1.6.9 precisa instalar o primeiro pacote manualmente.

## Páginas

O GitHub Pages publica só o conteúdo de `docs` (o nome é exigido por ele) em `https://dreamerjp.github.io/DreamerTV-Atualizacao/`. Cada página fica numa subpasta própria, com um `index.html`. Uma alteração leva cerca de um minuto para entrar no ar.

Os apps instalados têm o endereço de cada página gravado: mudar o nome da pasta, apagar a página ou desligar o Pages interrompe o recurso nas TVs.

### `docs/trailer`

Toca um trailer do YouTube dentro do DreamerTV da Samsung.

- **Por que existe:** o YouTube recusa (erro 153) quem não informa de qual site vem o pedido, e um app instalado na TV não tem site. Aberta por esta página, a reprodução tem uma origem válida.
- **Endereço:** `https://dreamerjp.github.io/DreamerTV-Atualizacao/trailer/?v=<código do vídeo>`
- **Conversa com o app:** a página repassa as mensagens nos dois sentidos, no formato do player do YouTube. O app recebe `onReady`, `infoDelivery` e `onError`, e envia `playVideo` e `pauseVideo`. Código de vídeo inválido devolve `onError` com `2`.
- **Usada por:** `Codigo Fonte DreamerTV Tizen`, tela do trailer.

### Criar outra página

1. Criar `docs/<nome>/index.html`. O endereço será `https://dreamerjp.github.io/DreamerTV-Atualizacao/<nome>/`.
2. Descrever aqui para que serve, o endereço e quem usa.

Tudo neste repositório é público: não colocar senha, chave nem endereço do provedor.
