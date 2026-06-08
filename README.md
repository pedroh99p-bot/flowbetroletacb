# Flowbet Roleta Presell

Presell mobile-first e estática para uma experiência gamificada de roleta promocional da Flowbet, pronta para deploy na Vercel.

## Estrutura

```text
/index.html
/assets/css/styles.css
/assets/js/main.js
/assets/audio/click.mp3
/assets/audio/spin.mp3
/assets/audio/win.mp3
```

Os arquivos de áudio podem ser adicionados depois nos caminhos acima. O JavaScript já está preparado para tentar tocar os sons sem quebrar a página caso os arquivos ainda não existam.

## Link do Telegram

Troque o link do CTA final em `index.html`, no elemento:

```html
<a class="cta-button" id="telegramCta" href="https://t.me/seu-link-aqui">
```

## Pixels e tags

Os placeholders para GTM, Meta Pixel e TikTok Pixel estão no `<head>` do `index.html`.

O placeholder do `noscript` do GTM está logo após a abertura do `<body>`.

## Teste local

Por ser um projeto estático, basta abrir `index.html` no navegador.

Opcionalmente, use um servidor local:

```bash
npx serve .
```

## Deploy na Vercel

1. Importe o repositório na Vercel.
2. Mantenha o preset como projeto estático.
3. Não configure comando de build.
4. Use a raiz do repositório como output.

## Implementação

A página contém roleta com 8 fatias, duas rodadas scriptadas, parada em quase prêmio na primeira tentativa, liberação de 50 giros grátis na segunda, modal final com CTA para Telegram, timer e efeito leve de confetes sem bibliotecas externas.
