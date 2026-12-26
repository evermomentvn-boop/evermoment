import LatestPhoto from "./LatestPhoto";
import { useState } from "react";
import { supabase } from "../../../supabase";

export default function FamilyPanel({user,house,joined,onEntry,onOpen,onPhoto}) {
  const [link,setLink] = useState("");
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState("");
  const [confirmLink,setConfirmLink] = useState(false);
  async function act(connect) {
    if (busy) return;
    setBusy(true);
    setMessage("");
    try {
      if (connect) {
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
      setMessage(connect ? "Chưa liên kết được. Hãy giữ phiên hiện tại và thử lại." : "Chưa tạo được lời mời. Vui lòng thử lại.");
    } finally {setBusy(false);}
  }
  return <section className="ew-panel" aria-label="Gia đình của tôi">
    <LatestPhoto homes={[house,...joined.map(j=>j.households)].filter(Boolean)} onOpen={onOpen}/>
    {house && <>
      <button className="ew-primary" onClick={()=>onOpen(house)}>Chia sẻ ảnh với {house.name}　›</button>
      <button onClick={onPhoto}>Thêm ảnh vào kho riêng</button>
      <button disabled={busy} onClick={()=>user.is_anonymous?setConfirmLink(true):act(false)}>Mời người thân</button>
    </>}
    {joined.map(({households:h})=><button key={h.id} onClick={()=>onOpen(h)}>Vào {h.name}　›</button>)}
    {!house && <button onClick={()=>onEntry("role")}>Tạo Nhà của mình</button>}
    <button onClick={()=>onEntry("code")}>Nhập mã mời</button>
    {user.is_anonymous && <>
      <p>Đổi máy hoặc xóa dữ liệu trình duyệt có thể khiến bạn mất quyền truy cập.</p>
      {confirmLink && <p role="status">Hãy liên kết Google trước khi mời người thân. Sau khi trở lại, bấm Mời người thân để tạo lời mời.</p>}
      <button disabled={busy} onClick={()=>act(true)}>Liên kết Google</button>
    </>}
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
