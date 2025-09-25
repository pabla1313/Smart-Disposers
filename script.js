'use strict';

document.addEventListener('DOMContentLoaded', () => {
  // THEME
  const docHtml = document.documentElement;
  const themeToggle = document.getElementById('themeToggle');
  const savedTheme = localStorage.getItem('theme') || 'light';
  docHtml.setAttribute('data-theme', savedTheme);
  themeToggle?.addEventListener('click', () => {
    const next = docHtml.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
    docHtml.setAttribute('data-theme', next);
    localStorage.setItem('theme', next);
  });

  // VIEWS
  const views = {
    user: document.getElementById('userDashView'),
    municipal: document.getElementById('municipalDashView'),
    admin: document.getElementById('adminDashView'),
    adminAnalytics: document.getElementById('adminAnalyticsView'),
  };
  const buttons = {
    user: document.getElementById('userDashBtn'),
    municipal: document.getElementById('municipalDashBtn'),
    admin: document.getElementById('adminDashBtn'),
    adminAnalytics: document.getElementById('adminAnalyticsBtn'),
  };
  function setActiveButton(btn){ Object.values(buttons).forEach(b=>b?.classList.toggle('active', b===btn)); }
  function switchView(key){
    Object.entries(views).forEach(([k,el])=>el?.classList.toggle('active', k===key));
    localStorage.setItem('active_view', key);
    if (key==='adminAnalytics') setTimeout(renderCharts, 0);
  }
  buttons.user?.addEventListener('click', ()=>{ switchView('user'); setActiveButton(buttons.user); });
  buttons.municipal?.addEventListener('click', ()=>{ switchView('municipal'); setActiveButton(buttons.municipal); });
  buttons.admin?.addEventListener('click', ()=>{ switchView('admin'); setActiveButton(buttons.admin); });
  buttons.adminAnalytics?.addEventListener('click', ()=>{ switchView('adminAnalytics'); setActiveButton(buttons.adminAnalytics); });

  const initialView = localStorage.getItem('active_view') || 'user';
  switchView(initialView);
  setActiveButton(buttons[initialView]);

  // GLOBAL MODAL
  const modal = document.getElementById('modal');
  const modalTitle = document.getElementById('modalTitle');
  const modalContent = document.getElementById('modalContent');
  const modalConfirm = document.getElementById('modalConfirm');
  const modalCancel = document.getElementById('modalCancel');
  let onConfirm = null;
  function showModal(title, html, cb){
    modalTitle.textContent = title;
    modalContent.innerHTML = html;
    onConfirm = typeof cb === 'function' ? cb : null;
    modal.classList.add('active'); modal.setAttribute('aria-hidden','false');
  }
  function hideModal(){ modal.classList.remove('active'); modal.setAttribute('aria-hidden','true'); onConfirm=null; }
  modalConfirm?.addEventListener('click', ()=>{ if (onConfirm) onConfirm(); hideModal(); });
  modalCancel?.addEventListener('click', hideModal);
  modal?.addEventListener('click', (e)=>{ if (e.target===modal) hideModal(); });

  // CERTIFICATE MODAL
  const certModal = document.getElementById('certificateModal');
  const certBody = document.getElementById('certificateBody');
  document.getElementById('certClose')?.addEventListener('click', ()=>{ certModal.classList.remove('active'); certModal.setAttribute('aria-hidden','true'); });
  document.getElementById('certDownload')?.addEventListener('click', ()=>window.print());
  function openCertificate(userName, courseTitle, xp){
    const date = new Date().toLocaleDateString();
    certBody.innerHTML = `
      <div class="certificate">
        <h1>Certificate of Completion</h1>
        <p>This certifies that</p>
        <h2>${userName}</h2>
        <p>has successfully completed</p>
        <h3>${courseTitle}</h3>
        <p>on ${date}</p>
        <p>XP Awarded: ${xp}</p>
      </div>
    `;
    certModal.classList.add('active'); certModal.setAttribute('aria-hidden','false');
  }

  // DEMO USER
  const currentUserId = localStorage.getItem('demo_user_id') || (()=>{ const id='U'+Math.random().toString(36).slice(2,8).toUpperCase(); localStorage.setItem('demo_user_id',id); return id; })();
  const currentUserName = 'Citizen ' + currentUserId.slice(-4);

  // STATE
  const DEFAULT = {
    courses: [
      { id:'waste101', title:'Waste Segregation 101', xp:50, active:true,
        modules:['Wet vs Dry','E‑waste Basics','Compost Guide'],
        quiz:{ questions:[ {q:'Which goes to dry waste?',options:['Veg peels','Cardboard','Food leftovers'],a:1},
                           {q:'Batteries are?',options:['Organic','E‑waste','Wet'],a:1}], pass:2 } },
      { id:'recycle201', title:'Advanced Recycling', xp:80, active:true,
        modules:['Plastics Codes','Glass & Metal'],
        quiz:{ questions:[ {q:'PET is which code?',options:['1','5','7'],a:0}], pass:1 } }
    ],
    enrollments:{}, users:{}, complaints:[],
    vehicles:[ {id:'V1',lat:28.4595,lng:77.0266}, {id:'V2',lat:28.7041,lng:77.1025} ],
    bins:[ {id:'B101',lat:28.4700,lng:77.0300,fill:32}, {id:'B205',lat:28.4800,lng:77.0200,fill:86}, {id:'B310',lat:28.7000,lng:77.1100,fill:65} ],
    metrics:{ enrolled:0, completed:0, certificates:0 },
    adminAnns: [],
    wasteOps: []
  };
  function loadState(){
    const s = JSON.parse(localStorage.getItem('sdp_state')||'null');
    if (!s){
      const init = structuredClone(DEFAULT);
      init.courses.forEach(c=>init.enrollments[c.id]={enrolled:[],completed:[],certs:[]});
      init.users[currentUserId]={ xp:0, level:1, badges:[], progress:{}, points:0, wallet:[] };
      localStorage.setItem('sdp_state', JSON.stringify(init));
      return init;
    }
    if (!s.users[currentUserId]) s.users[currentUserId]={ xp:0, level:1, badges:[], progress:{}, points:0, wallet:[] };
    s.enrollments=s.enrollments||{}; s.courses.forEach(c=>{ if(!s.enrollments[c.id]) s.enrollments[c.id]={enrolled:[],completed:[],certs:[]}; });
    s.adminAnns=s.adminAnns||[]; s.wasteOps=s.wasteOps||[];
    return s;
  }
  let STATE = loadState();
  function saveState(){ localStorage.setItem('sdp_state', JSON.stringify(STATE)); }

  // HELPERS
  function addXP(uid, n){ const u=STATE.users[uid]; u.xp=(u.xp||0)+n; const newLevel=Math.floor(u.xp/100)+1; if(newLevel>(u.level||1)){u.level=newLevel; showModal('Level Up!', `Reached Level ${u.level}`, ()=>{});} }
  function awardBadge(uid, name){ const u=STATE.users[uid]; u.badges=u.badges||[]; if(!u.badges.includes(name)) u.badges.push(name); }
  function updateUserProgressUI(){
    const u=STATE.users[currentUserId];
    const xpEl=document.getElementById('uXP');
    const lvlEl=document.getElementById('uLevel');
    const badgesEl=document.getElementById('uBadges');
    const ptsEl=document.getElementById('uPoints');
    if (xpEl) xpEl.textContent = u.xp||0;
    if (lvlEl) lvlEl.textContent = u.level||1;
    if (badgesEl) badgesEl.innerHTML = (u.badges||[]).map(b=>`<li><span>${b}</span></li>`).join('');
    if (ptsEl) ptsEl.textContent = u.points||0;
  }

  // USER: COURSES
  const userCoursesList = document.getElementById('userCoursesList');
  const courseWorkArea = document.getElementById('courseWorkArea');
  function ensureEnroll(courseId){
    const en=STATE.enrollments[courseId];
    if(!en.enrolled.includes(currentUserId)){
      en.enrolled.push(currentUserId);
      STATE.metrics.enrolled++;
    }
  }
  function renderUserCourses(){
    if(!userCoursesList) return;
    userCoursesList.innerHTML='';
    STATE.courses.filter(c=>c.active).forEach(c=>{
      const uProg=STATE.users[currentUserId].progress[c.id]||{modules:{},completed:false};
      const pct=Math.round((Object.keys(uProg.modules).length/c.modules.length)*100);
      const li=document.createElement('li');
      li.innerHTML=`
        <span>${c.title}</span>
        <div style="display:flex;align-items:center;gap:.5rem">
          <div class="progress" style="width:140px"><span style="width:${pct}%"></span></div>
          <button data-id="${c.id}" class="secondary">${uProg.completed?'View':'Continue'}</button>
        </div>`;
      userCoursesList.appendChild(li);
    });
    userCoursesList.querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>openCourseForUser(b.dataset.id)));
  }
  function openCourseForUser(courseId){
    const c=STATE.courses.find(x=>x.id===courseId); if(!c||!courseWorkArea) return;
    ensureEnroll(courseId);
    const uProg=STATE.users[currentUserId].progress[courseId]||{modules:{},completed:false};
    courseWorkArea.innerHTML=`
      <h3>${c.title}</h3>
      <div class="progress"><span style="width:${Math.round((Object.keys(uProg.modules).length/c.modules.length)*100)}%"></span></div>
      <ul class="list" id="moduleList">
        ${c.modules.map((t,idx)=>`
          <li><span>${t}</span><button data-idx="${idx}" data-cid="${c.id}" ${uProg.modules[idx]?'disabled':''}>${uProg.modules[idx]?'Done':'Complete'}</button></li>
        `).join('')}
      </ul>
      <button id="startQuiz">Take Quiz</button>`;
    courseWorkArea.querySelectorAll('#moduleList button').forEach(b=>b.addEventListener('click',()=>completeModule(c.id,Number(b.dataset.idx))));
    courseWorkArea.querySelector('#startQuiz').addEventListener('click',()=>startQuiz(c));
  }
  function completeModule(courseId, idx){
    const u=STATE.users[currentUserId];
    u.progress[courseId]=u.progress[courseId]||{modules:{},completed:false};
    if(!u.progress[courseId].modules[idx]){
      u.progress[courseId].modules[idx]=true;
      addXP(currentUserId,10);
      saveState(); updateUserProgressUI(); openCourseForUser(courseId); renderUserCourses();
    }
  }
  function startQuiz(course){
    if(!courseWorkArea) return;
    courseWorkArea.innerHTML=`
      <h3>Quiz: ${course.title}</h3>
      ${course.quiz.questions.map((q,qi)=>`
        <div class="card" style="padding:1rem;margin:.5rem 0">
          <p>${q.q}</p>
          ${q.options.map((opt,i)=>`
            <label style="display:block;margin:.25rem 0"><input type="radio" name="q${qi}" value="${i}"/> ${opt}</label>
          `).join('')}
        </div>`).join('')}
      <button id="submitQuiz">Submit</button>`;
    courseWorkArea.querySelector('#submitQuiz').addEventListener('click',()=>{
      let score=0;
      course.quiz.questions.forEach((q,qi)=>{
        const sel=courseWorkArea.querySelector(`input[name="q${qi}"]:checked`);
        if(sel && Number(sel.value)===q.a) score++;
      });
      if(score>=course.quiz.pass) completeCourseForUser(course);
      else showModal('Quiz Result', `Score: ${score}/${course.quiz.questions.length}. Try again!`, ()=>{});
    });
  }
  function completeCourseForUser(course){
    const u=STATE.users[currentUserId];
    u.progress[course.id]=u.progress[course.id]||{modules:{}};
    if(!u.progress[course.id].completed){
      u.progress[course.id].completed=true;
      addXP(currentUserId,course.xp);
      awardBadge(currentUserId,`Completed: ${course.title}`);
      const en=STATE.enrollments[course.id];
      if(!en.completed.includes(currentUserId)) en.completed.push(currentUserId);
      if(!en.certs.includes(currentUserId)){ en.certs.push(currentUserId); STATE.metrics.certificates++; }
      STATE.metrics.completed++;
      saveState(); updateUserProgressUI(); renderUserCourses();
    }
    openCertificate(currentUserName, course.title, course.xp);
  }

  // USER: REWARDS & REDEEM
  const REWARD_RULES = { verify:+50, reject:-20 };
  function updateWalletUI(){
    const u=STATE.users[currentUserId];
    const pts=document.getElementById('uPoints');
    const list=document.getElementById('walletHistory');
    if(pts) pts.textContent = u.points||0;
    if(list) list.innerHTML = (u.wallet||[]).map(w=>`<li><span>${new Date(w.ts).toLocaleString()}</span><span>${w.note}</span><span>${w.delta>0?'+':''}${w.delta}</span></li>`).join('');
  }
  const REDEEMS = { fert5:{cost:100,note:'5% off Bio-fertilizer'}, manure10:{cost:180,note:'10% off Manure'}, bin1000:{cost:1000,note:'Free Compost Bin'} };
  document.getElementById('redeemList')?.addEventListener('click',(e)=>{
    const btn=e.target.closest('button[data-redeem]'); if(!btn) return;
    const key=btn.dataset.redeem; const item=REDEEMS[key]; const u=STATE.users[currentUserId];
    if((u.points||0)<item.cost){ showModal('Not enough points', `Need ${item.cost} points to redeem ${item.note}.`, ()=>{}); return; }
    showModal('Confirm Redeem', `Redeem "${item.note}" for ${item.cost} points?`, ()=>{
      u.points-=item.cost; u.wallet=u.wallet||[]; u.wallet.unshift({ts:Date.now(), delta:-item.cost, note:`Redeemed: ${item.note}`});
      saveState(); updateWalletUI();
    });
  });

  // USER: COMPLAINTS
  const myComplaintForm = document.getElementById('myComplaintForm');
  const myComplaintsTableBody = document.querySelector('#myComplaintsTable tbody');
  let pendingGeo={lat:null,lng:null};
  document.getElementById('geoCapture')?.addEventListener('click', ()=>{
    if(!navigator.geolocation){ showModal('Geolocation','Geolocation not supported.',()=>{}); return; }
    navigator.geolocation.getCurrentPosition(pos=>{
      pendingGeo.lat=pos.coords.latitude; pendingGeo.lng=pos.coords.longitude;
      const out=document.getElementById('geoOut'); if(out) out.textContent=`Lat ${pendingGeo.lat.toFixed(5)}, Lng ${pendingGeo.lng.toFixed(5)}`;
    }, err=> showModal('Geolocation', `Failed: ${err.message}`, ()=>{}));
  });
  function readFileAsDataURL(file){ return new Promise((res,rej)=>{ const r=new FileReader(); r.onload=()=>res(r.result); r.onerror=rej; r.readAsDataURL(file); }); }
  myComplaintForm?.addEventListener('submit', async (e)=>{
    e.preventDefault();
    const title=document.getElementById('cmpTitle').value.trim();
    const desc=document.getElementById('cmpDesc').value.trim();
    let location=document.getElementById('cmpLocation').value.trim();
    const file=document.getElementById('cmpPhoto').files[0]; let photoDataUrl=null; if(file) photoDataUrl=await readFileAsDataURL(file);
    const id='C'+Date.now().toString().slice(-6);
    if(!location && pendingGeo.lat && pendingGeo.lng) location=`Lat ${pendingGeo.lat.toFixed(5)}, Lng ${pendingGeo.lng.toFixed(5)}`;
    const rec={ id, userId:currentUserId, title, desc, location, lat:pendingGeo.lat, lng:pendingGeo.lng, status:'New', photoDataUrl, verified:false, rejected:false };
    STATE.complaints.unshift(rec); saveState(); renderMyComplaints(); renderAllComplaints(); renderCharts();
    myComplaintForm.reset(); pendingGeo={lat:null,lng:null}; const out=document.getElementById('geoOut'); if(out) out.textContent='No location captured';
    showModal('Submitted','Complaint submitted to municipality.',()=>{});
  });
  function renderMyComplaints(){
    if(!myComplaintsTableBody) return;
    const mine=STATE.complaints.filter(c=>c.userId===currentUserId);
    myComplaintsTableBody.innerHTML = mine.map(c=>`
      <tr>
        <td>${c.id}</td><td>${c.title}</td><td>${c.location||'-'}</td>
        <td class="${c.status==='Resolved'?'status-resolved':c.status==='In Progress'?'status-progress':'status-new'}">${c.status}</td>
        <td>${c.photoDataUrl?`<a href="${c.photoDataUrl}" target="_blank">View</a>`:'-'}</td>
      </tr>`).join('');
  }

  // ADMIN: COURSES + ENROLLMENTS + ANNS
  const courseAdminForm=document.getElementById('courseAdminForm');
  const adminCourseList=document.getElementById('adminCourseList');
  const enrollmentTableBody=document.querySelector('#enrollmentTable tbody');
  function renderAdminCourses(){
    if(!adminCourseList) return;
    adminCourseList.innerHTML='';
    STATE.courses.forEach(c=>{
      const li=document.createElement('li');
      li.innerHTML=`<span>${c.title} (${c.active?'Active':'Inactive'})</span>
        <div>
          <button data-cid="${c.id}" data-act="toggle" class="secondary">${c.active?'Deactivate':'Activate'}</button>
          <button data-cid="${c.id}" data-act="edit">Edit</button>
          <button data-cid="${c.id}" data-act="delete">Delete</button>
        </div>`;
      adminCourseList.appendChild(li);
    });
    adminCourseList.querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>{
      const cid=b.dataset.cid, act=b.dataset.act;
      if(act==='toggle'){ const c=STATE.courses.find(x=>x.id===cid); c.active=!c.active; saveState(); renderAdminCourses(); renderUserCourses(); renderEnrollmentAnalytics(); renderCharts(); }
      if(act==='edit'){ const c=STATE.courses.find(x=>x.id===cid);
        document.getElementById('courseTitle').value=c.title;
        document.getElementById('courseXP').value=c.xp;
        document.getElementById('courseModules').value=c.modules.join(', ');
        document.getElementById('courseQuiz').value=JSON.stringify(c.quiz.questions);
      }
      if(act==='delete'){ showModal('Delete Course','Are you sure?',()=>{ STATE.courses=STATE.courses.filter(x=>x.id!==cid); delete STATE.enrollments[cid]; saveState(); renderAdminCourses(); renderUserCourses(); renderEnrollmentAnalytics(); renderCharts(); }); }
    }));
  }
  courseAdminForm?.addEventListener('submit',(e)=>{
    e.preventDefault();
    const title=document.getElementById('courseTitle').value.trim();
    const xp=Number(document.getElementById('courseXP').value);
    const modules=document.getElementById('courseModules').value.split(',').map(s=>s.trim()).filter(Boolean);
    let questions; try{ questions=JSON.parse(document.getElementById('courseQuiz').value); }catch(err){ showModal('Invalid Quiz JSON','Provide a valid JSON array.',()=>{}); return; }
    const id=title.toLowerCase().replace(/[^a-z0-9]+/g,'').slice(0,16) || ('c'+Date.now().toString().slice(-6));
    const idx=STATE.courses.findIndex(c=>c.id===id || c.title.toLowerCase()===title.toLowerCase());
    const rec={ id, title, xp, active:true, modules, quiz:{questions, pass: Math.max(1, Math.ceil(questions.length*0.7))}};
    if(idx>=0) STATE.courses[idx] = { ...STATE.courses[idx], ...rec };
    else { STATE.courses.push(rec); STATE.enrollments[id]={enrolled:[],completed:[],certs:[]}; }
    saveState(); renderAdminCourses(); renderUserCourses(); renderEnrollmentAnalytics(); renderCharts(); courseAdminForm.reset();
  });
  function renderEnrollmentAnalytics(){
    if(!enrollmentTableBody) return;
    let totalEnrolled=0, totalCompleted=0, totalCerts=0;
    enrollmentTableBody.innerHTML=STATE.courses.map(c=>{
      const en=STATE.enrollments[c.id]||{enrolled:[],completed:[],certs:[]};
      totalEnrolled+=en.enrolled.length; totalCompleted+=en.completed.length; totalCerts+=en.certs.length;
      return `<tr><td>${c.title}</td><td>${en.enrolled.length}</td><td>${en.completed.length}</td><td>${en.certs.length}</td><td>${c.active?'Active':'Inactive'}</td></tr>`;
    }).join('');
    const e1=document.getElementById('mEnrolled');
    const e2=document.getElementById('mCompleted');
    const e3=document.getElementById('mCertificates');
    if (e1) e1.textContent = totalEnrolled;
    if (e2) e2.textContent = totalCompleted;
    if (e3) e3.textContent = totalCerts;
    STATE.metrics={ enrolled:totalEnrolled, completed:totalCompleted, certificates:totalCerts };
    saveState();
  }
  const adminAnnForm=document.getElementById('adminAnnForm');
  const adminAnnHistory=document.getElementById('adminAnnHistory');
  function renderAdminAnnHistory(){ if(!adminAnnHistory) return; adminAnnHistory.innerHTML=(STATE.adminAnns||[]).map(a=>`<li><span>${a.title}:</span><span>${a.body}</span></li>`).join(''); }
  adminAnnForm?.addEventListener('submit',(e)=>{
    e.preventDefault();
    const t=document.getElementById('adminAnnTitle').value.trim();
    const b=document.getElementById('adminAnnBody').value.trim();
    if(!t||!b) return;
    STATE.adminAnns.unshift({ts:Date.now(),title:t,body:b});
    const nl=document.getElementById('newsList'); if(nl){ const li=document.createElement('li'); li.textContent=`${t}: ${b}`; nl.prepend(li); }
    saveState(); renderAdminAnnHistory(); showModal('Announcement','Posted to citizens.',()=>{}); renderCharts(); adminAnnForm.reset();
  });

  // MUNICIPAL: ALL COMPLAINTS + VERIFY/REJECT
  const allComplaintsTableBody=document.querySelector('#allComplaintsTable tbody');
  function renderAllComplaints(){
    if(!allComplaintsTableBody) return;
    allComplaintsTableBody.innerHTML = STATE.complaints.map(c=>`
      <tr>
        <td>${c.id}</td><td>${c.userId}</td><td>${c.title}</td>
        <td>${c.location || (c.lat?`Lat ${c.lat.toFixed(5)}, Lng ${c.lng.toFixed(5)}`:'-')}</td>
        <td class="${c.status==='Resolved'?'status-resolved':c.status==='In Progress'?'status-progress':'status-new'}">${c.status}</td>
        <td>${c.photoDataUrl?`<a href="${c.photoDataUrl}" target="_blank">View</a>`:'-'}</td>
        <td>
          <button class="secondary" data-id="${c.id}" data-act="verify">Verify</button>
          <button data-id="${c.id}" data-act="reject">Reject</button>
          <button data-id="${c.id}" data-act="progress">Progress</button>
          <button data-id="${c.id}" data-act="resolve">Resolve</button>
        </td>
      </tr>`).join('');
    allComplaintsTableBody.querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>{
      const id=b.dataset.id, act=b.dataset.act;
      const rec=STATE.complaints.find(x=>x.id===id); if(!rec) return;
      if(act==='verify' && !rec.verified){ rec.verified=true; rec.rejected=false; const u=STATE.users[rec.userId]||(STATE.users[rec.userId]={xp:0,level:1,badges:[],progress:{},points:0,wallet:[]}); u.points=(u.points||0)+REWARD_RULES.verify; u.wallet=u.wallet||[]; u.wallet.unshift({ts:Date.now(), delta:+REWARD_RULES.verify, note:`Verified complaint ${rec.id} (+50)`}); }
      if(act==='reject' && !rec.rejected){ rec.rejected=true; rec.verified=false; const u=STATE.users[rec.userId]||(STATE.users[rec.userId]={xp:0,level:1,badges:[],progress:{},points:0,wallet:[]}); u.points=(u.points||0)+REWARD_RULES.reject; u.wallet=u.wallet||[]; u.wallet.unshift({ts:Date.now(), delta:REWARD_RULES.reject, note:`Rejected complaint ${rec.id} (-20)`}); }
      if(act==='progress'){ rec.status='In Progress'; }
      if(act==='resolve'){ rec.status='Resolved'; }
      saveState(); renderAllComplaints(); renderMyComplaints(); updateWalletUI(); renderCharts();
    }));
  }

  // MUNICIPAL: MAP + BINS
  const mapDiv=document.getElementById('mapContainer'); let map, markers=[];
  function initMap(){
    if(!(window.google&&window.google.maps)){ if(mapDiv) mapDiv.textContent='Map placeholder (add Google Maps API key).'; return; }
    map=new google.maps.Map(mapDiv,{center:{lat:28.6139,lng:77.2090},zoom:10}); refreshMapMarkers();
  }
  function clearMarkers(){ markers.forEach(m=>m.setMap(null)); markers=[]; }
  function refreshMapMarkers(){
    if(!(window.google&&window.google.maps) || !map) return;
    clearMarkers();
    STATE.vehicles.forEach(v=>{ const m=new google.maps.Marker({position:{lat:v.lat,lng:v.lng}, map, label:v.id, icon:'http://maps.google.com/mapfiles/ms/icons/green-dot.png'}); markers.push(m); });
    STATE.bins.forEach(b=>{ const color=b.fill>=80?'red-dot.png':b.fill>=50?'orange-dot.png':'blue-dot.png'; const m=new google.maps.Marker({position:{lat:b.lat,lng:b.lng}, map, label:b.id, icon:`http://maps.google.com/mapfiles/ms/icons/${color}`}); markers.push(m); });
  }
  document.getElementById('refreshMap')?.addEventListener('click', ()=>{ STATE.vehicles=STATE.vehicles.map(v=>({ ...v, lat:v.lat+(Math.random()-0.5)*0.01, lng:v.lng+(Math.random()-0.5)*0.01 })); saveState(); refreshMapMarkers(); });

  const binTableBody=document.querySelector('#binTable tbody');
  function haversine(lat1,lon1,lat2,lon2){ const R=6371e3, toRad=d=>d*Math.PI/180, dLat=toRad(lat2-lat1), dLon=toRad(lon2-lon1); const a=Math.sin(dLat/2)**2+Math.cos(toRad(lat1))*Math.cos(toRad(lat2))*Math.sin(dLon/2)**2; const c=2*Math.atan2(Math.sqrt(a),Math.sqrt(1-a)); return R*c; }
  function nearestVehicle(bin){ if(STATE.vehicles.length===0) return null; let best=null, bestD=Infinity; STATE.vehicles.forEach(v=>{ const d=haversine(bin.lat,bin.lng,v.lat,v.lng); if(d<bestD){bestD=d;best=v;} }); return {v:best,d:bestD}; }
  function renderBins(){
    if(!binTableBody) return;
    binTableBody.innerHTML = STATE.bins.map(b=>{ const n=nearestVehicle(b); const status=b.fill>=80?'Full':b.fill>=50?'Medium':'Low'; return `
      <tr><td>${b.id}</td><td>Lat ${b.lat.toFixed(4)}, Lng ${b.lng.toFixed(4)}</td><td>${b.fill}%</td>
      <td class="${status==='Full'?'status-resolved':status==='Medium'?'status-progress':'status-new'}">${status}</td>
      <td>${n?`${n.v.id} (${(n.d/1000).toFixed(2)} km)`:'-'}</td>
      <td><button data-bid="${b.id}" class="secondary">Assign ${n?n.v.id:''}</button></td></tr>`; }).join('');
    binTableBody.querySelectorAll('button').forEach(btn=>btn.addEventListener('click', ()=>{ const bid=btn.dataset.bid; showModal('Dispatch', `Vehicle assigned to ${bid}.`, ()=>{}); }));
  }

  // MUNICIPAL: WASTE OPS
  const wasteOpsTableBody=document.querySelector('#wasteOpsTable tbody');
  function todayKey(){ const d=new Date(); return d.toISOString().slice(0,10); }
  function getOps(dateKey){ let r=STATE.wasteOps.find(x=>x.date===dateKey); if(!r){ r={date:dateKey, collected:{}, separated:{}, transport:{}, recycled:{}}; STATE.wasteOps.push(r); } return r; }
  function parseNum(id){ const el=document.getElementById(id); return el && el.value!=='' ? Math.max(0, Number(el.value)) : 0; }
  document.getElementById('saveCollection')?.addEventListener('click', ()=>{
    const k=todayKey(), ops=getOps(k);
    ops.collected = {
      Plastic: parseNum('colPlastic'),
      Metal: parseNum('colMetal'),
      Organic: parseNum('colOrganic'),
      Glass: parseNum('colGlass'),
      Paper: parseNum('colPaper'),
    };
    saveState(); renderWasteOpsTable(); renderCharts();
    showModal('Saved','Collected amounts saved for today.', ()=>{});
  });
  document.getElementById('saveSeparation')?.addEventListener('click', ()=>{
    const k=todayKey(), ops=getOps(k);
    ops.separated = {
      Plastic: parseNum('sepPlastic'),
      Metal: parseNum('sepMetal'),
      Organic: parseNum('sepOrganic'),
      Glass: parseNum('sepGlass'),
      Paper: parseNum('sepPaper'),
    };
    ops.transport = {
      Plastic: document.getElementById('plantPlastic')?.value || '-',
      Metal: document.getElementById('plantMetal')?.value || '-',
      Organic: document.getElementById('plantOrganic')?.value || '-',
      Glass: document.getElementById('plantGlass')?.value || '-',
      Paper: document.getElementById('plantPaper')?.value || '-',
    };
    ops.recycled = { ...ops.separated };
    saveState(); renderWasteOpsTable(); renderCharts();
    showModal('Saved','Separation and transport assigned for today.', ()=>{});
  });
  function renderWasteOpsTable(){
    if(!wasteOpsTableBody) return;
    wasteOpsTableBody.innerHTML = STATE.wasteOps.slice().reverse().map(ops=>{
      const colStr = Object.entries(ops.collected||{}).map(([k,v])=>`${k}:${v}kg`).join(', ') || '-';
      const sepStr = Object.entries(ops.separated||{}).map(([k,v])=>`${k}:${v}kg`).join(', ') || '-';
      const tr = ops.transport||{};
      const trStr = Object.keys(tr).length ? Object.entries(tr).map(([k,v])=>`${k}→${v}`).join(', ') : '-';
      return `<tr><td>${ops.date}</td><td>${colStr}</td><td>${sepStr}</td><td>${trStr}</td></tr>`;
    }).join('');
  }

  // ADMIN ANALYTICS: CHARTS (FIXED)
  const CHART_SRC="https://cdn.jsdelivr.net/npm/chart.js";
  function loadChartJs(){ return new Promise((resolve,reject)=>{ if(window.Chart) return resolve(); const s=document.createElement('script'); s.src=CHART_SRC; s.onload=resolve; s.onerror=reject; document.head.appendChild(s); }); }
  let chartEnroll, chartComplete, chartComplaints, chartPoints, chartCollectedByDay, chartSeparatedByCat, chartRecycledByDest;

  function datasetEnrollments(){
    const labels = STATE.courses.map(c=>c.title);
    const enrolled = STATE.courses.map(c=>(STATE.enrollments[c.id]?.enrolled.length)||0);
    const completed = STATE.courses.map(c=>(STATE.enrollments[c.id]?.completed.length)||0);
    const certs = STATE.courses.map(c=>(STATE.enrollments[c.id]?.certs.length)||0);
    return { labels, enrolled, completed, certs };
  }
  function datasetComplaints(){
    const counts = { New:0, 'In Progress':0, Resolved:0, Verified:0, Rejected:0 };
    STATE.complaints.forEach(c=>{
      counts[c.status] = (counts[c.status]||0)+1;
      if (c.verified) counts.Verified++;
      if (c.rejected) counts.Rejected++;
    });
    return counts;
  }
  function datasetPoints(){
    let awarded=0, deducted=0;
    Object.values(STATE.users).forEach(u=>{
      (u.wallet||[]).forEach(w=>{ if (w.delta>0) awarded+=w.delta; else deducted+=Math.abs(w.delta); });
    });
    return { awarded, deducted };
  }
  function datasetWaste(){
    const byDayLabels = STATE.wasteOps.map(w=>w.date);
    const byDayTotals = STATE.wasteOps.map(w=>Object.values(w.collected||{}).reduce((a,b)=>a+(b||0),0));
    const cats=['Plastic','Metal','Organic','Glass','Paper'];
    const sepByCat = cats.map(cat=>STATE.wasteOps.reduce((s,w)=>s+((w.separated?.[cat])||0),0));
    const destMap={};
    STATE.wasteOps.forEach(w=>{
      const sep=w.separated||{}, tr=w.transport||{};
      Object.keys(tr).forEach(cat=>{
        const plant=tr[cat]; const qty=sep[cat]||0; if(!plant) return;
        destMap[plant]=(destMap[plant]||0)+qty;
      });
    });
    const destLabels=Object.keys(destMap);
    const destValues=Object.values(destMap);
    return { byDayLabels, byDayTotals, cats, sepByCat, destLabels, destValues };
  }

  async function renderCharts(){
    if(!views.adminAnalytics || !views.adminAnalytics.classList.contains('active')) return;
    await loadChartJs();
    const enrollCanvas = document.getElementById('chartEnroll');
    const completeCanvas = document.getElementById('chartComplete');
    const complaintsCanvas = document.getElementById('chartComplaints');
    const pointsCanvas = document.getElementById('chartPoints');
    const collCanvas = document.getElementById('chartCollectedByDay');
    const sepCanvas = document.getElementById('chartSeparatedByCat');
    const recCanvas = document.getElementById('chartRecycledByDest');
    if (!enrollCanvas || !completeCanvas || !complaintsCanvas || !pointsCanvas || !collCanvas || !sepCanvas || !recCanvas) return;

    const ed = datasetEnrollments();
    chartEnroll?.destroy();
    chartEnroll = new Chart(enrollCanvas, {
      type:'bar',
      data:{ labels:ed.labels, datasets:[{ label:'Enrolled', data:ed.enrolled, backgroundColor:'#2a9d8f' }] },
      options:{ responsive:true, plugins:{ legend:{ display:true } } }
    });

    chartComplete?.destroy();
    chartComplete = new Chart(completeCanvas, {
      type:'bar',
      data:{ labels:ed.labels, datasets:[
        { label:'Completed', data:ed.completed, backgroundColor:'#264653' },
        { label:'Certificates', data:ed.certs, backgroundColor:'#e9c46a' }
      ]},
      options:{ responsive:true, plugins:{ legend:{ display:true } } }
    });

    const cs = datasetComplaints();
    const pts = datasetPoints();
    chartComplaints?.destroy();
    chartComplaints = new Chart(complaintsCanvas, {
      type:'doughnut',
      data:{ labels:Object.keys(cs), datasets:[{ data:Object.values(cs), backgroundColor:['#ffc107','#0d6efd','#28a745','#2a9d8f','#dc3545'] }] },
      options:{ responsive:true }
    });

    chartPoints?.destroy();
    chartPoints = new Chart(pointsCanvas, {
      type:'bar',
      data:{ labels:['Awarded','Deducted'], datasets:[{ label:'Points', data:[pts.awarded, pts.deducted], backgroundColor:['#2a9d8f','#dc3545'] }] },
      options:{ responsive:true, plugins:{ legend:{ display:false } } }
    });

    const wd = datasetWaste();
    chartCollectedByDay?.destroy();
    chartCollectedByDay = new Chart(collCanvas, {
      type:'line',
      data:{ labels:wd.byDayLabels, datasets:[{ label:'Collected (kg)', data:wd.byDayTotals, borderColor:'#2a9d8f', backgroundColor:'rgba(42,157,143,0.2)', tension:.2, fill:true }] },
      options:{ responsive:true }
    });

    chartSeparatedByCat?.destroy();
    chartSeparatedByCat = new Chart(sepCanvas, {
      type:'bar',
      data:{ labels:wd.cats, datasets:[{ label:'Separated Total (kg)', data:wd.sepByCat, backgroundColor:'#264653' }] },
      options:{ responsive:true }
    });

    chartRecycledByDest?.destroy();
    chartRecycledByDest = new Chart(recCanvas, {
      type:'pie',
      data:{ labels:wd.destLabels, datasets:[{ data:wd.destValues, backgroundColor:['#e9c46a','#2a9d8f','#f4a261','#264653','#a8dadc','#ff6b6b'] }] },
      options:{ responsive:true }
    });
  }

  // INIT
  renderUserCourses(); updateUserProgressUI(); updateWalletUI();
  renderAdminCourses(); renderEnrollmentAnalytics(); renderAdminAnnHistory();
  renderMyComplaints(); renderAllComplaints();
  renderBins(); renderWasteOpsTable();
  initMap();
  if (initialView==='adminAnalytics') renderCharts();
});
// =============== USER: COMPLAINTS (SELF) ===============
(() => {
  const form = document.getElementById('myComplaintForm');
  const tbody = document.querySelector('#myComplaintsTable tbody');
  const geoBtn = document.getElementById('geoCapture');
  const geoOut = document.getElementById('geoOut');
  const titleEl = document.getElementById('cmpTitle');
  const descEl = document.getElementById('cmpDesc');
  const locEl = document.getElementById('cmpLocation');
  const photoEl = document.getElementById('cmpPhoto');

  let pendingGeo = { lat:null, lng:null };

  function ensureUserRecord(uid){
    if (!STATE.users[uid]) STATE.users[uid] = { xp:0, level:1, badges:[], progress:{}, points:0, wallet:[] };
  }

  function readFileAsDataURL(file){
    return new Promise((res, rej) => {
      const r = new FileReader();
      r.onload = () => res(r.result);
      r.onerror = rej;
      r.readAsDataURL(file);
    });
  }

  function renderMyComplaints(){
    if (!tbody) return;
    const mine = STATE.complaints.filter(c => c.userId === currentUserId);
    tbody.innerHTML = mine.map(c => `
      <tr>
        <td>${c.id}</td>
        <td>${c.title}</td>
        <td>${c.location || '-'}</td>
        <td class="${c.status==='Resolved'?'status-resolved':c.status==='In Progress'?'status-progress':'status-new'}">${c.status}</td>
        <td>${c.photoDataUrl?`<a href="${c.photoDataUrl}" target="_blank" rel="noopener">View</a>`:'-'}</td>
      </tr>
    `).join('');
  }

  // expose to outer scope existing functions if used elsewhere
  window.renderMyComplaints = renderMyComplaints;

  geoBtn?.addEventListener('click', () => {
    if (!navigator.geolocation) { showModal('Geolocation', 'Geolocation not supported in this browser.', ()=>{}); return; }
    navigator.geolocation.getCurrentPosition(pos => {
      pendingGeo.lat = pos.coords.latitude;
      pendingGeo.lng = pos.coords.longitude;
      if (geoOut) geoOut.textContent = `Lat ${pendingGeo.lat.toFixed(5)}, Lng ${pendingGeo.lng.toFixed(5)}`;
    }, err => {
      showModal('Geolocation', `Failed to get location: ${err.message}`, ()=>{});
    }, { enableHighAccuracy:true, timeout:10000 });
  });

  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    ensureUserRecord(currentUserId);

    // Validate
    const title = titleEl?.value?.trim();
    const desc = descEl?.value?.trim();
    if (!title) { showModal('Validation', 'Please provide a title.', ()=>{}); return; }
    if (!desc) { showModal('Validation', 'Please provide a description.', ()=>{}); return; }

    let location = locEl?.value?.trim();
    const file = photoEl?.files?.[0];
    let photoDataUrl = null;

    try {
      if (file) photoDataUrl = await readFileAsDataURL(file);
    } catch (err) {
      showModal('Upload', 'Could not read the photo file. Try another image.', ()=>{});
      return;
    }

    const id = 'C' + Date.now().toString().slice(-6);
    if (!location && pendingGeo.lat && pendingGeo.lng) {
      location = `Lat ${pendingGeo.lat.toFixed(5)}, Lng ${pendingGeo.lng.toFixed(5)}`;
    }

    const rec = {
      id,
      userId: currentUserId,
      title,
      desc,
      location,
      lat: pendingGeo.lat,
      lng: pendingGeo.lng,
      status: 'New',
      photoDataUrl,
      verified: false,
      rejected: false
    };

    // Initialize collections if missing
    STATE.complaints = Array.isArray(STATE.complaints) ? STATE.complaints : [];
    STATE.complaints.unshift(rec);
    saveState();

    // Reset UI and state
    form.reset();
    pendingGeo = { lat:null, lng:null };
    if (geoOut) geoOut.textContent = 'No location captured';

    // Refresh user + municipal views
    renderMyComplaints();
    if (typeof renderAllComplaints === 'function') renderAllComplaints();

    showModal('Submitted', 'Complaint submitted to municipality.', ()=>{});
  });

  // First paint
  renderMyComplaints();
})();
// =============== MUNICIPAL: ALL COMPLAINTS + VERIFY/REJECT (FIXED SYNC) ===============
const allComplaintsTableBody = document.querySelector('#allComplaintsTable tbody');

function refreshAfterMunicipalAction(changedUserId){
  // Persist first, then refresh both views
  saveState();
  renderAllComplaints();           // municipal table
  if (typeof renderMyComplaints === 'function') renderMyComplaints(); // user table
  if (changedUserId === currentUserId) updateWalletUI(); // reflect points in wallet if current user
  renderCharts(); // update analytics if that view is opened later
}

function renderAllComplaints(){
  if(!allComplaintsTableBody) return;
  allComplaintsTableBody.innerHTML = STATE.complaints.map(c=>`
    <tr>
      <td>${c.id}</td>
      <td>${c.userId}</td>
      <td>${c.title}</td>
      <td>${c.location || (c.lat?`Lat ${c.lat.toFixed(5)}, Lng ${c.lng.toFixed(5)}`:'-')}</td>
      <td class="${c.status==='Resolved'?'status-resolved':c.status==='In Progress'?'status-progress':'status-new'}">${c.status}</td>
      <td>${c.photoDataUrl?`<a href="${c.photoDataUrl}" target="_blank" rel="noopener">View</a>`:'-'}</td>
      <td>
        <button class="secondary" data-id="${c.id}" data-act="verify">Verify</button>
        <button data-id="${c.id}" data-act="reject">Reject</button>
        <button data-id="${c.id}" data-act="progress">Progress</button>
        <button data-id="${c.id}" data-act="resolve">Resolve</button>
      </td>
    </tr>
  `).join('');

  allComplaintsTableBody.querySelectorAll('button').forEach(b=>b.addEventListener('click', ()=>{
    const id = b.dataset.id, act = b.dataset.act;
    const rec = STATE.complaints.find(x=>x.id===id); if (!rec) return;

    // Ensure user record exists for points
    if (!STATE.users[rec.userId]) STATE.users[rec.userId] = { xp:0, level:1, badges:[], progress:{}, points:0, wallet:[] };
    const u = STATE.users[rec.userId];

    if (act === 'verify'){
      // Only award once, also undo rejection state
      if (!rec.verified) {
        rec.verified = true;
        rec.rejected = false;
        u.points = (u.points||0) + 50;
        u.wallet = u.wallet || [];
        u.wallet.unshift({ ts:Date.now(), delta:+50, note:`Verified complaint ${rec.id} (+50)` });
      }
    } else if (act === 'reject'){
      // Only deduct once, also undo verified state
      if (!rec.rejected) {
        rec.rejected = true;
        rec.verified = false;
        u.points = (u.points||0) - 20;
        u.wallet = u.wallet || [];
        u.wallet.unshift({ ts:Date.now(), delta:-20, note:`Rejected complaint ${rec.id} (-20)` });
      }
    } else if (act === 'progress'){
      rec.status = 'In Progress';
    } else if (act === 'resolve'){
      rec.status = 'Resolved';
    }

    // Save and refresh both dashboards so user sees updates
    refreshAfterMunicipalAction(rec.userId);
  }));
}
