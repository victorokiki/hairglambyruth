import { salon } from '@/data/salon';
import { themeScript } from '@/lib/theme';

// The page shown in place of the public site while the super admin has the salon paused. It's complete
// in itself and sent straight from src/proxy.ts. Pointing visitors at a page inside the site instead
// made the built server call itself in a loop on hosts where its own address differs from the visitor's.

const escape = (text: string) => text.replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`);

export function pausedPage() {
  const name = escape(salon.name);
  const owner = escape(salon.owner);
  return `<!doctype html>
<html lang="en-CA">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex">
<title>Online booking is paused | ${name}</title>
<link rel="icon" href="/favicon.ico?v=2">
<script>${themeScript}</script>
<style>
:root{--ink:#16120f;--soft:#4a423c;--page:#fff;--glow:radial-gradient(110% 60% at 80% 0,#f7f0e8 0,#fff 55%);--btn-ink:#fff}
:root[data-theme=dark]{--ink:#f8f6f3;--soft:#d4cfc9;--page:#0e0d0c;--glow:radial-gradient(120% 70% at 75% 0,#2e241c 0,#151311 45%,#0e0d0c 100%);--btn-ink:#141210}
*{box-sizing:border-box}
body{margin:0;min-height:100vh;min-height:100dvh;padding:max(1.5rem,env(safe-area-inset-top)) 1.25rem 1.5rem;display:flex;flex-direction:column;color:var(--ink);background:var(--glow) no-repeat var(--page);font:400 1.0625rem/1.55 Inter,system-ui,-apple-system,'Segoe UI',sans-serif}
.logo{height:1.75rem;aspect-ratio:677/160;background:currentColor;-webkit-mask:url(/logo.png) left/contain no-repeat;mask:url(/logo.png) left/contain no-repeat}
main{width:100%;max-width:36rem;margin:auto}
h1{margin:0;font-size:clamp(2rem,8vw,2.75rem);line-height:1.12;font-weight:600;letter-spacing:-.02em;text-wrap:balance}
p{margin:1rem 0 0;color:var(--soft)}
.actions{display:flex;flex-wrap:wrap;gap:.75rem;margin-top:1.75rem}
a{display:inline-flex;align-items:center;min-height:2.875rem;padding:0 1.35rem;border-radius:99px;border:1px solid var(--ink);color:var(--ink);font-weight:500;text-decoration:none}
a:first-child{background:var(--ink);color:var(--btn-ink)}
a:focus-visible{outline:2px solid var(--ink);outline-offset:3px}
</style>
</head>
<body>
<div class="logo" role="img" aria-label="${name}"></div>
<main>
<h1>Online booking is paused</h1>
<p>${name} isn&rsquo;t taking new bookings online right now.</p>
<p>Already booked? Your appointment hasn&rsquo;t changed.</p>
<div class="actions"><a href="/account/">See my booking</a><a href="/contact/">Contact ${owner}</a></div>
</main>
</body>
</html>`;
}
