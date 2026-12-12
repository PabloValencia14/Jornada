const enc=new TextEncoder(),dec=new TextDecoder();
const b64=b=>{let s="";for(let i=0;i<b.length;i+=32768)s+=String.fromCharCode(...b.subarray(i,i+32768));return btoa(s)};
const un64=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0));
const random=n=>crypto.getRandomValues(new Uint8Array(n));
const algo="AES-GCM", iterations=600000;
const aad=enc.encode("Jornada vault v1");
export async function derive(password,salt){
 const base=await crypto.subtle.importKey("raw",enc.encode(password),"PBKDF2",false,["deriveKey"]);
 return crypto.subtle.deriveKey({name:"PBKDF2",hash:"SHA-256",salt,iterations},base,{name:algo,length:256},false,["encrypt","decrypt"]);
}
async function seal(key,bytes,context=aad){const iv=random(12);return {iv:b64(iv),ciphertext:b64(new Uint8Array(await crypto.subtle.encrypt({name:algo,iv,additionalData:context},key,bytes)))}}
async function unseal(key,box,context=aad){return new Uint8Array(await crypto.subtle.decrypt({name:algo,iv:un64(box.iv),additionalData:context},key,un64(box.ciphertext)))}
export async function newVault(password,data){
 if(password.length<12)throw Error("La contraseña debe tener al menos 12 caracteres");
 const salt=random(16),raw=random(32);
 try{const wrapping=await derive(password,salt),key=await crypto.subtle.importKey("raw",raw,algo,false,["encrypt","decrypt"]);
 const envelope={format:"jornada-vault-1",kdf:"PBKDF2-SHA256",iterations,salt:b64(salt),wrapped:await seal(wrapping,raw,enc.encode("Jornada key v1")),revision:0};
 return {key,envelope:await encryptData(key,envelope,data)};
 }finally{raw.fill(0)}
}
export function validateEnvelope(e){
 if(!e||e.format!=="jornada-vault-1"||e.kdf!=="PBKDF2-SHA256"||e.iterations!==iterations||!Number.isSafeInteger(e.revision)||e.revision<0||typeof e.salt!=="string"||un64(e.salt).length!==16)throw Error("Copia cifrada incompatible");
 for(const box of [e.wrapped,e.data])if(!box||typeof box.iv!=="string"||typeof box.ciphertext!=="string"||un64(box.iv).length!==12||box.ciphertext.length>40000000)throw Error("Copia cifrada inválida");
 return e;
}
export async function unlock(password,e){
 validateEnvelope(e);const wrapping=await derive(password,un64(e.salt));let raw;
 try{raw=await unseal(wrapping,e.wrapped,enc.encode("Jornada key v1"));const key=await crypto.subtle.importKey("raw",raw,algo,false,["encrypt","decrypt"]);return {key,data:await decryptData(key,e)}}catch{throw Error("Contraseña incorrecta o copia dañada")}finally{raw?.fill(0)}
}
export async function encryptData(key,e,data){
 const revision=e.revision+1;return {...e,revision,data:await seal(key,enc.encode(JSON.stringify(data)),enc.encode("Jornada data v1:"+revision))};
}
export async function decryptData(key,e){return JSON.parse(dec.decode(await unseal(key,e.data,enc.encode("Jornada data v1:"+e.revision))))}
const DB="jornada-private-v1";
function db(){return new Promise((resolve,reject)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>r.result.createObjectStore("vault");r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
export async function readVault(){const d=await db();try{return await new Promise((resolve,reject)=>{const r=d.transaction("vault").objectStore("vault").get("current");r.onsuccess=()=>resolve(r.result??null);r.onerror=()=>reject(r.error)})}finally{d.close()}}
export async function writeVault(value,expected){
 const d=await db();try{await new Promise((resolve,reject)=>{const t=d.transaction("vault","readwrite"),s=t.objectStore("vault"),r=s.get("current");let conflict=false;
 r.onsuccess=()=>{const old=r.result;if((old?.revision??null)!==expected){conflict=true;t.abort();return}if(old)s.put(old,"previous");s.put(value,"current")};
 t.oncomplete=resolve;t.onabort=()=>reject(Error(conflict?"Los datos cambiaron en otra pestaña. Bloquea y vuelve a abrir.":"No se pudo guardar; no se modificó el registro"));t.onerror=()=>reject(t.error);
 })}finally{d.close()}
}
export async function requestPersistence(){try{return !!(await navigator.storage?.persisted()||await navigator.storage?.persist())}catch{return false}}

export async function enrollPasskey(password,e){
 if(!navigator.credentials||!globalThis.PublicKeyCredential)throw Error("Passkeys no disponibles");
 const wrapping=await derive(password,un64(e.salt));let raw,prf;
 try{
 raw=await unseal(wrapping,e.wrapped,enc.encode("Jornada key v1"));
 const salt=random(32);
 const credential=await navigator.credentials.create({publicKey:{challenge:random(32),rp:{name:"Jornada"},user:{id:random(32),name:"jornada-local",displayName:"Jornada local"},pubKeyCredParams:[{type:"public-key",alg:-7},{type:"public-key",alg:-257}],authenticatorSelection:{authenticatorAttachment:"platform",residentKey:"required",userVerification:"required"},attestation:"none",extensions:{prf:{eval:{first:salt}}}}});
 if(!credential)throw Error("No se creó la passkey");
 let result=credential.getClientExtensionResults().prf;
 if(!result?.results?.first){
 const assertion=await navigator.credentials.get({publicKey:{challenge:random(32),allowCredentials:[{type:"public-key",id:credential.rawId}],userVerification:"required",extensions:{prf:{eval:{first:salt}}}}});
 result=assertion?.getClientExtensionResults().prf;
 }
 if(!result?.results?.first)throw Error("Este dispositivo no ofrece WebAuthn PRF. Usa la contraseña.");
 prf=new Uint8Array(result.results.first);const key=await crypto.subtle.importKey("raw",prf,algo,false,["encrypt","decrypt"]);
 return {...e,passkey:{id:b64(new Uint8Array(credential.rawId)),salt:b64(salt),wrapped:await seal(key,raw,enc.encode("Jornada PRF v1"))}};
 }finally{raw?.fill(0);prf?.fill(0)}
}
export async function unlockPasskey(e){
 validateEnvelope(e);const p=e.passkey;if(!p)throw Error("No hay passkey configurada");let raw,prf;
 try{const c=await navigator.credentials.get({publicKey:{challenge:random(32),allowCredentials:[{type:"public-key",id:un64(p.id)}],userVerification:"required",extensions:{prf:{eval:{first:un64(p.salt)}}}}});
 const result=c?.getClientExtensionResults().prf?.results?.first;if(!result)throw Error("No se pudo obtener la clave local");
 prf=new Uint8Array(result);const wrap=await crypto.subtle.importKey("raw",prf,algo,false,["decrypt"]);
 raw=await unseal(wrap,p.wrapped,enc.encode("Jornada PRF v1"));const key=await crypto.subtle.importKey("raw",raw,algo,false,["encrypt","decrypt"]);return {key,data:await decryptData(key,e)};
 }finally{raw?.fill(0);prf?.fill(0)}
}
