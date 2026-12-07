import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

test('score ribbon keeps the underlying continuous paper texture', () => {
  const game=readFileSync(new URL('../assets/game.js',import.meta.url),'utf8');
  const hud=game.split('function hud(){')[1]?.split('function drawCube(')[0];
  assert.ok(hud,'HUD must be present');
  assert.match(hud,/roundRectStroke\(13,9,909,119,28,'#ffffff','#145cae',3\.2\)/);
  assert.doesNotMatch(hud,/fillRect\(0,0,SW,140\)/);
  assert.match(game,/function draw\(\)\{if\(!g\)return;\s*drawBg\(\)/);
  assert.match(game,/const cap=document\.createElement\('canvas'\)/);
  assert.match(game,/cap\.height=174/);
  assert.match(game,/p\.drawImage\(bg,0,620,SW,174,0,0,SW,174\)/);
  assert.match(game,/p\.globalCompositeOperation='destination-in'/);
  assert.match(game,/p\.createLinearGradient\(0,128,0,174\)/);
  assert.match(game,/if\(cleanPaperTop\)ctx\.drawImage\(cleanPaperTop,0,0\)/);
});
