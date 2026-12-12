import assert from "node:assert/strict";
import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
const dir=new URL(".",import.meta.url).pathname;
const types={html:"text/html",mjs:"text/javascript",js:"text/javascript",css:"text/css",webmanifest:"application/manifest+json",svg:"image/svg+xml",png:"image/png",woff2:"font/woff2"};
const requests=[];
const server=createServer(async(req,res)=>{try{
 requests.push([req.method,req.url]);const path=new URL(req.url,"http://localhost").pathname;
 const name=path==="/Jornada/"?"index.html":path.replace("/Jornada/","");
 if(!/^[a-zA-Z0-9._-]+$/.test(name))throw Error("bad path");
 res.setHeader("Content-Type",types[name.split(".").at(-1)]||"application/octet-stream");res.end(await readFile(join(dir,name)))
 }catch{res.statusCode=404;res.end()}});
await new Promise(r=>server.listen(0,"127.0.0.1",r));
let browser;
try{
 browser=await chromium.launch({headless:true});const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});const page=await ctx.newPage();
 const url="http://127.0.0.1:"+server.address().port+"/Jornada/";
 const errors=[];page.on("pageerror",e=>errors.push(e.message));
 await page.goto(url);await page.locator("#password").fill("una frase de prueba larga");await page.locator("#repeat").fill("una frase de prueba larga");await page.locator("#unlock").click();await page.locator("#punch").waitFor();
 await page.evaluate(()=>navigator.serviceWorker.ready);await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
 await page.locator("#punch").click();await page.locator("#break").waitFor();await page.locator("#break").click();await page.getByRole("heading",{name:"En descanso"}).waitFor();
 assert.equal(await page.locator("#punch").isDisabled(),true);
 const stored=await page.evaluate(()=>new Promise((resolve,reject)=>{const r=indexedDB.open("jornada-private-v1",1);r.onsuccess=()=>{const t=r.result.transaction("vault").objectStore("vault").get("current");t.onsuccess=()=>{resolve(t.result);r.result.close()};t.onerror=reject};r.onerror=reject}));
 assert.equal(stored.format,"jornada-vault-1");assert.ok(stored.data.ciphertext);assert.ok(!JSON.stringify(stored).includes('"entries"'));assert.ok(!JSON.stringify(stored).includes('"breaks"'));
 const before=requests.length;await ctx.setOffline(true);
 await page.reload();await page.locator("#password").fill("una frase de prueba larga");await page.locator("#unlock").click();await page.getByRole("heading",{name:"En descanso"}).waitFor();await page.locator("#break").click();await page.getByRole("heading",{name:"Jornada en curso"}).waitFor();await page.locator("#punch").click();await page.getByRole("heading",{name:"Revisar fichaje"}).waitFor();
 page.once("dialog",d=>d.accept());await page.locator("#confirm").click();await page.locator("#sheet").waitFor({state:"hidden"});await page.locator("[data-entry]").click();await page.locator("#entryNote").fill("Corrección de prueba");await page.locator("#reason").fill("Motivo de prueba");await page.locator("#save").click();await page.locator("#sheet").waitFor({state:"hidden"});await page.locator("[data-entry]").click();await page.locator("#confirm").waitFor();page.once("dialog",d=>d.accept());await page.locator("#confirm").click();await page.locator("#sheet").waitFor({state:"hidden"});await page.locator('[data-page="report"]').click();await page.getByRole("heading",{name:"Exportar registros"}).waitFor();
 assert.equal(await page.locator("nav").evaluate(el=>getComputedStyle(el).position),"fixed");await page.locator("#audit").click();await page.getByRole("dialog").waitFor();await page.locator("#cancel").click();await page.locator('[data-page="calendar"]').click();await page.locator("#goToday").click();await page.locator('[data-page="schedule"]').click();await page.locator("#add").click();await page.getByRole("dialog").waitFor();await page.locator("#cancel").click();
 const blocked=await page.evaluate(async()=>{try{await fetch("./private?fichaje=test");return false}catch{return true}});assert.equal(blocked,true);
 assert.equal(requests.length,before);assert.ok(requests.every(([m,p])=>m==="GET"&&!p.includes("?")));assert.deepEqual(errors,[]);
 console.log("OK: installation cache, encrypted IndexedDB, offline reload and clock/break, network blocked.");
}finally{await browser?.close();await new Promise(r=>server.close(r))}
