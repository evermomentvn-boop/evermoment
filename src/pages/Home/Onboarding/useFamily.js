import {useEffect,useState} from "react";
import {supabase} from "../../../supabase";

const empty={posts:[],members:[],comments:[],reactions:[],names:{},more:false};
const table=name=>supabase.from("household_family_"+name);
async function interactions(kind,fields,ids){
  const pages=[];
  for(let i=0;i<ids.length;i+=60){
    pages.push(table(kind).select(fields).in("post_id",ids.slice(i,i+60))
      .order("created_at",{ascending:false}).limit(1000));
  }
  const results=await Promise.all(pages);
  return {data:results.flatMap(p=>p.data||[]),error:results.some(p=>p.error)};
}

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
          ...ids.map(id=>table("posts").select("id,household_id,author_id,body,event_date,photo_url,created_at")
            .eq("household_id",id).order("created_at",{ascending:false}).order("id",{ascending:false})
            .limit(id===active?limit+1:30))
        ]);
        if(!alive)return;
        if(members.error||pages.some(p=>p.error)) throw new Error();
        const more=pages[ids.indexOf(active)]?.data.length>limit;
        const posts=pages.flatMap((page,i)=>ids[i]===active?page.data.slice(0,limit):page.data);
        if(more&&!posts.some(p=>p.household_id===active&&p.photo_url)){
          const latest=await table("posts").select("id,household_id,author_id,body,event_date,photo_url,created_at")
            .eq("household_id",active).not("photo_url","is",null).order("created_at",{ascending:false}).limit(1);
          if(latest.error)throw latest.error;
          if(latest.data.length&&!posts.some(p=>p.id===latest.data[0].id))posts.push(latest.data[0]);
        }
        const people=[...new Set([me,...members.data.map(m=>m.user_id),...posts.map(p=>p.author_id)])];
        const postIds=posts.map(p=>p.id);
        const [profiles,comments,reactions]=await Promise.all([
          supabase.from("profiles").select("id,display_name").in("id",people),
          interactions("comments","id,post_id,user_id,body,created_at",postIds),
          interactions("reactions","post_id,user_id,emoji,created_at",postIds)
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
