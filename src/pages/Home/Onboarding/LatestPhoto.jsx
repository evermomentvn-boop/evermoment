import { useEffect, useState } from "react";
import { supabase } from "../../../supabase";
import FamilyPhoto from "../HouseholdSpace/FamilyPhoto";

export default function LatestPhoto({homes,onOpen}) {
  const key = JSON.stringify(homes.map(h=>h.id));
  const [result,setResult] = useState(null);
  useEffect(()=>{
    const ids = JSON.parse(key);
    if(!ids.length) return;
    let active = true, loading = false;
    async function refresh(){
      if(document.hidden || loading) return;
      loading=true;
      try {
        const {data,error}=await supabase.from("household_family_posts")
          .select("id,household_id,author_id,photo_url,body,created_at")
          .in("household_id",ids).not("photo_url","is",null)
          .order("created_at",{ascending:false}).limit(1).maybeSingle();
        if(active) setResult({key,post:error?null:data});
      } catch {if(active) setResult(null);}
      finally {loading=false;}
    }
    refresh();
    const timer=setInterval(refresh,30000);
    document.addEventListener("visibilitychange",refresh);
    return ()=>{active=false;clearInterval(timer);document.removeEventListener("visibilitychange",refresh);};
  },[key]);
  const post=result?.key===key && result.post;
  const home=post && homes.find(h=>h.id===post.household_id);
  if (!home) return null;
  return <button type="button" className="ew-latest" onClick={()=>onOpen(home)}>
    <small>Ảnh mới nhất · {home.name}</small>
    <FamilyPhoto post={post}/>
    <span>{post.body}</span>
    <small>Xem và gửi lời nhắn →</small>
  </button>;
}
