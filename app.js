const $=s=>document.querySelector(s);
const cfg=window.MASTI_CONFIG||{};
const configured=cfg.SUPABASE_URL&&cfg.SUPABASE_ANON_KEY&&!cfg.SUPABASE_URL.includes('PASTE_')&&!cfg.SUPABASE_ANON_KEY.includes('PASTE_');
const sb=configured&&window.supabase?window.supabase.createClient(cfg.SUPABASE_URL,cfg.SUPABASE_ANON_KEY):null;

let videos=[],category='All',hlsPlayer=null;
const b2Cache=new Map();

$('#year').textContent=new Date().getFullYear();

function escapeHtml(s=''){
 return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}

function ytId(url=''){
 try{
  const u=new URL(url);
  if(u.hostname.includes('youtu.be'))return u.pathname.slice(1);
  if(u.searchParams.get('v'))return u.searchParams.get('v');
  const m=u.pathname.match(/\/embed\/([^/]+)/);
  return m?m[1]:'';
 }catch{return ''}
}

async function resolveMediaInfo(value){
 if(!value)return {url:value,authorizationToken:null};
 if(!value.startsWith('b2:'))return {url:value,authorizationToken:null};

 const fileName=value.slice(3);

 if(b2Cache.has(fileName))return b2Cache.get(fileName);
 if(!sb)throw new Error('Supabase connected nahi hai.');

 const {data,error}=await sb.functions.invoke('mbtv-b2-upload',{
  body:{action:'download',fileName}
 });

 if(error)throw error;
 if(!data?.url)throw new Error('B2 download URL nahi mili.');

 const result={
  url:data.url,
  authorizationToken:data.authorizationToken||null
 };

 b2Cache.set(fileName,result);
 return result;
}

async function resolveMedia(value){
 const result=await resolveMediaInfo(value);
 return result.url;
}

async function loadHlsLibrary(){
 if(window.Hls)return;

 await new Promise((resolve,reject)=>{
  const script=document.createElement('script');
  script.src='https://cdn.jsdelivr.net/npm/hls.js@1.6.13/dist/hls.min.js';
  script.onload=resolve;
  script.onerror=()=>reject(new Error('HLS library load nahi hui'));
  document.head.appendChild(script);
 });
}

async function card(v){
 let thumb=v.thumbnail_url||(v.youtube_id?`https://img.youtube.com/vi/${v.youtube_id}/hqdefault.jpg`:'assets/channel-logo.svg');

 try{
  thumb=await resolveMedia(thumb);
 }catch(e){
  thumb='assets/channel-logo.svg';
 }

 return `<article class="video-card">
 <img class="thumb" src="${escapeHtml(thumb)}" alt="">
 <h3>${escapeHtml(v.title)}</h3>
 <p class="video-desc">${escapeHtml(v.description||'')}</p>
 <button data-video="${escapeHtml(v.id)}">▶ Watch</button>
 </article>`;
}

async function render(){
 const q=$('#search').value.toLowerCase();

 const list=videos.filter(v=>
  (category==='All'||v.category===category)&&
  String(v.title).toLowerCase().includes(q)
 );

 if(!list.length){
  $('#videoGrid').innerHTML='<p class="empty">Abhi koi published video nahi hai.</p>';
  return;
 }

 $('#videoGrid').innerHTML='<p class="empty">Videos load ho rahi hain...</p>';

 const cards=await Promise.all(list.map(card));
 $('#videoGrid').innerHTML=cards.join('');

 document.querySelectorAll('[data-video]').forEach(b=>{
  b.onclick=()=>play(videos.find(v=>String(v.id)===b.dataset.video));
 });
}

function stopPlayer(){
 if(hlsPlayer){
  hlsPlayer.destroy();
  hlsPlayer=null;
 }
}

function qualityMenu(hls){
 const select=$('#qualitySelect');
 if(!select)return;

 select.innerHTML='<option value="-1">Auto</option>';

 const levels=hls.levels||[];
 const choices=[];

 levels.forEach((level,index)=>{
  const height=level.height||0;

  if(height&&!choices.some(x=>x.height===height)){
   choices.push({height,index});
  }
 });

 choices.sort((a,b)=>a.height-b.height);

 choices.forEach(item=>{
  const option=document.createElement('option');
  option.value=String(item.index);
  option.textContent=item.height+'p';
  select.appendChild(option);
 });

 select.onchange=()=>{
  hls.currentLevel=Number(select.value);
 };

 select.style.display='inline-block';
}

async function play(v){
 if(!v)return;

 stopPlayer();

 const modal=$('#playerModal');
 const frame=$('#youtubeFrame');

 modal.classList.add('show');
 modal.setAttribute('aria-hidden','false');

 if(v.youtube_id){
  frame.innerHTML=`<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(v.youtube_id)}?autoplay=1&rel=0" title="${escapeHtml(v.title)}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe>`;
  return;
 }

 if(!v.video_url)return;

 const rawUrl=v.video_url;
 const isHls=rawUrl.startsWith('hls:')||/\.m3u8($|\?)/i.test(rawUrl);

 frame.innerHTML=`
 <div class="mbtv-player">
  <video id="mbtvVideo" controls autoplay playsinline></video>
  <div class="mbtv-quality">
   <label for="qualitySelect">Quality:</label>
   <select id="qualitySelect">
    <option value="-1">Auto</option>
   </select>
  </div>
 </div>`;

 const video=$('#mbtvVideo');
 const quality=$('#qualitySelect');

 try{
  const mediaValue=rawUrl.startsWith('hls:')?rawUrl.slice(4):rawUrl;
  const media=await resolveMediaInfo(mediaValue);
  const url=media.url;
  const token=media.authorizationToken;

  if(!isHls){
   quality.style.display='none';
   video.src=url;
   video.play().catch(()=>{});
   return;
  }

  await loadHlsLibrary();

  if(window.Hls&&Hls.isSupported()){

   hlsPlayer=new Hls({
    enableWorker:true,
    capLevelToPlayerSize:true,
    startLevel:-1,

    xhrSetup:function(xhr){
     if(token){
      xhr.setRequestHeader('Authorization',token);
     }
    }
   });

   hlsPlayer.loadSource(url);
   hlsPlayer.attachMedia(video);

   hlsPlayer.on(Hls.Events.MANIFEST_PARSED,()=>{
    qualityMenu(hlsPlayer);
    video.play().catch(()=>{});
   });

   hlsPlayer.on(Hls.Events.ERROR,(event,data)=>{
    if(data.fatal){
     console.error('HLS error:',data);

     frame.querySelector('.mbtv-player').insertAdjacentHTML(
      'beforeend',
      '<p class="empty">HLS video load nahi hui. B2 playlist, segments aur CORS settings check karein.</p>'
     );
    }
   });

  }else if(video.canPlayType('application/vnd.apple.mpegurl')){

   video.src=url;
   quality.style.display='none';
   video.play().catch(()=>{});

  }else{
   throw new Error('Is browser mein HLS support nahi hai');
  }

 }catch(e){
  console.error('Player error:',e);
  frame.innerHTML='<p class="empty">Video load nahi ho saki. URL aur storage settings check karein.</p>';
 }
}

function close(){
 stopPlayer();
 $('#playerModal').classList.remove('show');
 $('#playerModal').setAttribute('aria-hidden','true');
 $('#youtubeFrame').innerHTML='';
}

async function loadVideos(){
 if(!sb){
  $('#videoGrid').innerHTML='<p class="empty">Website database abhi connect nahi hua.</p>';
  return;
 }

 const {data,error}=await sb
  .from('videos')
  .select('*')
  .eq('published',true)
  .order('created_at',{ascending:false});

 if(error){
  $('#videoGrid').innerHTML='<p class="empty">Videos load nahi ho sakin. Database settings check karein.</p>';
  console.error(error);
  return;
 }

 videos=data||[];
 render();
}

$('#closePlayer').onclick=close;

$('#playerModal').addEventListener('click',e=>{
 if(e.target.id==='playerModal')close();
});

$('#search').addEventListener('input',render);

document.querySelectorAll('[data-cat]').forEach(b=>{
 b.onclick=()=>{
  category=b.dataset.cat;

  document.querySelectorAll('[data-cat]').forEach(x=>{
   x.classList.toggle('active',x===b);
  });

  render();
 };
});

$('#themeBtn').onclick=()=>{
 document.body.classList.toggle('dark');

 localStorage.setItem(
  'mbtv_dark',
  document.body.classList.contains('dark')?'1':'0'
 );
};

if(localStorage.getItem('mbtv_dark')==='1'){
 document.body.classList.add('dark');
}

loadVideos();
