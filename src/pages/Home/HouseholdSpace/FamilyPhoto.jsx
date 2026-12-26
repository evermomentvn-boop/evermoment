import { useEffect, useState } from "react";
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

export default function FamilyPhoto({post,className}) {
  const path = familyPhotoPath(post.photo_url,post.household_id,post.author_id);
  const [photo,setPhoto] = useState(null);
  useEffect(()=>{
    if (!path) return;
    let active = true;
    let url;
    async function load(){
      try {
        const {data,error} = await supabase.storage.from("memories").download(path);
        if (!active) return;
        if (error || !data) throw new Error();
        url = URL.createObjectURL(data);
        setPhoto({path,url});
      } catch { if(active) setPhoto({path,url:null}); }
    }
    load();
    return ()=>{active=false;if(url) URL.revokeObjectURL(url);};
  },[path]);
  if (!path || (photo?.path===path && !photo.url)) return <small>Chưa xem được ảnh này.</small>;
  if (photo?.path!==path) return <small>Đang tải ảnh…</small>;
  return <img src={photo.url} alt="Khoảnh khắc gia đình" className={className} loading="lazy"/>;
}
