import test from "node:test";
import assert from "node:assert/strict";
import {chooseHome,eventsFor,makeRows,monthKey} from "../src/pages/Home/Onboarding/familyLogic.mjs";

test("joining selects the invited home, stale IDs never open removed homes",()=>{
  const homes=[{id:"owned"},{id:"joined"}];
  assert.equal(chooseHome(homes,"joined"),homes[1]);
  assert.equal(chooseHome(homes,"removed"),homes[0]);
  assert.equal(chooseHome([],"removed"),null);
});
test("alerts point to the exact household and exclude own activity and unrelated replies",()=>{
  const posts=[{id:1,author_id:"me",household_id:"A"},{id:2,author_id:"mom",household_id:"B",created_at:"2026-12-25"}];
  const reply={id:3,user_id:"mom",post_id:1,created_at:"2026-12-26",body:"Hi"};
  const heart={post_id:1,user_id:"dad",emoji:"❤️",created_at:"2026-12-27"};
  const result=eventsFor(posts,[reply,{...reply,user_id:"me"},{...reply,post_id:2}],[heart,{...heart,post_id:7},{...heart,user_id:"me"}],"me");
  assert.deepEqual(result.map(x=>[x.who,x.post.household_id]),[["dad","A"],["mom","A"],["mom","B"]]);
  assert.equal(new Set(result.map(x=>x.key)).size,3);
});
test("batch and messages target only the chosen family",()=>{
  const rows=makeRows("joined","me",["a","b"]," Hi ");
  assert.deepEqual(rows.map(r=>[r.author_id,r.household_id,r.body,r.photo_url]),[["me","joined","Hi","a"],["me","joined","Hi","b"]]);
  assert.equal(makeRows("joined","me",[],"Hello")[0].photo_url,null);
});
test("month groups distinguish years using local dates",()=>{
  assert.equal(monthKey(new Date(2026,11,31)), "2026-12");
  assert.equal(monthKey(new Date(2027,0,1)), "2027-01");
});
