
import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";
import {
 getAuth, signInWithEmailAndPassword,
 onAuthStateChanged, signOut
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js";
import {
 getFirestore, collection, addDoc, query,
 where, getDocs, doc, getDoc, serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const $ = id => document.getElementById(id);

let currentUser = null;
let currentProfile = null;
let cached = [];

const money = n => "₹" + Number(n || 0).toLocaleString("en-IN");

function today(){
 const d = new Date();
 return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10);
}

function msg(id,text){
 if($(id)) $(id).textContent=text;
}

function showLogin(){
 $("login").classList.remove("hidden");
 $("app").classList.add("hidden");
}

function showApp(){
 $("login").classList.add("hidden");
 $("app").classList.remove("hidden");
}

$("loginBtn").onclick = async ()=>{
 const email=$("email").value.trim();
 const password=$("password").value;
 if(!email||!password){msg("loginMsg","Email અને Password ભરો.");return;}
 try{
  msg("loginMsg","Login થઈ રહ્યું છે...");
  await signInWithEmailAndPassword(auth,email,password);
 }catch(e){
  msg("loginMsg","Login Error: "+e.code+" "+e.message);
 }
};

$("logout").onclick=()=>signOut(auth);

onAuthStateChanged(auth,async user=>{
 currentUser=user;
 if(!user){showLogin();return;}
 try{
  const snap=await getDoc(doc(db,"users",user.uid));
  if(!snap.exists()) throw new Error("User Profile મળ્યું નથી.");
  currentProfile=snap.data();
  if(currentProfile.active!==true) throw new Error("User Active નથી.");
  showApp();
  msg("welcome",currentProfile.name||user.email);
  msg("roleLabel",currentProfile.role);
  if(currentProfile.role==="admin"){
   $("adminPanel").classList.remove("hidden");
   $("repPanel").classList.add("hidden");
   $("month").value=today().slice(0,7);
   await loadAdmin();
  }else if(currentProfile.role==="rep"){
   $("repPanel").classList.remove("hidden");
   $("adminPanel").classList.add("hidden");
   $("saleDate").value=today();
   await loadMine();
  }else throw new Error("Role admin અથવા rep હોવો જોઈએ.");
 }catch(e){
  showLogin();
  msg("loginMsg","Profile Error: "+e.message);
  console.error(e);
 }
});

async function loadAdmin(){
 const snap=await getDocs(collection(db,"sales"));
 cached=snap.docs.map(d=>d.data()).filter(s=>s.month===$("month").value);
 const total=cached.reduce((a,s)=>a+Number(s.amount||0),0);
 const todayTotal=cached.filter(s=>s.date===today()).reduce((a,s)=>a+Number(s.amount||0),0);
 const target=Number(currentProfile.monthlyTarget||700000);
 msg("monthTotal",money(total));
 msg("todayTotal",money(todayTotal));
 msg("pending",money(Math.max(0,target-total)));
 msg("achievement",(target?total/target*100:0).toFixed(1)+"%");
 $("entries").innerHTML=cached.map(s=>`
 <tr><td>${s.date||""}</td><td>${s.repName||""}</td>
 <td>${s.doctor||""}</td><td>${s.product||""}</td>
 <td>${s.qty||0}</td><td>${money(s.amount)}</td></tr>`).join("");
}

async function loadMine(){
 const q=query(collection(db,"sales"),where("repUid","==",currentUser.uid));
 const snap=await getDocs(q);
 const rows=snap.docs.map(d=>d.data());
 $("myEntries").innerHTML=rows.map(s=>`
 <tr><td>${s.date||""}</td><td>${s.doctor||""}</td>
 <td>${s.product||""}</td><td>${s.qty||0}</td>
 <td>${money(s.amount)}</td></tr>`).join("");
}

$("saveSale").onclick=async()=>{
 const date=$("saleDate").value;
 const doctor=$("doctor").value.trim();
 const product=$("product").value;
 const qty=Number($("qty").value);
 const amount=Number($("amountInput").value);
 if(!date||date>today()||!doctor||!product||!Number.isInteger(qty)||qty<1||!Number.isFinite(amount)||amount<=0){
  msg("saleMsg","બધી વિગતો સાચી રીતે ભરો.");
  return;
 }
 try{
  await addDoc(collection(db,"sales"),{
   date,month:date.slice(0,7),doctor,product,qty,amount,
   repUid:currentUser.uid,
   repName:currentProfile.name,
   createdAt:serverTimestamp()
  });
  msg("saleMsg","Entry સેવ થઈ ગઈ.");
  $("doctor").value="";
  $("qty").value="";
  $("amountInput").value="";
  await loadMine();
 }catch(e){
  msg("saleMsg","Save Error: "+e.message);
 }
};

$("month").onchange=()=>loadAdmin().catch(e=>msg("loginMsg",e.message));

$("csv").onclick=()=>{
 const rows=[["Date","Rep","Doctor","Product","Qty","Amount"],
 ...cached.map(s=>[s.date,s.repName,s.doctor,s.product,s.qty,s.amount])];
 const csv="\uFEFF"+rows.map(r=>r.map(v=>'"'+String(v??"").replace(/"/g,'""')+'"').join(",")).join("\r\n");
 const blob=new Blob([csv],{type:"text/csv"});
 const link=document.createElement("a");
 link.href=URL.createObjectURL(blob);
 link.download="VISHAL-SALES.csv";
 link.click();
 URL.revokeObjectURL(link.href);
};
