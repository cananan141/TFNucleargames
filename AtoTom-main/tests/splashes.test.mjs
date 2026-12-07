import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const css=readFileSync(new URL('../assets/styles.css',import.meta.url),'utf8');
const game=readFileSync(new URL('../assets/game.js',import.meta.url),'utf8');
test('first two AtoTom splashes use official series images, text and animated words',()=>{
  for(const [n,asset,count] of [[1,'mephi-pencil.png',4],[2,'inphe-pencil.png',7]]){
    const section=html.match(new RegExp('<section[^>]+id="splash'+n+'"[\\s\\S]*?<\\/section>'))?.[0];
    assert.ok(section,'missing splash '+n);
    assert.ok(section.includes('assets/'+asset));
    assert.equal((section.match(/class="at-splash-word"/g)||[]).length,count);
  }
  assert.match(css,/@keyframes atRevealWord/);
  assert.match(css,/#splash1 \.at-splash-phrase,#splash2 \.at-splash-phrase/);
  assert.match(game,/id==='splash1'\?3900:id==='splash2'\?4400:4100/);
});
test('Telegram SDK is conditional, not a mandatory browser dependency',()=>{
  assert.ok(html.includes('assets/telegram-loader.js'));
  assert.ok(!html.includes('<script defer src="assets/vendor/telegram-web-app.js"'));
});
