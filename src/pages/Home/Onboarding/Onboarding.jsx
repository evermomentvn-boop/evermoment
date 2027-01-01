import { useEffect, useRef, useState } from "react";
import { supabase } from "../../../supabase";
import "./Onboarding.css";

const photos = ["/banners/childhood.webp.jfif", "photo-1511632765486-a01980e01a18", "photo-1529156069898-49953e39b3ac", "photo-1516589178581-6cd7833ae3b2", "photo-1441974231531-c6227db76b6e"];
const captions = ["Bà nhớ nụ cười này quá! ♡", "Cả nhà mình đông đủ rồi!", "Nhớ những ngày bên nhau", "Ngày mình về chung một nhà", "Một ngày bình yên"];
const roles = ["Bố", "Mẹ", "Ông nội", "Bà nội", "Ông ngoại", "Bà ngoại", "Người thân"];
const validCode = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;

export default function Onboarding({ loginFailed, start, invite, user, onFinish, onGoogle, onCancel, onGuest, onAuthStart }) {
  const [step, setStep] = useState(start);
  const [slide, setSlide] = useState(0);
  const [paused, pause] = useState(false);
  const [role, choose] = useState("");
  const [name, setName] = useState("");
  const [child, setChild] = useState("");
  const [code, setCode] = useState(invite);
  const [preview, setPreview] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [error, setError] = useState("");
  const [house, setHouse] = useState(null);
  const joining = step === "join";
  function go(next) { setError(""); setStep(next); }
  useEffect(() => {
    if (step !== "welcome" || paused || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setInterval(() => setSlide(i => (i+1)%photos.length),3000);
    return () => clearInterval(timer);
  }, [step, paused]);

  async function run(fn) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try { await fn(); }
    catch (e) {
      setError(e.code === "anonymous_provider_disabled" ? "Chưa bật trải nghiệm ẩn danh. Bạn có thể đăng nhập trước." :
        e.code === "PGRST202" ? "Máy chủ chưa bật tính năng Nhà. Hãy thử lại sau." :
        e.message === "invalid_invite" ? "Mã không hợp lệ, đã dùng hoặc hết hạn. Hãy xin mã mới." :
        e.code === "invalid_credentials" ? "Email hoặc mật khẩu chưa đúng." :
        e.publicMessage || "Chưa hoàn tất. Kiểm tra kết nối rồi thử lại.");
    } finally { lock.current = false; setBusy(false); }
  }
  async function rpc(params) {
    const { data, error } = await supabase.rpc("em_family_entry",params);
    if (error) throw error;
    if (!data) throw new Error();
    return data;
  }
  function lookup(value) {
    return run(async () => {
      let token = value.trim();
      if (/^https?:/i.test(token)) token = new URL(token).searchParams.get("invite") || "";
      if (!validCode.test(token)) throw new Error("invalid_invite");
      const result = await rpc({action:"preview",invitation:token});
      setCode(token);
      setPreview(result.name);
      choose("");
      go("join");
    });
  }
  useEffect(() => {
    if (invite && start === "code") lookup(invite);
  }, [invite, start]);

  async function save() {
    if (!role || (!joining && !name.trim())) return;
    onAuthStart();
    const {data,error} = await supabase.auth.getSession();
    if (error) throw error;
    if ((user && user.id !== data.session?.user.id) || (!user && data.session)) {
      throw {publicMessage:"Phiên đã thay đổi. Hãy tải lại trang để tiếp tục."};
    }
    if (!data.session) {
      const result = await supabase.auth.signInAnonymously();
      if (result.error) throw result.error;
      if (!result.data.session) throw new Error();
      onGuest(result.data.session.user);
    }
    const result = await rpc(joining ? {action:"join",invitation:code,relation_name:role}
      : {action:"create",label:name.trim(),child:role==="Cá nhân" ? null : child.trim(),relation_name:role});
    if (joining) return onFinish(result);
    setHouse(result);
    go("done");
  }
  const back = () => {
    if (step === "details") return go("role");
    if (step === "join") return go("code");
    if (user || invite || start !== "welcome") return onCancel();
    choose("");
    go("welcome");
  };
  const primary = (title, fn, disabled=false) =>
    <button className="ew-primary" disabled={busy || disabled} onClick={()=>run(fn)}>{busy ? "Đang xử lý…" : title}</button>;
  return <div className="ew-page">
    {step === "welcome" ? <>
      <div className="ew-photo">
        {photos.map((src,i)=><img key={src} alt="" className={slide===i?"visible":""}
          referrerPolicy="no-referrer" src={i ? "https://images.unsplash.com/"+src+"?auto=format&fit=crop&w=900&q=75" : src}
          onError={e=>{ if(i && !e.currentTarget.dataset.failed){ e.currentTarget.dataset.failed="1";e.currentTarget.src=photos[0]; } }} />)}
        <div className="ew-logo">♡ EverMoment</div>
        <div className="ew-note">{!slide && <b>Bà ngoại<br/></b>}{captions[slide]}</div>
      </div>
      <div className="ew-body">
        <div className="ew-dots">{photos.map((_,i)=><button key={i} aria-current={i===slide} aria-label={"Ảnh "+(i+1)} onClick={()=>{pause(true);setSlide(i);}}><i/></button>)}
          <button aria-label={paused?"Phát tiếp":"Tạm dừng"} onClick={()=>pause(!paused)}>{paused?"▷":"Ⅱ"}</button></div>
        <h1>Cả nhà cùng nhìn<br/>con lớn lên</h1>
        <p>Lưu ảnh và video của con, chia sẻ riêng tư với những người thân yêu.</p>
        <button className="ew-primary" onClick={()=>go("role")}>Bắt đầu hành trình</button>
        <button className="ew-outline" onClick={()=>go("code")}>✉　Tôi có lời mời</button>
        <button onClick={()=>go("login")}>Đã có tài khoản? <b>Đăng nhập</b></button>
      </div>
    </> : <div className="ew-body ew-form">
      {step!=="done" && <button disabled={busy} onClick={back}>‹ Quay lại</button>}
      <div className="ew-logo">♡ EverMoment</div>
      {step==="login" && <>
        <h1>Chào bạn về Nhà</h1>
        {loginFailed && <p role="alert">Chưa đăng nhập được. Hãy thử lại bằng tài khoản đã liên kết.</p>}
        <p>Để mở lại Nhà trên thiết bị mới, chọn đúng tài khoản Google đã liên kết trước đây.</p>
        {primary("Tiếp tục với Google",onGoogle)}
        <details><summary>Đăng nhập bằng email</summary><form onSubmit={e=>{e.preventDefault();run(async()=>{
          const {error}=await supabase.auth.signInWithPassword({email:email.trim(),password});
          if(error) throw error;
        });}}>
          <label>Email<input autoComplete="email" type="email" required value={email} onChange={e=>setEmail(e.target.value)}/></label>
          <label>Mật khẩu<input autoComplete="current-password" type="password" required value={password} onChange={e=>setPassword(e.target.value)}/></label>
          <button className="ew-outline" disabled={busy}>Đăng nhập bằng email</button>
        </form></details>
      </>}
      {step==="code" && <>
        <h1>Tham gia Nhà</h1><p>Dán mã hoặc đường dẫn người thân đã gửi.</p>
        <label>Mã mời<input autoCapitalize="none" value={code} onChange={e=>setCode(e.target.value)} /></label>
        <button className="ew-primary" disabled={!code.trim()||busy} onClick={()=>lookup(code)}>{busy?"Đang kiểm tra…":"Xem lời mời"}</button>
      </>}
      {(step==="role"||joining) && <>
        <h1>{joining ? "Lời mời vào "+preview : "Bạn là ai trong gia đình?"}</h1>
        <p>{joining?"Chọn cách xưng hô rồi xác nhận tham gia. Kho riêng của bạn vẫn riêng tư.":"Chọn cách xưng hô trong Nhà của bạn."}</p>
        <div className="ew-grid">{(joining?roles:["Bố","Mẹ","Người thân","Cá nhân"]).map(r=>
          <button disabled={busy} aria-pressed={role===r} key={r} onClick={()=>choose(r)}>{r}</button>)}</div>
        {primary(joining?"Xác nhận tham gia":"Tiếp tục",joining?save:()=>go("details"),!role)}
      </>}
      {step==="details" && <>
        <h1>Đặt tên cho Nhà</h1>
        <label>Tên Nhà<input maxLength={60} placeholder="Nhà của Bông" value={name} onChange={e=>setName(e.target.value)}/></label>
        {role!=="Cá nhân" && <label>Tên bé (không bắt buộc)<input maxLength={40} value={child} onChange={e=>setChild(e.target.value)}/></label>}
        <p>Bạn có thể đổi tên Nhà sau.</p>
        {primary("Tạo Nhà",save,!name.trim())}
      </>}
      {step==="done" && <>
        <h1>Chào mừng bạn về {house.name}</h1><p>Hãy lưu lại một khoảnh khắc bạn muốn nhớ mãi.</p>
        {primary("Vào trang chủ",()=>onFinish(null))}
      </>}
      {error && <p role="alert">{error}</p>}
      {error && !user && step!=="login" && <button onClick={()=>{onCancel("login");}}>Đăng nhập tài khoản cũ</button>}
    </div>}
  </div>;
}
