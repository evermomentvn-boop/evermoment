import {useEffect,useRef,useState} from "react";
import {supabase} from "../../../supabase";
import {makeRows} from "./familyLogic.mjs";

export function Sheet({title,close,busy,children,wide=false}){
  const ref=useRef(null);
  useEffect(()=>{
    const node=ref.current;
    node.showModal();
    return ()=>node.close();
  },[]);
  return <dialog ref={ref} className={"fm fm-sheet"+(wide?" fm-wide":"")} aria-label={title}
    onCancel={e=>{e.preventDefault();if(!busy)close();}}
    onClick={e=>{if(e.target===ref.current&&!busy)close();}}>
    <div className="fm-inner">
      <div className="fm-row"><h2>{title}</h2><button aria-label="Đóng" disabled={busy} onClick={close}>✕</button></div>
      {children}
    </div>
  </dialog>;
}

function Preview({file,remove,disabled}){
  const [url,setUrl]=useState("");
  useEffect(()=>{
    const src=URL.createObjectURL(file);
    setUrl(src);
    return ()=>URL.revokeObjectURL(src);
  },[file]);
  return <button disabled={disabled} aria-label={"Bỏ "+file.name} onClick={remove}>
    {url && <img src={url} alt=""/>}<span>×</span>
  </button>;
}

export function Composer({home,user,close,done}){
  const [files,choose]=useState([]);
  const [body,write]=useState("");
  const [busy,setBusy]=useState(false);
  const [error,report]=useState("");
  const picker=useRef(null);
  function select(e){
    const next=files.concat(Array.from(e.target.files));
    e.target.value="";
    if(next.length>6 || next.some(f=>!/^image\/(jpeg|png|webp|gif)$/i.test(f.type)||f.size>10485760)){
      return report("Chọn tối đa 6 ảnh JPG, PNG, GIF hoặc WebP, mỗi ảnh tối đa 10 MB.");
    }
    report("");
    choose(next);
  }
  async function post(){
    if(busy || (!files.length&&!body.trim()))return;
    setBusy(true);
    report("");
    const bucket=supabase.storage.from("memories");
    const keys=[];
    let inserting=false;
    try{
      for(const f of files){
        const key=["household-family",home.id,user.id,crypto.randomUUID()+"."+f.type.split("/")[1]].join("/");
        const {error}=await bucket.upload(key,f,{contentType:f.type,upsert:false});
        if(error)throw error;
        keys.push(key);
      }
      inserting=true;
      const {error,status}=await supabase.from("household_family_posts").insert(makeRows(home.id,user.id,keys,body));
      if(error){inserting=!status || status>=500;throw error;}
      done(home.id);
    }catch{
      if(!inserting && keys.length)await bucket.remove(keys).catch(()=>{});
      report(inserting?"Mất kết nối. Kiểm tra Nhà trước khi gửi lại.":"Chưa chia sẻ được. Kiểm tra mạng và quyền thành viên rồi thử lại.");
    }finally{setBusy(false);}
  }
  return <Sheet title="Gửi cả nhà" close={close} busy={busy}>
    <p>Chỉ thành viên <strong>{home.name}</strong> xem được bài này.</p>
    <input hidden type="file" multiple accept="image/jpeg,image/png,image/webp,image/gif" ref={picker} onChange={select}/>
    <div className="fm-previews">{files.map((f,i)=><Preview key={i} file={f} disabled={busy} remove={()=>choose(files.filter((_,j)=>i!==j))}/>)}</div>
    {files.length<6&&<button className="fm-soft" disabled={busy} onClick={()=>picker.current.click()}>＋ Chọn ảnh</button>}
    <textarea aria-label="Lời nhắn" maxLength={500} rows={3} disabled={busy} value={body} onChange={e=>write(e.target.value)} placeholder="Hôm nay có chuyện gì vui, kể cả nhà nghe…"/>
    {files.length>1&&<small>Mỗi ảnh là một bài riêng với cùng lời nhắn.</small>}
    {error&&<p role="alert">{error}</p>}
    <button className="fm-primary" disabled={busy||(!files.length&&!body.trim())} onClick={post}>{busy?"Đang gửi…":"Chia sẻ với "+home.name}</button>
  </Sheet>;
}
