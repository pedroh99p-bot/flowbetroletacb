# Flowbet Roleta Presell

Presell mobile-first e estatica para uma experiencia gamificada de roleta promocional da Flowbet, pronta para deploy na Vercel.

## Estrutura

```text
/index.html
/assets/css/styles.css
/assets/js/main.js
/assets/audio/click.mp3
/assets/audio/spin.mp3
/assets/audio/win.mp3
```

Os arquivos de audio podem ser adicionados depois nos caminhos acima. O JavaScript ja esta preparado para tentar tocar os sons sem quebrar a pagina caso os arquivos ainda nao existam.

## Link do Telegram

Troque o link do CTA final em `index.html`, no elemento:

```html
<a class="primary-button" id="telegramCta" href="https://t.me/seu-link-aqui">
```

## Pixels e tags

Os placeholders para GTM, Meta Pixel e TikTok Pixel estao no `<head>` do `index.html`.

O placeholder do `noscript` do GTM esta logo apos a abertura do `<body>`.

## Teste local

Por ser um projeto estatico, basta abrir `index.html` no navegador.

Opcionalmente, use um servidor local:

```bash
npx serve .
```

## Deploy na Vercel

1. Importe o repositorio na Vercel.
2. Mantenha o preset como projeto estatico.
3. Nao configure comando de build.
4. Use a raiz do repositorio como output.

## Proxima etapa

A base ja contem o layout, assets remotos obrigatorios, placeholders de tracking, fluxo scriptado de duas rodadas e preparo para os efeitos sonoros. A implementacao final pode ajustar animacao, probabilidades visuais, textos e eventos de tracking.
