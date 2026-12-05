import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./config.js";

const configured = SUPABASE_URL.startsWith("https://") && !SUPABASE_URL.includes("TWOJ");
const db = configured ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;
const $ = id => document.getElementById(id);
let mode = "login", user = null, localData = loadLocal();

function loadLocal(){try{return JSON.parse(localStorage.getItem("wish_exe")||'{"users":[],"wishes":[],"messages":[],"invites":[]}')}catch{return {users:[],wishes:[],messages:[],invites:[]}}}
function saveLocal(){localStorage.setItem("wish_exe",JSON.stringify(localData))}
function toast(s){$("toast").textContent=s;$("toast").classList.remove("hidden");setTimeout(()=>$("toast").classList.add("hidden"),2600)}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function setMode(m){mode=m;document.querySelectorAll(".tab").forEach(b=>b.classList.toggle("active",b.dataset.tab===m));$("inviteLabel").classList.toggle("hidden",m!=="signup");$("authHint").textContent=db?(m==="signup"?"Rejestracja wymaga jednorazowego kodu zaproszenia.":"Zaloguj się do swojego konta."):"Tryb demonstracyjny: dane są zapisywane tylko na tym urządzeniu."}
document.querySelectorAll(".tab").forEach(b=>b.addEventListener("click",()=>setMode(b.dataset.tab)));
$("connection").textContent=db?"POŁĄCZONO Z SERWEREM":"TRYB LOKALNY";
if(!db){$("authHint").textContent="Tryb demonstracyjny: dane są zapisywane tylko na tym urządzeniu. Dodaj konfigurację Supabase, aby połączyć wielu użytkowników."}

async function enter(u){user=u;$("authView").classList.add("hidden");$("appView").classList.remove("hidden");await refreshAll()}
$("authSubmit").onclick=async()=>{
 const email=$("email").value.trim().toLowerCase(), password=$("password").value, code=$("inviteCode").value.trim().toUpperCase();
 if(!email||password.length<6){toast("Podaj e-mail i hasło (minimum 6 znaków).");return}
 if(db){
  if(mode==="signup"){
   if(!code){toast("Wpisz kod zaproszenia.");return}
   const check=await db.rpc("check_invite",{invite_code:code});if(check.error||!check.data){toast("Kod jest nieprawidłowy lub wykorzystany.");return}
   const r=await db.auth.signUp({email,password});if(r.error){toast(r.error.message);return}
   if(r.data.user){const claim=await db.rpc("redeem_invite",{invite_code:code});if(claim.error){toast("Konto utworzone, ale kod nie został przypisany. Skontaktuj się z administratorem.");return}}
   toast("Konto utworzone. Jeśli wymagane, potwierdź e-mail.");
   if(r.data.session)enter(r.data.user);return;
  } else {const r=await db.auth.signInWithPassword({email,password});if(r.error){toast("Nie udało się zalogować: "+r.error.message);return}enter(r.data.user)}
 }else{
  if(mode==="signup"){
   if(!code){toast("Wpisz kod zaproszenia. W trybie lokalnym utwórz pierwszy kod w wersji demo: wpisz FIRST.");return}
   const valid=code==="FIRST"||localData.invites.some(i=>i.code===code&&!i.used);
   if(!valid){toast("Nie znaleziono wolnego kodu na tym urządzeniu.");return}
   if(localData.users.some(u=>u.email===email)){toast("To konto już istnieje.");return}
   const u={id:crypto.randomUUID(),email,password};localData.users.push(u);
   const inv=localData.invites.find(i=>i.code===code);if(inv)inv.used=true;saveLocal();enter(u);
  }else{const u=localData.users.find(u=>u.email===email&&u.password===password);if(!u){toast("Brak konta lub nieprawidłowe hasło.");return}enter(u)}
 }
};
$("logoutBtn").onclick=async()=>{if(db)await db.auth.signOut();user=null;$("appView").classList.add("hidden");$("authView").classList.remove("hidden")};

document.querySelectorAll(".nav-btn").forEach(b=>b.onclick=()=>{document.querySelectorAll(".nav-btn").forEach(x=>x.classList.toggle("active",x===b));document.querySelectorAll(".page").forEach(p=>p.classList.toggle("hidden",p.id!==b.dataset.page));if(b.dataset.page==="messagesPage")markRead()});
$("wishInput").addEventListener("input",()=>$("charCount").textContent=$("wishInput").value.length+" / 240");
const replies=["Wpis został zapisany. Każda opowieść zaczyna się od jednego zdania.","System przyjął twoje życzenie. Reszta pozostaje częścią historii.","Zapisano. Czasem najciekawsze odpowiedzi kryją się między wierszami.","Twoje słowa trafiły do archiwum. Nie zapomnij, że to tylko fikcja."];
$("wishSubmit").onclick=async()=>{
 const value=$("wishInput").value.trim();if(value.length<3){toast("Wpisz życzenie (minimum 3 znaki).");return}
 const item={text:value,response:replies[Math.floor(Math.random()*replies.length)],created_at:new Date().toISOString()};
 if(db){const r=await db.from("wishes").insert({user_id:user.id,text:item.text,response:item.response});if(r.error){toast(r.error.message);return}}
 else{item.user_id=user.id;localData.wishes.unshift(item);saveLocal()}
 $("wishResult").textContent=item.response;$("wishResult").classList.remove("hidden");$("wishInput").value="";$("charCount").textContent="0 / 240";refreshWishes();toast("Życzenie zapisane.");
};
async function refreshWishes(){
 let items=[];if(db){const r=await db.from("wishes").select("text,response,created_at").eq("user_id",user.id).order("created_at",{ascending:false}).limit(8);if(!r.error)items=r.data}
 else items=localData.wishes.filter(x=>x.user_id===user.id).slice(0,8);
 $("wishHistory").innerHTML=items.length?items.map(x=>`<div class="history-item"><small>${new Date(x.created_at).toLocaleString("pl-PL")}</small><p>${escapeHtml(x.text)}</p></div>`).join(""):'<div class="empty">Brak zapisanych życzeń.</div>';
}
async function refreshMessages(){
 let items=[];if(db){const r=await db.from("messages").select("id,title,body,created_at,read").eq("user_id",user.id).order("created_at",{ascending:false});if(!r.error)items=r.data}
 else items=localData.messages.filter(x=>x.user_id===user.id);
 $("messageList").innerHTML=items.length?items.map(x=>`<article class="message ${x.read?"":"unread"}"><small>${new Date(x.created_at).toLocaleString("pl-PL")}</small><h4>${escapeHtml(x.title)}</h4><p>${escapeHtml(x.body)}</p>${x.read?"":`<button data-read="${x.id}">OZNACZ JAKO PRZECZYTANE</button>`}</article>`).join(""):'<div class="empty">Cisza po drugiej stronie.</div>';
 document.querySelectorAll("[data-read]").forEach(b=>b.onclick=async()=>{if(db)await db.from("messages").update({read:true}).eq("id",b.dataset.read).eq("user_id",user.id);else{const m=localData.messages.find(x=>x.id===b.dataset.read);if(m)m.read=true;saveLocal()}refreshMessages();updateDot()});
}
async function markRead(){/* messages are marked individually */}
async function updateDot(){let count=0;if(db){const r=await db.from("messages").select("id",{count:"exact",head:true}).eq("user_id",user.id).eq("read",false);count=r.count||0}else count=localData.messages.filter(x=>x.user_id===user.id&&!x.read).length;$("unreadDot").classList.toggle("hidden",count===0)}
async function refreshInvites(){
 let items=[];if(db){const r=await db.from("invites").select("code,used_by,created_at").eq("creator_id",user.id).order("created_at",{ascending:false});if(!r.error)items=r.data}
 else items=localData.invites.filter(x=>x.creator_id===user.id);
 $("inviteList").innerHTML=items.length?items.map(x=>`<div class="history-item"><p><b>${escapeHtml(x.code)}</b> — ${x.used_by||x.used?"WYKORZYSTANY":"OCZEKUJE"}</p></div>`).join(""):'<div class="empty">Nie utworzono jeszcze kodów.</div>';
}
$("makeInvite").onclick=async()=>{
 const code="WISH-"+Math.random().toString(36).slice(2,6).toUpperCase();
 if(db){const r=await db.from("invites").insert({code,creator_id:user.id});if(r.error){toast(r.error.message);return}}
 else{localData.invites.unshift({code,creator_id:user.id,used:false,created_at:new Date().toISOString()});saveLocal()}
 $("inviteOutput").innerHTML=`${code} <button id="copyInvite">KOPIUJ</button>`;$("inviteOutput").classList.remove("hidden");$("copyInvite").onclick=()=>navigator.clipboard.writeText(code).then(()=>toast("Kod skopiowany."));refreshInvites();
};
async function refreshAll(){await Promise.all([refreshWishes(),refreshMessages(),refreshInvites(),updateDot()])}
$("notifyBtn").onclick=async()=>{if(!("Notification"in window)){toast("Ta przeglądarka nie obsługuje powiadomień.");return}const p=await Notification.requestPermission();toast(p==="granted"?"Powiadomienia przeglądarki włączone.":"Nie przyznano zgody.");if(p==="granted"&&"serviceWorker"in navigator){const reg=await navigator.serviceWorker.ready;reg.showNotification("WISH.exe",{body:"System jest gotowy. Otwórz aplikację.",icon:"icon.svg"})}};
if("serviceWorker"in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
if(db){db.auth.getSession().then(({data})=>{if(data.session)enter(data.session.user)});db.auth.onAuthStateChange((_event,session)=>{if(session&&!user)enter(session.user)})}
else setMode("login");
