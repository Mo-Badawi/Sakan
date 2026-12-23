// Generates the illustrated studio pictures used by the sample ("demo") listings
// in supabase/demo/demo_studios.sql. They ship with the app in assets/demo/.
// Run: node scripts/make-demo-photos.mjs
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const out = new URL('../assets/demo/', import.meta.url).pathname;
mkdirSync(out, { recursive: true });

// wall, floor, main accent, soft accent, wood
const palettes = [
  ['#E6F2EF', '#C7D9D3', '#0F766E', '#E8604F', '#B98B5E'],
  ['#F3EDE4', '#D8C8B2', '#2F6F8F', '#E8A14F', '#9C6B43'],
  ['#ECEFF5', '#C9D0DC', '#4C5FA8', '#E8604F', '#A9825A'],
  ['#F5ECE8', '#DCC7BD', '#8C4A3C', '#5E9C8C', '#B07D52'],
  ['#E9F0E6', '#C6D4C0', '#3E6B48', '#E3914A', '#A87C55'],
  ['#EEF1F4', '#CBD3DB', '#2C3E50', '#E8604F', '#B88A60'],
];

const box = (css) => `<div style="position:absolute;${css}"></div>`;

function windowEl(x, y, w, h, light) {
  return `<div style="position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px;background:linear-gradient(180deg,#CFE8F6,${light});border:16px solid #fff;box-shadow:0 10px 30px rgba(0,0,0,.08)">
    ${box('left:50%;top:0;bottom:0;width:10px;background:#fff;transform:translateX(-50%)')}
  </div>`;
}

const scenes = {
  // bed + kitchenette
  bedKitchen: ([wall, floor, a1, a2, wood]) => `
    ${windowEl(120, 110, 280, 300, '#F4FBFF')}
    ${box(`left:0;right:0;bottom:0;height:290px;background:${floor}`)}
    ${box(`left:80px;bottom:170px;width:520px;height:130px;background:#fff;border-radius:18px;box-shadow:0 12px 30px rgba(0,0,0,.08)`)}
    ${box(`left:80px;bottom:170px;width:520px;height:70px;background:${a1};border-radius:0 0 18px 18px;opacity:.92`)}
    ${box(`left:110px;bottom:270px;width:150px;height:55px;background:#FAFAFA;border-radius:14px`)}
    ${box(`left:60px;bottom:170px;width:34px;height:230px;background:${wood};border-radius:10px`)}
    ${box(`left:420px;bottom:240px;width:120px;height:40px;background:${a2};border-radius:10px;opacity:.85`)}
    ${box(`right:90px;bottom:170px;width:380px;height:250px;background:${wood};border-radius:8px`)}
    ${box(`right:90px;bottom:400px;width:380px;height:22px;background:#E9E4DC;border-radius:6px`)}
    ${box(`right:130px;bottom:422px;width:70px;height:34px;background:${a1};border-radius:6px 6px 0 0`)}
    ${box(`right:260px;bottom:422px;width:90px;height:16px;background:#999;border-radius:4px`)}
    ${box(`right:100px;top:120px;width:360px;height:150px;background:#fff;border-radius:10px;box-shadow:0 6px 18px rgba(0,0,0,.06)`)}
    ${box(`right:120px;bottom:220px;width:150px;height:150px;background:rgba(255,255,255,.35);border-radius:6px`)}
    ${box(`right:290px;bottom:220px;width:150px;height:150px;background:rgba(255,255,255,.35);border-radius:6px`)}`,
  // desk corner
  desk: ([wall, floor, a1, a2, wood]) => `
    ${windowEl(700, 100, 360, 330, '#F4FBFF')}
    ${box(`left:0;right:0;bottom:0;height:280px;background:${floor}`)}
    ${box(`left:160px;bottom:330px;width:520px;height:24px;background:${wood};border-radius:6px`)}
    ${box(`left:180px;bottom:180px;width:20px;height:150px;background:${wood}`)}
    ${box(`left:640px;bottom:180px;width:20px;height:150px;background:${wood}`)}
    ${box(`left:300px;bottom:354px;width:200px;height:130px;background:#2B2B2B;border-radius:10px;border:8px solid #444`)}
    ${box(`left:390px;bottom:354px;width:20px;height:20px;background:#444`)}
    ${box(`left:540px;bottom:354px;width:60px;height:90px;background:${a2};border-radius:30px 30px 8px 8px`)}
    ${box(`left:230px;bottom:354px;width:50px;height:30px;background:${a1};border-radius:4px`)}
    ${box(`left:330px;bottom:180px;width:150px;height:170px;background:${a1};border-radius:24px 24px 10px 10px;opacity:.9`)}
    ${box(`left:240px;top:120px;width:300px;height:22px;background:${wood};border-radius:4px`)}
    ${box(`left:260px;top:72px;width:36px;height:50px;background:${a2}`)}
    ${box(`left:304px;top:62px;width:30px;height:60px;background:${a1}`)}
    ${box(`left:342px;top:80px;width:40px;height:42px;background:#fff`)}
    ${box(`right:120px;bottom:180px;width:80px;height:200px;background:#3E6B48;border-radius:40px 40px 10px 10px`)}
    ${box(`right:110px;bottom:150px;width:100px;height:60px;background:${wood};border-radius:0 0 20px 20px`)}`,
  // sofa bed + rug
  sofa: ([wall, floor, a1, a2, wood]) => `
    ${windowEl(140, 100, 300, 320, '#F4FBFF')}
    ${windowEl(760, 100, 300, 320, '#F4FBFF')}
    ${box(`left:0;right:0;bottom:0;height:300px;background:${floor}`)}
    ${box(`left:330px;bottom:60px;width:560px;height:110px;background:${a2};opacity:.35;border-radius:50%`)}
    ${box(`left:300px;bottom:200px;width:600px;height:170px;background:${a1};border-radius:30px`)}
    ${box(`left:280px;bottom:200px;width:70px;height:220px;background:${a1};border-radius:30px;filter:brightness(.9)`)}
    ${box(`left:850px;bottom:200px;width:70px;height:220px;background:${a1};border-radius:30px;filter:brightness(.9)`)}
    ${box(`left:370px;bottom:300px;width:130px;height:90px;background:#fff;border-radius:18px;opacity:.9`)}
    ${box(`left:700px;bottom:300px;width:130px;height:90px;background:${a2};border-radius:18px`)}
    ${box(`left:540px;bottom:110px;width:140px;height:60px;background:${wood};border-radius:10px`)}
    ${box(`left:590px;bottom:170px;width:40px;height:40px;background:#fff;border-radius:50%`)}
    ${box(`left:520px;top:80px;width:160px;height:120px;background:#fff;border:10px solid ${wood};box-shadow:0 6px 18px rgba(0,0,0,.08)`)}
    ${box(`left:540px;top:100px;width:120px;height:80px;background:linear-gradient(135deg,${a1},${a2});opacity:.7`)}`,
  // bathroom
  bath: ([wall, floor, a1, a2, wood]) => `
    ${box(`left:0;right:0;top:0;bottom:280px;background:repeating-linear-gradient(90deg,transparent 0 118px,rgba(255,255,255,.7) 118px 122px),repeating-linear-gradient(0deg,transparent 0 118px,rgba(255,255,255,.7) 118px 122px)`)}
    ${box(`left:0;right:0;bottom:0;height:280px;background:${floor}`)}
    ${box(`left:120px;bottom:200px;width:420px;height:160px;background:#fff;border-radius:20px 20px 60px 60px;box-shadow:0 12px 30px rgba(0,0,0,.08)`)}
    ${box(`left:150px;bottom:330px;width:360px;height:20px;background:#DCEFF7;border-radius:10px`)}
    ${box(`left:470px;bottom:360px;width:16px;height:120px;background:#B0B8C0;border-radius:8px`)}
    ${box(`left:430px;bottom:470px;width:80px;height:16px;background:#B0B8C0;border-radius:8px`)}
    ${box(`right:220px;bottom:300px;width:260px;height:110px;background:#fff;border-radius:16px;box-shadow:0 8px 20px rgba(0,0,0,.06)`)}
    ${box(`right:240px;bottom:180px;width:220px;height:130px;background:${wood};border-radius:6px`)}
    ${box(`right:250px;top:120px;width:200px;height:250px;background:#EAF6FA;border:10px solid #fff;border-radius:100px 100px 10px 10px;box-shadow:0 8px 20px rgba(0,0,0,.06)`)}
    ${box(`right:120px;bottom:340px;width:80px;height:24px;background:${a1};border-radius:6px`)}
    ${box(`right:140px;bottom:200px;width:40px;height:140px;background:${a2};border-radius:8px;opacity:.85`)}`,
  // entrance + wardrobe
  wardrobe: ([wall, floor, a1, a2, wood]) => `
    ${box(`left:0;right:0;bottom:0;height:260px;background:${floor}`)}
    ${box(`left:120px;bottom:180px;width:360px;height:520px;background:${wood};border-radius:8px`)}
    ${box(`left:298px;bottom:180px;width:4px;height:520px;background:rgba(0,0,0,.2)`)}
    ${box(`left:270px;bottom:430px;width:10px;height:50px;background:#eee;border-radius:4px`)}
    ${box(`left:320px;bottom:430px;width:10px;height:50px;background:#eee;border-radius:4px`)}
    ${box(`left:600px;bottom:180px;width:240px;height:480px;background:#fff;border-radius:6px;box-shadow:0 8px 20px rgba(0,0,0,.06)`)}
    ${box(`left:800px;bottom:400px;width:16px;height:16px;background:${a2};border-radius:50%`)}
    ${box(`left:900px;top:160px;width:220px;height:300px;background:#E6F0F5;border:12px solid ${a1};border-radius:110px 110px 12px 12px`)}
    ${box(`left:910px;bottom:180px;width:200px;height:40px;background:${a2};opacity:.6;border-radius:8px`)}
    ${box(`left:640px;bottom:60px;width:300px;height:70px;background:${a1};opacity:.25;border-radius:12px`)}`,
  // balcony view
  balcony: ([wall, floor, a1, a2, wood]) => `
    ${box(`left:200px;top:80px;width:800px;height:520px;background:linear-gradient(180deg,#BFE3F5,#F6E7D6);border:18px solid #fff;box-shadow:0 10px 30px rgba(0,0,0,.08)`)}
    ${box(`left:230px;top:380px;width:740px;height:200px;background:linear-gradient(0deg,#C9B79C,#E3D5BF)`)}
    ${box(`left:260px;top:330px;width:120px;height:120px;background:#E8DCC8`)}
    ${box(`left:400px;top:300px;width:90px;height:150px;background:#DCCFBA`)}
    ${box(`left:520px;top:350px;width:160px;height:100px;background:#EADFCC`)}
    ${box(`left:720px;top:310px;width:110px;height:140px;background:#D9CBB4`)}
    ${box(`left:850px;top:120px;width:80px;height:80px;background:#FFF3C4;border-radius:50%`)}
    ${box(`left:0;right:0;bottom:0;height:240px;background:${floor}`)}
    ${box(`left:200px;bottom:240px;width:836px;height:14px;background:${a1}`)}
    ${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => box(`left:${215 + i * 80}px;bottom:240px;width:8px;height:140px;background:${a1}`)).join('')}
    ${box(`left:200px;bottom:376px;width:836px;height:12px;background:${a1}`)}
    ${box(`left:380px;bottom:120px;width:120px;height:120px;background:${wood};border-radius:50%`)}
    ${box(`left:560px;bottom:110px;width:90px;height:150px;background:${a2};border-radius:20px 20px 8px 8px`)}
    ${box(`left:760px;bottom:110px;width:90px;height:150px;background:${a2};border-radius:20px 20px 8px 8px`)}`,
};

const order = ['bedKitchen', 'desk', 'sofa', 'bath', 'wardrobe', 'balcony'];

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
for (let i = 0; i < order.length; i++) {
  const p = palettes[i];
  await page.setContent(`<html><body style="margin:0"><div style="position:relative;width:1200px;height:900px;background:${p[0]};overflow:hidden">${scenes[order[i]](p)}</div></body></html>`);
  await page.screenshot({ path: `${out}studio-${i + 1}.jpg`, type: 'jpeg', quality: 78 });
  // A second colourway of each scene, so neighbouring listings look different.
  const q = palettes[(i + 3) % palettes.length];
  await page.setContent(`<html><body style="margin:0"><div style="position:relative;width:1200px;height:900px;background:${q[0]};overflow:hidden">${scenes[order[i]](q)}</div></body></html>`);
  await page.screenshot({ path: `${out}studio-${i + 7}.jpg`, type: 'jpeg', quality: 78 });
}
await browser.close();
console.log(`Wrote ${order.length * 2} pictures to assets/demo/`);
