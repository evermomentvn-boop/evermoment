import {useEffect,useRef,useState} from "react";
import FamilyPhoto from "../HouseholdSpace/FamilyPhoto";
import HouseholdSpace from "../HouseholdSpace/HouseholdSpace";
import {ageOn,albumGroups,captureDay,dayKey} from "./familyLogic.mjs";
import Moment from "./Moment";
import {Sheet} from "./FamilySheet";

function read(key,fallback){
  try{return JSON.parse(localStorage.getItem(key))||fallback;}catch{return fallback;}
}
const monthLabel=key=>"Tháng "+Number(key.slice(5,7))+" · "+key.slice(0,4);
const dateLabel=p=>captureDay(p).split("-").reverse().join("/");
const prompts=["Hôm nay con làm cả nhà cười vì…","Một buổi chiều bên nhau","Lần đầu tiên con…","Bữa cơm nhà mình"];

function Viewer({slides,start,play,close,stars,toggle,child,feed,name,uid}){
  const [id,select]=useState(start);
  const [auto,run]=useState(play);
  const [ready,loaded]=useState(null);
  const touch=useRef(null);
  const index=slides.findIndex(p=>p.id===id);
  const current=slides[index];
  const next=slides[index+1]?.id;
  function go(step){
    run(false);
    select(slides[(index+step+slides.length)%slides.length].id);
  }
  useEffect(()=>{
    if(!auto||index<0||ready!==id)return;
    const timer=setTimeout(()=>{if(next!=null)select(next);else run(false);},3600);
    return ()=>clearTimeout(timer);
  },[auto,id,next,ready,index]);
  if(!current)return <Sheet title="Album" close={close}>Ảnh không còn trong album.</Sheet>;
  const age=ageOn(child.birth,captureDay(current));
  return <Sheet wide title={dateLabel(current)} close={close}>
    <div className="ab-player" onTouchStart={e=>{touch.current=e.touches[0];}} onTouchEnd={e=>{
      if(!touch.current)return;
      const x=e.changedTouches[0].clientX-touch.current.clientX;
      const y=e.changedTouches[0].clientY-touch.current.clientY;
      if(Math.abs(x)>55&&Math.abs(x)>Math.abs(y))go(x<0?1:-1);
      touch.current=null;
    }}>
      <FamilyPhoto key={id} post={current} onReady={()=>loaded(id)}/>
      {slides.length>1&&<><button aria-label="Ảnh trước" onClick={()=>go(-1)}>‹</button><button aria-label="Ảnh tiếp" onClick={()=>go(1)}>›</button></>}
    </div>
    <div className="fm-row">
      <small>{index+1} / {slides.length}</small>
      {slides.length>1&&<button onClick={()=>{if(!auto&&next==null)select(slides[0].id);run(!auto);}}>{auto?"Ⅱ  Tạm dừng":"▷  Trình chiếu"}</button>}
      <button aria-pressed={stars.includes(id)} onClick={()=>toggle(id)}>{stars.includes(id)?"★ Đã lưu":"☆ Lưu sao"}</button>
    </div>
    {age&&<strong>{child.name} · {age}</strong>}
    {auto?<p>{current.body==="📷 Khoảnh khắc gia đình"?name(current.author_id):current.body}</p>:
      <Moment key={id} post={current} uid={uid} feed={feed} name={name} inline/>}
  </Sheet>;
}

export default function Album({rows,user,home,owner,add,invite,feed,name,more,onOpen}){
  const key="em.album."+user.id+"."+home.id;
  const [stars,setStars]=useState(()=>read(key+".stars",[]));
  const [child,setChild]=useState(()=>read(key+".child",{}));
  const [draft,edit]=useState(null);
  const [section,set]=useState("photos");
  const [period,pick]=useState("");
  const [viewer,view]=useState(null);
  const [warning,warn]=useState("");
  const [length,show]=useState(5);
  function save(suffix,value){
    try{localStorage.setItem(key+suffix,JSON.stringify(value));warn("");}
    catch{warn("Trình duyệt chỉ giữ thay đổi trong lần xem này.");}
  }
  function toggle(id){
    const values=stars.includes(id)?stars.filter(x=>x!==id):[id,...stars];
    setStars(values);save(".stars",values);
  }
  const groups=albumGroups(rows);
  const all=groups.flatMap(([,items])=>items);
  const latest=rows.find(p=>p.photo_url);
  const [month,items]=groups.find(([k])=>k===period)||groups[0]||["",[]];
  const list=section==="stars"?all.filter(p=>stars.includes(p.id)):items;
  const cover=list[0];
  const age=cover&&ageOn(child.birth,captureDay(cover));
  const today=dayKey(Date.now());
  const back=all.filter(p=>captureDay(p)<today&&captureDay(p).slice(8)===today.slice(8)&&captureDay(p).slice(0,7)!==today.slice(0,7));
  function open(sequence,first,play=false){
    view({ids:sequence.map(p=>p.id),start:first.id,play});
  }
  const byId=new Map(all.map(p=>[p.id,p]));
  return <div className="ab">
    <div className="ab-tabs">{[["photos","Ảnh"],["stream","Bảng tin"],["stars","Đã lưu"],["shared","Hành trình chung"]].map(([id,title])=>
      <button key={id} aria-pressed={section===id} onClick={()=>set(id)}>{title}</button>)}</div>
    {section==="shared"?<HouseholdSpace household={home} onOpenJourney={j=>onOpen?.(j,home)}/>:<>
      {section==="photos"&&!all.length&&<div className="ab-welcome">
        <div><small>ALBUM GIA ĐÌNH</small><h2>Để ông bà cũng thấy<br/>con lớn từng ngày.</h2>
        <p>Một nụ cười hôm nay, cả nhà có thể xem lại nhiều năm sau.</p>
        <button onClick={add}>＋ Thêm ảnh đầu tiên</button></div>
      </div>}
      {section==="photos"&&cover&&<>
        <div className="fm-months" aria-label="Tháng chụp">{groups.map(([k])=>
          <button key={k} aria-pressed={month===k} onClick={()=>pick(k)}>{monthLabel(k)}</button>)}</div>
        <button className="ab-cover" onClick={()=>open(list,cover)}>
          <FamilyPhoto post={cover}/>
          <div><small>{list.length} ẢNH · {dateLabel(cover)}</small>
          <h2>{age?child.name+" · "+age:monthLabel(month)}</h2>
          {cover.body!=="📷 Khoảnh khắc gia đình"&&<p>{cover.body}</p>}</div>
        </button>
        {latest&&latest.id!==cover.id&&<button className="ab-note" onClick={()=>open(all,latest)}>
          <FamilyPhoto post={latest}/><span><small>Mới chia sẻ · {name(latest.author_id)}</small>Xem ảnh ngày {dateLabel(latest)}</span> ›</button>}
      </>}
      {section!=="stars"&&<div className="ab-actions">
        {(section==="stream"||all.length>0)&&<button className="fm-primary" onClick={add}>＋ Thêm ảnh</button>}
        {owner&&<button className="fm-soft" onClick={invite}>Mời người thân</button>}
      </div>}
      {section==="photos"&&<div className="ab-tools">
        <button onClick={()=>edit({...child})}>{child.name?"Sinh nhật · "+child.name:"＋ Thêm ngày sinh của bé"}</button>
        {items.length>1&&<button onClick={()=>open(items,cover,true)}>▷ Trình chiếu</button>}
      </div>}
      {section==="photos"&&!!back.length&&<button className="ab-note" onClick={()=>open(back,back[0],true)}>
        <FamilyPhoto post={back[0]}/><span><small>NGÀY NÀY TRƯỚC ĐÂY</small>Cùng xem lại {back.length} kỷ niệm</span> ›</button>}
      {section==="stars"&&<><h2>Ảnh đã lưu sao</h2><p>Chỉ bạn thấy lựa chọn này trên trình duyệt này. {list.length===0&&"Mở một ảnh rồi chọn ☆ Lưu sao."}</p></>}
      {section==="photos"&&!all.length&&<div className="ab-hint"><small>GỢI Ý CHO ẢNH ĐẦU TIÊN</small><h2>{prompts[new Date().getDate()%prompts.length]}</h2></div>}
      {section==="stream"?<>
        {!rows.length&&<p>Gửi lời nhắn hoặc một bức ảnh đầu tiên cho cả nhà.</p>}
        {feed.partial&&<button onClick={feed.refresh}>Tải lại phản hồi</button>}
        {rows.slice(0,length).map(p=><Moment key={p.id} post={p} uid={user.id} name={name} feed={feed}/>)}
        {rows.length>length&&<button onClick={()=>show(length+5)}>Xem thêm bài</button>}
      </>:!!list.length&&<div className="ab-grid">
        {list.map(p=><button key={p.id} aria-label={"Xem ảnh "+dateLabel(p)} onClick={()=>open(list,p)}>
          <FamilyPhoto post={p} lazy/><span>{dateLabel(p).slice(0,5)}</span>{stars.includes(p.id)&&<b>★</b>}
        </button>)}
      </div>}
      {feed.more&&<button className="fm-soft" onClick={more}>Tải thêm kỷ niệm cũ</button>}
    </>}
    {warning&&<p role="status">{warning}</p>}
    {draft&&<Sheet title="Ngày con ra đời" close={()=>edit(null)}>
      <p>Album sẽ hiện tuổi của bé vào ngày chụp. Tên và ngày sinh chỉ lưu trên trình duyệt này.</p>
      <form className="ab-form" onSubmit={e=>{e.preventDefault();setChild(draft);save(".child",draft);edit(null);}}>
        <label>Tên ở nhà<input required maxLength={32} value={draft.name||""} onChange={e=>edit({...draft,name:e.target.value})}/></label>
        <label>Ngày sinh<input type="date" required max={today} value={draft.birth||""} onChange={e=>edit({...draft,birth:e.target.value})}/></label>
        <button className="fm-primary" disabled={!draft.name?.trim()||!draft.birth}>Lưu</button>
        {child.birth&&<button type="button" onClick={()=>{save(".child",{});setChild({});edit(null);}}>Xóa thông tin trên máy</button>}
      </form>
    </Sheet>}
    {viewer&&<Viewer {...viewer} slides={viewer.ids.map(id=>byId.get(id)).filter(Boolean)} close={()=>view(null)} stars={stars} toggle={toggle}
      child={child} feed={feed} name={name} uid={user.id}/>}
  </div>;
}
