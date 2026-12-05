const $ = id => document.getElementById(id);
const STORE = "wish_exe_rebuilt_v1";
const characters = [
  {id:"unknown_01",name:"UNKNOWN_01",tag:"NIEZNANY NADAWCA",first:"Nie sądziłem, że tak szybko tu zajrzysz.",replies:["Skąd wiesz, że to ja?","Nie wszystko powinno mieć odpowiedź.","Zostawmy to na razie.","Czasami cisza mówi więcej."],incoming:["Jesteś jeszcze?","Nie wpisuj tutaj swojego prawdziwego sekretu.","Mam wrażenie, że ktoś czyta te wiadomości.","Nie pamiętasz mnie. To dobrze."]},
  {id:"unknown_02",name:"UNKNOWN_02",tag:"ARCHIWUM / BRAK DANYCH",first:"Witaj. Twoja obecność została odnotowana.",replies:["Zapisuję to w archiwum.","To interesujący wybór.","Nie mogę potwierdzić tej informacji.","Może kiedyś wyjaśnię."],incoming:["W archiwum pojawił się nowy wpis.","Niektóre odpowiedzi przychodzą za późno.","Czy sprawdziłeś ostatnią wiadomość?","Nie wszystko, co zniknęło, zostało usunięte."]},
  {id:"unknown_03",name:"UNKNOWN_03",tag:"STATUS: NIEUSTALONY",first:"O, jednak działa. Myślałem, że system znowu zasnął.",replies:["Może. A może nie.","Nie zadawaj zbyt wielu pytań naraz.","To brzmi podejrzanie.","Dobra, udawajmy, że tego nie było."],incoming:["Mam pytanie. Nieważne, już zapomniałem.","Ten system ma dziwne poczucie humoru.","Nie klikaj wszystkiego, co miga. Serio.","Wiesz, co jest najdziwniejsze?"]},
];
const defaultData = {users:[],wishes:[],invites:[],chats:{}};
let data = loadData(), user = null, mode = "login", activeCharacter = null, randomTimer = null;
function loadData(){try{return {...defaultData,...JSON.parse(localStorage.getItem(STORE)||"{}")}}catch{return structuredClone(defaultData)}}
function save(){localStorage.setItem(STORE,JSON.stringify(data))}
function toast(s){$("toast").textContent=s;$("toast").classList.remove("hidden");clearTimeout(toast.timer);toast.timer=setTimeout(()=>$("toast").classList.add("hidden"),2600)}
function esc(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function key(){return user?.id||"guest"}
function chatFor(id){data.chats[key()] ||= {};data.chats[key()][id] ||= [];return data.chats[key()][id]}
function setMode(m){mode=m;document.querySelectorAll(".tab").forEach(b=>b.classList.toggle("active",b.dataset.tab===m));$("inviteLabel").classList.toggle("hidden",m!=="signup")}
document.querySelectorAll(".tab").forEach(b=>b.addEventListener("click",()=>setMode(b.dataset.tab)));
$("connection").textContent="TRYB LOKALNY — DEMO";
$("authSubmit").onclick=()=>{
 const email=$("email").value.trim().toLowerCase(),password=$("password").value,code=$("inviteCode").value.trim().toUpperCase();
 if(!email||password.length<6){toast("Podaj e-mail i hasło (minimum 6 znaków).");return}
 if(mode==="signup"){
  const valid=code==="FIRST"||data.invites.some(i=>i.code===code&&!i.used);
  if(!valid){toast("Wpisz FIRST lub aktywny kod zaproszenia.");return}
  if(data.users.some(x=>x.email===email)){toast("To konto już istnieje.");return}
  user={id:crypto.randomUUID(),email,password};data.users.push(user);
  const invite=data.invites.find(i=>i.code===code);if(invite)invite.used=true;
  save();enter();
 }else{
  user=data.users.find(x=>x.email===email&&x.password===password);
  if(!user){toast("Brak konta lub nieprawidłowe hasło.");return}enter();
 }
};
function enter(){ $("authView").classList.add("hidden");$("appView").classList.remove("hidden");refreshWishes();refreshInvites();renderCharacters();startRandomMessages(); }
$("logoutBtn").onclick=()=>{user=null;activeCharacter=null;stopRandomMessages();$("appView").classList.add("hidden");$("authView").classList.remove("hidden")};
document.querySelectorAll(".nav-btn").forEach(b=>b.onclick=()=>{
 document.querySelectorAll(".nav-btn").forEach(x=>x.classList.toggle("active",x===b));
 document.querySelectorAll(".page").forEach(p=>p.classList.toggle("hidden",p.id!==b.dataset.page));
 if(b.dataset.page==="messagesPage")renderCharacters();
});
$("wishInput").addEventListener("input",()=>$("charCount").textContent=$("wishInput").value.length+" / 240");
const wishReplies=["Wpis został zapisany. Każda opowieść zaczyna się od jednego zdania.","System przyjął twoje życzenie. Reszta pozostaje częścią historii.","Zapisano. Czasem najciekawsze odpowiedzi kryją się między wierszami."];
$("wishSubmit").onclick=()=>{
 const value=$("wishInput").value.trim();if(value.length<3){toast("Wpisz życzenie (minimum 3 znaki).");return}
 data.wishes.unshift({user_id:key(),text:value,created_at:new Date().toISOString()});
 save();$("wishResult").textContent=wishReplies[Math.floor(Math.random()*wishReplies.length)];$("wishResult").classList.remove("hidden");$("wishInput").value="";$("charCount").textContent="0 / 240";refreshWishes();toast("Życzenie zapisane.");
};
function refreshWishes(){const items=data.wishes.filter(x=>x.user_id===key()).slice(0,8);$("wishHistory").innerHTML=items.length?items.map(x=>`<div class="history-item"><small>${new Date(x.created_at).toLocaleString("pl-PL")}</small><p>${esc(x.text)}</p></div>`).join(""):'<div class="empty">Brak zapisanych życzeń.</div>'}
function renderCharacters(){
 $("characterList").innerHTML=characters.map(c=>`<button class="character ${activeCharacter===c.id?"active":""}" data-character="${c.id}"><span class="character-name">${c.name}</span><span class="character-meta">${c.tag}</span></button>`).join("");
 document.querySelectorAll("[data-character]").forEach(b=>b.onclick=()=>openChat(b.dataset.character));
 updateUnread();
}
function openChat(id){
 activeCharacter=id;const c=characters.find(x=>x.id===id);let messages=chatFor(id);
 if(!messages.length){messages.push({from:"them",text:c.first,time:new Date().toISOString(),read:false});save()}
 $("chatHeader").innerHTML=`<span class="unknown-label">${c.name}</span><small>${c.tag}</small>`;
 $("chatInput").disabled=false;$("sendChat").disabled=false;
 renderCharacters();renderChat();
}
function renderChat(){
 if(!activeCharacter)return;const messages=chatFor(activeCharacter);
 messages.forEach(m=>{if(m.from==="them")m.read=true});save();
 $("chatMessages").innerHTML=messages.map(m=>`<div class="chat-bubble ${m.from==="me"?"mine":""}"><p>${esc(m.text)}</p><small class="chat-time">${new Date(m.time).toLocaleString("pl-PL")}</small></div>`).join("")+'<div class="chat-system-note">KONIEC ZAPISANEJ HISTORII</div>';
 $("chatMessages").scrollTop=$("chatMessages").scrollHeight;updateUnread();
}
$("chatForm").onsubmit=e=>{
 e.preventDefault();if(!activeCharacter)return;const text=$("chatInput").value.trim();if(!text)return;
 chatFor(activeCharacter).push({from:"me",text,time:new Date().toISOString(),read:true});$("chatInput").value="";save();renderChat();
 const c=characters.find(x=>x.id===activeCharacter);const delay=700+Math.random()*1100;
 setTimeout(()=>{if(!user)return;const reply=c.replies[Math.floor(Math.random()*c.replies.length)];chatFor(c.id).push({from:"them",text:reply,time:new Date().toISOString(),read:activeCharacter===c.id});save();if(activeCharacter===c.id)renderChat();else updateUnread()},delay);
};
function updateUnread(){let n=0;characters.forEach(c=>n+=chatFor(c.id).filter(m=>m.from==="them"&&!m.read).length);$("unreadDot").classList.toggle("hidden",n===0)}
function startRandomMessages(){
 stopRandomMessages();
 // Losowe wiadomości są dodawane tylko podczas otwartej aplikacji.
 randomTimer=setInterval(()=>{
  if(!user||Math.random()>.34)return;
  const c=characters[Math.floor(Math.random()*characters.length)],arr=chatFor(c.id);
  const text=c.incoming[Math.floor(Math.random()*c.incoming.length)];
  arr.push({from:"them",text,time:new Date().toISOString(),read:activeCharacter===c.id});
  save();if(activeCharacter===c.id)renderChat();else{updateUnread();toast("Otrzymano nową wiadomość.");}
 },45000);
}
function stopRandomMessages(){if(randomTimer)clearInterval(randomTimer);randomTimer=null}
function refreshInvites(){const items=data.invites.filter(x=>x.creator_id===key());$("inviteList").innerHTML=items.length?items.map(x=>`<div class="history-item"><p><b>${esc(x.code)}</b> — ${x.used?"WYKORZYSTANY":"OCZEKUJE"}</p></div>`).join(""):'<div class="empty">Nie utworzono jeszcze kodów.</div>'}
$("makeInvite").onclick=()=>{
 const code="WISH-"+Math.random().toString(36).slice(2,6).toUpperCase();
 data.invites.unshift({code,creator_id:key(),used:false});save();
 $("inviteOutput").innerHTML=`${code} <button id="copyInvite" type="button">KOPIUJ</button>`;$("inviteOutput").classList.remove("hidden");
 $("copyInvite").onclick=()=>navigator.clipboard?.writeText(code).then(()=>toast("Kod skopiowany."));refreshInvites();
};
$("notifyBtn").onclick=async()=>{
 if(!("Notification"in window)){toast("Ta przeglądarka nie obsługuje powiadomień.");return}
 const p=await Notification.requestPermission();toast(p==="granted"?"Zgoda na powiadomienia została przyznana.":"Nie przyznano zgody.");
 if(p==="granted")new Notification("WISH.exe",{body:"System jest gotowy. Otwórz aplikację."});
};
if("serviceWorker"in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
window.addEventListener("beforeunload",stopRandomMessages);
