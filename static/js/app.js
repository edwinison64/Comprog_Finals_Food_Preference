const state = { rows: [], filtered: [], page: 1, pageSize: 10, sort: 'Participant_ID', direction: 'asc', charts: {} };
const $ = (id) => document.getElementById(id);
const palette = ['#6d60d7','#57a4d8','#eba45c','#56ad91','#d77d9c','#8d9bb4','#b19be0','#72b8b1'];

function countBy(rows, key) {
  return rows.reduce((acc, row) => { const value = row[key] || 'Not specified'; acc[value] = (acc[value] || 0) + 1; return acc; }, {});
}
function topEntry(obj) { return Object.entries(obj).filter(([k]) => k !== 'Not specified').sort((a,b) => b[1]-a[1])[0] || ['—',0]; }
function chart(id, type, labels, values, options={}) {
  if (state.charts[id]) state.charts[id].destroy();
  const isDoughnut = type === 'doughnut';
  state.charts[id] = new Chart($(id), {
    type,
    data: { labels, datasets: [{ data: values, backgroundColor: isDoughnut ? palette : palette[0], borderWidth: isDoughnut ? 2 : 0, borderColor: '#fff', borderRadius: type === 'bar' ? 6 : 0, maxBarThickness: 38 }] },
    options: { responsive:true, maintainAspectRatio:false, indexAxis: options.horizontal ? 'y' : 'x', plugins:{ legend:{ display:isDoughnut, position:'bottom', labels:{ usePointStyle:true, boxWidth:7, padding:15, font:{ family:'DM Sans', size:10 } } }, tooltip:{ backgroundColor:'#20263a', padding:10, titleFont:{family:'DM Sans'}, bodyFont:{family:'DM Sans'} } }, scales: isDoughnut ? {} : { x:{ grid:{display:false}, ticks:{color:'#929bad',font:{size:9,family:'DM Sans'}} }, y:{ beginAtZero:true, grid:{color:'#f0f1f5'}, ticks:{color:'#929bad',precision:0,font:{size:9,family:'DM Sans'}} } } }
  });
}
function updateDashboard(rows) {
  const ageValues = rows.map(r => Number(r.Age)).filter(n => Number.isFinite(n) && n > 0);
  const mean = ageValues.length ? ageValues.reduce((a,b)=>a+b,0)/ageValues.length : null;
  const foods = countBy(rows,'Food'), juices = countBy(rows,'Juice'), genders = countBy(rows,'Gender'), desserts = countBy(rows,'Dessert'), nationalities = countBy(rows,'Nationality');
  const [foodName,foodCount] = topEntry(foods), [juiceName,juiceCount] = topEntry(juices);
  $('total-stat').textContent = rows.length.toLocaleString();
  $('average-age').textContent = mean === null ? '—' : mean.toFixed(1);
  $('top-food').textContent = foodName; $('top-food-count').textContent = `${foodCount} responses`;
  $('top-juice').textContent = juiceName; $('top-juice-count').textContent = `${juiceCount} responses`;
  chart('food-chart','bar',Object.keys(foods),Object.values(foods));
  chart('juice-chart','doughnut',Object.keys(juices),Object.values(juices));
  chart('gender-chart','doughnut',Object.keys(genders),Object.values(genders));
  chart('dessert-chart','bar',Object.keys(desserts),Object.values(desserts));
  const topNats = Object.entries(nationalities).sort((a,b)=>b[1]-a[1]).slice(0,12);
  chart('nationality-chart','bar',topNats.map(x=>x[0]),topNats.map(x=>x[1]),{horizontal:true});
  const foodPct = rows.length ? Math.round(foodCount/rows.length*100) : 0;
  const juicePct = rows.length ? Math.round(juiceCount/rows.length*100) : 0;
  const [dessertName,dessertCount] = topEntry(desserts);
  const [genderName,genderCount] = topEntry(genders);
  const [nationalityName,nationalityCount] = topEntry(nationalities);
  const insightLines = [
    `<b>${foodName}</b> is the most selected food option (${foodCount} responses, ${foodPct}% of this view).`,
    `<b>${juiceName}</b> leads drink preferences with ${juiceCount} responses (${juicePct}%).`,
    `<b>${dessertName}</b> is the most common dessert response (${dessertCount} responses).`,
    `<b>${nationalityName}</b> has the most respondents (${nationalityCount}); <b>${genderName}</b> is the largest gender group (${genderCount}).`
  ];
  $('insights').innerHTML = insightLines.map(t=>`<div class="insight-item">${t}</div>`).join('');
}
function fillNationalityOptions() {
  const values = [...new Set(state.rows.map(r=>r.Nationality).filter(Boolean).map(String))].sort((a,b)=>a.localeCompare(b));
  ['dashboard-nationality','filter-nationality'].forEach(id=>{
    const select=$(id), current=select.value;
    select.innerHTML = '<option value="ALL">All nationalities</option>';
    values.forEach(value=>{ const opt=document.createElement('option'); opt.value=value; opt.textContent=value; select.appendChild(opt); });
    if (values.includes(current)) select.value=current;
  });
}
function applyDashboardFilter() {
  const value=$('dashboard-nationality').value;
  updateDashboard(value==='ALL'?state.rows:state.rows.filter(r=>r.Nationality===value));
}
function applyExplorerFilters() {
  const q=$('search-input').value.trim().toLowerCase(), gender=$('filter-gender').value, nationality=$('filter-nationality').value, food=$('filter-food').value, juice=$('filter-juice').value;
  state.filtered=state.rows.filter(r=>{
    const matchesSearch=!q || [r.Participant_ID,r.Nationality,r.Timestamp].some(v=>String(v??'').toLowerCase().includes(q));
    return matchesSearch && (gender==='ALL'||r.Gender===gender) && (nationality==='ALL'||r.Nationality===nationality) && (food==='ALL'||r.Food===food) && (juice==='ALL'||r.Juice===juice);
  });
  const key=state.sort, dir=state.direction==='asc'?1:-1;
  state.filtered.sort((a,b)=>{const av=a[key]??'',bv=b[key]??'';const an=Number(av),bn=Number(bv);return (av!==''&&bv!==''&&Number.isFinite(an)&&Number.isFinite(bn)?an-bn:String(av).localeCompare(String(bv),undefined,{numeric:true,sensitivity:'base'}))*dir;});
  state.page=1; renderTable();
}
function renderTable() {
  const total=state.filtered.length, pages=Math.max(1,Math.ceil(total/state.pageSize)), start=(state.page-1)*state.pageSize, shown=state.filtered.slice(start,start+state.pageSize);
  const tbody=$('table-body'); tbody.replaceChildren();
  if (!shown.length) { const tr=document.createElement('tr'),td=document.createElement('td');td.colSpan=8;td.className='empty-cell';td.textContent='No responses match your filters.';tr.appendChild(td);tbody.appendChild(tr); }
  shown.forEach(row=>{
    const tr=document.createElement('tr');
    ['Participant_ID','Nationality','Gender','Age','Food','Juice','Dessert','Timestamp'].forEach((key,index)=>{
      const td=document.createElement('td'); td.textContent=row[key]??'—';
      if(index===0)td.className='id-cell'; if(index===4||index===5||index===6){const span=document.createElement('span');span.className='choice-pill';span.textContent=row[key]??'—';td.replaceChildren(span);} tr.appendChild(td);
    }); tbody.appendChild(tr);
  });
  $('result-count').textContent=total.toLocaleString(); $('page-info').textContent=total?`Showing ${start+1}–${Math.min(start+state.pageSize,total)} of ${total} records`:'Showing 0 records';
  $('prev-page').disabled=state.page<=1; $('next-page').disabled=state.page>=pages;
}
async function loadData() {
  $('refresh-btn').disabled=true;
  try { const response=await fetch('/api/preferences'); if(!response.ok)throw new Error('Could not load data.'); state.rows=await response.json(); fillNationalityOptions(); applyDashboardFilter(); applyExplorerFilters(); }
  catch(error){$('insights').textContent=error.message;}
  finally{$('refresh-btn').disabled=false;}
}
function showView(name) {
  document.querySelectorAll('.view').forEach(el=>el.classList.toggle('active',el.id===`${name}-view`));
  document.querySelectorAll('.nav-link').forEach(el=>el.classList.toggle('active',el.dataset.view===name));
  $('page-title').textContent=name==='dashboard'?'Analytics overview':'Data explorer';
}
function exportCSV() {
  const cols=['Timestamp','Participant_ID','Gender','Nationality','Age','Food','Juice','Dessert'];
  const quote=v=>`"${String(v??'').replaceAll('"','""')}"`;
  const csv=[cols.join(','),...state.filtered.map(row=>cols.map(c=>quote(row[c])).join(','))].join('\r\n');
  const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8;'})); const a=document.createElement('a');a.href=url;a.download='food_preference_filtered.csv';a.click();URL.revokeObjectURL(url);
}
document.querySelectorAll('.nav-link').forEach(btn=>btn.addEventListener('click',()=>showView(btn.dataset.view)));
$('dashboard-nationality').addEventListener('change',applyDashboardFilter);
['search-input','filter-gender','filter-nationality','filter-food','filter-juice'].forEach(id=>$(id).addEventListener(id==='search-input'?'input':'change',applyExplorerFilters));
$('clear-filters').addEventListener('click',()=>{['search-input'].forEach(id=>$(id).value='');['filter-gender','filter-nationality','filter-food','filter-juice'].forEach(id=>$(id).value='ALL');applyExplorerFilters();});
document.querySelectorAll('th button[data-sort]').forEach(btn=>btn.addEventListener('click',()=>{if(state.sort===btn.dataset.sort)state.direction=state.direction==='asc'?'desc':'asc';else{state.sort=btn.dataset.sort;state.direction='asc';}applyExplorerFilters();}));
$('prev-page').addEventListener('click',()=>{if(state.page>1){state.page--;renderTable();}});$('next-page').addEventListener('click',()=>{state.page++;renderTable();});$('export-btn').addEventListener('click',exportCSV);$('refresh-btn').addEventListener('click',loadData);
$('show-add-form').addEventListener('click',()=>$('add-panel').classList.remove('hidden'));$('close-add-form').addEventListener('click',()=>$('add-panel').classList.add('hidden'));
$('preference-form').addEventListener('submit',async event=>{
  event.preventDefault(); const message=$('form-message'),button=event.submitter; message.textContent='Saving…';button.disabled=true;
  const payload=Object.fromEntries(new FormData(event.currentTarget).entries());
  try{const response=await fetch('/api/preferences',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});const result=await response.json();if(!response.ok)throw new Error(result.error||'Unable to save response.');event.currentTarget.reset();message.style.color='#3e9c7d';message.textContent=`Saved as ${result.Participant_ID}.`;await loadData();}
  catch(error){message.style.color='#c05b5b';message.textContent=error.message;}finally{button.disabled=false;}
});
loadData();
