import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";
import { getAuth, signInWithEmailAndPassword, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js";
import { getFirestore, collection, addDoc, query, where, getDocs, orderBy, serverTimestamp } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const app=initializeApp(firebaseConfig), auth=getAuth(app), db=getFirestore(app);
const $=id=>document.getElementById(id), prices={"Elgoliz":360,"Xtan 6.75":800,"Xtan 38.5":3500,"Alkapac":120,"Relugoliz":560,"Dienoplus":495,"Fepink Inj":700,"Fepink CR":140};
const target=700000;let currentUser=null,currentProfile=null,cached=[];
const gu=n=>"₹"+Math.round(n).toLocaleString("en-IN");
const today=()=>{let d=new Date();return new Date(d-d.getTimezoneOffset()*60000).toISOString().slice(0,10)};
$("saleDate").value=today();$("month").value=today().slice(0,7);
$("loginBtn").onclick=async()=>{try{await signInWithEmailAndPassword(auth,$("email").value.trim(),$("password").value);$("loginMsg").textContent=""}catch(e){$("loginMsg").textContent="Login failed. Email/password check કરો."}};
$("logout").onclick=()=>signOut(auth);
onAuthStateChanged(auth,async user=>{
 currentUser=user;if(!user){$("login").classList.remove("hidden");$("app").classList.add("hidden");return}
 try{
  const {doc,getDoc}=await import("https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js");
  const snap=await getDoc(doc(db,"users",user.uid));if(!snap.exists())throw Error("Profile missing");
  currentProfile=snap.data();$("login").classList.add("hidden");$("app").classList.remove("hidden");
  $("welcome").textContent=currentProfile.name||user.email;$("roleLabel").textContent=currentProfile.role==="admin"?"Administrator":"Representative";
  if(currentProfile.role==="admin"){$("adminPanel").classList.remove("hidden");$("repPanel").classList.add("hidden");await loadAdmin()}
  else if(currentProfile.role==="rep"){$("repPanel").classList.remove("hidden");$("adminPanel").classList.add("hidden");await loadMine()}
  else throw Error("Role not authorized");
 }catch(e){$("login").classList.remove("hidden");$("app").classList.add("hidden");$("loginMsg").textContent="Account setup incomplete. Admin setup guide જુઓ."}
});
async function loadAdmin(){
 const m=$("month").value;const q=query(collection(db,"sales"),where("month","==",m),orderBy("date","desc"));const s=await getDocs(q);cached=s.docs.map(d=>({id:d.id,...d.data()}));renderAdmin();
}
function renderAdmin(){
 const mtotal=cached.reduce((a,e)=>a+e.amount,0),t=cached.filter(e=>e.date===today()).reduce((a,e)=>a+e.amount,0);
 $("monthTotal").textContent=gu(mtotal);$("achievement").textContent=(mtotal/target*100).toFixed(1)+"%";$("todayTotal").textContent=gu(t);$("pending").textContent=gu(Math.max(0,target-mtotal));
 $("repTotals").innerHTML=["Boy 1","Boy 2","Boy 3","Boy 4"].map(n=>{let v=cached.filter(e=>e.repName===n).reduce((a,e)=>a+e.amount,0);return `<p>${n}: <b>${gu(v)}</b> / ₹1,75,000</p>`}).join("");
 $("entries").innerHTML=cached.map(e=>`<tr><td>${e.date}</td><td>${e.repName}</td><td>${safe(e.doctor)}</td><td>${e.product}</td><td>${e.qty}</td><td>${gu(e.amount)}</td></tr>`).join("");
}
function safe(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
$("month").onchange=loadAdmin;
$("saveSale").onclick=async()=>{
 const date=$("saleDate").value,doctor=$("doctor").value.trim(),product=$("product").value,qty=Number($("qty").value);
 if(!date||date>today()||!doctor||!Number.isInteger(qty)||qty<1){$("saleMsg").textContent="Date, Doctor અને valid Quantity ભરો.";return}
 const amount=qty*prices[product];
 try{await addDoc(collection(db,"sales"),{date,month:date.slice(0,7),doctor,product,qty,rate:prices[product],amount,repUid:currentUser.uid,repName:currentProfile.name,createdAt:serverTimestamp()});$("saleMsg").textContent="Entry saved."; $("doctor").value="";$("qty").value="";await loadMine()}
 catch(e){$("saleMsg").textContent="Save failed. Internet અથવા account permission તપાસો."}
};
$("product").onchange=$("qty").oninput=()=>{$("amount").textContent="Amount: "+gu((Number($("qty").value)||0)*prices[$("product").value])};
async function loadMine(){const q=query(collection(db,"sales"),where("repUid","==",currentUser.uid),orderBy("date","desc"));const s=await getDocs(q);$("myEntries").innerHTML=s.docs.map(d=>{let e=d.data();return `<tr><td>${e.date}</td><td>${safe(e.doctor)}</td><td>${e.product}</td><td>${e.qty}</td><td>${gu(e.amount)}</td></tr>`}).join("")}
$("csv").onclick=()=>{let rows=[["Date","Representative","Doctor","Product","Rate","Qty","Amount"],...cached.map(e=>[e.date,e.repName,e.doctor,e.product,e.rate,e.qty,e.amount])];let csv="\uFEFF"+rows.map(r=>r.map(v=>'"'+String(v??"").replace(/"/g,'""')+'"').join(",")).join("\r\n");let a=document.createElement("a");a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));a.download="MSN-Secondary-"+$("month").value+".csv";a.click();URL.revokeObjectURL(a.href)};
