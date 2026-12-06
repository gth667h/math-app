// Run through the local development harness. No production code depends on this file.
(async () => {
  const results = [], assert = (condition, name) => {if (!condition) throw new Error(name);results.push(name);};
  const click = (action,value) => {const node=[...document.querySelectorAll('#spanishArea [data-action]')].find(b=>b.dataset.action===action && (value===undefined || b.dataset.value===value));if(!node)throw new Error('Missing button '+action+' '+value);node.click();};
  const tick = () => new Promise(resolve=>setTimeout(resolve,0));
  try {
    localStorage.removeItem('math-app.spanish.v1');
    const testState={attempts:0,reviews:{}};
    SpanishCore.grade(testState,'wrong',false,0);
    for(let i=0;i<4;i++) SpanishCore.grade(testState,'filler'+i,true,0);
    assert(!SpanishCore.isDue(testState.reviews.wrong,testState,0),'Wrong is not due after four other grades');
    SpanishCore.grade(testState,'fifth',true,0);
    assert(SpanishCore.isDue(testState.reviews.wrong,testState,0),'Wrong is due after five other grades');
    const setState={attempts:0,reviews:{}};
    SpanishCore.gradeMany(setState,['verb1','verb2','verb3'],false,0);
    assert(setState.attempts===1,'A three-verb set counts as one graded question');
    assert(['verb1','verb2','verb3'].every(id=>setState.reviews[id].dueAttempt===6),'All wrong verbs return after five more grades');
    const jan31=new Date(2026,0,31,10).getTime(), feb28=new Date(2026,1,28,10).getTime();
    assert(SpanishCore.nextMonth(jan31)===feb28,'Monthly scheduling clamps January 31 to February 28');
    SpanishCore.grade(testState,'right',true,jan31);
    assert(!SpanishCore.isDue(testState.reviews.right,testState,feb28-1),'Right is excluded before monthly due date');
    assert(SpanishCore.isDue(testState.reviews.right,testState,feb28),'Right is eligible on monthly due date');
    const seed=await (await fetch('spanish-data.json')).json();
    assert(seed.extraVerbs.length===13,'Thirteen additional verbs are bundled');
    assert(seed.tabs.find(t=>t.key==='conjugations').rows.every(r=>r.slice(3,8).length===5&&r.slice(3,8).every(Boolean)),'Every tense has five subject slots');
    const originalFetch=window.fetch.bind(window);
    window.fetch=async (url,options)=>{
      if(String(url).includes('mymemory'))return {ok:true,json:async()=>({responseStatus:200,responseData:{translatedText:'Hoy caminé al parque.'}})};
      if(String(url).includes('docs.google.com')) {
        const id=Number(new URL(url).searchParams.get('gid')),tab=seed.tabs.find(t=>t.id===id);
        const rows = tab.key === 'conjugations' ? tab.rows.slice(0,7) : tab.rows;
        const csv=[tab.headers,...rows].map(r=>r.map(v=>'"'+v.replace(/"/g,'""')+'"').join(',')).join('\r\n');
        return {ok:true,text:async()=>csv};
      }
      return originalFetch(url,options);
    };
    await SpanishApp.open();
    assert(document.querySelectorAll('[data-action="mode"]').length===8,'All eight Spanish modes are shown');
    for(const kind of ['sentences','nouns','adjectives','pronouns','conjunctions','adverbs']) {
      click('mode',kind);click('select',kind);click('reveal');
      assert(!document.getElementById('spGrades').classList.contains('hidden'),kind+' reveals answer and grading');
      click('right');click('right');
      const saved=JSON.parse(localStorage.getItem('math-app.spanish.v1'));
      assert(saved.attempts===results.filter(x=>x.endsWith('reveals answer and grading')).length,'Double grading is prevented for '+kind);
      click('cardBack');click('home');
    }
    click('mode','reverse');click('select','reverse');click('reveal');
    assert(document.getElementById('spAnswer').textContent.includes('how was your weekend?'),'Spanish to English uses the shared sentence list');
    click('cardBack');click('home');click('mode','verbs');
    const pick = (id,value) => {const select=document.getElementById(id);select.value=value;select.dispatchEvent(new Event('change',{bubbles:true}));};
    const verbList = [...document.getElementById('spVerb0').options].slice(1).map(o=>o.value);
    assert(verbList.slice(0,18).join(' ')==='ser estar tener hacer ir querer poder decir saber ver dar venir salir poner llegar hablar aprender enseñar','Requested verbs appear first, even with an incomplete workbook');
    assert(verbList.length===21,'Previous verbs remain available without duplicates');
    pick('spVerb0','hacer');
    for(const tense of ['present','preterit','imperfect','future','imperative','perfect','progressive']) {
      click('tense',tense);
      assert(document.querySelector('#spanishArea .question').textContent.includes('hacer'),tense+' prompts the selected verb');
      click('reveal');
      assert(document.querySelectorAll('.sp-table tbody tr').length===5,tense+' shows five subject rows');
      click('cardBack');
      assert(document.getElementById('spVerb0').value==='hacer',tense+' retains the verb when going back');
    }
    click('verbMode','multiple');
    pick('spVerb0','hablar');pick('spTense','imperfect');
    const group = ['hablar','tener','enseñar'];
    for(let count=1;count<=3;count++) {
      if(count>1) pick('spVerb'+(count-1),group[count-1]);
      assert([...document.getElementById('spVerb2').options].find(o=>o.value==='hablar').disabled,'Duplicate verb is disabled');
      click('tense','');click('reveal');
      assert([...document.querySelectorAll('.sp-verb-block h4 span')].map(x=>x.textContent).join(' ')===group.slice(0,count).join(' '),'Reveals exactly the '+count+' selected verbs');
      assert(document.querySelectorAll('.sp-table tbody tr').length===count*5,'Five subjects per verb');
      assert(document.getElementById('spAnswer').textContent.includes('hablábamos'),'Regular imperfect plural is correct');
      const attemptsBefore=JSON.parse(localStorage.getItem('math-app.spanish.v1')).attempts;
      click('right');
      assert(JSON.parse(localStorage.getItem('math-app.spanish.v1')).attempts===attemptsBefore+1,'Set counts as one attempt');
      click('cardBack');
      assert(document.getElementById('spTense').value==='imperfect' && document.getElementById('spVerb'+(count-1)).value===group[count-1],'Back retains tense and picks');
    }
    click('addVerb');
    document.getElementById('spNewVerb').value='  COMER  ';
    document.getElementById('spVerbMeaning').value='eat';
    pick('spNewTense','present');
    click('saveVerb');await tick();
    assert(document.getElementById('spStatus').textContent.includes('Enter all'), 'Incomplete forms are not saved');
    ['como','comes','come','comemos','comen'].forEach((form,i)=>{document.getElementById('spForm'+i).value=form;});
    click('saveVerb');
    assert(document.getElementById('spVerb0').value==='comer','The new normalized verb is selected in the multi-verb picker');
    click('verbMode','single');
    assert(document.querySelector('[data-action="tense"][data-value="future"]').disabled,'Missing tenses cannot be practiced');
    click('tense','present');click('reveal');
    assert(document.getElementById('spAnswer').textContent.includes('comemos'),'Manually entered forms are revealed');
    click('right');
    const custom = JSON.parse(localStorage.getItem('math-app.spanish.v1'));
    assert(custom.additions.some(x=>x.spanish==='comer') && Boolean(custom.reviews[SpanishCore.key('customVerb','comer','present')]), 'Custom verb and grade are persisted');
    click('cardBack');click('home');
    const file = new File([JSON.stringify({version:1,attempts:0,additions:[{kind:'verbs',english:'eat',spanish:'comer',tense:'imperative',forms:['—','come','coma','comamos','coman']}],reviews:{}})],'backup.json');
    const transfer = new DataTransfer();
    transfer.items.add(file);
    const input = document.getElementById('spImport');
    input.files = transfer.files;
    input.dispatchEvent(new Event('change',{bubbles:true}));
    for(let i=0;i<20 && !document.getElementById('spStatus').textContent.includes('merged');i++) await new Promise(resolve=>setTimeout(resolve,25));
    click('mode','verbs');pick('spVerb0','comer');click('tense','imperative');click('reveal');
    assert(document.getElementById('spAnswer').textContent.includes('comamos'),'Restored verb tense is available alongside the saved tense');
    click('cardBack');click('home');click('mode','sentences');document.getElementById('spNew').value='Today I walked to the park.';click('translateNew','sentences');await tick();
    assert(document.getElementById('spAnswer').textContent.includes('Hoy caminé al parque.'),'New sentence is translated and revealed');
    assert(JSON.parse(localStorage.getItem('math-app.spanish.v1')).additions.filter(x=>x.kind==='sentences').length===1,'New sentence is saved automatically');
    click('wrong');click('cardBack');click('home');click('mode','sentences');document.getElementById('spNew').value='  TODAY I WALKED TO THE PARK.  ';click('translateNew','sentences');await tick();
    assert(JSON.parse(localStorage.getItem('math-app.spanish.v1')).additions.filter(x=>x.kind==='sentences').length===1,'Adding the same normalized English entry does not duplicate it');
    click('cardBack');click('home');click('mode','nouns');document.getElementById('spNew').value='unavailable translation';window.fetch=async(url,options)=>String(url).includes('mymemory')?{ok:true,json:async()=>({responseStatus:429})}:originalFetch(url,options);click('translateNew','nouns');await tick();
    assert(Boolean(document.getElementById('spManual')),'Translation failures offer manual entry');
    document.getElementById('spManual').value='traducción manual';click('manual','nouns');assert(document.getElementById('spAnswer').textContent.includes('traducción manual'),'Manual translation saves and reveals');
    click('cardBack');click('home');click('exit');
    assert(!document.getElementById('menu').classList.contains('hidden'),'Back to Math restores the existing menu');
    startMode('m2x1');assert(document.getElementById('question').textContent.includes('×'),'Existing multiplication still runs');backToMenu();
    await fetch('/test-report',{method:'POST',body:JSON.stringify({passed:results.length,results})});
  } catch(error) {await fetch('/test-report',{method:'POST',body:JSON.stringify({passed:results.length,results,error:error.stack})});}
})();
