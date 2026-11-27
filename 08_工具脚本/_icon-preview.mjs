/* 图标预览：把图标按「94px 答案方块尺寸 + 52px 题干尺寸」排成网格截图，
   用来肉眼验收高饱和色块风格与辨识度。只读不改 index.html。
   用法：node _icon-preview.mjs
   路径基于脚本自身位置解析，不依赖运行目录 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { ICONS } from '../05_资产管理/美术/图标/_icons.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url));            // 本脚本所在目录：wittybird/08_工具脚本
const ROOT = path.resolve(HERE, '..');                                // wittybird 根目录
const SHOTS = path.join(ROOT, '06_测试/测试报告/截图');                // 截图统一存到测试报告目录

const CN = {
  apple: '苹果', banana: '香蕉', watermelon: '西瓜',
  sun: '太阳', moon: '月亮', star: '星星', cloud: '白云', tree: '大树', flower: '花', carrot: '萝卜',
  cat: '小猫', dog: '小狗', bird: '小鸟', fish: '小鱼', rabbit: '兔子', panda: '熊猫',
  duck: '鸭子', frog: '青蛙', butterfly: '蝴蝶', bee: '蜜蜂',
  car: '汽车', boat: '小船', plane: '飞机', train: '火车',
  house: '房子', book: '书', pencil: '铅笔', umbrella: '伞', ball: '皮球', balloon: '气球'
};

const tiles = Object.entries(ICONS).map(([k, svg]) => `
  <div class="tile">
    <div class="block">${svg}</div>
    <div class="row">${Array.from({ length: 4 }, () => `<span class="stem">${svg}</span>`).join('')}</div>
    <div class="name">${CN[k] || k}<i>${k}</i></div>
  </div>`).join('');

const html = `<!doctype html><meta charset="utf-8">
<style>
  body{margin:0;background:#eef4fb;font-family:"Microsoft YaHei",sans-serif}
  h1{font-size:20px;color:#042c53;margin:14px 0 4px 16px}
  .grid{display:flex;flex-wrap:wrap;gap:14px;padding:12px 16px 24px}
  .tile{background:#fff;border:3px solid #378add;border-radius:14px;box-shadow:0 6px 0 #185fa5;
        padding:10px;width:210px;display:flex;flex-direction:column;align-items:center;gap:8px}
  .block{width:176px;height:110px;border-radius:14px;background:#fff;display:flex;align-items:center;justify-content:center}
  .block svg{width:94px;height:94px}
  .row{display:flex;gap:4px;align-items:center;height:52px}
  .stem{width:52px;height:52px;display:inline-block}
  .stem svg{display:block;width:100%;height:100%}
  .name{font-size:15px;color:#042c53;font-weight:700}
  .name i{font-style:normal;color:#7d95ad;font-weight:400;font-size:12px;margin-left:6px}
</style>
<h1>看图题图标 ${Object.keys(ICONS).length} 个 · 上=答案方块(94px) 下=题干尺寸(52px)</h1>
<div class="grid">${tiles}</div>`;

const srv = http.createServer((q, r) => { r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); r.end(html); });
await new Promise(r => srv.listen(8191, r));
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--no-sandbox'] });
const p = await b.newPage();
await p.setViewport({ width: 1180, height: 900, deviceScaleFactor: 1 });
await p.goto('http://localhost:8191', { waitUntil: 'load' });
await new Promise(r => setTimeout(r, 300));
fs.mkdirSync(SHOTS, { recursive: true });
await p.screenshot({ path: path.join(SHOTS, 'icons.png'), fullPage: true });
console.log('图标数', Object.keys(ICONS).length, '→', path.join(SHOTS, 'icons.png'));
await b.close(); srv.close();
