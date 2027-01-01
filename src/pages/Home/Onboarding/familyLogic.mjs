export function chooseHome(homes,preferred){
  return homes.find(h=>h.id===preferred) || homes[0] || null;
}
export function monthKey(value){
  const d=new Date(value);
  return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0");
}
export function eventsFor(posts,comments,reactions,uid){
  const own=new Map(posts.filter(p=>p.author_id===uid).map(p=>[p.id,p]));
  const events=posts.filter(p=>p.author_id!==uid).map(p=>({
    key:"p:"+p.id,who:p.author_id,post:p,time:p.created_at,
    text:p.photo_url?"đã chia sẻ ảnh mới":"đã gửi lời nhắn"
  }));
  for(const c of comments){
    if(c.user_id!==uid && own.has(c.post_id)) events.push({
      key:"c:"+c.id,who:c.user_id,post:own.get(c.post_id),time:c.created_at,text:"đã bình luận “"+c.body+"”"
    });
  }
  for(const r of reactions){
    if(r.user_id!==uid && own.has(r.post_id)) events.push({
      key:["r",r.post_id,r.user_id,r.created_at,r.emoji].join(":"),who:r.user_id,
      post:own.get(r.post_id),time:r.created_at,text:"đã gửi "+r.emoji+" cho bạn"
    });
  }
  return events.sort((a,b)=>Date.parse(b.time)-Date.parse(a.time));
}
export function makeRows(house,uid,paths,body){
  return (paths.length?paths:[null]).map(path=>({
    household_id:house,author_id:uid,kind:"message",event_date:null,
    body:body.trim()||"📷 Khoảnh khắc gia đình",photo_url:path
  }));
}
