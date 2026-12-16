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
function setImportStatus(message,error=false){const el=$("importStatus");el.textContent=message;el.classList.toggle("error",error)}
function parseCifraClubText(raw,url){
  const text=raw.replace(/\r/g,"").replace(/\u0000/g,"");
  const lines=text.split("\n").map(line=>line.replace(/[ \t]+$/,""));
  let title="",artist="",key="C";
  const titleMatch=text.match(/^Title:\s*(.+)$/mi)||text.match(/^#\s+(.+)$/m);
  if(titleMatch)title=titleMatch[1].trim();
  const artistMatch=text.match(/^(?:Artist|Artista):\s*(.+)$/mi);
  if(artistMatch)artist=artistMatch[1].trim();
  const keyMatch=text.match(/^(?:Tom|Tonalidade|Key):\s*([A-G](?:#|b)?m?)\s*$/mi);
  if(keyMatch)key=normalizeRoot(keyMatch[1].replace(/m$/,""));
  let start=0;
  const headingIndex=lines.findIndex(line=>/^#\s+/.test(line));
  if(headingIndex>=0){title=title||lines[headingIndex].replace(/^#+\s*/,"").trim();start=headingIndex+1}
  while(start<lines.length && (/^(Title|URL Source|Markdown Content|Source|Author|Published Time):/i.test(lines[start])||!lines[start].trim()))start++;
  let body=lines.slice(start).join("\n");
  body=body.replace(/^\s*[-*_]{3,}\s*$/gm,"").trim();
  body=body.replace(/^#+\s*(?:Cifra|Letra|Acordes)\s*$/gim,"").trim();
  body=body.replace(/\n{3,}/g,"\n\n");
  if(!title){const path=new URL(url).pathname.split("/").filter(Boolean);title=(path[path.length-1]||"Nova cifra").replace(/\.html?$/i,"").replace(/[-_]/g," ").replace(/\b\w/g,c=>c.toUpperCase())}
  if(!artist){const m=text.match(/(?:^|\n)(?:Artista|Artist)\s*[:\-]\s*([^\n]+)/i);if(m)artist=m[1].trim()}
  if(!artist){const parts=new URL(url).pathname.split("/").filter(Boolean);if(parts.length>1)artist=parts[0].replace(/[-_]/g," ").replace(/\b\w/g,c=>c.toUpperCase())}
  return {title,artist,key,lyrics:body};
}
async function importFromCifraClub(){
  const rawUrl=$("cifraUrl").value.trim();
  if(!rawUrl){setImportStatus("Cole o link de uma música primeiro.",true);return}
  let url;
  try{url=new URL(rawUrl)}catch{setImportStatus("Esse endereço não parece ser um link válido.",true);return}
  if(!["cifraclub.com.br","www.cifraclub.com.br","cifraclub.com","www.cifraclub.com"].includes(url.hostname.toLowerCase())){setImportStatus("Por segurança, use um link do Cifra Club.",true);return}
  if(!url.pathname.endsWith(".html"))url.pathname=url.pathname.replace(/\/$/,"")+"/principal.html";
  const button=$("fetchCifra");button.disabled=true;button.textContent="Buscando...";setImportStatus("Consultando a página. Isso pode levar alguns segundos...");
  try{
    const readerUrl="https://r.jina.ai/"+url.href;
    const response=await fetch(readerUrl,{headers:{Accept:"text/plain"}});
    if(!response.ok)throw new Error("O serviço de leitura respondeu com erro ("+response.status+").");
    const pageText=await response.text();
    if(!pageText||pageText.length<80)throw new Error("Não foi possível obter o conteúdo dessa página.");
    const song=parseCifraClubText(pageText,url.href);
    if(!song.lyrics||song.lyrics.length<20)throw new Error("A página foi encontrada, mas não consegui identificar a cifra. Você pode tentar importar um TXT.");
    current=null;$("titleInput").value=song.title;$("artistInput").value=song.artist;$("keyInput").value=KEYS.includes(song.key)?song.key:"C";$("lyricsInput").value=song.lyrics;
    $("editorView").querySelector(".eyebrow").textContent="PRÉVIA IMPORTADA — CONFIRA ANTES DE SALVAR";
    $("editorView").querySelector("h1").textContent="Conferir cifra";
    show("editorView");setImportStatus("Prévia carregada. Revise o conteúdo e toque em “Salvar na biblioteca”.");
  }catch(error){setImportStatus(error.message+" Se preferir, importe a cifra por arquivo TXT.",true)}
  finally{button.disabled=false;button.textContent="Buscar cifra"}
}
$("newSong").onclick=$("emptyAdd").onclick=()=>{ $("editorView").querySelector(".eyebrow").textContent="NOVA CIFRA";$("editorView").querySelector("h1").textContent="Adicionar música";openEditor() };
$("fetchCifra").onclick=importFromCifraClub;
$("cifraUrl").addEventListener("keydown",e=>{if(e.key==="Enter")importFromCifraClub()});
$("cancelEdit").onclick=()=>{show("libraryView");$("editorView").querySelector(".eyebrow").textContent="NOVA CIFRA";$("editorView").querySelector("h1").textContent="Adicionar música";renderList()};
$("saveSong").onclick=async()=>{const title=$("titleInput").value.trim(),lyrics=$("lyricsInput").value.trim();if(!title||!lyrics){toast("Preencha o título e a cifra.");return}const button=$("saveSong");button.disabled=true;button.textContent="Salvando...";try{if(!db)throw new Error("O armazenamento ainda está abrindo. Aguarde alguns segundos e tente novamente.");const song={id:current?.id,title,artist:$("artistInput").value.trim(),key:$("keyInput").value,lyrics,favorite:current?.favorite||false};await save(song);const saved=await allSongs();if(!saved.some(item=>item.title===title&&item.lyrics===lyrics))throw new Error("Não consegui confirmar a gravação no aparelho.");show("libraryView");$("editorView").querySelector(".eyebrow").textContent="NOVA CIFRA";$("editorView").querySelector("h1").textContent="Adicionar música";$("cifraUrl").value="";setImportStatus("");renderList();toast("Cifra salva no aparelho.")}catch(error){toast("Erro ao salvar: "+(error?.message||"tente novamente"));console.error("Erro ao salvar cifra:",error)}finally{button.disabled=false;button.textContent="Salvar na biblioteca"}};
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
