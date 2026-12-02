// 나만의 동네책: 이름, 채집 목록, 관찰 기록, PNG 저장·공유(같은 주소 그림만 사용), 현장 탐험 안내
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const load = src => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });

export function openBook(ctx) {
  const { town, state, save } = ctx;
  const el = document.getElementById('book'); el.classList.remove('hidden');
  const got = town.places.filter(p => state.collected[p.id]);
  el.innerHTML = `<div class="sheet-in">
    <h2>나만의 동네책 <button class="chip" data-x>닫기</button></h2>
    <label for="bkName" class="small-note">탐험가 이름</label>
    <input id="bkName" class="book-name" maxlength="14" placeholder="이름을 적어 주세요" value="${esc(state.name || '')}">
    <canvas id="bkCanvas" class="book-prev" width="1080" height="1350" aria-label="나만의 동네책 미리보기"></canvas>
    <div class="book-btns"><button class="btn-line" id="bkSave">PNG로 저장</button><button class="btn-line" id="bkShare">공유하기</button></div>
    <div class="sec"><h3>채집한 이야기 ${got.length}/${town.places.length}</h3><ol class="book-list">${town.places.map(p => `<li>${esc(p.name)} ${state.collected[p.id] ? '✓' : '<span class="small-note">(아직)</span>'}</li>`).join('')}</ol>
      ${state.carrot ? '<p class="small-note">🥕 숨은 그림: 하마의 당근을 찾았어요!</p>' : ''}</div>
    <div class="sec"><h3>이제 진짜 동네로! 현장 탐험 안내</h3>
      <p class="small-note"><b>${esc(town.course.name)}</b> · ${esc(town.course.info)}<br>${esc(town.course.start)}</p>
      <ul class="guide">${town.guide.map(g => `<li>${esc(g)}</li>`).join('')}</ul>
      <h3 style="margin-top:12px">동네 예절</h3><ul class="guide">${town.etiquette.map(g => `<li>${esc(g)}</li>`).join('')}</ul>
      <p class="small-note">왓집의 동네탐험은 자기주도형 지역 탐험 방법론이에요. 관찰·질문·기록·공유가 남는 탐험형 지역학습으로, 지도를 들고 직접 걸어 보세요.</p>
      <a class="btn-line" style="display:block;text-align:center;margin-top:10px;text-decoration:none" href="${town.mapPage}" target="_blank" rel="noopener">표선리 동네탐험지도 보기</a>
    </div></div>`;
  const cvs = el.querySelector('#bkCanvas'), name = el.querySelector('#bkName');
  const draw = () => render(cvs, town, state);
  name.addEventListener('input', () => { state.name = name.value.trim(); save(); draw(); });
  el.querySelector('[data-x]').onclick = () => el.classList.add('hidden');
  el.onclick = e => { if (e.target === el) el.classList.add('hidden'); };
  const blob = () => new Promise(r => cvs.toBlob(r, 'image/png'));
  const fname = () => `동네책_표선리_${(state.name || '탐험가').replace(/[^\w가-힣]/g, '')}.png`;
  el.querySelector('#bkSave').onclick = async () => { const b = await blob(); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = fname(); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
  el.querySelector('#bkShare').onclick = async () => {
    const b = await blob(); const f = new File([b], fname(), { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f], title: '나만의 동네책 · 표선리', text: '주왁이·하마와 표선리 한 바퀴!' }); } catch (e) { } }
    else if (navigator.share) { try { await navigator.share({ title: '주왁이·하마와 표선리 한 바퀴', url: location.href.split('#')[0] }); } catch (e) { } }
    else { await navigator.clipboard?.writeText(location.href.split('#')[0]); alert('주소를 복사했어요. 그림은 PNG로 저장해 공유해 주세요.'); }
  };
  draw();
}

async function render(c, town, state) {
  const g = c.getContext('2d'), W = c.width, H = c.height;
  await document.fonts.ready;
  g.fillStyle = '#FBF4E6'; g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(120,90,40,.07)'; for (let y = 0; y < H; y += 12) for (let x = (y / 12) % 2 * 6; x < W; x += 12) g.fillRect(x, y, 2, 2);
  g.fillStyle = '#F5BE00'; g.fillRect(0, 0, W, 300); g.strokeStyle = '#2B2622'; g.lineWidth = 6; g.strokeRect(24, 24, W - 48, H - 48);
  g.fillStyle = '#2B2622'; g.font = '34px "Pretendard Variable", sans-serif'; g.fillText('동네안내소 왓집 · 나만의 동네책', 70, 96);
  g.font = '96px "Black Han Sans", sans-serif'; g.fillStyle = '#E8601A'; g.lineWidth = 10; g.strokeText('표선리 한 바퀴', 66, 214); g.fillText('표선리 한 바퀴', 66, 214);
  g.fillStyle = '#2B2622'; g.font = 'bold 40px "Pretendard Variable", sans-serif';
  g.fillText(`탐험가 ${state.name || '○○○'}`, 70, 280);
  const hug = await load(town.art.hug); if (hug) g.drawImage(hug, W - 360, 40, 300, 300 * hug.height / hug.width);
  const cell = (W - 140) / 3; let i = 0;
  for (const p of town.places) {
    const st = town.story[p.id]; const x = 70 + (i % 3) * cell, y = 350 + Math.floor(i / 3) * 400; i++;
    const on = !!state.collected[p.id];
    g.save(); g.beginPath(); g.arc(x + cell / 2 - 10, y + 150, 140, 0, Math.PI * 2); g.fillStyle = on ? '#fff' : 'rgba(255,255,255,.4)'; g.fill(); g.lineWidth = on ? 6 : 3; g.setLineDash(on ? [] : [14, 10]); g.strokeStyle = on ? '#2B2622' : '#c9b894'; g.stroke(); g.clip();
    if (on) { const src = st.illu ? (town.illus[st.illu].full || town.illus[st.illu].src) : st.photo; const im = await load(src); if (im) { const it = st.illu && town.illus[st.illu]; if (it) { const b = it.box; const bw = b[2] - b[0], bh = b[3] - b[1], s = 250 / Math.max(bw, bh); g.drawImage(im, b[0], b[1], bw, bh, x + cell / 2 - 10 - bw * s / 2, y + 150 - bh * s / 2, bw * s, bh * s); } else { const s = 290 / Math.min(im.width, im.height); g.drawImage(im, x + cell / 2 - 10 - im.width * s / 2, y + 150 - im.height * s / 2, im.width * s, im.height * s); } } }
    g.restore();
    g.fillStyle = on ? '#F5BE00' : '#efe4cc'; g.strokeStyle = '#2B2622'; g.lineWidth = 4; g.setLineDash([]);
    const label = `${p.n}. ${p.name}`; g.font = 'bold 30px "Pretendard Variable", sans-serif'; const tw = Math.min(cell - 10, g.measureText(label).width + 36);
    roundRect(g, x + cell / 2 - 10 - tw / 2, y + 280, tw, 52, 26); g.fill(); g.stroke();
    g.fillStyle = on ? '#2B2622' : '#a8987a'; g.textAlign = 'center'; g.fillText(label, x + cell / 2 - 10, y + 317, cell - 24); g.textAlign = 'left';
    const note = state.notes && state.notes[p.id]; if (on && note) { g.font = '22px "Pretendard Variable", sans-serif'; g.fillStyle = '#5c534b'; g.textAlign = 'center'; g.fillText('“' + note.slice(0, 18) + (note.length > 18 ? '…' : '') + '”', x + cell / 2 - 10, y + 362, cell - 20); g.textAlign = 'left'; }
  }
  g.fillStyle = '#2B2622'; g.font = 'bold 30px "Pretendard Variable", sans-serif';
  const n = town.places.filter(p => state.collected[p.id]).length;
  g.fillText(`채집 ${n}/${town.places.length}${state.carrot ? ' · 🥕 숨은 당근 발견' : ''}`, 70, H - 110);
  g.font = '24px "Pretendard Variable", sans-serif'; g.fillStyle = '#5c534b';
  g.fillText(`${new Date().toLocaleDateString('ko-KR')} · 관찰·질문·기록·공유가 남는 탐험형 지역학습`, 70, H - 66);
}
function roundRect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
