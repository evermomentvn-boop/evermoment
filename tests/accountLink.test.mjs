import test from "node:test";
import assert from "node:assert/strict";
import {googleLinked,linkResult,callbackError,rememberLink,pendingLink,forgetLink} from "../src/accountLink.mjs";

const pending = {userId:"first",customerId:"7"};
const guest = {id:"first",is_anonymous:true};
const linked = {id:"first",is_anonymous:false,identities:[{provider:"email"},{provider:"google"}]};
test("verify returned user and customer before reporting success",()=>{
  assert.equal(linkResult(pending,linked,7),"linked");
  assert.equal(linkResult(null,linked,7),"");
  assert.equal(linkResult(pending,{...linked,id:"other"},7),"mismatch");
  assert.equal(linkResult(pending,linked,8),"mismatch");
  assert.equal(linkResult(pending,null,7),"mismatch");
});
test("cancel, duplicate Google and email-only remain distinct",()=>{
  assert.equal(linkResult(pending,guest,7,"access_denied"),"cancelled");
  assert.equal(linkResult(pending,guest,7,"identity_already_exists"),"duplicate");
  assert.equal(googleLinked({id:"first",identities:[{provider:"email"}]}),false);
  assert.equal(googleLinked(guest),false);
});
test("recognise redirect errors in query or fragment",()=>{
  globalThis.location={search:"?error_code=email_exists",hash:""};
  assert.equal(callbackError(),"email_exists");
  location.hash="#error_code=identity_already_exists";
  assert.equal(callbackError(),"identity_already_exists");
  delete globalThis.location;
});
test("store only expected IDs for this tab and clear after verification",()=>{
  const state=new Map();
  globalThis.sessionStorage={getItem:k=>state.get(k),setItem:(k,v)=>state.set(k,v),removeItem:k=>state.delete(k)};
  rememberLink("first",7);
  assert.deepEqual(pendingLink(),pending);
  forgetLink();
  assert.equal(pendingLink(),null);
  assert.throws(()=>rememberLink("",7));
  delete globalThis.sessionStorage;
});
