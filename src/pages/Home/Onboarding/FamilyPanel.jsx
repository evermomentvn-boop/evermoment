import {rememberLink,forgetLink,googleLinked} from "../../../accountLink.mjs";
import {chooseHome,monthKey,eventsFor} from "./familyLogic.mjs";
import {useFamily} from "./useFamily";
import Moment,{stamp} from "./Moment";
import {Sheet,Composer} from "./FamilySheet";
import "./family.css";
import { useState,useEffect } from "react";
import { supabase } from "../../../supabase";

export default function FamilyPanel({tab,setTab,onBadge,compose,closeCompose,onCamera,initialId,houseState,retryHouse,customerCode,customerId,linkStatus,onRename,user,house,joined,onEntry,onOpen,onPhoto}) {
  const [link,setLink] = useState("");
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState("");

  const [draft,setDraft] = useState(null);
  const linked = googleLinked(user);
  const statusText = {
    linked:"Đã liên kết Google. Mã tài khoản và kho của bạn được giữ nguyên.",
    duplicate:"Google này đã gắn với tài khoản khác. Hãy chọn Google khác để giữ Nhà hiện tại.",
    cancelled:"Chưa liên kết Google. Bạn vẫn đang dùng kho cũ."
  };
  async function rename(e) {
    e.preventDefault();
    if (!draft?.trim() || busy || house.created_by!==user.id) return;
    setBusy(true);
    setMessage("");
    try {
      const {data,error}=await supabase.from("households").update({name:draft.trim()})
        .eq("id",house.id).eq("created_by",user.id).select("id,name,created_by").single();
      if(error || !data) throw error;
      onRename(data);
      setDraft(null);
      setMessage("Đã lưu tên Nhà.");
    } catch { setMessage("Chưa lưu được tên Nhà. Hãy thử lại."); }
    finally {setBusy(false);}
  }
  async function act(connect) {
    if (busy) return;
    setBusy(true);
    setMessage("");
    try {
      if (connect) {
        rememberLink(user.id,customerId);
        const {error} = await supabase.auth.linkIdentity({
          provider:"google",options:{redirectTo:location.origin,queryParams:{prompt:"select_account"}}
        });
        if(error) throw error;
      } else {
        const {data,error}=await supabase.rpc("em_family_entry",{action:"invite",label:String(house.id)});
        if(error || !data?.token) throw new Error();
        setLink(location.origin+"/?invite="+data.token);
      }
    } catch {
      if(connect) {try {forgetLink();} catch { /* storage unavailable */ }}
      setMessage(connect ? "Chưa liên kết được. Hãy giữ phiên hiện tại và thử lại." : "Chưa tạo được lời mời. Vui lòng thử lại.");
    } finally {setBusy(false);}
  }
  const pref="em.home."+user.id;
  const readKey="em.read."+user.id;
  const [selected,select]=useState(()=>{
    try{return initialId||localStorage.getItem(pref);}catch{return initialId;}
  });
  const [read,mark]=useState(()=>{
    try{const ids=JSON.parse(localStorage.getItem(readKey));return Array.isArray(ids)?ids:[];}catch{return [];}
  });
  const [sheet,show]=useState("");
  const [month,filter]=useState("");
  const [limit,setLimit]=useState(30);
  const [count,display]=useState(5);
  const [focus,spot]=useState(null);
  const homes=[house,...joined.map(j=>j.households)].filter(Boolean);
  const home=chooseHome(homes,selected);
  const owner=home?.created_by===user.id;
  const feed=useFamily(homes,user.id,home?.id,limit);
  const events=eventsFor(feed.posts,feed.comments,feed.reactions,user.id);
  const unseen=events.filter(e=>!read.includes(e.key));
  useEffect(()=>onBadge(unseen.length),[unseen.length,onBadge]);
  useEffect(()=>{
    if(selected)try{localStorage.setItem(pref,selected);}catch{ /* session only */ }
  },[selected,pref]);
  const people=[...new Set([home?.created_by,...feed.members.filter(m=>m.household_id===home?.id).map(m=>m.user_id)].filter(Boolean))];
  const name=id=>id===user.id?"Bạn":feed.names[id]||"Người thân";
  const rows=feed.posts.filter(p=>p.household_id===home?.id);
  const months=[...new Set(rows.map(p=>monthKey(p.created_at)))];
  const visible=rows.filter(p=>focus?p.id===focus:!month||monthKey(p.created_at)===month);
  function close(){
    show("");setMessage("");setDraft(null);setLink("");
    if(compose)closeCompose();
  }
  function choose(id,post=null){
    close();select(id);filter("");display(5);spot(post);
    if(id!==home?.id)setLimit(30);
    setTab("home");window.scrollTo(0,0);
  }
  function seen(items){
    const ids=[...new Set([...items.map(e=>e.key),...read])].slice(0,1000);
    mark(ids);
    try{localStorage.setItem(readKey,JSON.stringify(ids));}catch{ /* session only */ }
  }
  async function copy(value){
    try{await navigator.clipboard.writeText(value);setMessage("Đã sao chép.");}
    catch{setMessage("Nhấn giữ đường dẫn để sao chép.");}
  }
  async function changeMember(id){
    const leave=id===user.id;
    if(busy||!window.confirm(leave?"Rời "+home.name+" và ngừng chia sẻ hành trình với Nhà này?":
      "Xóa "+name(id)+" khỏi "+home.name+" và gỡ các hành trình họ đã chia sẻ?"))return;
    setBusy(true);
    try{
      const {error}=await supabase.rpc(leave?"leave_household_and_shares":"remove_household_member_and_shares",
        leave?{p_household_id:home.id}:{p_household_id:home.id,p_member_user_id:id});
      if(error)throw error;
      if(leave){choose(homes.find(h=>h.id!==home.id)?.id||"");retryHouse();}
      else{feed.refresh();setMessage("Đã gỡ thành viên.");}
    }catch{setMessage("Chưa cập nhật được thành viên. Hãy thử lại.");}
    finally{setBusy(false);}
  }
  function invite(){
    setMessage("");show("invite");
    if(linked&&!link)act(false);
  }
  const protect=<>
    <p>Liên kết Google để mở lại Nhà và kho ảnh khi đổi máy. Chọn tài khoản Google chưa dùng cho EverMoment.</p>
    <button className="fm-primary" disabled={busy} onClick={()=>act(true)}>Liên kết Google</button>
  </>;
  const create=!house&&houseState==="ready"&&<button className="fm-soft" onClick={()=>onEntry("role")}>Tạo Nhà của mình</button>;
  const join=<button className="fm-soft" onClick={()=>onEntry("code")}>Nhập mã mời</button>;
  const problem=houseState==="error"||feed.error;
  const loading=houseState==="loading"||feed.loading;
  const retry=<button className="fm-soft" onClick={()=>{retryHouse();feed.refresh();}}>Chưa tải được Nhà · Thử lại</button>;
  return <>
    {tab==="home"&&<section className="fm fm-main" aria-label="Ảnh gia đình">
      {statusText[linkStatus]&&<p role="status">{statusText[linkStatus]}</p>}
      {problem?retry:houseState==="loading"?<p>Đang mở Nhà…</p>:!home?<>
        <div className="fm-cover"><h2>Cả nhà ở gần nhau hơn</h2><p>Tạo Nhà để chia sẻ ảnh, hoặc nhập mã người thân gửi cho bạn.</p></div>
        {create}{join}
      </>:<>
        <div className="fm-row">
          <button className="fm-title" onClick={()=>show("homes")}><small>{owner?"NHÀ CỦA BẠN":"NHÀ ĐÃ THAM GIA"}</small>
            <strong>{home.name} ⌄</strong></button>
          <button className="fm-pill" onClick={()=>show("people")}>{loading?"Thành viên":people.length+" người"} ›</button>
        </div>
        <div className="fm-row">
          <button className="fm-primary" onClick={()=>show("post")}>＋ Chia sẻ ảnh</button>
          {owner&&<button className="fm-soft" onClick={invite}>Mời người thân</button>}
        </div>
        {loading?<p role="status">Đang tải khoảnh khắc…</p>:!rows.length?
          <div className="fm-cover"><h2>Hôm nay nhà mình thế nào?</h2><p>Gửi một bức ảnh để người ở xa cũng được cùng vui.</p></div>:<>
          {focus?<button onClick={()=>choose(home.id)}>‹ Tất cả khoảnh khắc</button>:
          <div className="fm-months" aria-label="Tháng chia sẻ">
            {["",...months].map(m=><button key={m} aria-pressed={month===m} onClick={()=>{filter(m);display(5);}}>
              {m?"Tháng "+Number(m.slice(5))+"/"+m.slice(0,4):"Mới nhất"}</button>)}
          </div>}
          {feed.partial&&<button onClick={feed.refresh}>Tải lại bình luận và cảm xúc</button>}
          {!visible.length&&<p>Không tìm thấy bài trong Nhà này.</p>}
          {visible.slice(0,count).map(p=><Moment key={String(p.id)+!!focus} post={p} feed={feed} uid={user.id} name={name} focus={!!focus}/>)}
          {visible.length>count?<button className="fm-soft" onClick={()=>display(count+5)}>Xem thêm</button>:
            !focus&&feed.more&&<button className="fm-soft" onClick={()=>setLimit(limit+30)}>Tải thêm tháng cũ</button>}
        </>}
        <button className="fm-soft" onClick={()=>onOpen(home)}>Hành trình và chuyện của Nhà ›</button>
      </>}
      {!linked&&<button className="fm-link" onClick={()=>show("account")}>Liên kết Google để giữ ảnh khi đổi máy ›</button>}
    </section>}
    {tab==="notifications"&&<section className="fm fm-main">
      <div className="fm-row"><h2>Thông báo</h2>{!!unseen.length&&<button onClick={()=>seen(events)}>Đã đọc tất cả</button>}</div>
      {problem?retry:loading?<p>Đang tải…</p>:!events.length&&<p>Khi người thân chia sẻ ảnh hoặc phản hồi bài của bạn, lời nhắn sẽ hiện ở đây.</p>}
      {events.map(e=><button className="fm-event" key={e.key} data-new={!read.includes(e.key)} onClick={()=>{seen([e]);choose(e.post.household_id,e.post.id);}}>
        <strong>{name(e.who)}</strong> {e.text}<small>{homes.find(h=>h.id===e.post.household_id)?.name} · {stamp(e.time)}</small>
      </button>)}
    </section>}
    {tab==="profile"&&<section className="fm fm-main"><button className="fm-soft" onClick={()=>show("account")}>{linked?"Đã liên kết Google":"Liên kết Google"} · {customerCode}</button>
      <button onClick={()=>show("homes")}>Quản lý Nhà và nhập mã mời ›</button></section>}
    {compose&&<Sheet title="Thêm khoảnh khắc" close={close}>
      {home&&!problem&&<button className="fm-primary" onClick={()=>{closeCompose();show("post");}}>Chia sẻ với {home.name}</button>}
      {create}
      <button className="fm-soft" onClick={()=>{close();setTab("private");onPhoto();}}>Lưu vào Kho riêng</button>
      <button onClick={()=>{close();setTab("private");onCamera();}}>Chụp ảnh vào Kho riêng</button>
    </Sheet>}
    {sheet==="post"&&home&&<Composer key={home.id} home={home} user={user} close={close} done={id=>{choose(id);feed.refresh();}}/>}
    {sheet==="homes"&&<Sheet title="Các Nhà của bạn" close={close}>
      {homes.map(h=><button className="fm-soft" key={h.id} onClick={()=>choose(h.id)}>{h.name} · {h.created_by===user.id?"Chủ Nhà":"Thành viên"} {h.id===home?.id?"✓":""}</button>)}
      {create}{join}
    </Sheet>}
    {sheet==="account"&&<Sheet title="Tài khoản" busy={busy} close={close}>
      <strong>{customerCode}</strong>{linked?<p>Đã liên kết Google</p>:protect}
      <p role="status">{message}</p>
    </Sheet>}
    {sheet==="people"&&home&&<Sheet title={home.name} close={close} busy={busy}>
      {people.map(id=><div className="fm-row" key={id}>
        <strong>{name(id)}{id===home.created_by?" · Chủ Nhà":""}</strong>
        {owner&&id!==user.id&&<button disabled={busy} onClick={()=>changeMember(id)}>Gỡ</button>}
      </div>)}
      {owner?<><button className="fm-primary" disabled={busy} onClick={invite}>Mời người thân</button>
        {draft===null?<button onClick={()=>setDraft(home.name)}>Đổi tên Nhà</button>:
          <form className="fm-row" onSubmit={rename}><input aria-label="Tên Nhà" maxLength={60} value={draft} onChange={e=>setDraft(e.target.value)}/><button disabled={busy}>Lưu</button></form>}
      </>:<button disabled={busy} onClick={()=>changeMember(user.id)}>Rời Nhà</button>}
      {join}<p role="status">{message}</p>
    </Sheet>}
    {sheet==="invite"&&house&&<Sheet title={"Mời vào "+house.name} close={close} busy={busy}>
      {!linked?protect:link?<>
        <p>Gửi riêng cho một người. Lời mời dùng một lần trong 48 giờ.</p>
        <input readOnly aria-label="Đường dẫn mời" value={link} onFocus={e=>e.target.select()}/>
        {navigator.share&&<button className="fm-primary" onClick={async()=>{
          try{await navigator.share({title:"EverMoment",text:"Cùng xem ảnh của "+house.name+" nhé!",url:link});}
          catch(e){if(e.name!=="AbortError")setMessage("Hãy sao chép đường dẫn để gửi.");}
        }}>Chia sẻ lời mời</button>}
        <div className="fm-row"><button className="fm-soft" onClick={()=>copy(link)}>Sao chép link</button>
          <button className="fm-soft" onClick={()=>copy(link.split("=")[1])}>Sao chép mã</button></div>
        <button disabled={busy} onClick={()=>act(false)}>Tạo lời mời cho người khác</button>
      </>:busy?<p>Đang tạo lời mời…</p>:<button onClick={()=>act(false)}>Tạo lại lời mời</button>}
      <p role="status">{message}</p>
    </Sheet>}
  </>;
}
