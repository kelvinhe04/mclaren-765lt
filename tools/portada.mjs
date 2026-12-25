// Genera public/portada.jpg (imagen para compartir y respaldo sin WebGL). Necesita `npm run dev` en el puerto 5199.
import { chromium } from 'playwright-core';
const b = await chromium.launch({ headless: true, executablePath: process.env.CHROME || `${process.env.LOCALAPPDATA}/ms-playwright/chromium-1255/chrome-win64/chrome.exe`, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--hide-scrollbars'] });
const p = await b.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1.5 });
await p.goto('http://localhost:5199/?prueba'); await p.waitForFunction('window.app&&document.body.classList.contains("listo")', null, { timeout: 45000 });
await p.addStyleTag({ content: 'body > :not(#lienzo) { visibility: hidden !important; }' }); await p.waitForTimeout(1500);
await p.screenshot({ path: 'public/portada.jpg', type: 'jpeg', quality: 82 }); await b.close();
