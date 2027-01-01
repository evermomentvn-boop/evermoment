import {useState} from "react";
import {supabase} from "../../../supabase";
import FamilyPhoto from "../HouseholdSpace/FamilyPhoto";
import {Sheet} from "./FamilySheet";

export const stamp=time=>new Date(time).toLocaleString("vi-VN",{day:"numeric",month:"long",year:"numeric",hour:"2-digit",minute:"2-digit"});

export default function Moment({post,uid,name,feed,focus,inline}){
  const [zoom,setZoom]=useState(false);
  const [open,expand]=useState(focus);
  const [draft,write]=useState("");
  const [busy,setBusy]=useState(false);
  const [error,report]=useState("");
  const comments=feed.comments.filter(c=>c.post_id===post.id).reverse();
  const hearts=feed.reactions.filter(r=>r.post_id===post.id);
  const mine=hearts.find(r=>r.user_id===uid);
  async function interact(comment){
    if(busy || (comment&&!draft.trim()))return;
    setBusy(true);
    report("");
    const reactions=supabase.from("household_family_reactions");
    const row={post_id:post.id,user_id:uid};
    try{
      const {error}=await (comment?
        supabase.from("household_family_comments").insert({...row,body:draft.trim()}):
        mine?reactions.delete().match(row):reactions.insert({...row,emoji:"❤️"}));
      if(error)throw error;
      if(comment)write("");
      feed.refresh();
    }catch{report("Chưa gửi được. Hãy thử lại.");}
    finally{setBusy(false);}
  }
  const author=name(post.author_id);
  return <article className="fm-post">
    <div className="fm-by"><span>{author.slice(0,1)}</span><div><strong>{author}</strong><small>{stamp(post.created_at)}</small></div></div>
    {!inline&&post.photo_url&&<button className="fm-photo" onClick={()=>setZoom(true)} aria-label="Phóng to ảnh"><FamilyPhoto post={post}/></button>}
    {post.body!=="📷 Khoảnh khắc gia đình"&&<p>{post.body}</p>}
    <div className="fm-actions">
      <button aria-pressed={!!mine} disabled={busy} onClick={()=>interact(false)}><b>{mine?"♥":"♡"}</b> {hearts.length||"Yêu thích"}</button>
      <button aria-expanded={open} onClick={()=>expand(!open)}>Bình luận {comments.length||""}</button>
    </div>
    {(open?comments:comments.slice(-1)).map(c=><p className="fm-reply" key={c.id}><strong>{name(c.user_id)} </strong>{c.body}</p>)}
    {open&&<form onSubmit={e=>{e.preventDefault();interact(true);}} className="fm-row">
      <input aria-label="Bình luận" placeholder="Viết lời nhắn…" maxLength={500} disabled={busy} value={draft} onChange={e=>write(e.target.value)}/>
      <button disabled={!draft.trim()||busy}>Gửi</button>
    </form>}
    {error&&<small role="alert">{error}</small>}
    {zoom&&<Sheet title={author} wide close={()=>setZoom(false)}><FamilyPhoto post={post}/></Sheet>}
  </article>;
}
