import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const browser = await chromium.launch({args:process.env.NO_WEBGL ? ['--disable-webgl'] : ['--enable-unsafe-swiftshader']});
async function check(width,height,reducedMotion='no-preference') {
  const page = await browser.newPage({viewport:{width,height},reducedMotion});
  const errors = [];
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(8000);
  await page.goto(process.env.GALLERY_URL || 'http://127.0.0.1:3047/',{timeout:45000});
  const card = page.locator('.foreground').first();
  const arch = card.locator('.arch');
  const settle = () => page.waitForFunction(()=>{
    const el = document.querySelector('.gallery[data-travel="0"] .stage[data-ready] .foreground');
    return el && getComputedStyle(el.querySelector('.next')).opacity === '1' &&
      new DOMMatrix(getComputedStyle(el.querySelector('.arch')).transform).a > .999;
  });
  await settle();
  if (!process.env.NO_WEBGL) await card.locator('..').locator('canvas').waitFor();
  else assert.equal(await page.locator('canvas').count(),0);
  for(let i=0;i<24;i++) await page.mouse.move(i%2?width-10:10,30+i*4);
  await page.mouse.move(width*.8,height*.45);
  await page.waitForTimeout(450);
  const depth = await arch.evaluate(el=>getComputedStyle(el).translate);
  if(reducedMotion==='reduce') assert.equal(depth,'none');
  else assert.match(depth,/px .*px .*px/);
  await card.getByText('Stories').click();
  await page.getByRole('button',{name:'Close'}).click();
  for(let i=0;i<4;i++){
    await card.locator('.next').click();
    const state=await arch.evaluate(el=>({
      scale:new DOMMatrix(getComputedStyle(el).transform).a,
      travel:el.closest('section').dataset.travel,scroll:scrollY,
      crop:el.querySelector('img').style.transform
    }));
    assert.ok(state.scale>.99,JSON.stringify(state));
  }
  if(reducedMotion!=='reduce'){
    await page.mouse.wheel(0,100);
    await page.waitForTimeout(640);
    await page.mouse.wheel(0,-100);
    await page.waitForFunction(()=>scrollY===0 && !document.documentElement.classList.contains('scrolling-gallery'));
    assert.equal(await page.evaluate(()=>scrollY),0);
    await settle();
  }
  await page.mouse.wheel(0,100);
  if(reducedMotion!=='reduce'){
    await page.waitForTimeout(520);
    await page.setViewportSize({width,height:height+24});
  }
  await page.waitForFunction(()=>Math.abs(scrollY-innerHeight)<2);
  await settle();
  const second=page.locator('.foreground').last();
  if (!process.env.NO_WEBGL) await page.locator('.noir .webgl-active').waitFor();
  if (reducedMotion!=='reduce') {
    await page.mouse.move(width*.82,height*.48);
    await page.waitForFunction(()=>Number(document.querySelector('.noir .foreground').style.getPropertyValue('--lift'))>.25);
    assert.match(await second.evaluate(el=>el.style.transform),/rotateY/);
  }
  await page.waitForTimeout(450);
  await page.mouse.wheel(0,-100);
  await page.waitForFunction(()=>scrollY<2);
  await settle();
  if(reducedMotion!=='reduce'){
    await page.mouse.move(width*.18,height*.46);
    await page.waitForFunction(()=>Number(document.querySelector('.foreground').style.getPropertyValue('--drift'))<-.25);
  }
  await page.reload({timeout:30000});
  await settle();
  assert.deepEqual(errors,[]);
  console.log('Passed',width,height,reducedMotion);
  await page.close();
}
try {
  await check(1220,690);
  await check(516,628);
  await check(390,844,'reduce');
} finally {
  await browser.close();
}
