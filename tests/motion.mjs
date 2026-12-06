import assert from 'node:assert/strict';
import {chromium} from 'playwright';
const browser=await chromium.launch({args:process.env.NO_WEBGL?['--disable-webgl']:['--enable-unsafe-swiftshader']});
try {
  const page=await browser.newPage({viewport:{width:1220,height:690}});
  await page.addInitScript(()=>{
    window.framesSeen=[];
    function sample(){
      const cards=[...document.querySelectorAll('.foreground')];
      if(cards.length===2) window.framesSeen.push(cards.map(c=>({
        travel:Number(c.closest('section').dataset.travel),
        word:parseFloat(getComputedStyle(c.querySelector('.we')).getPropertyValue('--reveal')),
        image:new DOMMatrix(getComputedStyle(c.querySelector('.arch')).transform).a,
        active:c.closest('.stage').dataset.ready==='true'
      })));
      requestAnimationFrame(sample);
    }
    requestAnimationFrame(sample);
  });
  await page.goto(process.env.GALLERY_URL||'http://127.0.0.1:3047/');
  for(const i of [0,1]){
    const card=page.locator('.foreground').nth(i);
    await page.waitForFunction(i=>{
      const c=document.querySelectorAll('.foreground')[i];
      return c.closest('.stage').dataset.ready==='true' && c.closest('section').dataset.travel==='0' &&
        +getComputedStyle(c.querySelector('.are')).getPropertyValue('--reveal')===1 &&
        !document.documentElement.classList.contains('scrolling-gallery');
    },i);
    const samples=await page.evaluate(i=>window.framesSeen.map(f=>f[i]).filter(s=>s.active&&s.travel>=0&&s.travel<.74),i);
    assert.ok(samples.some(s=>s.word>0&&s.word<1),'missing reveal');
    assert.ok(samples.every((s,j)=>!j||s.word>=samples[j-1].word),'word moved backwards');
    const button=card.locator('.next');
    await button.hover();
    await page.waitForTimeout(700);
    const box=await button.boundingBox(),poses=[];
    for(const y of [.32,.68]){
      await page.mouse.move(box.x+box.width/2,box.y+box.height*y);
      await page.waitForTimeout(550);
      const hit=await button.evaluate((b,[x,y])=>({
        hovered:b.matches(':hover'),target:document.elementFromPoint(x,y)?.className,
        rect:b.getBoundingClientRect().toJSON(),x,y
      }),[box.x+box.width/2,box.y+box.height*y]);
      assert.ok(hit.hovered,JSON.stringify(hit));
      poses.push(await card.evaluate(c=>c.style.transform));
    }
    assert.notEqual(...poses);
    await button.click();
    await card.getByText('Amber light').waitFor({state:'attached'});
    await page.mouse.move(610,345);
    await page.waitForTimeout(1000);
    if(process.env.CAPTURE) await page.screenshot({path:'review-'+i+'.png'});
    await page.mouse.wheel(0,i?-120:120);
    await page.waitForFunction(i=>document.querySelectorAll('.gallery')[i].dataset.travel<-.45,i);
    const exit=await page.evaluate(i=>window.framesSeen.map(f=>f[i]).filter(s=>s.travel<0),i);
    assert.ok(exit.some(s=>s.word<.9&&s.word>.01));
    assert.ok(exit.some(s=>s.image<.8&&s.image>.1));
    assert.ok(exit.some(s=>s.word<.01&&s.image<.05));
    console.log('Card',i+1,'passed reveal, hover motion, click and reverse exit');
  }
}finally{await browser.close()}
