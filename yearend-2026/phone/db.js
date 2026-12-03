// 경매 데이터 연결 — 폰 페이지(phone/index.html)와 진행판이 같이 쓴다.
//  · 실제: 파이어베이스 Realtime Database, yearend2026/ 경로 (규칙: firebase/yearend2026-rules.json)
//  · 연습: 이 컴퓨터의 브라우저 저장소(localStorage). 같은 주소에서 연 탭끼리만 공유돼요.
//          서버 규칙이 막는 것(마감 뒤 등록, 남의 물건, 참여 안 한 사람의 입찰, 점수 초과, 낙찰 뒤 입찰)을 여기서도 똑같이 막아요.
// 둘 다 같은 모양으로 씀:  on(path, cb) / get(path) / update({path: value}) / txn(path, fn) / login(mid, code) / admin(key) / now() / TS
//
// 데이터 자리 (yearend2026/ 아래)
//   reg              {closed, at, deducted:{mid:true}}   등록 마감 여부, 마감 때 물건이 없어 10점 빠진 사람
//   members/{mid}    {name, points, remaining}
//   items/{mid}_{1|2|3}   {owner, title, desc, pos, order, status}   한 사람 최대 3개라 칸 번호를 열쇠로 씀
//   photos/{iid}     사진(JPEG data URL). 물건 정보와 떼어 둬야 목록을 받을 때 사진까지 딸려 오지 않음
//   state            {phase, item, endsAt}   phase: idle | describe | live | reveal | break | done
//   joins/{iid}/{mid}  true   소개 중에 '참여하기'를 누른 사람
//   live/{iid}       {price, leader, ts}   올려 부르기 현재값. ts 뒤 HAMMER_MS 동안 아무도 안 올리면 낙찰
//   results/{iid}    {winner, price}
//   wants/{iid}/{mid}  true   경매가 끝난 뒤(phase done) 유찰 물건 중 갖고 싶다고 고른 사람 (혼자면 그 사람 것, 여럿이면 가위바위보)
(function(){
  const ROOT='yearend2026';
  const HAMMER_MS=10000;                                                             // 마지막으로 올린 뒤 이만큼 지나면 낙찰
  const CONFIG={apiKey:"AIzaSyCopTRxRtoLSSB6atb2zoOg5D6WgZBdd_w",
    databaseURL:"https://bookclub-event-2026-default-rtdb.asia-southeast1.firebasedatabase.app",projectId:"bookclub-event-2026"};
  const TS={'.sv':'timestamp'};                      // 서버 시각 자리표시 (파이어베이스와 같은 모양)

  function firebaseDB(){
    if(!window.firebase)throw new Error('firebase SDK 없음');
    const app=firebase.apps.length?firebase.app():firebase.initializeApp(CONFIG);
    const db=app.database(),auth=app.auth();
    let offset=0;db.ref('.info/serverTimeOffset').on('value',s=>offset=s.val()||0);
    const ready=new Promise((res,rej)=>auth.onAuthStateChanged(u=>{if(u)res(u);else auth.signInAnonymously().catch(rej)}));
    const ref=p=>db.ref(ROOT+(p?'/'+p:''));
    const fix=obj=>{const o={};for(const k in obj)o[ROOT+'/'+k]=obj[k]===TS?firebase.database.ServerValue.TIMESTAMP:obj[k];return o};
    return {kind:'firebase',TS,HAMMER_MS,
      now:()=>Date.now()+offset,
      on(p,cb){const r=ref(p),f=s=>cb(s.val());r.on('value',f);return()=>r.off('value',f)},
      onConnected(cb){db.ref('.info/connected').on('value',s=>cb(!!s.val()))},
      reconnect(){db.goOffline();db.goOnline()},
      async get(p){await ready;return (await ref(p).get()).val()},
      async update(obj){await ready;await db.ref().update(fix(obj))},
      // fn 이 undefined 를 돌려주면 쓰지 않음(그 사이 값이 바뀌었으면 포기). 썼으면 true
      async txn(p,fn){await ready;const r=await ref(p).transaction(fn,undefined,false);return r.committed},
      async login(mid){const u=await ready;await ref('claims/'+mid).set({uid:u.uid})},   // 개인 코드 없이 이름만(12-03)
      async admin(key){const u=await ready;await ref('admins/'+u.uid).set({key})}
    };
  }

  function localDB(KEY='yearend2026-localdb'){
    const load=()=>{try{return JSON.parse(localStorage.getItem(KEY))||{}}catch(e){return {}}};
    let tree=load();
    const subs=new Set();
    const at=(t,p)=>p?p.split('/').reduce((o,k)=>o==null?o:o[k],t):t;
    const put=(t,p,v)=>{const ks=p.split('/');let o=t;ks.slice(0,-1).forEach(k=>{if(o[k]==null||typeof o[k]!=='object')o[k]={};o=o[k]});
      if(v===null)delete o[ks.at(-1)];else o[ks.at(-1)]=v};
    const emit=()=>subs.forEach(s=>{const v=JSON.stringify(at(tree,s.p)??null);if(v!==s.last){s.last=v;s.cb(JSON.parse(v))}});
    addEventListener('storage',e=>{if(e.key===KEY){tree=load();emit()}});
    const save=()=>{localStorage.setItem(KEY,JSON.stringify(tree));emit()};
    const deny=()=>{const e=new Error('PERMISSION_DENIED');e.code='PERMISSION_DENIED';throw e};
    const wait=()=>new Promise(r=>setTimeout(r,120));
    const stamp=v=>{const t=Date.now();if(v&&v['.sv'])return t;if(v&&typeof v==='object'&&!Array.isArray(v)){v=JSON.parse(JSON.stringify(v));for(const k in v)if(v[k]&&v[k]['.sv'])v[k]=t}return v};
    let isAdmin=false,me=null;
    // 서버 규칙 흉내 (firebase/yearend2026-rules.json 과 같은 조건)
    function allowed(p,v){
      if(isAdmin)return true;
      const st=tree.state||{},closed=!!(tree.reg||{}).closed,t=Date.now(),remain=mid=>(tree.members?.[mid]?.remaining??0);
      let m;
      if((m=p.match(/^(items|photos)\/(([^/_]+)_[123])(\/.*)?$/))){
        if(closed||!me||m[3]!==me)return false;
        if(m[1]==='items'&&!m[4]&&v!==null)return v.owner===me&&typeof v.title==='string'&&v.title.length>=1&&v.title.length<=20&&String(v.desc||'').length<=40;
        if(m[1]==='photos'&&v!==null)return typeof v==='string'&&v.startsWith('data:image/')&&v.length<600000;
        return true;
      }
      if((m=p.match(/^joins\/([^/]+)\/([^/]+)$/)))
        return m[2]===me&&st.phase==='describe'&&st.item===m[1]&&tree.items?.[m[1]]?.owner!==me&&(v===null||(v===true&&remain(me)>=1));
      if((m=p.match(/^wants\/([^/]+)\/([^/]+)$/)))
        return m[2]===me&&st.phase==='done'&&!!tree.results?.[m[1]]&&!tree.results[m[1]].winner&&tree.items?.[m[1]]?.owner!==me&&(v===null||v===true);
      if((m=p.match(/^live\/([^/]+)$/))){
        const cur=at(tree,p)||{};
        return !!v&&st.phase==='live'&&st.item===m[1]&&tree.joins?.[m[1]]?.[me]===true&&v.leader===me&&cur.leader!==me
          &&v.price===(cur.price||0)+1&&v.price<=remain(me)&&Math.abs(v.ts-t)<3000&&(!cur.leader||t<=cur.ts+HAMMER_MS);
      }
      return false;
    }
    // 처음 쓰는 연습 저장소면 기본 데이터 (진행자 키는 admin)
    if(!tree.members&&window.YE_SEED){tree=JSON.parse(JSON.stringify(window.YE_SEED));save()}
    return {kind:'local',TS,HAMMER_MS,
      now:()=>Date.now(),
      on(p,cb){const s={p,cb,last:undefined};subs.add(s);s.last=JSON.stringify(at(tree,p)??null);cb(JSON.parse(s.last));return()=>subs.delete(s)},
      onConnected(cb){cb(true)},
      reconnect(){},
      async get(p){tree=load();return JSON.parse(JSON.stringify(at(tree,p)??null))},
      async update(obj){await wait();tree=load();
        for(const p in obj)if(!allowed(p,obj[p]))deny();
        for(const p in obj)put(tree,p,stamp(obj[p]));
        save()},
      async txn(p,fn){await wait();tree=load();
        const next=fn(JSON.parse(JSON.stringify(at(tree,p)??null)));
        if(next===undefined)return false;
        if(!allowed(p,next))deny();
        put(tree,p,stamp(next));save();return true},
      async login(mid){await wait();tree=load();if(!(tree.members||{})[mid])deny();me=mid},
      async admin(key){await wait();tree=load();if((tree.secrets||{})._admin!==key)deny();isAdmin=true},
      reset(){localStorage.removeItem(KEY);tree=window.YE_SEED?JSON.parse(JSON.stringify(window.YE_SEED)):{};save()}
    };
  }

  // 연습 저장소 기본값: 16명(event.json 실제 점수), 진행자 키 admin
  const ids=['doyoung','suyeon','jia','juyoung','subin','hoonpyeong','seri','yunju','yeji','jihyun','kyuwon','hyesook','seungseon','eunbyul','suwon','sojung'];
  const names=['김도영','배수연','김지아','이주영','임수빈','주훈평','강세리','배윤주','안예지','차지현','김규원','신혜숙','유승선','조은별','송수원','윤소정'];
  const pts=[36,33,32,34,31,31,25,25,27,25,22,21,20,22,20,19];
  window.YE_SEED={state:{phase:'idle',item:'',endsAt:0},reg:{closed:false},
    members:Object.fromEntries(ids.map((id,i)=>[id,{name:names[i],points:pts[i],remaining:pts[i]}])),
    secrets:Object.assign(Object.fromEntries(ids.map(id=>[id,'1234'])),{_admin:'admin'})};

  // ?local 이면 연습 저장소, ?demo 면 데모 저장소, 아니면 파이어베이스 (안 되면 연습 저장소로)
  window.YearendDB=function(mode){
    if(mode==='local')return localDB();
    if(mode==='demo')return localDB('yearend2026-demodb');   // 데모는 따로 담아서, 예전 연습 기록과 섞이지 않게
    try{return firebaseDB()}catch(e){console.warn('파이어베이스 연결 실패 → 연습 저장소',e);return localDB()}
  };
})();
