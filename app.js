/* 오사카 일정표 — 화면 렌더링·상호작용 로직
   데이터는 data.js (window.BODY_SEED · 지출 기준값), 스타일은 style.css 에 있다. */
(function(){
  var LS = null;
  try{ localStorage.setItem('__pickle_t','1'); localStorage.removeItem('__pickle_t'); LS = localStorage; }catch(e){ LS = null; }
  function get(k){ try{ return LS ? LS.getItem(k) : null; }catch(e){ return null; } }
  function set(k,v){ try{ if(!LS) return; if(v) LS.setItem(k,v); else LS.removeItem(k); }catch(e){} }

  function apply(el,on,save){
    el.classList.toggle('done',on);
    var b = el.matches('button') ? el : el.querySelector('.chk');
    if(b) b.setAttribute('aria-pressed', on ? 'true' : 'false');
    if(save) set(el.getAttribute('data-key'), on ? '1' : '');
  }

  var keyed = document.querySelectorAll('[data-key]');
  for(var i=0;i<keyed.length;i++){
    apply(keyed[i], get(keyed[i].getAttribute('data-key')) === '1', false);
  }

  document.addEventListener('click', function(e){
    var t = e.target.closest ? e.target.closest('.chk, button.pi') : null;
    if(!t) return;
    var el = t.closest('[data-key]');
    if(!el) return;
    e.preventDefault();
    apply(el, !el.classList.contains('done'), true);
    updateProgress();
  });

  function updateProgress(){
    var groups = document.querySelectorAll('[data-group]');
    for(var g=0; g<groups.length; g++){
      var sec = groups[g];
      var items = sec.querySelectorAll('[data-key]');
      var done = sec.querySelectorAll('[data-key].done').length;
      var c = sec.querySelector('.pcount'), bar = sec.querySelector('.bar > i');
      if(c) c.textContent = done + ' / ' + items.length;
      if(bar) bar.style.width = (items.length ? (done / items.length * 100) : 0) + '%';
  var wrapEl = sec.querySelector('.prog');
  if(wrapEl) wrapEl.setAttribute('aria-label', done + '개 완료, 전체 ' + items.length + '개');
      var tab = document.querySelector('.tab[data-tab="' + sec.getAttribute('data-tab-link') + '"]');
      if(tab && items.length) tab.classList.toggle('done-tab', done === items.length && done > 0);
    }
    calRefresh();
  }

  var tabs = [].slice.call(document.querySelectorAll('.tab'));
  var panels = [].slice.call(document.querySelectorAll('.panel'));
  var nav = document.getElementById('tabs');

  function show(id, scroll){
    panels.forEach(function(p){ p.hidden = (p.id !== 'p-' + id); });
    tabs.forEach(function(t){
      var on = t.getAttribute('data-tab') === id;
      t.classList.toggle('on', on);
      t.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    try{ sessionStorage.setItem('osaka_tab', id); }catch(e){}
    var cur = document.querySelector('.tab[data-tab="' + id + '"]');
    if(cur && cur.scrollIntoView){ try{ cur.scrollIntoView({block:'nearest', inline:'center', behavior:'smooth'}); }catch(e){} }
    if(scroll) window.scrollTo(0,0);
  }

  tabs.forEach(function(t){
    t.addEventListener('click', function(){ show(t.getAttribute('data-tab'), true); });
  });

  function tripDay(){
    var now = new Date();
    var start = new Date(2026,11,8,0,0,0), end = new Date(2026,11,11,23,59,59);
    var today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    if(now >= start && now <= end) return Math.floor((today - start) / 86400000) + 1;
    return 0;
  }

  function paintDday(){
    var el = document.getElementById('dday'); if(!el) return;
    var now = new Date();
    var start = new Date(2026,11,8,0,0,0), end = new Date(2026,11,11,23,59,59);
    var today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    if(now >= start && now <= end){
      var n = Math.floor((today - start) / 86400000) + 1;
      el.textContent = '여행 중 · ' + n + '일차';
      el.className = 'dday live';
    } else if(now < start){
      var d = Math.ceil((start - today) / 86400000);
      el.textContent = 'D-' + d;
      el.className = 'dday';
    } else {
      el.textContent = '여행 완료';
      el.className = 'dday done';
    }
    var chk = document.getElementById('chkDday');
    if(chk) chk.textContent = el.textContent;
  }

  var saved = null;
  try{ saved = sessionStorage.getItem('osaka_tab'); }catch(e){}
  if(saved && !document.getElementById('p-' + saved)) saved = null;

  function onScroll(){
    if(!nav) return;
    nav.classList.toggle('stuck', nav.getBoundingClientRect().top <= 0);
  }

  /* -------------------- 노션 연동 -------------------- */
  /* 유형 배지 — 카드에는 이모지 없이 글자만 (노션 제목 이모지는 앱과 별개로 유지) */
  var BADGE = {'교통':['i-trans','b-trans','전철'],'식사':['i-meal','b-meal','식사'],'간식':['i-snack','b-snack','간식'],
               '명소':['i-sight','b-sight','명소'],'쇼핑':['i-shop','b-shop','쇼핑'],'숙소':['i-stay','b-stay','숙소']};

  function esc(s){
    return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){
      return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];
    });
  }
  function num(n){ return Math.round(n || 0).toLocaleString('en-US'); }
  function won(n){ return num(n) + '원'; }

  function stripEmo(s){
    s = String(s || '').replace(/\[선택[^\]]*\]/g, '').trim();
    var i = 0;
    while(i < s.length){
      var c = s.codePointAt(i);
      var isE = (c >= 0x1F000 && c <= 0x1FAFF) || (c >= 0x2190 && c <= 0x27BF) || (c >= 0x2B00 && c <= 0x2BFF) ||
                c === 0xFE0F || c === 0x200D || c === 0x20E3 || c === 0x3030 || c === 0x303D ||
                c === 0x20 || c === 0x09;
      if(!isE) break;
      i += (c > 0xFFFF ? 2 : 1);
    }
    return s.slice(i).trim();
  }

  function cleanTitle(it){
    var t = stripEmo(it.title);
    t = t.replace(/실크클리닉/g, '슬림클리닉');
    if(t.indexOf('돈키호테') >= 0){
      if((it.arr || '').indexOf('道頓堀') >= 0) t = '돈키호테 도톤보리점';
      else if((it.arr || '').indexOf('千日前') >= 0) t = '돈키호테 난바센니치마에점';
    }
    return t.replace(/\s+/g, ' ').trim();
  }

  function bodyKey(it){ return String(it.id || '').replace(/-/g, ''); }

  /* 🔄 동기화(api/sync)·api/load 가 알려 준 '본문 있는 행' — 노션에서 새로 본문을 적은 일정도
     📎 상세 버튼이 생기도록 시드(window.BODY_SEED)와 함께 본다. */
  var LIVE_BODY_IDS = {};

  function hasBodyKey(key){
    var seed = window.BODY_SEED && window.BODY_SEED[key];
    if(seed && seed.blocks && seed.blocks.length) return true;
    return !!LIVE_BODY_IDS[key];
  }

  function mergeBodies(bodies){
    if(!bodies) return 0;
    window.BODY_SEED = window.BODY_SEED || {};
    var n = 0;
    for(var k in bodies){
      if(!Object.prototype.hasOwnProperty.call(bodies, k)) continue;
      var b = bodies[k];
      if(b && b.blocks && b.blocks.length){ window.BODY_SEED[k] = {blocks:b.blocks}; n++; }
    }
    return n;
  }

  function mergeBodyIds(ids){
    if(!ids || !ids.length) return 0;
    var n = 0;
    for(var i = 0; i < ids.length; i++){
      var k = String(ids[i] || '').replace(/-/g, '');
      if(k && !LIVE_BODY_IDS[k]){ LIVE_BODY_IDS[k] = 1; n++; }
    }
    return n;
  }

  function hasBody(it){
    return hasBodyKey(bodyKey(it));
  }

  function itemHtml(it){
    var raw = String(it.title || '');
    var title = cleanTitle(it);
    var bg = BADGE[it.type] || ['i-sight','b-sight', it.type || ''];
    var cls = bg[0], bcls = bg[1], label = bg[2];
    if(it.type === '교통' && (raw.indexOf('이스타') >= 0 || raw.indexOf('대한항공') >= 0)) label = '항공';
    if(raw.indexOf('ATM') >= 0) label = 'ATM';
    if(raw.indexOf('클리닉') >= 0){ cls = 'i-clinic'; bcls = 'b-clinic'; label = '클리닉'; }
    var tags = '';
    if(raw.indexOf('[선택') >= 0) tags += '<span class="tag">선택</span>';
    if(it.resv) tags += '<span class="tag">예약</span>';   /* 노션 `예약` 프로퍼티가 켜진 행만 */
    var link = '';
    if(it.arr){
      link = '<a class="maplink" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=' +
             esc(encodeURIComponent(it.arr)) + '">🗺️ 지도</a>';
    }
    var foot = link + (hasBody(it) ? '<button class="det" type="button">📎 상세</button>' : '');
    var hhmm = String(it.time || '').slice(11, 16);
    return '<div class="item ' + cls + '" data-key="osaka_done_' + esc(it.id) + '">' +
      '<div class="t">' + esc(hhmm) + '</div>' +
      '<div class="card"><div class="ctop"><span class="badge ' + bcls + '">' + esc(label) + '</span>' + tags +
      '<button class="chk" aria-pressed="false" aria-label="' + esc(title) + ' 완료 체크">✓</button></div>' +
      '<div class="title">' + esc(title) + '</div>' +
      (it.memo ? '<div class="memo">' + esc(it.memo).replace(/\n/g, '<br>') + '</div>' : '') +
      (foot ? '<div class="cfoot">' + foot + '</div>' : '') + '</div></div>';
  }

  var staticMapBox = null, mapByKey = {}, mapByHref = {};
  function normMapUrl(u){
    try{ return decodeURIComponent(String(u || '')).replace(/\+/g, ' '); }
    catch(e){ return String(u || '').replace(/\+/g, ' '); }
  }
  function harvestStaticMaps(){
    if(!staticMapBox){
      staticMapBox = document.createElement('div');
      staticMapBox.id = 'staticMaps';
      staticMapBox.hidden = true;
      document.body.appendChild(staticMapBox);
    }
    var items = document.querySelectorAll('.panel .tl .item[data-key]');
    for(var i = 0; i < items.length; i++){
      var a = items[i].querySelector('a.maplink[href]');
      if(!a) continue;
      if(!a.hasAttribute('data-orig-map')) a.setAttribute('data-orig-map', '1');
      if(a.getAttribute('data-orig-map') !== '1') continue;
      var k = String(items[i].getAttribute('data-key') || '').replace(/^osaka_done_/, '').replace(/-/g, '');
      var h = normMapUrl(a.getAttribute('href'));
      if(k && !mapByKey[k]) mapByKey[k] = a;
      if(h && !mapByHref[h]) mapByHref[h] = a;
      staticMapBox.appendChild(a);
    }
  }

  function restoreStaticMaps(tl){
    var items = tl.querySelectorAll('.item[data-key]');
    for(var i = 0; i < items.length; i++){
      var newA = items[i].querySelector('a.maplink[href]');
      if(!newA) continue;
      var k = String(items[i].getAttribute('data-key') || '').replace(/^osaka_done_/, '').replace(/-/g, '');
      var h = normMapUrl(newA.getAttribute('href'));
      var orig = (k && mapByKey[k] && normMapUrl(mapByKey[k].getAttribute('href')) === h) ? mapByKey[k] : mapByHref[h];
      if(orig && orig !== newA){
        newA.parentNode.replaceChild(orig, newA);
      }
    }
  }

  function renderDays(data){
    if(!data || !data.days || !data.days.length) return false;
    harvestStaticMaps();
    var total = 0;
    for(var i = 0; i < data.days.length; i++){
      var d = data.days[i], m = /^([1-4])일차$/.exec(d.day || '');
      if(!m) continue;
      var panel = document.querySelector('.panel[data-day="' + m[1] + '"]');
      if(!panel) continue;
      var tl = panel.querySelector('.tl');
      if(!tl) continue;
      var html = (d.items || []).map(itemHtml).join('');
      tl.innerHTML = html;
      restoreStaticMaps(tl);
      total += (d.items || []).length;
    }
    return total > 0;
  }

  /* ---------- 지출: 노션 기준값 + 사용자가 직접 추가한 항목 ---------- */
  var EXP_BASE = null;            /* 노션·정적 페이지의 기준값 {paid, localYen} */
  var EX_KEY = 'osaka_custom_expenses';

  function parseNum(s){
    var t = String(s == null ? '' : s).replace(/[^0-9.]/g, '');
    var n = parseFloat(t);
    return isFinite(n) ? n : 0;
  }

  /* 정적 호스팅(백엔드 없음)일 때는 화면에 박혀 있는 지출표에서 기준값을 읽는다 */
  function baseFromDom(){
    var paid = 0, yen = 0, i, row, v;
    var pr = document.getElementById('ex-paid-rows');
    if(pr){
      var rows = pr.querySelectorAll('.ex');
      for(i = 0; i < rows.length; i++){
        if(rows[i].hasAttribute('data-custom')) continue;
        v = rows[i].querySelector('.ex-v');
        if(v) paid += parseNum(v.textContent);
      }
    }
    var lr = document.getElementById('ex-local-rows');
    if(lr){
      var lrows = lr.querySelectorAll('.ex');
      for(i = 0; i < lrows.length; i++){
        if(lrows[i].hasAttribute('data-custom')) continue;
        v = lrows[i].querySelector('.ex-v');
        if(v) yen += parseNum(v.textContent);
      }
    }
    return {paid: paid, localYen: yen};
  }

  function customList(){
    var raw = get(EX_KEY), a;
    if(!raw) return [];
    try{ a = JSON.parse(raw); }catch(e){ return []; }
    if(!a || !a.length) return [];
    return a.filter(function(x){ return x && x.name && (Number(x.amount) || 0) > 0; });
  }

  function saveCustom(list){
    try{ set(EX_KEY, list.length ? JSON.stringify(list) : ''); }catch(e){}
  }

  function customRow(it){
    var row = document.createElement('div');
    row.className = 'ex cus';
    row.setAttribute('data-custom', it.id);
    var n = document.createElement('span');
    n.className = 'ex-n';
    n.textContent = it.name;              /* 사용자 입력은 항상 textContent 로만 그린다 */
    var em = document.createElement('em');
    em.textContent = '내가 추가' + (it.day ? ' · ' + it.day + '일차' : '');
    n.appendChild(em);
    var v = document.createElement('span');
    v.className = 'ex-v';
    v.textContent = num(it.amount) + (it.cur === 'yen' ? '엔' : '');
    var del = document.createElement('button');
    del.type = 'button';
    del.className = 'ex-del';
    del.setAttribute('data-exdel', it.id);
    del.setAttribute('aria-label', it.name + ' 지출 삭제');
    del.textContent = '×';
    row.appendChild(n); row.appendChild(v); row.appendChild(del);
    return row;
  }

  function renderCustom(){
    var olds = document.querySelectorAll('[data-custom]');
    for(var i = 0; i < olds.length; i++){
      var p = olds[i].parentNode;
      if(p) p.removeChild(olds[i]);
    }
    var list = customList(), wonSum = 0, yenSum = 0;
    var paidBox = document.getElementById('ex-paid-rows');
    var localBox = document.getElementById('ex-local-rows');
    for(var j = 0; j < list.length; j++){
      var it = list[j], amt = Math.round(Number(it.amount) || 0);
      if(!(amt > 0)) continue;
      if(it.cur === 'yen'){ yenSum += amt; if(localBox) localBox.appendChild(customRow(it)); }
      else { wonSum += amt; if(paidBox) paidBox.appendChild(customRow(it)); }
    }
    return {won: wonSum, yen: yenSum};
  }

  function paintExpenseTotals(){
    if(!EXP_BASE) EXP_BASE = baseFromDom();
    var c = renderCustom();
    var paidTotal = EXP_BASE.paid + c.won;
    var yenTotal = EXP_BASE.localYen + c.yen + RAIL_YEN + IC_YEN;
    var left = BUDGET - paidTotal;
    var localWon = Math.round(yenTotal * RATE);
    var a;
    if((a = document.getElementById('ex-paid'))) a.textContent = won(paidTotal);
    if((a = document.getElementById('ex-paid-total'))) a.textContent = won(paidTotal);
    if((a = document.getElementById('ex-left'))) a.textContent = won(left);
    if((a = document.getElementById('ex-yen-total'))) a.textContent = num(yenTotal) + '엔';
    if((a = document.getElementById('ex-yen-won'))) a.textContent = '약 ' + won(localWon) + ' · 환율 1엔=' + RATE + '원';
    if((a = document.getElementById('calc-left'))) a.textContent = won(left);
    if((a = document.getElementById('calc-local'))) a.textContent = '약 ' + won(localWon) + ' (엔화 ' + num(yenTotal) + '엔)';
    if((a = document.getElementById('calc-spare'))) a.textContent = '쇼핑·기타 약 ' + won(left - FOOD_WON - localWon);
  }

  var exAddBtn = document.getElementById('exAddBtn'), exFormEl = document.getElementById('exForm');

  function exFormOpen(on){
    if(!exFormEl || !exAddBtn) return;
    exFormEl.hidden = !on;
    exAddBtn.setAttribute('aria-expanded', on ? 'true' : 'false');
    if(on){
      var n = document.getElementById('exName');
      if(n && n.focus) n.focus();
    }
  }

  if(exAddBtn) exAddBtn.addEventListener('click', function(e){
    e.preventDefault();
    exFormOpen(!!(exFormEl && exFormEl.hidden));
  });

  var exCancelBtn = document.getElementById('exCancel');
  if(exCancelBtn) exCancelBtn.addEventListener('click', function(e){ e.preventDefault(); exFormOpen(false); });

  if(exFormEl) exFormEl.addEventListener('submit', function(e){
    e.preventDefault();
    var nameEl = document.getElementById('exName'), amtEl = document.getElementById('exAmt'),
        curEl = document.getElementById('exCur'), dayEl = document.getElementById('exDay');
    var name = String((nameEl && nameEl.value) || '').replace(/\s+/g, ' ').trim().slice(0, 40);
    var amt = Math.round(parseNum(amtEl && amtEl.value));
    if(!name){ toast('항목 이름을 적어 주세요'); if(nameEl && nameEl.focus) nameEl.focus(); return; }
    if(!(amt > 0)){ toast('금액을 숫자로 적어 주세요'); if(amtEl && amtEl.focus) amtEl.focus(); return; }
    var cur = (curEl && curEl.value) === 'yen' ? 'yen' : 'won';
    var day = Number((dayEl && dayEl.value) || 0) || 0;
    var list = customList();
    list.push({ id: 'e' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
                name: name, amount: amt, cur: cur, day: day });
    saveCustom(list);
    paintExpenseTotals();
    if(nameEl) nameEl.value = '';
    if(amtEl) amtEl.value = '';
    if(dayEl) dayEl.value = '0';
    exFormOpen(false);
    toast('지출을 추가했어요');
  });

  function exDel(id){
    var list = customList().filter(function(x){ return x.id !== id; });
    saveCustom(list);
    paintExpenseTotals();
    toast('지출을 지웠어요');
  }

  function renderExpenses(ex){
    if(!ex || !ex.paid){ paintExpenseTotals(); return false; }
    var paid = ex.paid, free = ex.free || [];
    var local = [], personal = [];
    var allLocal = ex.local || [];
    for(var k = 0; k < allLocal.length; k++){
      /* 사용자가 한 명뿐인 현지 결제 = 개인 결제 → 2인 공동 예산 계산에서 빼고 따로 보여 준다 */
      if(allLocal[k].users && allLocal[k].users.length === 1) personal.push(allLocal[k]);
      else local.push(allLocal[k]);
    }
    var paidTotal = 0;
    for(var i = 0; i < paid.length; i++) paidTotal += (paid[i].amount || 0);

    var rows = document.getElementById('ex-paid-rows');
    if(rows){
      rows.innerHTML = paid.map(function(r){
        var em = [];
        if(r.yen) em.push(num(r.yen) + '엔');
        if(r.per) em.push('인당 ' + num(r.per) + '원');
        if(r.users && r.users.length) em.push(r.users.join('·'));
        return '<div class="ex"><span class="ex-n">' + esc(r.title) +
               (em.length ? '<em>' + esc(em.join(' · ')) + '</em>' : '') +
               '</span><span class="ex-v">' + num(r.amount) + '</span></div>';
      }).join('');
    }
    var lrows = document.getElementById('ex-local-rows');
    if(lrows){
      lrows.innerHTML = local.map(function(r){
        var em = [];
        if(r.date){ var p = r.date.split('-'); em.push(Number(p[1]) + '/' + Number(p[2])); }
        if(r.users && r.users.length) em.push(r.users.join('·'));
        return '<div class="ex"><span class="ex-n">' + esc(r.title) +
               (em.length ? '<em>' + esc(em.join(' · ')) + '</em>' : '') +
               '</span><span class="ex-v">' + num(r.yen) + '엔</span></div>';
      }).join('') +
      (free.length ? '<div class="ex"><span class="ex-n">무료 일정 ' + free.length + '곳<em>노션 지출목록 · 입장료 없음</em></span><span class="ex-v">0엔</span></div>' : '');
    }

    var localYen = 0;
    for(var j = 0; j < local.length; j++) localYen += (local[j].yen || 0);

    var prows = document.getElementById('ex-personal-rows');
    if(prows){
      var anyTent = false;
      var phtml = personal.map(function(r){
        var em = [];
        if(r.date){ var q = r.date.split('-'); em.push(Number(q[1]) + '/' + Number(q[2])); }
        if(r.users && r.users.length) em.push(r.users.join('·'));
        if(/택1/.test(r.title || '')) anyTent = true;
        return '<div class="ex"><span class="ex-n">' + esc(r.title) +
               (em.length ? '<em>' + esc(em.join(' · ')) + '</em>' : '') +
               '</span><span class="ex-v">' + num(r.yen) + '엔</span></div>';
      }).join('');
      if(anyTent) phtml += '<div class="ex"><span class="ex-n" style="color:var(--muted);font-size:12px">※ 택1 예정 금액은 합계에서 빼요</span></div>';
      prows.innerHTML = phtml;
    }
    var pbox = document.getElementById('ex-personal');
    if(pbox) pbox.hidden = !personal.length;
    /* 제목에 `택1`이 있는 개인 지출은 예상 금액만 보여 주고 합계에서는 뺀다(둘 중 하나만 결제) */
    var personalYen = 0;
    for(var p = 0; p < personal.length; p++){
      if(/택1/.test(personal[p].title || '')) continue;
      personalYen += (personal[p].yen || 0);
    }
    var pw = document.getElementById('ex-personal-won');
    if(pw) pw.textContent = '약 ' + won(Math.round(personalYen * RATE));

    EXP_BASE = {paid: paidTotal, localYen: localYen};
    paintExpenseTotals();
    return true;
  }

  var synBtn = document.getElementById('syn'), synSt = document.getElementById('synst');
  var lastSync = 0;
  var backendOff = false;   /* api/sync 가 없는 정적 호스팅(백엔드 없음)으로 확인됨 */

  function setSyn(txt, stale, busy){
    if(synSt) synSt.textContent = txt;
    if(synBtn){
      synBtn.classList.toggle('stale', !!stale);
      synBtn.setAttribute('data-busy', busy ? '1' : '0');
    }
  }

  /* 피클 밖(정적 호스팅·보기 전용 링크)에서는 동기화 버튼·배지를 흔적 없이 감춘다 */
  function showSyncUI(on){
    if(synBtn) synBtn.style.display = on ? '' : 'none';
    if(synSt) synSt.style.display = on ? '' : 'none';
    var note = document.getElementById('ex-note-sync');
    if(note) note.hidden = !on;
  }

  /* ==================== 날씨 칩 — 네이버 날씨(오사카) 연동 ==================== */
  var lastWx = 0;

  function setWx(attr, map){
    if(!map) return 0;
    var nodes = document.querySelectorAll('[' + attr + ']'), hit = 0;
    for(var i = 0; i < nodes.length; i++){
      var k = nodes[i].getAttribute(attr);
      if(k && map[k]){
        if(nodes[i].textContent !== map[k]) nodes[i].textContent = map[k];
        hit++;
      }
    }
    return hit;
  }

  /* 긴 문구(일차 칩)는 weather, 머리말 짧은 문구는 weather_short */
  function applyWeather(w, ws){
    if(!w && !ws) return;
    setWx('data-wxday', w);
    setWx('data-wxshort', ws || w);
  }

  /* 백엔드가 살아 있으면 조용히 최신 예보를 한 번 확인한다 — 정적 호스팅·보기 전용 링크의 404 는 무시 */
  function pullWeather(){
    if(backendOff) return;
    fetch('api/weather', {cache:'no-store'}).then(function(r){
      if(!r.ok) throw new Error('http ' + r.status);
      var ct = (r.headers && r.headers.get && r.headers.get('content-type')) || '';
      if(ct && ct.indexOf('json') < 0) throw new Error('not json');
      return r.json();
    }).then(function(d){
      if(!d || d.ok === false) return;
      applyWeather(d.weather, d.weather_short);
      lastWx = Date.now();
    }).catch(function(){
      if(!window.initialData) backendOff = true;   /* 백엔드 없는 페이지면 다시 시도하지 않는다 */
    });
  }

  function applyLive(data){
    applyWeather(data && data.weather, data && data.weather_short);
    /* 노션에서 새로 적은 본문·본문 있는 행 목록을 먼저 합쳐야 아래 renderDays 가 버튼을 바로 만든다 */
    if(data && data.bodies) mergeBodies(data.bodies);
    if(data && data.body_ids) mergeBodyIds(data.body_ids);
    var d = renderDays(data);
    var e = renderExpenses(data && data.expenses);
    if(!d && !e) return false;
    var keyed = document.querySelectorAll('[data-key]');
    for(var i = 0; i < keyed.length; i++) apply(keyed[i], get(keyed[i].getAttribute('data-key')) === '1', false);
    ensureDet();
    updateProgress();
    return true;
  }

  function clock(){
    var n = new Date();
    return ('0' + n.getHours()).slice(-2) + ':' + ('0' + n.getMinutes()).slice(-2);
  }

  /* ==================== 일정 상세 보기 (노션 페이지 본문) ==================== */
  var PLAT = {youtube:['🎬','YouTube'], instagram:['📱','Instagram Reels'], web:['🔗','웹 링크']};
  var sh = document.getElementById('sh'), shbg = document.getElementById('shbg'), shx = document.getElementById('shx'),
      shmeta = document.getElementById('shmeta'), shtt = document.getElementById('shtt'),
      shbody = document.getElementById('shbody'), shft = document.getElementById('shft');
  var qrEl = document.getElementById('qr'), qrbg = document.getElementById('qrbg'), qrx = document.getElementById('qrx'),
      qrGrid = document.getElementById('qrgrid'), qrFile = document.getElementById('qrfile');
  var qrvEl = document.getElementById('qrv'), qrvIm = document.getElementById('qrvim'), qrvx = document.getElementById('qrvx'),
      qrvNm = document.getElementById('qrvnm'), qrvDel = document.getElementById('qrvd');
  var toastEl = document.getElementById('toast');
  var toastT = null;

  function lockPage(){
    var on = (sh && !sh.hidden) || (qrEl && !qrEl.hidden) || (qrvEl && !qrvEl.hidden) || (ivvEl && !ivvEl.hidden) || (calEl && !calEl.hidden);
    document.documentElement.classList.toggle('lock', !!on);
  }

  function toast(msg){
    if(!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('on');
    clearTimeout(toastT);
    toastT = setTimeout(function(){ toastEl.classList.remove('on'); }, 1900);
  }

  function ensureDet(){
    var items = document.querySelectorAll('.item[data-key]');
    for(var i = 0; i < items.length; i++){
      var key = String(items[i].getAttribute('data-key') || '').replace(/^osaka_done_/, '').replace(/-/g, '');
      var has = hasBodyKey(key);
      var card = items[i].querySelector('.card');
      if(!card) continue;
      var b = card.querySelector('.det');
      if(!has){
        /* 노션 본문이 비어 있는 일정은 상세를 열어도 보여 줄 게 없다 → 버튼 자체를 만들지 않는다 */
        if(b && b.parentNode) b.parentNode.removeChild(b);
        continue;
      }
      if(!b){
        var foot = card.querySelector('.cfoot');
        if(!foot){ foot = document.createElement('div'); foot.className = 'cfoot'; card.appendChild(foot); }
        b = document.createElement('button');
        b.type = 'button'; b.textContent = '📎 상세';
        b.setAttribute('aria-label', '노션에 저장한 사진·링크 보기');
        foot.appendChild(b);
      }
      b.className = 'det has';
    }
  }

  function pageUrlOf(id){ return 'https://app.notion.com/p/' + String(id).replace(/-/g, ''); }

  function hostOf(u){ try{ return new URL(u).host.replace(/^www\./, ''); }catch(e){ return ''; } }

  /* 사진은 버튼으로 그린다 — 탭하면 화면 가득 보기(#ivv)로 열린다. 사진 안에서 240% 확대하던
     예전 방식은 잘린 그림만 보여서 깨진 것처럼 보였다. */
  function shotHtml(b){
    var src = b.src || '';
    return '<button class="shot" type="button" data-iv="img" data-src="' + esc(src) + '" data-nm="' + esc(b.name || '사진') +
           '" aria-label="' + esc((b.name || '사진') + ' 크게 보기') + '">' +
           '<img loading="lazy" src="' + esc(src) + '" alt="' + esc(b.name || '사진') + '">' +
           '<i class="shot-z" aria-hidden="true">🔍</i></button>';
  }

  /* 노션 PDF 첨부는 페이지 그림으로 실려 온다(pd_*.webp) — 탭하면 넘겨 보는 뷰어로 열린다. */
  function pdfHtml(b){
    var pages = b.pages || [];
    var n = pages.length || Number(b.n) || 0;
    if(!n) return '<div class="lk2"><span class="th">📄</span><span class="lb"><b>' + esc(b.name || '첨부 PDF') +
                 '</b><span>PDF — 위의 ‘노션에서 열기’에서 열 수 있어요</span></span></div>';
    return '<button class="lk2 pdfc" type="button" data-iv="pdf" data-pages="' + esc(pages.join('|')) + '" data-nm="' +
           esc(b.name || '첨부 PDF') + '" aria-label="' + esc((b.name || '첨부 PDF') + ' ' + n + '페이지 열기') + '">' +
           '<span class="th">📄</span><span class="lb"><b>' + esc(b.name || '첨부 PDF') + '</b><span>PDF · ' + n +
           '페이지 — 탭해서 읽기</span></span><i class="go" aria-hidden="true">›</i></button>';
  }

  function nbHtml(b){
    b = b || {};
    if(b.k === 'img') return shotHtml(b);
    if(b.k === 'pdf') return pdfHtml(b);
    if(b.k === 'imgnote') return '<div class="lk2"><span class="th">🖼️</span><span class="lb"><b>' + esc(b.name || '사진') + '</b><span>새로 올린 사진 — 위의 ‘노션에서 열기’로 보세요</span></span></div>';
    if(b.k === 'link'){
      var pl = PLAT[b.p] || PLAT.web;
      var th = b.thumb ? '<img loading="lazy" src="' + esc(b.thumb) + '" alt="">' : '<span>' + pl[0] + '</span>';
      var sub = [hostOf(b.url || ''), pl[1] + ' — 탭해서 열기'].filter(function(x){ return !!x; }).join(' · ');
      return '<a class="lk2" href="' + esc(b.url || '') + '" target="_blank" rel="noopener"><span class="th">' + th + '</span>' +
             '<span class="lb"><b>' + esc(b.title || pl[1]) + '</b><span>' + esc(sub) + '</span></span></a>';
    }
    if(b.k === 'file') return '<div class="lk2"><span class="th">📎</span><span class="lb"><b>' + esc(b.name || '첨부 파일') + '</b><span>첨부 파일 — 위의 ‘노션에서 열기’에서 받을 수 있어요</span></span></div>';
    if(b.k === 'h') return '<div class="nb-ti">' + esc(b.t || '') + '</div>';
    if(b.k === 'p' || b.k === 'li'){
      /* 전화번호(tel:) 같은 http 가 아닌 마크다운 링크는 글자만 남긴다 */
      var raw = String(b.t || '').replace(/\[([^\]]+)\]\((?!https?:)[^)]*\)/g, '$1');
      var mdM = raw.match(/^\s*\[([^\]]+)\]\((https?:\/\/[^\s\)]+)\)\s*$/);
      if(mdM){
        var u = mdM[2], lbl = mdM[1].indexOf('http') === 0 ? (hostOf(u) + ' 바로가기') : mdM[1];
        return '<a class="lk2" href="' + esc(u) + '" target="_blank" rel="noopener"><span class="th"><span>🔗</span></span>' +
               '<span class="lb"><b>' + esc(lbl) + '</b><span>' + esc(hostOf(u)) + ' — 탭해서 열기</span></span></a>';
      }
      /* 문장 속에 섞인 [링크](url) — 링크 주소가 버튼 하나로 열리도록 분리 */
      var emM = raw.match(/\[([^\]]*)\]\((https?:\/\/[^\s\)]+)\)/);
      if(emM){
        var ePlain = raw.replace(/\[([^\]]*)\]\((https?:\/\/[^\s\)]+)\)/g, '').replace(/\s{2,}/g, ' ').trim();
        var eUrl = emM[2];
        var eLbl = emM[1].indexOf('http') === 0 ? (hostOf(eUrl) + ' 바로가기') : emM[1];
        var eOut = '';
        if(ePlain) eOut += (b.k === 'li' ? '<div class="nb-li' + (b.done ? ' done' : '') + '">' : '<p class="nb-p">') + esc(ePlain) + (b.k === 'li' ? '</div>' : '</p>');
        eOut += '<a class="lk2" href="' + esc(eUrl) + '" target="_blank" rel="noopener"><span class="th"><span>🔗</span></span>' +
                '<span class="lb"><b>' + esc(eLbl) + '</b><span>' + esc(hostOf(eUrl)) + ' — 탭해서 열기</span></span></a>';
        return eOut;
      }
      var urlM = raw.match(/^(.*?)(https?:\/\/[^\s\)]+)(.*)$/);
      if(urlM){
        var before = urlM[1].trim(), u2 = urlM[2], after = urlM[3].trim();
        var out = '';
        if(before || after){
          var txt = [before, after].filter(Boolean).join(' ');
          out += (b.k === 'li' ? '<div class="nb-li' + (b.done ? ' done' : '') + '">' : '<p class="nb-p">') + esc(txt).replace(/\n/g, '<br>') + (b.k === 'li' ? '</div>' : '</p>');
        }
        out += '<a class="lk2" href="' + esc(u2) + '" target="_blank" rel="noopener"><span class="th"><span>🔗</span></span>' +
               '<span class="lb"><b>' + esc(hostOf(u2) + ' 바로가기') + '</b><span>' + esc(hostOf(u2)) + ' — 탭해서 열기</span></span></a>';
        return out;
      }
    }
    if(b.k === 'li') return '<div class="nb-li' + (b.done ? ' done' : '') + '">' + esc(b.t || '').replace(/\n/g, '<br>') + '</div>';
    if(b.k === 'q') return '<div class="nb-q">' + esc(b.t || '').replace(/\n/g, '<br>') + '</div>';
    if(b.k === 'code') return '<pre class="nb-code">' + esc(b.t || '') + '</pre>';
    if(b.k === 'hr') return '<div class="nb-hr"></div>';
    if(b.k === 'p') return '<p class="nb-p">' + esc(b.t || '').replace(/\n/g, '<br>') + '</p>';
    return '';
  }

  /* 상세 본문의 사진·PDF 를 화면 가득 열기 ============================ */
  var ivvEl = document.getElementById('ivv'), ivvIm = document.getElementById('ivvim'),
      ivvNm = document.getElementById('ivvnm'), ivvPg = document.getElementById('ivvpg'),
      ivvX = document.getElementById('ivvx'), ivvPrev = document.getElementById('ivvprev'),
      ivvNext = document.getElementById('ivvnext'), ivvTip = document.getElementById('ivvtip');
  var iv = {srcs: [], i: 0, nm: '', s: 1, x: 0, y: 0};
  var ivg = {dist: 0, s0: 1, px: 0, py: 0, x0: 0, y0: 0, moved: false, lastTap: 0, tapT: null, tx: 0};

  function ivApply(){
    if(!ivvIm) return;
    if(iv.s <= 1){ iv.s = 1; iv.x = 0; iv.y = 0; }
    ivvIm.style.transform = 'translate3d(' + iv.x + 'px,' + iv.y + 'px,0) scale(' + iv.s + ')';
    if(ivvEl) ivvEl.classList.toggle('zoomed', iv.s > 1);
  }
  function ivReset(){
    clearTimeout(ivg.tapT);
    iv.s = 1; iv.x = 0; iv.y = 0; ivg.dist = 0; ivg.moved = false;
    ivApply();
  }
  function ivPaint(){
    if(!ivvIm) return;
    ivvIm.src = iv.srcs[iv.i] || '';
    ivvIm.alt = iv.nm;
    if(ivvNm) ivvNm.textContent = iv.nm;
    if(ivvPg) ivvPg.textContent = iv.srcs.length > 1 ? (iv.i + 1) + ' / ' + iv.srcs.length : '';
    var many = iv.srcs.length > 1;
    if(ivvPrev) ivvPrev.hidden = !many;
    if(ivvNext) ivvNext.hidden = !many;
    if(ivvTip) ivvTip.textContent = many ? '좌우로 넘겨 보기 · 두 번 탭하면 확대' : '두 번 탭하면 확대돼요';
  }
  function ivOpen(btn){
    var pages = String(btn.getAttribute('data-pages') || '').split('|').filter(function(x){ return !!x; });
    var one = btn.getAttribute('data-src') || '';
    iv.srcs = pages.length ? pages : (one ? [one] : []);
    if(!iv.srcs.length || !ivvEl) return;
    iv.nm = btn.getAttribute('data-nm') || '';
    iv.i = 0;
    ivPaint();
    ivReset();
    ivvEl.hidden = false;
    lockPage();
  }
  function ivClose(){
    if(!ivvEl) return;
    ivReset();
    ivvEl.hidden = true;
    if(ivvIm) ivvIm.removeAttribute('src');
    lockPage();
  }
  function ivGo(d){
    if(iv.srcs.length < 2) return;
    iv.i = (iv.i + d + iv.srcs.length) % iv.srcs.length;
    ivPaint();
    ivReset();
  }
  if(ivvX) ivvX.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); ivClose(); });
  if(ivvPrev) ivvPrev.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); ivGo(-1); });
  if(ivvNext) ivvNext.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); ivGo(1); });
  if(ivvEl){
    ivvEl.addEventListener('click', function(e){
      if(e.target && e.target.closest && e.target.closest('.ivv-x, .ivv-nav, .ivv-ft')) return;
      if(iv.s > 1) return;              /* 확대 중일 땐 탭으로 닫지 않는다 */
      ivClose();
    });
    ivvEl.addEventListener('touchstart', function(e){
      if(e.target && e.target.closest && e.target.closest('.ivv-x, .ivv-nav, .ivv-ft')) return;
      ivg.moved = false;
      if(e.touches.length === 2){
        ivg.dist = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
        ivg.s0 = iv.s;
      } else if(e.touches.length === 1){
        ivg.px = e.touches[0].clientX; ivg.py = e.touches[0].clientY;
        ivg.x0 = iv.x; ivg.y0 = iv.y; ivg.tx = e.touches[0].clientX;
      }
    }, {passive: true});
    ivvEl.addEventListener('touchmove', function(e){
      if(e.target && e.target.closest && e.target.closest('.ivv-x, .ivv-nav, .ivv-ft')) return;
      if(e.touches.length === 2 && ivg.dist > 0){
        e.preventDefault();
        ivg.moved = true;
        iv.s = Math.max(1, Math.min(5, ivg.s0 * (Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY) / ivg.dist)));
        ivApply();
      } else if(e.touches.length === 1 && iv.s > 1){
        e.preventDefault();
        var dx = e.touches[0].clientX - ivg.px, dy = e.touches[0].clientY - ivg.py;
        if(Math.abs(dx) > 3 || Math.abs(dy) > 3) ivg.moved = true;
        iv.x = ivg.x0 + dx; iv.y = ivg.y0 + dy;
        ivApply();
      }
    }, {passive: false});
    ivvEl.addEventListener('touchend', function(e){
      if(e.target && e.target.closest && e.target.closest('.ivv-x, .ivv-nav, .ivv-ft')) return;
      var t = (e.changedTouches && e.changedTouches[0]) || null;
      /* 확대 안 된 상태의 좌우 스와이프 = 다음/이전 페이지 */
      if(!ivg.moved && iv.s <= 1 && t){
        var sw = t.clientX - ivg.tx;
        if(Math.abs(sw) > 40) ivGo(sw < 0 ? 1 : -1);
      }
    }, {passive: true});
    ivvIm && ivvIm.addEventListener('load', ivApply);
    ivvIm && ivvIm.addEventListener('click', function(e){
      e.stopPropagation();
      if(ivg.moved){ return; }
      var now = Date.now();
      if(now - ivg.lastTap < 300){
        clearTimeout(ivg.tapT);
        ivg.lastTap = 0;
        iv.s = iv.s > 1.1 ? 1 : 2.4;
        if(iv.s === 1){ iv.x = 0; iv.y = 0; }
        ivApply();
        return;
      }
      ivg.lastTap = now;
      if(iv.s <= 1.05){ clearTimeout(ivg.tapT); ivg.tapT = setTimeout(ivClose, 320); }
    });
  }

  function drawBlocks(d){
    var box = document.getElementById('nbbox');
    if(!box) return;
    var head = '<div class="nb-h">노션에 저장된 자료</div>';
    var bl = (d && d.blocks) || [];
    if(!d || d.ok === false){
      box.innerHTML = head + '<div class="ph2"><b>자료를 못 불러왔어요</b>' + esc((d && d.error) || '노션 연결을 확인해 주세요') + '</div>';
      return;
    }
    if(!bl.length){
      box.innerHTML = head + '<div class="ph2"><b>없음</b></div>';
      return;
    }
    var sl = document.getElementById('staticLinks');
    if(sl){
      var oldA = box.querySelectorAll('a[data-surl]');
      for(var k = 0; k < oldA.length; k++) sl.appendChild(oldA[k]);
    }
    var html = '';
    for(var i = 0; i < bl.length; i++) html += nbHtml(bl[i]);
    box.innerHTML = head + html;
    if(sl){
      var slots = box.querySelectorAll('a.lk2[href]');
      for(var m = 0; m < slots.length; m++){
        var href = slots[m].getAttribute('href');
        var realA = sl.querySelector('a[data-surl]') ? Array.prototype.find.call(sl.querySelectorAll('a[data-surl]'), function(x){ return x.getAttribute('data-surl') === href; }) : null;
        if(realA){
          realA.className = slots[m].className;
          realA.innerHTML = slots[m].innerHTML;
          slots[m].parentNode.replaceChild(realA, slots[m]);
        }
      }
    }
    var imgs = box.querySelectorAll('img');
    for(var j = 0; j < imgs.length; j++){
      imgs[j].addEventListener('error', function(){
        var p = this.parentNode;
        if(!p) return;
        if(p.className && p.className.indexOf('th') === 0){ p.innerHTML = '<span>🔗</span>'; }
        else {
          if(p.removeAttribute){ p.removeAttribute('data-iv'); p.removeAttribute('data-src'); }
          p.className = 'shot err';
          p.textContent = '🖼️ 이미지를 못 불러왔어요';
        }
      });
    }
  }

  function openDetail(item){
    var id = (item.getAttribute('data-key') || '').replace(/^osaka_done_/, '');
    var tm = item.querySelector('.t'), ttl = item.querySelector('.title'),
        memo = item.querySelector('.memo'), badge = item.querySelector('.ctop .badge'),
        map = item.querySelector('.maplink');
    var meta = '';
    if(tm) meta += '<span class="tm">' + esc(tm.textContent) + '</span>';
    if(badge) meta += '<span class="badge ' + esc((badge.className || '').replace(/badge/g, '').trim()) + '">' + esc(badge.textContent) + '</span>';
    shmeta.innerHTML = meta;
    shtt.textContent = ttl ? ttl.textContent : '일정 상세';
    var html = '';
    if(memo && memo.innerHTML.replace(/<[^>]*>/g, '').trim()) html += '<div class="sh-memo">' + memo.innerHTML + '</div>';
    html += '<div class="nb" id="nbbox"><div class="nb-h">노션에 저장된 자료</div><div class="load"><i></i>불러오는 중…</div></div>';
    shbody.innerHTML = html;
    shbody.scrollTop = 0;
    var sl = document.getElementById('staticLinks');
    if(sl){
      var oldFt = shft.querySelectorAll('a[data-surl]');
      for(var k = 0; k < oldFt.length; k++) sl.appendChild(oldFt[k]);
    }
    var ft = '';
    if(map) ft += '<a href="' + esc(map.getAttribute('href')) + '" target="_blank" rel="noopener">🗺️ 지도 열기</a>';
    if(id) ft += '<a href="' + esc(pageUrlOf(id)) + '" target="_blank" rel="noopener">📝 노션에서 열기</a>';
    shft.innerHTML = ft;
    if(sl){
      var fts = shft.querySelectorAll('a[href]');
      for(var m = 0; m < fts.length; m++){
        var href = fts[m].getAttribute('href');
        var realA = Array.prototype.find.call(sl.querySelectorAll('a[data-surl]'), function(x){ return x.getAttribute('data-surl') === href; });
        if(realA){
          realA.className = fts[m].className;
          realA.innerHTML = fts[m].innerHTML;
          fts[m].parentNode.replaceChild(realA, fts[m]);
        }
      }
    }
    sh.hidden = false;
    lockPage();
    if(!id){ drawBlocks({ok:false, error:'일정 ID를 찾지 못했어요'}); return; }
    var seed = window.BODY_SEED && window.BODY_SEED[String(id).replace(/-/g, '')];
    var hasSeed = !!(seed && seed.blocks && seed.blocks.length);
    /* 전파가 없거나 보기 전용 링크일 때를 대비해, 미리 박아 둔 본문을 먼저 보여 준다 */
    if(hasSeed) drawBlocks({ok:true, blocks:seed.blocks});
    fetch('api/page/' + encodeURIComponent(id), {cache:'no-store'})
      .then(function(r){ return r.json(); })
      .then(function(d){
        if(hasSeed && (!d || d.ok === false || !d.blocks || !d.blocks.length)) return;
        drawBlocks(d);
      })
      .catch(function(){ if(!hasSeed) drawBlocks({ok:false, error:'전파가 약하면 잠시 뒤 다시 열어 주세요'}); });
  }

  /* ==================== 비짓재팬 QR 보관함 ==================== */
  /* 왼쪽 = 지혜(슬롯 0) · 오른쪽 = 송이(슬롯 1) 고정 2칸 */
  var QR_SLOTS = [{k:'osaka_vjw_qr_0', nm:'지혜'}, {k:'osaka_vjw_qr_1', nm:'송이'}];
  var QR_MAX = QR_SLOTS.length;
  var activeSlot = 0, viewSlot = 0, qrDelTimer = null;

  function qrVal(i){ return get(QR_SLOTS[i].k) || ''; }
  function qrName(i){ return QR_SLOTS[i].nm; }

  function qrItems(){
    var a = [];
    for(var i = 0; i < QR_MAX; i++){ var v = qrVal(i); if(v) a.push({i:i, src:v}); }
    return a;
  }

  function qrRender(){
    var c = document.getElementById('qrcnt'), s = document.getElementById('qrcardsum');
    var a = qrItems();
    if(c) c.textContent = a.length ? a.length + '/' + QR_MAX : '';
    if(s) s.textContent = a.length === QR_MAX ? '지혜 · 송이 QR 2장 저장됨 · 탭해서 바로 열기'
      : (a.length ? a.length + '/2 저장됨 — 빈 칸을 눌러 나머지 QR을 등록하세요'
                  : '아직 없음 — 지혜·송이 칸을 눌러 QR을 등록하세요');
    if(!qrGrid) return;
    qrGrid.innerHTML = '';
    for(var i = 0; i < QR_MAX; i++){
      var src = qrVal(i), nm = qrName(i);
      var card = document.createElement('div');
      card.className = 'qs' + (src ? ' has' : ' empty');
      /* 카드 어디를 눌러도 같은 동작(등록된 칸 = 크게 보기, 빈 칸 = 사진 선택) */
      card.setAttribute(src ? 'data-view' : 'data-pick', String(i));
      var hd = document.createElement('div'); hd.className = 'qs-nm'; hd.textContent = nm;
      card.appendChild(hd);
      if(src){
        var b = document.createElement('button');
        b.type = 'button'; b.className = 'qs-im';
        b.setAttribute('data-view', String(i));
        b.setAttribute('aria-label', nm + ' QR 크게 보기');
        var im = document.createElement('img'); im.src = src; im.alt = nm + ' 비짓재팬 QR';
        b.appendChild(im); card.appendChild(b);
      }else{
        var ad = document.createElement('button');
        ad.type = 'button'; ad.className = 'qs-add';
        ad.setAttribute('data-pick', String(i));
        ad.setAttribute('aria-label', nm + ' QR 등록');
        var pl = document.createElement('span'); pl.textContent = '＋';
        var em = document.createElement('em'); em.textContent = nm + ' QR 등록';
        ad.appendChild(pl); ad.appendChild(em); card.appendChild(ad);
      }
      qrGrid.appendChild(card);
    }
  }

  function qrOpen(){ qrRender(); if(qrEl){ qrEl.hidden = false; lockPage(); } }
  function qrClose(){ if(qrEl){ qrEl.hidden = true; lockPage(); } }

  /* 칸을 누른 사람 슬롯을 기억해 두고 바로 그 슬롯용으로 사진을 받는다 */
  function qrPick(i){ activeSlot = (i === 1 ? 1 : 0); if(!qrFile) return; qrFile.value = ''; qrFile.click(); }

  function qrDelReset(){
    clearTimeout(qrDelTimer);
    if(qrvDel){ qrvDel.removeAttribute('data-arm'); qrvDel.textContent = '삭제'; }
  }
  var qz = {s:1, x:0, y:0, dist:0, s0:1, px:0, py:0, x0:0, y0:0, moved:false, lastTap:0, tapT:null};
  function qzApply(){
    if(!qrvIm) return;
    if(qz.s <= 1){ qz.s = 1; qz.x = 0; qz.y = 0; }
    qrvIm.style.transform = 'translate3d(' + qz.x + 'px,' + qz.y + 'px,0) scale(' + qz.s + ')';
  }
  function qzReset(){
    clearTimeout(qz.tapT);
    qz.s = 1; qz.x = 0; qz.y = 0; qz.dist = 0; qz.moved = false;
    qzApply();
  }
  function qzDist(t){
    var dx = t[0].clientX - t[1].clientX, dy = t[0].clientY - t[1].clientY;
    return Math.sqrt(dx * dx + dy * dy);
  }

  function qrView(i){
    var v = qrVal(i);
    if(!v || !qrvEl) return;
    viewSlot = (i === 1 ? 1 : 0);
    qzReset();
    qrvIm.src = v; qrvIm.alt = qrName(viewSlot) + ' 비짓재팬 QR';
    if(qrvNm) qrvNm.textContent = qrName(viewSlot);
    qrDelReset();
    qrvEl.hidden = false; lockPage();
  }
  function qrViewClose(){
    if(!qrvEl) return;
    qzReset();
    qrDelReset();
    qrvEl.hidden = true;
    if(qrvIm) qrvIm.removeAttribute('src');
    lockPage();
  }
  /* QR을 스캐너에 대는 중에 잘못 눌러 지워지지 않게 한 번 더 확인 */
  function qrViewDel(){
    var i = viewSlot;
    if(!qrVal(i)){ qrViewClose(); return; }
    if(qrvDel && qrvDel.getAttribute('data-arm') !== '1'){
      qrvDel.setAttribute('data-arm', '1'); qrvDel.textContent = '한 번 더 누르면 삭제';
      clearTimeout(qrDelTimer);
      qrDelTimer = setTimeout(qrDelReset, 3000);
      return;
    }
    var nm = qrName(i);
    set(QR_SLOTS[i].k, '');
    qrRender();
    qrViewClose();
    toast(nm + ' QR을 지웠어요');
  }

  function qrShrink(file, cb){
    if(!file || !/^image\//.test(file.type || '')){ cb(null); return; }
    var fr = new FileReader();
    fr.onload = function(){
      var im = new Image();
      im.onload = function(){
        try{
          var w = im.naturalWidth || im.width, h = im.naturalHeight || im.height;
          var M = 1000, sc = Math.min(1, M / Math.max(w, h));
          var cw = Math.max(1, Math.round(w * sc)), ch = Math.max(1, Math.round(h * sc));
          var cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
          var ctx = cv.getContext('2d');
          ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, cw, ch);
          if('imageSmoothingQuality' in ctx) ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(im, 0, 0, cw, ch);
          var q = 0.92, url = cv.toDataURL('image/jpeg', q);
          while(url.length > 420000 && q > 0.5){ q -= 0.08; url = cv.toDataURL('image/jpeg', q); }
          cb(url);
        }catch(e){ cb(null); }
      };
      im.onerror = function(){ cb(null); };
      im.src = fr.result;
    };
    fr.onerror = function(){ cb(null); };
    fr.readAsDataURL(file);
  }

  function qrAdd(files, slot){
    slot = (slot === 1 ? 1 : 0);
    var f = files ? files[0] : null;
    if(!f) return;
    var nm = qrName(slot);
    qrShrink(f, function(url){
      if(!url){ toast('사진을 저장하지 못했어요 — 저장 공간을 확인해 주세요'); return; }
      set(QR_SLOTS[slot].k, url);
      var saved = (qrVal(slot) === url);
      qrRender();
      toast(saved ? nm + ' QR을 저장했어요' : '사진을 저장하지 못했어요 — 저장 공간을 확인해 주세요');
    });
  }

  if(qrFile) qrFile.addEventListener('change', function(){ qrAdd(qrFile.files, activeSlot); });
  if(shbg) shbg.addEventListener('click', function(){ sh.hidden = true; lockPage(); });
  if(shx) shx.addEventListener('click', function(){ sh.hidden = true; lockPage(); });
  if(qrbg) qrbg.addEventListener('click', qrClose);
  if(qrx) qrx.addEventListener('click', qrClose);
  if(qrvx) qrvx.addEventListener('click', function(e){ e.stopPropagation(); qrViewClose(); });
  if(qrvDel) qrvDel.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); qrViewDel(); });
  if(qrvx) qrvx.addEventListener('click', function(e){ e.preventDefault(); e.stopPropagation(); qrViewClose(); });
  if(qrvEl){
    qrvEl.addEventListener('touchstart', function(e){
      if(e.target && e.target.closest && e.target.closest('.qrv-ft, #qrvx')) return;
      qz.moved = false;
      if(e.touches.length === 2){
        qz.dist = qzDist(e.touches);
        qz.s0 = qz.s;
      } else if(e.touches.length === 1){
        qz.px = e.touches[0].clientX; qz.py = e.touches[0].clientY;
        qz.x0 = qz.x; qz.y0 = qz.y;
      }
    }, {passive: true});
    qrvEl.addEventListener('touchmove', function(e){
      if(e.target && e.target.closest && e.target.closest('.qrv-ft, #qrvx')) return;
      if(e.touches.length === 2 && qz.dist > 0){
        e.preventDefault();
        qz.moved = true;
        var ns = qz.s0 * (qzDist(e.touches) / qz.dist);
        qz.s = Math.max(1, Math.min(4, ns));
        qzApply();
      } else if(e.touches.length === 1 && qz.s > 1){
        e.preventDefault();
        var dx = e.touches[0].clientX - qz.px, dy = e.touches[0].clientY - qz.py;
        if(Math.abs(dx) > 3 || Math.abs(dy) > 3) qz.moved = true;
        qz.x = qz.x0 + dx; qz.y = qz.y0 + dy;
        qzApply();
      }
    }, {passive: false});
    qrvEl.addEventListener('click', function(e){
      if(e.target && e.target.closest && e.target.closest('.qrv-ft, #qrvx')) return;
      if(qz.moved){ qz.moved = false; return; }
      var now = Date.now();
      if(now - qz.lastTap < 260){
        clearTimeout(qz.tapT);
        qz.lastTap = 0;
        qz.s = qz.s > 1.1 ? 1 : 2.2;
        if(qz.s === 1){ qz.x = 0; qz.y = 0; }
        qzApply();
        return;
      }
      qz.lastTap = now;
      clearTimeout(qz.tapT);
      if(qz.s <= 1.05){
        qz.tapT = setTimeout(qrViewClose, 260);
      }
    });
  }

  /* ==================== 미니 캘린더 팝업 (이 날 핵심 브리핑 뷰) ====================
     여행 기간(12/8~11) 일정은 따로 박아 두지 않고, 메인 1~4일차 DOM(.tl .item — 노션 동기화가 그려 놓은 것)을
     그대로 읽어서 압축한다. 노션이 바뀌어 앱이 다시 그려지면 팝업 내용도 같이 바뀐다. */
  var CAL_YEAR = 2026, CAL_MONTH = 12;
  var CAL_TRIP = {'2026-12-08':1, '2026-12-09':2, '2026-12-10':3, '2026-12-11':4};
  var CAL_SUB = {1:'오사카 도착 · 신세카이', 2:'오사카성 · 우메다 · 도톤보리', 3:'교토 · 아라시야마', 4:'고베공항 출국'};
  var CAL_BAR = {'전철':'trans', '항공':'trans', '식사':'meal', '간식':'snack', '명소':'sight', '쇼핑':'shop', '숙소':'stay', '클리닉':'clinic'};
  var CAL_SCR = {'항공':60, '클리닉':60, '식사':45, '명소':40, '간식':20, '쇼핑':15, '숙소':25};
  /* 잔일정 — 전철 이동·기상·귀가·편의점·휴식은 압축해서 빼기 */
  var CAL_SKIP = /편의점|기상|귀가|짐 정리|숙소 간단 아침|휴식/;
  /* 12/8~11 바깥의 사전 일정 — 1~4일차 일정표에 없는, 여행과 직접 관련된 것만 적는다 (탭·카드로 바로 이동)
     개인 학업·사적인 일정은 이 앱(송이 님과 공유)에 넣지 않는다. */
  var CAL_PRE = {
    '2026-12-05': [
      {tm:'확정', tx:'MR.T 닛폰바시 47 숙소 확정 완료 · 3박 255,431원', tab:'prep', key:'osaka_prep_p04', tag:'완료'}
    ],
    '2026-12-07': [
      {tm:'09:55', tx:'이스타 사전 체크인 · 좌석 선택', tab:'prep', key:'osaka_prep_p02', tag:'체크인'},
      {tm:'', tx:'eSIM 설치 · Suica 충전', tab:'prep', key:'osaka_prep_p03'}
    ]
  };
  var CAL_PRE_SUB = {'2026-12-05':'숙소 확정', '2026-12-07':'출국 준비'};
  var CAL_PRE_TIP = {'2026-12-05':'여권(사전 온라인 체크인용)', '2026-12-07':'여권 원본 · 충전 잔액 확인'};
  /* 예약별 무료취소 마감 — 여행 기간(12/8~11) 안에 끝나는 마감은 그날 요약 맨 위에 고정으로 적는다.
     (탭을 누르면 그 예약 카드로 바로 이동)  숙소 12/5 18:00 은 위 CAL_PRE 에 있다.
       · 이사리비 12/9 18:00 예약 → 변경·취소 12/9 00:00까지(= 12/8 밤 자정)
       · 쿄 우나와 12/10 13:00 → 당일 05:59까지 무료취소(시스템 이용료 880엔 제외)
       · 와이즈 클리닉 12/10 17:30 → 웹 무료취소 12/8 19:30까지(이후 전화, 당일 3,000엔) */
  var CAL_DL = {
    '2026-12-08': [
      {tm:'19:30', tx:'와이즈 클리닉 웹 무료취소 마감 (이후 전화·당일 3,000엔)', tab:'3', key:'osaka_done_42d526ad-ee2c-8113-aaaa-ceaec3a10b3a'},
      {tm:'~24:00', tx:'리키마루 로바타야키(이사리비) 무료취소 마감', tab:'2', key:'osaka_done_d6f526ad-ee2c-83e9-987f-815160563e39'}
    ],
    '2026-12-10': [
      {tm:'~05:59', tx:'쿄 우나와 무료취소 마감 (880엔 제외)', tab:'3', key:'osaka_done_424526ad-ee2c-804e-9222-e94ff4ab4aeb'}
    ]
  };

  var calEl = document.getElementById('cal'), calGrid = document.getElementById('calGrid'),
      calSum = document.getElementById('calSum'), calBg = document.getElementById('calbg'),
      calCloseBtn = document.getElementById('calx'), calBtn = document.getElementById('calBtn');
  var calSel = '';

  function calPad(n){ return ('0' + n).slice(-2); }
  function calK(d){ return d.getFullYear() + '-' + calPad(d.getMonth() + 1) + '-' + calPad(d.getDate()); }
  function calDow(k){ return ['일','월','화','수','목','금','토'][new Date(k + 'T00:00:00').getDay()]; }
  function calLabel(k){ return Number(k.slice(5, 7)) + '/' + Number(k.slice(8, 10)); }
  function calIsDate(k){ return /^2026-12-(0[1-9]|[12][0-9]|3[01])$/.test(k); }
  function calToday(k){ return k === calK(new Date()); }

  /* 일차 진행률 — 메인 체크(.item.done · localStorage)를 그대로 센다 */
  function calStat(day){
    var p = document.querySelector('.panel[data-day="' + day + '"]');
    if(!p) return {done:0, total:0};
    return {done: p.querySelectorAll('.tl .item.done').length, total: p.querySelectorAll('.tl .item').length};
  }

  function calItems(day){
    var p = document.querySelector('.panel[data-day="' + day + '"]'), out = [];
    if(!p) return out;
    var nodes = p.querySelectorAll('.tl .item');
    for(var i = 0; i < nodes.length; i++){
      var n = nodes[i];
      var tEl = n.querySelector('.t'), tiEl = n.querySelector('.title'), bEl = n.querySelector('.ctop .badge');
      var tx = tiEl ? tiEl.textContent.trim() : '';
      var tm = tEl ? tEl.textContent.trim() : '';
      var type = bEl ? bEl.textContent.trim() : '';
      var tags = n.querySelectorAll('.ctop .tag'), resv = false, opt = false;
      for(var j = 0; j < tags.length; j++){
        var tv = tags[j].textContent || '';
        if(tv.indexOf('예약') >= 0) resv = true;
        if(tv.indexOf('선택') >= 0) opt = true;
      }
      if(!tx || CAL_SKIP.test(tx)) continue;
      if(type === '전철' && !resv && tx.indexOf('공항') < 0) continue;   /* 단순 이동은 뺀다(라피트·공항 이동은 남김) */
      if(type === '숙소' && !/체크인|체크아웃/.test(tx)) continue;
      out.push({key:n.getAttribute('data-key') || '', tm:tm, tx:tx, type:type, resv:resv, opt:opt,
                done:n.classList.contains('done')});
    }
    return out;
  }

  /* 예약 + 대표 일정 위주로 점수를 매겨 최대 5줄만, 보여 줄 때는 시간순 */
  function calBrief(list){
    var a = list.slice(0);
    for(var i = 0; i < a.length; i++){
      var s = CAL_SCR[a[i].type] || 10;
      if(a[i].resv) s += 50;
      if(a[i].opt) s -= 15;
      a[i].sc = s;
    }
    a.sort(function(x, y){
      if(y.sc !== x.sc) return y.sc - x.sc;
      return x.tm < y.tm ? -1 : (x.tm > y.tm ? 1 : 0);
    });
    var pick = a.slice(0, 5);
    pick.sort(function(x, y){ return x.tm < y.tm ? -1 : (x.tm > y.tm ? 1 : 0); });
    return pick;
  }

  /* 그날 꼭 챙길 것 — 1~4일차 카드 제목·날씨 칩에서 뽑는다 */
  function calTips(day){
    var p = document.querySelector('.panel[data-day="' + day + '"]');
    if(!p) return [];
    var txt = '', i, titles = p.querySelectorAll('.tl .item .title');
    for(i = 0; i < titles.length; i++) txt += ' ' + titles[i].textContent;
    var tips = [];
    if(/클리닉/.test(txt)){ tips.push('여권'); tips.push('보냉백·아이스팩'); }
    else if(/돈키호테/.test(txt)) tips.push('여권(면세)');
    if(day === 1) tips.push('eSIM 전환');
    if(day === 4) tips.push('마운자로 기내 반입');
    var w = p.querySelector('.chips .chip.w');
    if(w && /비/.test(w.textContent || '')) tips.push('우산');
    var out = [];
    for(i = 0; i < tips.length; i++) if(out.indexOf(tips[i]) < 0) out.push(tips[i]);
    return out.slice(0, 3);
  }

  function calRow(it, tab){
    return '<button class="cal-it' + (it.done ? ' done' : '') + '" type="button" data-cal-tab="' + esc(tab) +
      '" data-cal-key="' + esc(it.key) + '">' +
      '<i class="cal-td" style="background:var(--bar-' + (CAL_BAR[it.type] || 'stay') + ')"></i>' +
      '<span class="tm">' + esc(it.tm) + '</span>' +
      '<span class="tx">' + esc(it.tx) + '</span>' +
      (it.resv ? '<span class="tg">예약</span>' : '') + '</button>';
  }
  function calPreRow(it){
    return '<button class="cal-it" type="button" data-cal-tab="' + esc(it.tab) +
      '" data-cal-key="' + esc(it.key) + '">' +
      '<i class="cal-td pre"></i>' +
      '<span class="tm">' + esc(it.tm) + '</span>' +
      '<span class="tx">' + esc(it.tx) + '</span>' +
      (it.tag ? '<span class="tg">' + esc(it.tag) + '</span>' : '') + '</button>';
  }
  /* 무료취소 마감 줄 — 노란 바탕 + `마감` 태그, 누르면 그 예약 카드로 이동 */
  function calDlRow(it){
    return '<button class="cal-it dl" type="button" data-cal-tab="' + esc(it.tab) +
      '" data-cal-key="' + esc(it.key) + '">' +
      '<i class="cal-td dl"></i>' +
      '<span class="tm">' + esc(it.tm) + '</span>' +
      '<span class="tx">' + esc(it.tx) + '</span>' +
      '<span class="tg">마감</span></button>';
  }
  function calRows(k){
    var day = CAL_TRIP[k], pre = CAL_PRE[k], dl = CAL_DL[k], out = [];
    if(dl) for(var x = 0; x < dl.length; x++) out.push(calDlRow(dl[x]));
    if(day){
      var pick = calBrief(calItems(day));
      for(var i = 0; i < pick.length; i++) out.push(calRow(pick[i], String(day)));
    } else if(pre){
      for(var j = 0; j < pre.length; j++) out.push(calPreRow(pre[j]));
    }
    return out;
  }

  function calSummary(k){
    if(!calSum) return;
    var day = CAL_TRIP[k], pre = CAL_PRE[k];
    var dtxt = calLabel(k) + ' (' + calDow(k) + ')';
    var head = '', rows = [], foot = '', go = '', prog = '';
    if(day){
      var st = calStat(day);
      head = dtxt + ' · ' + (calToday(k) ? '오늘 · ' : '') + day + '일차 ' + (CAL_SUB[day] || '');
      prog = st.done + ' / ' + st.total + ' 완료';
      rows = calRows(k);
      if(!rows.length) rows.push('<div class="cal-empty">압축해서 보여 줄 일정이 없어요. ‘' + day + '일차로 이동’에서 전체를 보세요.</div>');
      var tips = calTips(day);
      if(tips.length) foot = '<div class="cal-act"><span>🎒</span><span>' + esc(tips.join(' · ')) + '</span></div>';
      go = '<button class="cal-go" type="button" data-cal-tab="' + day + '">' + day + '일차로 이동 <i>›</i></button>';
    } else if(pre){
      head = dtxt + ' · ' + (CAL_PRE_SUB[k] || '');
      rows = calRows(k);
      foot = '<div class="cal-act"><span>🎒</span><span>' + esc(CAL_PRE_TIP[k] || '') + '</span></div>';
      go = '<button class="cal-go" type="button" data-cal-tab="prep">준비·지출로 이동 <i>›</i></button>';
    } else {
      /* 일정이 없는 날 — 다른 날 일정을 끌어다 보여 주지 않고, 그날의 빈 상태만 둔다 */
      head = dtxt + (calToday(k) ? ' · 오늘' : '');
      rows = ['<div class="cal-empty">등록된 여행 일정이 없어요</div>'];
      if(k < '2026-12-08') go = '<button class="cal-go" type="button" data-cal-tab="prep">준비·지출로 이동 <i>›</i></button>';
    }
    calSum.innerHTML =
      '<div class="cal-sum-h"><div class="d"><b>' + esc(head) + '</b>' +
      (prog ? '<span>' + esc(prog) + '</span>' : '') + '</div>' + go + '</div>' +
      '<div class="cal-list">' + rows.join('') + '</div>' + foot;
  }

  function calPaint(){
    if(!calGrid || !calEl || calEl.hidden) return;
    var sel = calSel || '2026-12-08';
    var first = new Date(CAL_YEAR, CAL_MONTH - 1, 1);
    var lead = first.getDay();
    var dim = new Date(CAL_YEAR, CAL_MONTH, 0).getDate();
    var total = Math.ceil((lead + dim) / 7) * 7;
    var todayK = calK(new Date());
    var html = '';
    for(var i = 0; i < total; i++){
      var d = new Date(CAL_YEAR, CAL_MONTH - 1, 1 - lead + i);
      var k = calK(d);
      var inM = d.getMonth() === CAL_MONTH - 1;
      var cls = 'cal-d', sub = '';
      if(CAL_TRIP[k]){
        var st = calStat(CAL_TRIP[k]);
        cls += ' trip';
        if(st.total && st.done === st.total) cls += ' all';
        sub = '<span class="p">' + st.done + '/' + st.total + '</span>';
      } else if(CAL_PRE[k]){
        cls += ' pre';
        sub = '<span class="dot"></span>';
      }
      if(CAL_DL[k]) cls += ' dl';
      if(k === todayK) cls += ' today';
      if(k === sel) cls += ' sel';
      if(!inM) cls += ' out';
      html += '<button class="' + cls + '" type="button" data-cal="' + k + '"' +
        (inM ? '' : ' disabled tabindex="-1" aria-hidden="true"') +
        ' aria-label="' + (inM ? calLabel(k) + ' ' + calDow(k) + '요일' : '') + '">' +
        '<span class="n">' + d.getDate() + '</span>' + sub + '</button>';
    }
    calGrid.innerHTML = html;
    calSummary(sel);
  }

  function calRefresh(){ if(calEl && !calEl.hidden) calPaint(); }

  function calGo(tab, key){
    calClose();
    show(tab, true);
    if(!key) return;
    setTimeout(function(){
      var el = null;
      try{ el = document.querySelector('[data-key="' + key + '"]'); }catch(e){ el = null; }
      if(!el) return;
      try{ el.scrollIntoView({behavior:'smooth', block:'center'}); }catch(e){ el.scrollIntoView(); }
      el.classList.add('flash');
      setTimeout(function(){ el.classList.remove('flash'); }, 1800);
    }, 70);
  }

  function calOpen(){
    if(!calEl) return;
    var t = calK(new Date());
    calSel = calIsDate(t) ? t : '2026-12-08';   /* 오늘(12월) 우선, 12월 밖이면 12/8 */
    calEl.hidden = false;
    if(calBtn) calBtn.setAttribute('aria-expanded', 'true');
    lockPage();
    calPaint();
    var body = calEl.querySelector('.cal-body');
    if(body) body.scrollTop = 0;
  }
  function calClose(){
    if(!calEl) return;
    calEl.hidden = true;
    if(calBtn) calBtn.setAttribute('aria-expanded', 'false');
    lockPage();
  }

  if(calBtn) calBtn.addEventListener('click', function(e){ e.preventDefault(); calOpen(); });
  if(calBg) calBg.addEventListener('click', calClose);
  if(calCloseBtn) calCloseBtn.addEventListener('click', function(e){ e.preventDefault(); calClose(); });
  if(calEl) calEl.addEventListener('click', function(e){
    var t = e.target;
    if(!t || !t.closest) return;
    var go = t.closest('[data-cal-tab]');
    if(go){ e.preventDefault(); calGo(go.getAttribute('data-cal-tab'), go.getAttribute('data-cal-key') || ''); return; }
    var dd = t.closest('[data-cal]');
    if(dd){ e.preventDefault(); calSel = dd.getAttribute('data-cal'); calPaint(); }
  });

  document.addEventListener('keydown', function(e){
    if(e.key !== 'Escape') return;
    if(calEl && !calEl.hidden){ calClose(); return; }
    if(ivvEl && !ivvEl.hidden){ ivClose(); return; }
    if(qrvEl && !qrvEl.hidden){ qrViewClose(); return; }
    if(qrEl && !qrEl.hidden){ qrClose(); return; }
    if(sh && !sh.hidden){ sh.hidden = true; lockPage(); }
  });

  /* 사진·PDF 탭은 위 document 클릭 위임([data-iv])이 받는다 */

  document.addEventListener('click', function(e){
    var t = e.target;
    if(!t || !t.closest) return;
    var ivb = t.closest('[data-iv]');
    if(ivb){ e.preventDefault(); ivOpen(ivb); return; }
    var q = t.closest('[data-qr]');
    if(q){ e.preventDefault(); qrOpen(); return; }
    if(t.closest('[data-pick]')){ e.preventDefault(); qrPick(+t.closest('[data-pick]').getAttribute('data-pick')); return; }
    var dv = t.closest('[data-view]');
    if(dv){ e.preventDefault(); qrView(+dv.getAttribute('data-view')); return; }
    var dt = t.closest('.det');
    if(dt){ e.preventDefault(); var it = dt.closest('.item[data-key]'); if(it) openDetail(it); return; }
    var xd = t.closest('[data-exdel]');
    if(xd){ e.preventDefault(); exDel(xd.getAttribute('data-exdel')); return; }
  });

  var SYNC_CUTOFF = Date.parse('2026-12-08T00:00:00+09:00');
  function isSyncLocked(){ return Date.now() >= SYNC_CUTOFF; }
  function applySyncLock(){
    if(!synBtn) return false;
    var locked = isSyncLocked();
    if(locked){
      synBtn.disabled = true;
      synBtn.setAttribute('aria-disabled', 'true');
      synBtn.textContent = '🔒 동기화 종료';
      if(synSt) synSt.textContent = '여행 시작 · 동기화 잠금';
    }
    return locked;
  }

  function pullNotion(){
    if(applySyncLock()) return;
    if(!synBtn || backendOff || synBtn.getAttribute('data-busy') === '1') return;
    var prev = synSt ? synSt.textContent : '';
    setSyn('노션 확인 중…', false, true);
    fetch('api/sync', {cache:'no-store'}).then(function(r){
      if(!r.ok) throw new Error('http ' + r.status);
      var ct = (r.headers && r.headers.get && r.headers.get('content-type')) || '';
      if(ct && ct.indexOf('json') < 0) throw new Error('not json');
      return r.json();
    }).then(function(d){
      showSyncUI(true);
      var ok = applyLive(d);
      lastSync = Date.now();
      var f = whenLabel(d && d.fetched);
      if(d && d.source === 'notion'){
        setSyn(ok ? '노션 최신' + (f ? ' · ' + f : '') : '받을 내용 없음', false, false);
      } else if(d && d.source === 'cache'){
        setSyn('노션 캐시' + (f ? ' · ' + f : ''), true, false);
      } else if(d && d.readonly){
        /* 보기 전용 링크가 켜져 있으면 백엔드가 노션을 못 읽는다 → 버튼을 눌러도 새로 못 가져온다. 화면에 싣긴 시점을 같이 적어 둔다 */
        setSyn('정시 자동 반영 (공유 중)' + (f ? ' · ' + f : ''), true, false);
      } else {
        setSyn('기본 스냅샷' + (f ? ' · ' + f : ''), true, false);
      }
    }).catch(function(){
      /* 백엔드를 한 번도 못 받은 페이지(정적 호스팅)라면 동기화 UI 를 숨기고 다시 시도하지 않는다 */
      if(!window.initialData){
        backendOff = true;
        showSyncUI(false);
        return;
      }
      setSyn(prev || '오프라인 스냅샷', true, false);
    });
  }

  function whenLabel(iso){
    if(!iso) return '';
    var d = new Date(iso);
    if(isNaN(d.getTime())) return '';
    var p = function(n){ return ('0' + n).slice(-2); };
    return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }

  function initLive(){
    var d = window.initialData, ok = false;
    if(d && d.weather) applyWeather(d.weather, d.weather_short);
    if(d && (d.days || d.expenses)){
      ok = applyLive(d);
      var f = whenLabel(d.fetched);
      if(d.source === 'notion'){
        setSyn(ok ? '노션 최신' + (f ? ' · ' + f : '') : '노션 연동', false, false);
        lastSync = Date.now();
      } else if(d.source === 'cache'){
        setSyn('노션 캐시' + (f ? ' · ' + f : ''), true, false);
      } else {
        setSyn('기본 스냅샷' + (f ? ' · ' + f : ''), true, false);
      }
    } else {
      setSyn('오프라인 스냅샷', true, false);
      /* window.initialData 가 없다 = 백엔드가 없다(정적 호스팅·보기 전용 링크)일 수 있다 → 확인 전까지 감춘다 */
      if(!d) showSyncUI(false);
    }
    ensureDet();
    qrRender();
    if(!EXP_BASE) paintExpenseTotals();
    applySyncLock();
    if(synBtn) synBtn.addEventListener('click', pullNotion);
    document.addEventListener('visibilitychange', function(){
      if(document.visibilityState !== 'visible') return;
      if(Date.now() - lastWx > 600000) pullWeather();
      if(applySyncLock()) return;
      if(Date.now() - lastSync < 60000) return;
      pullNotion();
    });
    var linksTog = document.getElementById('linksTog');
    var linksGrid = document.getElementById('linksGrid');
    if(linksTog && linksGrid){
      /* 필요 링크는 매번 닫힌 채로 시작한다 — 이전에 열어 둔 상태를 복원하지 않는다 */
      linksGrid.classList.add('collapsed');
      linksGrid.hidden = true;
      linksTog.setAttribute('aria-expanded', 'false');
      linksTog.addEventListener('click', function(){
        var closed = linksGrid.classList.toggle('collapsed');
        linksGrid.hidden = closed;
        linksTog.setAttribute('aria-expanded', closed ? 'false' : 'true');
      });
    }
    /* api/load 는 노션을 부르지 않는다(공유 링크 허용을 위해) → 화면을 먼저 그리고 최신을 한 번 받아 온다 */
    if(!d || d.source !== 'notion') setTimeout(pullNotion, 60);
    setTimeout(pullWeather, 120);
  }

  initLive();
  paintDday();
  updateProgress();

  var initial = saved || (tripDay() ? String(tripDay()) : '1');
  show(initial, false);
  window.addEventListener('scroll', onScroll, {passive:true});
  onScroll();
})();
