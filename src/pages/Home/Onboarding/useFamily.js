import {useEffect,useState} from "react";
import {supabase} from "../../../supabase";

const empty={posts:[],members:[],comments:[],reactions:[],names:{},more:false};
const table=name=>supabase.from("household_family_"+name);
export function useFamily(homes,uid,activeId,limit){
  const key=JSON.stringify([uid,activeId,...homes.map(h=>h.id)]);
  const [state,set]=useState(null);
  const [tick,bump]=useState(0);
  useEffect(()=>{
    const [me,active,...ids]=JSON.parse(key);
    if(!ids.length)return;
    let alive=true,running=false;
    async function refresh(){
      if(document.hidden||running)return;
      running=true;
      try{
        const [members,...pages]=await Promise.all([
          supabase.from("household_members").select("household_id,user_id,role").in("household_id",ids),
          ...ids.map(id=>table("posts").select("id,household_id,author_id,body,photo_url,created_at")
            .eq("household_id",id).order("created_at",{ascending:false}).order("id",{ascending:false})
            .limit(id===active?limit+1:30))
        ]);
        if(!alive)return;
        if(members.error||pages.some(p=>p.error)) throw new Error();
        const more=pages[ids.indexOf(active)]?.data.length>limit;
        const posts=pages.flatMap((page,i)=>ids[i]===active?page.data.slice(0,limit):page.data);
        const people=[...new Set([me,...members.data.map(m=>m.user_id),...posts.map(p=>p.author_id)])];
        const postIds=posts.map(p=>p.id);
        const [profiles,comments,reactions]=await Promise.all([
          supabase.from("profiles").select("id,display_name").in("id",people),
          postIds.length?table("comments").select("id,post_id,user_id,body,created_at").in("post_id",postIds)
            .order("created_at",{ascending:false}).limit(1000):{data:[]},
          postIds.length?table("reactions").select("post_id,user_id,emoji,created_at").in("post_id",postIds)
            .order("created_at",{ascending:false}).limit(1000):{data:[]}
        ]);
        if(!alive)return;
        const names=Object.fromEntries((profiles.data||[]).map(p=>[p.id,p.display_name]));
        set({key,posts,members:members.data,names,more,comments:comments.data||[],reactions:reactions.data||[],
          partial:!!(comments.error||reactions.error)});
      }catch{if(alive)set({...empty,key,error:true});}
      finally{running=false;}
    }
    refresh();
    const timer=setInterval(refresh,30000);
    document.addEventListener("visibilitychange",refresh);
    return ()=>{alive=false;clearInterval(timer);document.removeEventListener("visibilitychange",refresh);};
  },[key,limit,tick]);
  return {...(state?.key===key?state:{...empty,loading:!!homes.length}),refresh:()=>bump(n=>n+1)};
}
