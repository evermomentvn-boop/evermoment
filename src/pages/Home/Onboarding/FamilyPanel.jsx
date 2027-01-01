import {rememberLink,forgetLink,googleLinked} from "../../../accountLink.mjs";
import LatestPhoto from "./LatestPhoto";
import { useState } from "react";
import { supabase } from "../../../supabase";

export default function FamilyPanel({houseState,retryHouse,customerCode,customerId,linkStatus,onRename,user,house,joined,onEntry,onOpen,onPhoto}) {
  const [link,setLink] = useState("");
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState("");
  const [confirmLink,setConfirmLink] = useState(false);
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
  return <section className="ew-panel" aria-label="Gia đình của tôi">
    <header className="ew-house-head">
      <div><strong>{house?.name || (joined.length ? "Nhà đã tham gia" : "Nhà của bạn")}</strong>
      <small>{[customerCode,linked?"Đã liên kết Google":user.is_anonymous?"Đang trải nghiệm":"Tài khoản email"].filter(Boolean).join(" · ")}</small></div>
      {house && <button disabled={busy} onClick={()=>user.is_anonymous?setConfirmLink(true):act(false)}>Mời người thân</button>}
    </header>
    {statusText[linkStatus] && <p role="status">{statusText[linkStatus]}</p>}
    <LatestPhoto homes={[house,...joined.map(j=>j.households)].filter(Boolean)} onOpen={onOpen}/>
    {house && <button className="ew-primary" onClick={()=>onOpen(house)}>Chia sẻ ảnh với cả nhà</button>}
    {joined.map(({households:h})=><button key={h.id} onClick={()=>onOpen(h)}>Vào {h.name}　›</button>)}
    {houseState==="loading" && <p role="status">Đang mở Nhà…</p>}
    {houseState==="error" && <button onClick={retryHouse}>Chưa tải được Nhà · Thử lại</button>}
    {houseState==="ready" && !house && <button onClick={()=>onEntry("role")}>Tạo Nhà của mình</button>}
    {!linked && <div className="ew-protect">
      {confirmLink ? <>
        <strong>Giữ lại Nhà trước khi gửi lời mời</strong>
        <p>Chọn Google chưa gắn với EverMoment. Khi quay lại, bấm Mời người thân để lấy đường dẫn.</p>
        <button disabled={busy} onClick={()=>setConfirmLink(false)}>Để sau</button>
      </> : <p>{user.is_anonymous?"Liên kết Google để tìm lại ảnh khi đổi máy hoặc xóa dữ liệu trình duyệt.":"Bạn có thể dùng Google để đăng nhập lần sau."}</p>}
      <button disabled={busy} onClick={()=>act(true)}>Liên kết Google</button>
    </div>}
    <details>
      <summary>Kho riêng và cài đặt Nhà</summary>
      <button onClick={onPhoto}>Thêm ảnh vào kho riêng</button>
      <button onClick={()=>onEntry("code")}>Nhập mã mời</button>
      {house?.created_by===user.id && (draft===null ?
        <button onClick={()=>setDraft(house.name)}>Đổi tên Nhà</button> :
        <form onSubmit={rename}>
          <label>Tên Nhà<input value={draft} maxLength={60} onChange={e=>setDraft(e.target.value)}/></label>
          <button disabled={busy || !draft.trim()}>Lưu tên Nhà</button>
          <button type="button" disabled={busy} onClick={()=>setDraft(null)}>Hủy</button>
        </form>)}
    </details>
    {link && <>
      <p>Mỗi lời mời dùng một lần trong 48 giờ. Chỉ gửi cho người bạn tin tưởng.</p>
      <input aria-label="Đường dẫn mời" readOnly value={link} onFocus={e=>e.target.select()}/>
      <button onClick={async()=>{
        try {await navigator.clipboard.writeText(link);setMessage("Đã sao chép. Bạn có thể gửi qua Zalo.");}
        catch {setMessage("Chạm vào đường dẫn và chọn Sao chép.");}
      }}>Sao chép lời mời</button>
    </>}
    {message && <p role="status">{message}</p>}
  </section>;
}
