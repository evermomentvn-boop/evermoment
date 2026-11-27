import { useEffect, useRef, useState } from "react";
import "./QuickCamera.css";

export default function QuickCamera({ onClose, onSave }) {
  const video = useRef(null), stream = useRef(null), recorder = useRef(null), picker = useRef(null);
  const mounted = useRef(true), discard = useRef(false);
  const [facing, setFacing] = useState("environment");
  const [mode, setMode] = useState("photo");
  const [ready, setReady] = useState(false);
  const [recording, setRecording] = useState(false);
  const [file, setFile] = useState(null);
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; discard.current = true; if (recorder.current?.state === "recording") recorder.current.stop(); }; }, []);
  useEffect(() => {
    if (file) return;
    let active = true, acquired;
    setReady(false); setError("");
    (async () => {
      try {
        acquired = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: facing } }, audio: mode === "video" });
        if (!active) { acquired.getTracks().forEach(t => t.stop()); return; }
        stream.current = acquired;
        if (video.current) { video.current.srcObject = acquired; await video.current.play(); }
        if (active) setReady(true);
      } catch { if (active) setError("Không mở được camera. Hãy cấp quyền camera/micro hoặc chọn từ thư viện."); }
    })();
    return () => { active = false; acquired?.getTracks().forEach(t => t.stop()); stream.current = null; };
  }, [facing, mode, file]);
  useEffect(() => {
    if (!file) { setUrl(""); return; }
    const next = URL.createObjectURL(file); setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [file]);
  function capture() {
    if (!ready || !video.current) return;
    if (mode === "photo") {
      const v = video.current;
      if (!v.videoWidth) return;
      const canvas = document.createElement("canvas");
      canvas.width = v.videoWidth; canvas.height = v.videoHeight;
      canvas.getContext("2d").drawImage(v, 0, 0);
      canvas.toBlob(blob => { if (blob && mounted.current) setFile(new File([blob], "EverMoment-"+Date.now()+".jpg", {type:"image/jpeg"})); }, "image/jpeg", 0.92);
    } else {
      if (recording) { recorder.current?.stop(); return; }
      try {
        const rec = new MediaRecorder(stream.current);
        const chunks = []; discard.current = false; recorder.current = rec;
        rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
        rec.onstop = () => {
          if (!mounted.current || discard.current) return;
          setRecording(false);
          const type = rec.mimeType || chunks[0]?.type || "video/webm";
          const blob = new Blob(chunks, {type});
          if (blob.size) setFile(new File([blob], "EverMoment-"+Date.now()+(type.includes("mp4")?".mp4":".webm"), {type}));
          else setError("Video chưa được ghi. Vui lòng thử lại.");
        };
        rec.start(); setRecording(true);
      } catch { setError("Thiết bị chưa hỗ trợ quay video trong trình duyệt này."); }
    }
  }
  async function save() {
    if (!file || saving) return;
    setSaving(true); setError("");
    try { if (await onSave(file)) onClose(); else setError("Chưa lưu được. Bạn có thể thử lại."); }
    catch { setError("Chưa lưu được. Vui lòng thử lại."); }
    finally { if (mounted.current) setSaving(false); }
  }
  return <div className="em-camera" role="dialog" aria-modal="true" aria-label="Ghi lại khoảnh khắc">
    <header><button disabled={saving} onClick={onClose} aria-label="Đóng">✕</button><strong>{file ? "Xem lại khoảnh khắc" : "EverMoment"}</strong><span /></header>
    <div className="em-camera-preview">{file ? (file.type.startsWith("video/") ? <video src={url} controls playsInline /> : <img src={url} alt="Khoảnh khắc vừa chụp" />) : <video ref={video} autoPlay muted playsInline />}</div>
    {error && <p role="alert">{error}</p>}
    {file ? <footer><button disabled={saving} onClick={()=>{setFile(null);setError("");}}>Chụp lại</button><button className="em-camera-save" disabled={saving} onClick={save}>{saving?"Đang lưu…":"Lưu khoảnh khắc"}</button></footer> : <>
      <div className="em-camera-modes">{["photo","video"].map(m=><button key={m} disabled={recording} className={mode===m?"selected":""} onClick={()=>setMode(m)}>{m==="photo"?"Ảnh":"Video"}</button>)}</div>
      <footer><button disabled={recording} onClick={()=>picker.current?.click()}>Thư viện</button><button className={"em-camera-shutter "+(recording?"recording":"")} disabled={!ready} onClick={capture} aria-label={recording?"Dừng quay":mode==="photo"?"Chụp ảnh":"Quay video"}>{recording?"■":mode==="video"?"●":"○"}</button><button disabled={recording} onClick={()=>setFacing(f=>f==="environment"?"user":"environment")}>Đổi camera</button></footer>
    </>}
    <input ref={picker} hidden type="file" accept="image/*,video/*" onChange={e=>{const f=e.target.files?.[0];if(f)setFile(f);e.target.value="";}} />
  </div>;
}
