import { useEffect, useState, useRef } from "react";
import { supabase } from "../../../supabase";

// New posts store keys. Decode old public URLs only for this same family path.
export function familyPhotoPath(value, houseId, authorId) {
  if (!value || !houseId || !authorId) return null;
  const prefix = "household-family/" + houseId + "/" + authorId + "/";
  const marker = "/storage/v1/object/public/memories/";
  const path = value.includes(marker) ? value.split(marker).pop().split("?")[0] : value;
  if (!path.startsWith(prefix) || !/^[a-z0-9_-]+\.[a-z0-9]+$/i.test(path.slice(prefix.length))) return null;
  return path;
}

// Share an authenticated download only between currently mounted views.
const downloads=new Map();
function acquire(path){
  let item=downloads.get(path);
  if(!item){
    item={count:0,url:null};
    downloads.set(path,item);
    item.promise=supabase.storage.from("memories").download(path).then(({data,error})=>{
      if(error||!data||!item.count)return null;
      item.url=URL.createObjectURL(data);
      return item.url;
    }).catch(()=>null);
  }
  item.count++;
  return {promise:item.promise,release(){
    if(--item.count===0){
      downloads.delete(path);
      if(item.url)URL.revokeObjectURL(item.url);
    }
  }};
}
export default function FamilyPhoto({post,className,onReady,lazy=false}){
  const path=familyPhotoPath(post.photo_url,post.household_id,post.author_id);
  const [photo,setPhoto]=useState(null);
  const placeholder=useRef(null);
  const ready=useRef(onReady);
  ready.current=onReady;
  useEffect(()=>{
    let alive=true,resource,observer;
    function start(){
      if(!alive||resource)return;
      observer?.disconnect();
      if(!path){ready.current?.();return;}
      resource=acquire(path);
      resource.promise.then(url=>{
        if(!alive)return;
        setPhoto({path,url});
        if(!url)ready.current?.();
      });
    }
    if(lazy&&placeholder.current&&typeof IntersectionObserver!=="undefined"){
      observer=new IntersectionObserver(entries=>{
        if(entries.some(e=>e.isIntersecting))start();
      },{rootMargin:"280px"});
      observer.observe(placeholder.current);
    }else start();
    return ()=>{alive=false;observer?.disconnect();resource?.release();};
  },[path,lazy]);
  if(!path||(photo?.path===path&&!photo.url))return <small>Chưa xem được ảnh này.</small>;
  if(photo?.path!==path)return <small ref={placeholder}>Đang tải ảnh…</small>;
  return <img src={photo.url} alt="Khoảnh khắc gia đình" className={className}
    onLoad={()=>ready.current?.()} onError={()=>{setPhoto({path,url:null});ready.current?.();}}/>;
}
