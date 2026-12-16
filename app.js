const $=id=>document.getElementById(id);
const KEYS=["C","C#","D","D#","E","F","F#","G","G#","A","A#","B"];
const FLAT={"Db":"C#","Eb":"D#","Gb":"F#","Ab":"G#","Bb":"A#"};
let db, current=null, shift=0, fontSize=19, scrolling=false, scrollFrame=null, lastTime=0;
const speedNames=["Muito lenta","Lenta","Média","Rápida","Muito rápida"];
function toast(msg){const t=$("toast");t.textContent=msg;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),2300)}
function openDB(){return new Promise((resolve,reject)=>{const req=indexedDB.open("MeuCifrasDB",1);req.onupgradeneeded=()=>{const d=req.result;if(!d.objectStoreNames.contains("songs"))d.createObjectStore("songs",{keyPath:"id",autoIncrement:true})};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)})}
function store(mode="readonly"){return db.transaction("songs",mode).objectStore("songs")}
function allSongs(){return new Promise((res,rej)=>{const r=store().getAll();r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})}
function save(song){return new Promise((res,rej)=>{const s=store("readwrite"),r=song.id?s.put(song):s.add(song);r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})}
function remove(id){return new Promise(res=>{const r=store("readwrite").delete(id);r.onsuccess=()=>res()})}
function show(view){["libraryView","editorView","songView"].forEach(id=>$(id).hidden=id!==view);stopScroll()}
function renderList(){allSongs().then(songs=>{const q=$("search").value.toLowerCase();const filtered=songs.filter(s=>(s.title+" "+(s.artist||"")).toLowerCase().includes(q));$("songCount").textContent=`${songs.length} ${songs.length===1?"música":"músicas"}`;$("songList").innerHTML="";$("empty").hidden=songs.length!==0;if(!songs.length)return;filtered.forEach(s=>{const el=document.createElement("button");el.className="song-card";el.innerHTML=`<span><b></b><small></small></span><span class="song-key"></span>`;el.querySelector("b").textContent=s.title;el.querySelector("small").textContent=s.artist||"Artista não informado";el.querySelector(".song-key").textContent=s.key||"—";el.onclick=()=>openSong(s);$("songList").append(el)});if(!filtered.length)$("songList").innerHTML='<p class="muted">Nenhuma música encontrada.</p>'})}
function openEditor(song=null){current=song; $("titleInput").value=song?.title||"";$("artistInput").value=song?.artist||"";$("keyInput").value=song?.key||"C";$("lyricsInput").value=song?.lyrics||"";show("editorView")}
function openSong(song){current=song;shift=0;$("viewTitle").textContent=song.title;$("viewArtist").textContent=song.artist||"Artista não informado";$("favoriteBtn").textContent=song.favorite?"♥":"♡";$("favoriteBtn").style.color=song.favorite?"#c9a6ed":"";renderLyrics();show("songView")}
function normalizeRoot(root){return FLAT[root]||root}
function transposeChord(chord,n){return chord.replace(/([A-G](?:#|b)?)/g,(root)=>{let r=normalizeRoot(root),i=KEYS.indexOf(r);return i<0?root:KEYS[(i+n+120)%12]})}
function renderLyrics(){if(!current)return;const key=transposeChord(current.key||"C",shift);$("currentKey").textContent=key;$("lyricsDisplay").style.fontSize=fontSize+"px";const raw=current.lyrics||"";const escaped=raw.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");$("lyricsDisplay").innerHTML=escaped.replace(/\[([^\]]+)\]/g,(_,c)=>`<span class="chord">${transposeChord(c,shift)}</span>`)}
function stopScroll(){scrolling=false;lastTime=0;if(scrollFrame)cancelAnimationFrame(scrollFrame);scrollFrame=null;if($("scrollToggle"))$("scrollToggle").textContent="▶ Iniciar";if($("scrollState"))$("scrollState").textContent="Pausada"}
function scrollStep(t){if(!scrolling)return;if(!lastTime)lastTime=t;const dt=Math.min(t-lastTime,50);lastTime=t;const rate=[8,17,28,43,65][+$("speed").value-1];window.scrollBy(0,rate*dt/1000);scrollFrame=requestAnimationFrame(scrollStep)}
function toggleScroll(){if(scrolling){stopScroll();return}scrolling=true;$("scrollToggle").textContent="Ⅱ Pausar";$("scrollState").textContent="Em execução";scrollFrame=requestAnimationFrame(scrollStep)}
function parseText(text,name){let title=name.replace(/\.txt$/i,"").replace(/[_-]/g," ").trim(),artist="",key="C",lyrics=text;const lines=text.split(/\r?\n/);if(lines[0]?.startsWith("# Título:"))title=lines.shift().slice(9).trim();if(lines[0]?.startsWith("# Artista:"))artist=lines.shift().slice(10).trim();if(lines[0]?.startsWith("# Tom:"))key=lines.shift().slice(6).trim();lyrics=lines.join("\n").trim();return {title,artist,key,lyrics,favorite:false}}
async function importFiles(files){let count=0;for(const f of files){if(!f.name.toLowerCase().endsWith(".txt"))continue;const text=await f.text();const song=parseText(text,f.name);if(song.lyrics){await save(song);count++}}renderList();toast(`${count} cifra(s) importada(s)`)}
$("newSong").onclick=$("emptyAdd").onclick=()=>openEditor();
$("cancelEdit").onclick=()=>{show("libraryView");renderList()};
$("saveSong").onclick=async()=>{const title=$("titleInput").value.trim(),lyrics=$("lyricsInput").value.trim();if(!title||!lyrics){toast("Preencha o título e a cifra.");return}await save({id:current?.id,title,artist:$("artistInput").value.trim(),key:$("keyInput").value,lyrics,favorite:current?.favorite||false});show("libraryView");renderList();toast("Cifra salva no aparelho.")};
document.querySelectorAll("[data-back]").forEach(b=>b.onclick=()=>{show("libraryView");renderList()});
$("search").oninput=renderList;
$("fileImport").onchange=e=>{if(e.target.files.length)importFiles([...e.target.files]);e.target.value=""};
$("downKey").onclick=()=>{shift--;renderLyrics()};$("upKey").onclick=()=>{shift++;renderLyrics()};
$("fontDown").onclick=()=>{fontSize=Math.max(13,fontSize-2);renderLyrics()};$("fontUp").onclick=()=>{fontSize=Math.min(34,fontSize+2);renderLyrics()};
$("scrollToggle").onclick=toggleScroll;$("scrollReset").onclick=()=>{stopScroll();window.scrollTo({top:0,behavior:"smooth"})};
$("speed").oninput=()=>{$("speedValue").textContent=speedNames[+$("speed").value-1]};
$("favoriteBtn").onclick=async()=>{current.favorite=!current.favorite;await save(current);$("favoriteBtn").textContent=current.favorite?"♥":"♡";$("favoriteBtn").style.color=current.favorite?"#c9a6ed":""};
$("editSong").onclick=()=>openEditor(current);
$("deleteSong").onclick=async()=>{if(confirm("Excluir esta cifra da biblioteca?")){await remove(current.id);show("libraryView");renderList();toast("Cifra excluída.")}};
$("exportAll").onclick=async()=>{const songs=await allSongs();const blob=new Blob([JSON.stringify(songs,null,2)],{type:"application/json"});const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="backup-meu-cifras.json";a.click();URL.revokeObjectURL(a.href)};
KEYS.forEach(k=>{const o=document.createElement("option");o.value=k;o.textContent=k;$("keyInput").append(o)});
openDB().then(d=>{db=d;renderList()}).catch(()=>toast("Não foi possível abrir o armazenamento local."));
if("serviceWorker" in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
