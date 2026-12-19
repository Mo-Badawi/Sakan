// Generates simple illustrated "room" images used ONLY as local demo data.
// Real listings use photos uploaded by owners. Run: node scripts/make-seed-photos.mjs
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const out = new URL('../supabase/seed-photos/', import.meta.url).pathname;
mkdirSync(out, { recursive: true });

const palettes = [
  ['#E8DFC8', '#C9B79C', '#3D5A3E', '#F5F0E8'],
  ['#DCE6E0', '#A9BFB2', '#4E7350', '#FAFAF7'],
  ['#EFE3D3', '#D6BFA1', '#C4863A', '#FFF8EE'],
  ['#E4E1EA', '#B9B2C8', '#5B6E8C', '#F7F6FA'],
  ['#F1E6DA', '#D9C2A8', '#8B5E3C', '#FBF6F0'],
  ['#E2EBE4', '#B6CBBB', '#2F4F3A', '#F5FAF6'],
];

const scene = ([wall, floor, accent, light], kind) => `
<html><body style="margin:0">
<div style="position:relative;width:1200px;height:900px;background:${wall};overflow:hidden;font-family:sans-serif">
  <div style="position:absolute;left:0;right:0;bottom:0;height:300px;background:${floor}"></div>
  <div style="position:absolute;left:760px;top:120px;width:300px;height:330px;background:${light};border:18px solid #fff;box-shadow:0 10px 30px rgba(0,0,0,.08)">
    <div style="position:absolute;left:50%;top:0;bottom:0;width:12px;background:#fff;transform:translateX(-50%)"></div>
    <div style="position:absolute;left:0;right:0;top:50%;height:12px;background:#fff"></div>
  </div>
  ${kind === 'bed' ? `
    <div style="position:absolute;left:120px;bottom:180px;width:560px;height:150px;background:#fff;border-radius:18px;box-shadow:0 16px 30px rgba(0,0,0,.12)"></div>
    <div style="position:absolute;left:120px;bottom:300px;width:560px;height:60px;background:${accent};border-radius:14px 14px 0 0;opacity:.9"></div>
    <div style="position:absolute;left:150px;bottom:310px;width:150px;height:70px;background:${light};border-radius:16px"></div>
    <div style="position:absolute;left:100px;bottom:150px;width:40px;height:260px;background:${accent};border-radius:10px"></div>
    <div style="position:absolute;left:330px;bottom:200px;width:350px;height:120px;background:${accent};opacity:.35;border-radius:12px"></div>`
  : kind === 'desk' ? `
    <div style="position:absolute;left:140px;bottom:250px;width:520px;height:26px;background:${accent};border-radius:8px"></div>
    <div style="position:absolute;left:170px;bottom:120px;width:20px;height:140px;background:${accent}"></div>
    <div style="position:absolute;left:610px;bottom:120px;width:20px;height:140px;background:${accent}"></div>
    <div style="position:absolute;left:300px;bottom:276px;width:200px;height:130px;background:#2b2b2b;border-radius:10px;border:10px solid #444"></div>
    <div style="position:absolute;left:560px;bottom:276px;width:40px;height:110px;background:${light};border-radius:6px"></div>
    <div style="position:absolute;left:250px;bottom:120px;width:150px;height:150px;background:${light};border-radius:20px 20px 6px 6px;opacity:.95"></div>`
  : `
    <div style="position:absolute;left:120px;bottom:190px;width:600px;height:200px;background:${accent};border-radius:30px;opacity:.85"></div>
    <div style="position:absolute;left:150px;bottom:330px;width:540px;height:110px;background:${accent};border-radius:30px 30px 0 0"></div>
    <div style="position:absolute;left:200px;bottom:360px;width:120px;height:90px;background:${light};border-radius:18px"></div>
    <div style="position:absolute;left:520px;bottom:360px;width:120px;height:90px;background:${light};border-radius:18px"></div>
    <div style="position:absolute;left:340px;bottom:90px;width:200px;height:24px;background:#fff;border-radius:12px"></div>`}
  <div style="position:absolute;left:880px;bottom:160px;width:120px;height:180px;background:${accent};opacity:.25;border-radius:60px 60px 10px 10px"></div>
</div></body></html>`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 900 } });
let n = 0;
for (const [i, pal] of palettes.entries()) {
  for (const kind of ['bed', 'desk', 'sofa']) {
    await page.setContent(scene(pal, kind));
    await page.screenshot({ path: `${out}room-${i + 1}-${kind}.jpg`, type: 'jpeg', quality: 72 });
    n++;
  }
}
await browser.close();
console.log(`generated ${n} demo photos in ${out}`);
