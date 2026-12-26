const $=s=>document.querySelector(s);
const cfg=window.MASTI_CONFIG||{};
const configured=cfg.SUPABASE_URL&&cfg.SUPABASE_ANON_KEY&&!cfg.SUPABASE_URL.includes('PASTE_')&&!cfg.SUPABASE_ANON_KEY.includes('PASTE_');
const sb=configured&&window.supabase?window.supabase.createClient(cfg.SUPABASE_URL,cfg.SUPABASE_ANON_KEY):null;
let videos=[],category='All';
$('#year').textContent=new Date().getFullYear();
function escapeHtml(s=''){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function ytId(url=''){try{const u=new URL(url);if(u.hostname.includes('youtu.be'))return u.pathname.slice(1);if(u.searchParams.get('v'))return u.searchParams.get('v');const m=u.pathname.match(/\/embed\/([^/]+)/);return m?m[1]:''}catch{return ''}}
function card(v){const thumb=v.thumbnail_url||(v.youtube_id?`https://img.youtube.com/vi/${v.youtube_id}/hqdefault.jpg`:'assets/channel-logo.svg');return `<article class="video-card"><img class="thumb" src="${escapeHtml(thumb)}" alt=""><h3>${escapeHtml(v.title)}</h3><p class="video-desc">${escapeHtml(v.description||'')}</p><button data-video="${escapeHtml(v.id)}">▶ Watch</button></article>`}
function render(){const q=$('#search').value.toLowerCase();const list=videos.filter(v=>(category==='All'||v.category===category)&&String(v.title).toLowerCase().includes(q));$('#videoGrid').innerHTML=list.length?list.map(card).join(''):'<p class="empty">Abhi koi published video nahi hai.</p>';document.querySelectorAll('[data-video]').forEach(b=>b.onclick=()=>play(videos.find(v=>String(v.id)===b.dataset.video)));}
function play(v){if(!v)return;const modal=$('#playerModal'),frame=$('#youtubeFrame');modal.classList.add('show');modal.setAttribute('aria-hidden','false');if(v.youtube_id){frame.innerHTML=`<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(v.youtube_id)}?autoplay=1&rel=0" title="${escapeHtml(v.title)}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe>`;}else if(v.video_url){frame.innerHTML=`<video controls autoplay playsinline src="${escapeHtml(v.video_url)}"></video>`;}}
function close(){ $('#playerModal').classList.remove('show');$('#youtubeFrame').innerHTML='';}
async function loadVideos(){
 if(!sb){$('#videoGrid').innerHTML='<p class="empty">Website database abhi connect nahi hua. Admin setup ke README mein diye gaye steps complete karne honge.</p>';return;}
 const {data,error}=await sb.from('videos').select('*').eq('published',true).order('created_at',{ascending:false});
 if(error){$('#videoGrid').innerHTML='<p class="empty">Videos load nahi ho sakin. Database settings check karein.</p>';console.error(error);return;}
 videos=data||[];render();
}
$('#closePlayer').onclick=close;$('#playerModal').addEventListener('click',e=>{if(e.target.id==='playerModal')close()});
$('#search').addEventListener('input',render);
document.querySelectorAll('[data-cat]').forEach(b=>b.onclick=()=>{category=b.dataset.cat;document.querySelectorAll('[data-cat]').forEach(x=>x.classList.toggle('active',x===b));render()});
$('#themeBtn').onclick=()=>{document.body.classList.toggle('dark');localStorage.setItem('mbtv_dark',document.body.classList.contains('dark')?'1':'0')};
if(localStorage.getItem('mbtv_dark')==='1')document.body.classList.add('dark');
loadVideos();
