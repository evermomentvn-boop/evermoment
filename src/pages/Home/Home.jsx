import { useState, useEffect, useLayoutEffect, useRef } from "react";
import "./Home.css";
import FamilyPanel from "./Onboarding/FamilyPanel";

const inspirationSlides = [
  ["Con lớn lên từng ngày", "Lưu lại những năm tháng con còn bé", "/banners/childhood.webp.jfif", "#f8e8d5"],
  ["Một lần tuổi trẻ", "Lưu dấu thanh xuân", "photo-1529156069898-49953e39b3ac", "#e9e8d6"],
  ["Nhà là nơi để trở về", "Lưu ký ức gia đình", "photo-1511632765486-a01980e01a18", "#f8e5c8"],
  ["Chuyện của chúng mình", "Lưu hành trình tình yêu", "photo-1516589178581-6cd7833ae3b2", "#f5e1df"],
  ["Hành trình của tôi", "Lưu dấu những năm tháng trưởng thành", "photo-1472396961693-142e6e269027", "#e4eadc"],
  ["Những ngày bình dị", "Lưu những khoảnh khắc đời thường", "photo-1441974231531-c6227db76b6e", "#f0e7d7"],
];

function InspirationCarousel({ onChoose }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const start = useRef(null);
  const swiped = useRef(false);
  useEffect(() => {
    if (paused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => setIndex(i => (i + 1) % inspirationSlides.length), 3000);
    return () => window.clearInterval(timer);
  }, [paused]);
  const move = delta => {
    setPaused(true);
    setIndex(i => (i + delta + inspirationSlides.length) % inspirationSlides.length);
  };
  return (
    <section aria-label="Cảm hứng hành trình" className="em-inspiration" onFocusCapture={() => setPaused(true)}>
      <style>{`
        .em-inspiration { position:relative; margin:12px 20px 16px; border-radius:16px; overflow:hidden; aspect-ratio:3.5/1; min-height:108px; max-height:220px; background:#f8e8d5; touch-action:pan-y; }
        .em-inspiration-slide { position:absolute; inset:0; opacity:0; transition:opacity .65s ease; pointer-events:none; }
        .em-inspiration-slide.is-active { opacity:1; pointer-events:auto; }
        .em-inspiration-photo { position:absolute; right:0; top:0; width:67%; height:100%; object-fit:cover; object-position:center; }
        .em-inspiration-copy { position:absolute; inset:0; display:flex; flex-direction:column; align-items:flex-start; justify-content:center; padding:10px 14px 22px; text-align:left; color:#382c25; }
        .em-inspiration-copy strong { font-size:clamp(14px,3.7vw,25px); line-height:1.2; max-width:57%; }
        .em-inspiration-copy small { font-size:clamp(10px,2.7vw,15px); margin-top:4px; max-width:56%; line-height:1.25; }
        .em-inspiration-copy button { border:0; border-radius:20px; padding:5px 10px; margin-top:7px; background:#fffaf3; color:#48362a; font-size:clamp(10px,2.5vw,13px); font-weight:600; cursor:pointer; }
        .em-inspiration-controls { position:absolute; bottom:3px; left:0; right:0; display:flex; align-items:center; justify-content:center; gap:3px; }
        .em-inspiration-controls button { border:0; background:transparent; padding:5px; cursor:pointer; color:#382c25; font-size:11px; }
        .em-inspiration-controls button span { display:block; width:5px; height:5px; border-radius:10px; background:#8d7764; }
        .em-inspiration-controls button[aria-current=true] span { width:14px; background:#48362a; }
        @media(max-width:600px) { .em-inspiration { margin-inline:12px; } }
        @media(prefers-reduced-motion:reduce) { .em-inspiration-slide { transition:none; } }
      `}</style>
      <div onTouchStart={e => {start.current=e.touches[0].clientX; swiped.current=false; setPaused(true);}} onTouchEnd={e => {if(start.current===null)return; const dx=e.changedTouches[0].clientX-start.current; start.current=null; if(Math.abs(dx)>35){swiped.current=true;move(dx<0?1:-1);}}}>
        {inspirationSlides.map(([title, subtitle, photo, color], i) => (
          <div key={title} className={"em-inspiration-slide"+(i===index?" is-active":"")} aria-hidden={i!==index} style={{background:color}}>
            <img className="em-inspiration-photo" alt="" src={photo.startsWith("/") ? `${import.meta.env.BASE_URL}${photo.slice(1)}` : `https://images.unsplash.com/${photo}?auto=format&fit=crop&w=900&q=75`} style={i === 0 ? { objectPosition: "center 28%" } : undefined} />
            <div className="em-inspiration-copy" style={{background:`linear-gradient(90deg,${color} 28%,${color} 39%,transparent 78%)`}}>
              <strong>{title}</strong><small>{subtitle}</small>
              <button type="button" tabIndex={i===index?0:-1} onClick={() => {if(!swiped.current) onChoose(title,subtitle); swiped.current=false;}}>Tạo hành trình →</button>
            </div>
          </div>
        ))}
      </div>
      <div className="em-inspiration-controls">
        {inspirationSlides.map(([title],i)=><button key={title} type="button" aria-label={title} aria-current={i===index} onClick={()=>{setPaused(true);setIndex(i);}}><span/></button>)}
        <button type="button" aria-label={paused?"Tiếp tục tự chuyển":"Dừng tự chuyển"} onClick={()=>setPaused(p=>!p)}>{paused?"▶":"Ⅱ"}</button>
      </div>
    </section>
  );
}

import { supabase } from "../../supabase";
import HouseholdSpace from "./HouseholdSpace/HouseholdSpace";
import FamilyPost from "./HouseholdSpace/FamilyPost";
// Personal-first release: retain family features for future activation.
const ENABLE_FAMILY_FEATURES = false;
const AVATAR_KEY = "evermoment_avatar_path";

function ownAvatarPath(user) {
  const path = user?.user_metadata?.[AVATAR_KEY];
  const prefix = user?.id ? user.id + "/_profile/" : "";
  if (!prefix || typeof path !== "string" || !path.startsWith(prefix)) return null;
  return /^avatar-[a-f0-9-]+\.jpg$/.test(path.slice(prefix.length)) ? path : null;
}

async function prepareAvatar(file) {
  if (!file.type.startsWith("image/") || file.size > 25 * 1024 * 1024) {
    throw new Error("Hãy chọn ảnh JPG, PNG hoặc ảnh điện thoại dưới 25 MB.");
  }
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const side = Math.min(image.naturalWidth, image.naturalHeight);
    if (!side) throw new Error("Không thể đọc ảnh này.");
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = Math.min(512, side);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Không xử lý được ảnh.");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, (image.naturalWidth - side) / 2, (image.naturalHeight - side) / 2,
      side, side, 0, 0, canvas.width, canvas.height);
    return await new Promise((resolve, reject) => canvas.toBlob(
      blob => blob ? resolve(blob) : reject(new Error("Không xử lý được ảnh.")),
      "image/jpeg", 0.86
    ));
  } finally {
    URL.revokeObjectURL(url);
  }
}


export default function Home({
  linkStatus, onEntry,
  onOpenSharedJourney,
  mainTab: requestedTab = "home",
  onMainTabChange,
  initialOpenedHousehold = null,
    customerId,
    authUser,
  customerCode,
  files = [],
  journeys = {},
  journeyMomentsById = {},
  onLogout,
  onOpenMemory,
 onOpenJourney,
onSelectJourney,
  onOpenFile,
  onOpenCamera,
  onPickImage,
  onPickMedia,
onPickVideo,
onCreateJourney,
onDeleteJourney,
onUpdateJourney,
}) {
  const [showAccountMenu, setShowAccountMenu] = useState(false);
  const mainTab = requestedTab;
  const [unreadCount,setUnreadCount] = useState(0);
  const [compose,setCompose] = useState(false);
  const previousTab = useRef(mainTab);
  useLayoutEffect(() => {
    if (previousTab.current !== mainTab) {
      previousTab.current = mainTab;
      window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    }
  }, [mainTab]);
  const setMainTab = (tab) => onMainTabChange?.(tab);
  const [notificationFilter, setNotificationFilter] = useState("all");
  const [readNotificationKeys, setReadNotificationKeys] = useState(() => {
    try { return JSON.parse(localStorage.getItem("evermoment-notification-read") || "[]"); } catch { return []; }
  });
  const markNotificationRead = (key) => setReadNotificationKeys(previous => {
    const next = previous.includes(key) ? previous : [...previous, key];
    localStorage.setItem("evermoment-notification-read", JSON.stringify(next.slice(-500)));
    return next;
  });

  const recentFiles = files.slice(0, 3);
  const today = new Date();

const lookbackFiles = files.filter((file) => {
  if (!file.created_at) return false;

  const fileDate = new Date(file.created_at);

  return (
    fileDate.getDate() === today.getDate() &&
    fileDate.getMonth() === today.getMonth() &&
    fileDate.getFullYear() === today.getFullYear() - 1
  );
});

const lookbackDate =
  lookbackFiles.length > 0
    ? new Date(lookbackFiles[0].created_at)
    : null;
  const [showCreateJourney, setShowCreateJourney] = useState(false);
  const [editingJourneyId, setEditingJourneyId] = useState(null);
const [editJourneyTitle, setEditJourneyTitle] = useState("");
const [editJourneyDescription, setEditJourneyDescription] = useState("");
const [editJourneyImage, setEditJourneyImage] = useState(null);
  const [newJourneyTitle, setNewJourneyTitle] = useState("");
const [newJourneyDescription, setNewJourneyDescription] = useState("");
const [openJourneyMenuId, setOpenJourneyMenuId] = useState(null);
useEffect(() => {
  if (openJourneyMenuId === null) return;
  function dismissOutside(event) {
    if (!(event.target instanceof Element) || !event.target.closest(".journey-menu-wrapper")) {
      setOpenJourneyMenuId(null);
    }
  }
  function dismissEscape(event) {
    if (event.key === "Escape") setOpenJourneyMenuId(null);
  }
  document.addEventListener("pointerdown", dismissOutside, true);
  document.addEventListener("keydown", dismissEscape);
  return () => {
    document.removeEventListener("pointerdown", dismissOutside, true);
    document.removeEventListener("keydown", dismissEscape);
  };
}, [openJourneyMenuId]);
useEffect(() => {
  setOpenJourneyMenuId(null);
  setShowAccountMenu(false);
}, [mainTab]);
const [household, setHousehold] = useState(null);
const [houseState,setHouseState] = useState("loading");
const [receivedJourneys, setReceivedJourneys] = useState([]);
const [receivedError, setReceivedError] = useState("");
useEffect(() => {
  if (!ENABLE_FAMILY_FEATURES || !household?.id || household.created_by !== authUser?.id) {
    setReceivedJourneys([]);
    setReceivedError("");
    return;
  }
  let active = true;
  async function refresh() {
    const { data: links, error: linkError } = await supabase.from("household_journeys")
      .select("journey_row_id").eq("household_id", household.id);
    if (!active) return;
    if (linkError) { setReceivedError(linkError.message); return; }
    const ids = [...new Set((links || []).map(row => row.journey_row_id))];
    if (!ids.length) { setReceivedJourneys([]); setReceivedError(""); return; }
    const { data, error } = await supabase.from("journeys")
      .select("id, journey_id, customer_id, household_id, title, description, image_url, created_at")
      .in("id", ids);
    if (!active) return;
    if (error) { setReceivedError(error.message); return; }
    setReceivedJourneys((data || []).filter(row =>
      row.household_id !== household.id && row.customer_id !== customerId
    ));
    setReceivedError("");
  }
  refresh();
  const onVisible = () => { if (document.visibilityState === "visible") refresh(); };
  window.addEventListener("focus", refresh);
  document.addEventListener("visibilitychange", onVisible);
  return () => {
    active = false;
    window.removeEventListener("focus", refresh);
    document.removeEventListener("visibilitychange", onVisible);
  };
}, [household?.id, household?.created_by, authUser?.id, customerId]);

const [isRenamingHousehold, setIsRenamingHousehold] = useState(false);
const [newHouseholdName, setNewHouseholdName] = useState("");
const [joinedHouseholds, setJoinedHouseholds] = useState([]);
const [householdRefreshKey, setHouseholdRefreshKey] = useState(0);
const [openedHousehold, setOpenedHousehold] = useState(null);
const [openedHouseholdTab, setOpenedHouseholdTab] = useState(initialOpenedHousehold ? "family" : "home");
const [familyActivities, setFamilyActivities] = useState([]);
const [familyActivityError, setFamilyActivityError] = useState("");
const [showAllFamilyPosts, setShowAllFamilyPosts] = useState(false);
const [joinedHouseUpdates, setJoinedHouseUpdates] = useState({});
const [myPostInteractions, setMyPostInteractions] = useState([]);
const [openedInteractionPost, setOpenedInteractionPost] = useState(null);
const [showJoinedHouseholds, setShowJoinedHouseholds] = useState(false);
useEffect(() => {
  if (!ENABLE_FAMILY_FEATURES || !authUser?.id) { setFamilyActivities([]); setJoinedHouseUpdates({}); return; }
  let alive = true;
  async function refreshFamilyActivity() {
    if (household?.id && household.created_by === authUser.id) {
      const { data, error } = await supabase.from("household_family_posts")
        .select("id,household_id,author_id,kind,body,photo_url,event_date,created_at")
        .eq("household_id", household.id).order("created_at", { ascending: false }).limit(100);
      if (!alive) return;
      if (error) setFamilyActivityError(error.message);
      else {
        const ids = [...new Set((data || []).map(item => item.author_id))];
        const { data: names } = ids.length
          ? await supabase.from("households").select("created_by,name").in("created_by", ids)
          : { data: [] };
        if (!alive) return;
        const ownerNames = Object.fromEntries((names || []).map(item => [item.created_by, item.name]));
        setFamilyActivities((data || []).map(item => ({
          ...item, authorName: ownerNames[item.author_id] || "Thành viên Nhà",
        })));
        setFamilyActivityError("");
      }
    } else { setFamilyActivities([]); setFamilyActivityError(""); }
    const updates = {};
    await Promise.all(joinedHouseholds.map(async item => {
      const { data: recent } = await supabase.from("household_family_posts")
        .select("id,created_at").eq("household_id", item.household_id)
        .order("created_at", { ascending: false }).limit(100);
      const postIds = (recent || []).map(post => post.id);
      let latest = recent?.[0]?.created_at;
      if (postIds.length) {
        const [{ data: comments }, { data: reactions }] = await Promise.all([
          supabase.from("household_family_comments").select("created_at,user_id").in("post_id", postIds).order("created_at", { ascending: false }).limit(1),
          supabase.from("household_family_reactions").select("created_at,user_id").in("post_id", postIds).order("created_at", { ascending: false }).limit(1),
        ]);
        for (const activity of [...(comments || []), ...(reactions || [])]) {
          if (activity.user_id !== authUser.id && (!latest || new Date(activity.created_at) > new Date(latest))) latest = activity.created_at;
        }
      }
      const seen = localStorage.getItem(`evermoment-family-seen:${authUser.id}:${item.household_id}`);
      if (latest && (!seen || new Date(latest) > new Date(seen))) updates[item.household_id] = true;
    }));
    if (alive) setJoinedHouseUpdates(updates);
    // Reactions/comments on posts I wrote in other Houses appear on MY home,
    // without mixing the other House's general feed into my own House feed.
    const joinedIds = joinedHouseholds.map(item => item.household_id);
    if (!joinedIds.length) { if (alive) setMyPostInteractions([]); return; }
    const { data: ownPosts, error: ownError } = await supabase.from("household_family_posts")
      .select("id,household_id,author_id,kind,body,photo_url,event_date,created_at")
      .eq("author_id", authUser.id).in("household_id", joinedIds).order("created_at", { ascending: false }).limit(100);
    if (ownError || !alive) return;
    const ids = (ownPosts || []).map(post => post.id);
    if (!ids.length) { setMyPostInteractions([]); return; }
    const [{ data: comments }, { data: reactions }] = await Promise.all([
      supabase.from("household_family_comments").select("id,post_id,user_id,body,created_at").in("post_id", ids).neq("user_id", authUser.id).order("created_at", { ascending: false }).limit(100),
      supabase.from("household_family_reactions").select("post_id,user_id,emoji,created_at").in("post_id", ids).neq("user_id", authUser.id).order("created_at", { ascending: false }).limit(100),
    ]);
    const actors = [...new Set([...(comments || []), ...(reactions || [])].map(item => item.user_id))];
    const { data: names } = actors.length ? await supabase.from("households")
      .select("created_by,name").in("created_by", actors) : { data: [] };
    if (!alive) return;
    const nameMap = Object.fromEntries((names || []).map(item => [item.created_by, item.name]));
    const interactions = [
      ...(comments || []).map(item => ({ ...item, type: "comment" })),
      ...(reactions || []).map(item => ({ ...item, type: "reaction" })),
    ].map(item => ({
      ...item,
      post: (ownPosts || []).find(post => post.id === item.post_id),
      actorName: nameMap[item.user_id] || "Thành viên trong Nhà",
    })).filter(item => item.post).sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    setMyPostInteractions(interactions.slice(0, 30));
  }
  refreshFamilyActivity();
  const onFocus = () => refreshFamilyActivity();
  window.addEventListener("focus", onFocus);
  const timer = window.setInterval(refreshFamilyActivity, 30000);
  return () => { alive = false; window.removeEventListener("focus", onFocus); window.clearInterval(timer); };
}, [authUser?.id, household?.id, household?.created_by, joinedHouseholds]);

const [householdMembers, setHouseholdMembers] = useState([]);
const [selectedMember, setSelectedMember] = useState(null);
const [showOwnerMembers, setShowOwnerMembers] = useState(false);
const [memberActionBusy, setMemberActionBusy] = useState(false);
const [memberActionError, setMemberActionError] = useState("");
async function removeHouseMember(member) {
  if (!household?.id || household.created_by !== currentUser?.id || member.user_id === currentUser.id || memberActionBusy) return;
  if (!window.confirm("Xóa thành viên khỏi Nhà? Mọi Hành trình người này đã chia sẻ vào Nhà sẽ bị thu hồi. Ảnh/video và Hành trình gốc vẫn được giữ nguyên.")) return;
  setMemberActionBusy(true);
  setMemberActionError("");
  const { error } = await supabase.rpc("remove_household_member_and_shares", {
    p_household_id: household.id,
    p_member_user_id: member.user_id,
  });
  if (error) {
    setMemberActionError("Không thể xóa thành viên: " + error.message);
  } else {
    setSelectedMember(null);
    setHouseholdRefreshKey(value => value + 1);
  }
  setMemberActionBusy(false);
}
const [currentUser, setCurrentUser] = useState(null);
const profileUser = authUser || currentUser;
const avatarPath = ownAvatarPath(profileUser);
const [avatar,setAvatar] = useState(null);
const avatarUrl = avatarPath && avatar?.path===avatarPath ? avatar.url : null;
useEffect(()=>{
  if(!avatarPath) return;
  let active=true;
  let url;
  supabase.storage.from("memories").download(avatarPath).then(({data,error})=>{
    if(!active || error || !data) return;
    url=URL.createObjectURL(data);
    setAvatar({path:avatarPath,url});
  });
  return ()=>{active=false;if(url) URL.revokeObjectURL(url);};
},[avatarPath]);
const avatarInitial = (profileUser?.email || "E").charAt(0).toUpperCase();
const avatarDialogRef = useRef(null);
const avatarInputRef = useRef(null);
const [avatarView, setAvatarView] = useState("menu");
const [avatarBusy, setAvatarBusy] = useState(false);
const [avatarError, setAvatarError] = useState("");
const [avatarBroken, setAvatarBroken] = useState(false);
useEffect(() => {
  setAvatarBroken(false);
}, [avatarUrl]);

function openAvatarDialog() {
  setAvatarView("menu");
  setAvatarError("");
  avatarDialogRef.current?.showModal();
}

async function changeAvatar(file) {
  if (!file || avatarBusy || !profileUser?.id) return;
  setAvatarBusy(true);
  setAvatarError("");
  const previousPath = ownAvatarPath(profileUser);
  let nextPath = null;
  let uploaded = false;
  try {
    // Store only the small avatar in its own folder, never as a memory.
    const blob = await prepareAvatar(file);
    const { data: { user }, error: identityError } = await supabase.auth.getUser();
    if (identityError || user?.id !== profileUser.id) throw new Error("Phiên đăng nhập đã thay đổi. Vui lòng thử lại.");
    nextPath = user.id + "/_profile/avatar-" + crypto.randomUUID() + ".jpg";
    const { error: uploadError } = await supabase.storage.from("memories").upload(nextPath, blob, {
      contentType: "image/jpeg", cacheControl: "3600", upsert: false,
    });
    if (uploadError) throw uploadError;
    uploaded = true;
    const { data, error } = await supabase.auth.updateUser({ data: { [AVATAR_KEY]: nextPath } });
    if (error) throw error;
    uploaded = false;
    setCurrentUser(data.user);
    setAvatarView("menu");
    avatarDialogRef.current?.close();
    if (previousPath) {
      const { error: cleanupError } = await supabase.storage.from("memories").remove([previousPath]);
      if (cleanupError) console.warn("Không dọn được ảnh đại diện cũ:", cleanupError.message);
    }
  } catch (error) {
    if (uploaded && nextPath) await supabase.storage.from("memories").remove([nextPath]).catch(() => {});
    setAvatarError(error.message || "Không đổi được ảnh đại diện. Vui lòng thử lại.");
  } finally {
    setAvatarBusy(false);
  }
}

async function removeAvatar() {
  if (!avatarPath || !profileUser?.id || avatarBusy) return;
  setAvatarBusy(true);
  setAvatarError("");
  try {
    const { data: { user }, error: identityError } = await supabase.auth.getUser();
    if (identityError || user?.id !== profileUser.id) throw new Error("Phiên đăng nhập đã thay đổi.");
    const { data, error } = await supabase.auth.updateUser({ data: { [AVATAR_KEY]: null } });
    if (error) throw error;
    setCurrentUser(data.user);
    const { error: cleanupError } = await supabase.storage.from("memories").remove([avatarPath]);
    if (cleanupError) {
      setAvatarError("Đã gỡ ảnh khỏi hồ sơ, nhưng chưa xóa được tệp ảnh cũ.");
      return;
    }
    avatarDialogRef.current?.close();
  } catch (error) {
    setAvatarError(error.message || "Không gỡ được ảnh đại diện. Vui lòng thử lại.");
  } finally {
    setAvatarBusy(false);
  }
}

const avatarContent = avatarUrl && !avatarBroken
  ? <img src={avatarUrl} alt="" onError={() => setAvatarBroken(true)} />
  : avatarInitial;
const [customerHouseholds, setCustomerHouseholds] = useState([]);
const [joinHouseCode, setJoinHouseCode] = useState("");
const activeCustomerHousehold =
  customerHouseholds.length > 0
    ? customerHouseholds[0].customer_households
    : null;
useEffect(() => {
  if (!ENABLE_FAMILY_FEATURES) return;
  async function loadCustomerHouseholds() {
    console.log("DEBUG ID:", {
  customerId,
  authUserId: authUser?.id,
  authUserEmail: authUser?.email,
});
    if (!customerId) {
      setCustomerHouseholds([]);
      return;
    }

    const { data, error } = await supabase
      .from("customer_household_members")
      .select(`
        role,
        household_id,
        customer_households (
          id,
          name,
          owner_customer_id
        )
      `)
      .eq("customer_id", customerId);

    if (error) {
      console.error("Load customer households error:", error);
      return;
    }

    setCustomerHouseholds(data || []);
    console.log("CUSTOMER HOUSEHOLDS:", data);
  }

  loadCustomerHouseholds();
}, [customerId]);
async function joinCustomerHousehold(inviteCode) {
  const code = (inviteCode || joinHouseCode).trim();
  if (!customerId) {
    alert("Không xác định được kho đang đăng nhập.");
    return;
  }

  if (!code) {
    alert("Hãy nhập mã mời.");
    return;
  }

  const { data, error } = await supabase.rpc(
    "join_customer_household_by_invite",
    {
      p_customer_id: customerId,
      p_invite_code: code,
    }
  );

  if (error) {
    console.error("Join household error:", error);
    alert("Mã mời không đúng hoặc không thể tham gia Nhà.");
    return;
  }

  console.log("JOINED HOUSEHOLD:", data);
  alert("Đã tham gia Nhà thành công.");
  setJoinHouseCode("");
}
useEffect(() => {
  async function loadHousehold() {
    setHouseState("loading");
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {setHouseState("error"); return;}
setCurrentUser(user);
    if (!authUser?.id || user.id !== authUser.id) return;
    // The house owner is recorded in households.created_by. Do not assume
    // there is also a separate owner row in household_members.
    const { data: house, error: houseError } = await supabase
      .from("households")
      .select("*")
      .eq("created_by", user.id)
      .order("created_at").order("id")
      .limit(1)
      .maybeSingle();

    if (houseError) {
      setHouseState("error");
      return;
    }

    setHousehold(house || null);

    // Lấy danh sách tất cả Nhà mà tài khoản đã tham gia
// Fetch memberships and houses separately: no unverified FK relationship needed.
const { data: joinedMemberships, error: joinedError } = await supabase
  .from("household_members")
  .select("household_id, role")
  .eq("user_id", user.id)
  .eq("role", "member");

if (joinedError) {
  setHouseState("error");
  setJoinedHouseholds([]);
  return;
} else {
  const ids = [...new Set((joinedMemberships || [])
    .map(row => row.household_id)
    .filter(id => id && id !== house?.id))];
  if (!ids.length) {
    setJoinedHouseholds([]);
  } else {
    const { data: houses, error: housesError } = await supabase
      .from("households")
      .select("id, name, created_by")
      .in("id", ids);
    if (housesError) {
      setHouseState("error");
      setJoinedHouseholds([]);
      return;
    } else {
      const byId = new Map((houses || []).map(h => [h.id, h]));
      setJoinedHouseholds(ids.filter(id => byId.has(id)).map(id => ({
        household_id: id,
        role: "member",
        households: byId.get(id),
      })));
    }
  }
}
    setHouseState("ready");
    if (!ENABLE_FAMILY_FEATURES || !house) { setHouseholdMembers([]); return; }
    const { data: members, error: membersError } = await supabase
  .from("household_members")
  .select("user_id, role")
  .eq("household_id", house.id);

if (membersError) {
  console.error("Load household members error:", membersError);
  return;
}

const visibleMembers = (members || []).filter(member => member.user_id !== house.created_by);
const { data: names, error: namesError } = await supabase.rpc("get_household_member_names", { p_household_id: house.id });
if (namesError) console.warn("Member display names unavailable:", namesError.message);
const nameMap = new Map((names || []).map(row => [row.user_id, row.display_name]));
setHouseholdMembers(visibleMembers.map(member => ({
  ...member,
  display_name: nameMap.get(member.user_id) || "Chưa có tên hiển thị",
})));
console.log("DANH SÁCH THÀNH VIÊN:", members);
  }

  loadHousehold().catch(()=>setHouseState("error"));
}, [householdRefreshKey,authUser?.id]);
async function createHouseholdInvite() {
  if (!household?.id) {
    alert("Chưa tìm thấy Nhà của bạn.");
    return;
  }
const {
  data: { user },
} = await supabase.auth.getUser();

if (!user) {
  alert("Bạn cần đăng nhập trước.");
  return;
}
  const inviteCode = crypto.randomUUID();

  const { data, error } = await supabase
    .from("household_invites")
    .insert({
      household_id: household.id,
      created_by: user.id,
      invite_code: inviteCode,
    })
    .select("invite_code, expires_at")
    .single();

  if (error) {
    console.error("Create invite error:", error);
    alert("Không thể tạo lời mời.");
    return;
  }

  console.log("INVITE CREATED:", data);
  alert(`Mã mời: ${data.invite_code}`);
}
if (authUser && openedHousehold) {
  return (
    <HouseholdSpace
      household={openedHousehold}
      initialTab={openedHouseholdTab}
      onBack={(refresh) => { setOpenedHouseholdTab("home"); setOpenedHousehold(null); if (refresh) setHouseholdRefreshKey(value => value + 1); }}
      onOpenJourney={(journey) => onOpenSharedJourney?.(journey, openedHousehold)}
      onSelectJourney={onSelectJourney}
    />
  );
}
  return (
    <main className="home-page">
      <header className="home-header">
        <div className="brand em-refined-brand"><svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 19a4 4 0 0 1-1-7.9A7 7 0 0 1 18.5 10 4.5 4.5 0 0 1 18 19H6Z"/><path d="M10 19v-2h4v2"/></svg><span>EverMoment</span></div>

        <div className="header-actions">
  {authUser && (<button className="icon-button fm-bell" aria-label={"Thông báo, "+unreadCount+" chưa đọc"} type="button" onClick={() => setMainTab("notifications")}>
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></svg>
    {unreadCount>0 && <b>{unreadCount>99?"99+":unreadCount}</b>}
  </button>)}

  <button
    className="avatar"
    onClick={() => setMainTab("profile")}
    title="Tài khoản"
    type="button"
  >
    <span className="em-avatar-content">{avatarContent}</span>
  </button>
  {showAccountMenu && (
  <div
    style={{
      position: "absolute",
      top: "65px",
      right: "20px",
      width: "250px",
      background: "#ffffff",
      borderRadius: "14px",
      padding: "16px",
      boxShadow: "0 8px 30px rgba(0,0,0,0.15)",
      zIndex: 1000,
    }}
  >
    <div style={{ marginBottom: "12px" }}>
      <strong style={{ display: "block" }}>
        {currentUser?.user_metadata?.full_name || "Tài khoản"}
      </strong>

      <span style={{ fontSize: "12px", overflowWrap: "anywhere" }}>
        {currentUser?.email || ""}
      </span>
    </div>

    <hr style={{ border: 0, borderTop: "1px solid #eee" }} />

    <button
      type="button"
      onClick={() => {
        setShowAccountMenu(false);
        onLogout?.();
      }}
      style={{
        width: "100%",
        padding: "12px",
        marginTop: "8px",
        border: "none",
        borderRadius: "8px",
        background: "#fff1f1",
        color: "#d32f2f",
        cursor: "pointer",
        textAlign: "left",
        fontWeight: "600",
      }}
    >
      🚪 Đăng xuất
    </button>
  </div>
)}
</div>
      </header>
      {authUser && <FamilyPanel key={authUser.id} initialId={initialOpenedHousehold?.id} tab={mainTab} setTab={setMainTab} onBadge={setUnreadCount} compose={compose} closeCompose={()=>setCompose(false)} onCamera={onOpenCamera} houseState={houseState} retryHouse={()=>setHouseholdRefreshKey(k=>k+1)} linkStatus={linkStatus} customerId={customerId} customerCode={customerCode} onRename={setHousehold} user={authUser} house={household} joined={joinedHouseholds} onEntry={onEntry} onOpen={h=>{setOpenedHouseholdTab("home");setOpenedHousehold(h);}} onPhoto={onPickMedia}/>}
      {(mainTab==="private" || (!authUser && mainTab==="home")) && <>
      {authUser && <h1 className="fm-private">Kho riêng <small>Chỉ mình bạn xem</small></h1>}
      <InspirationCarousel onChoose={(title, description) => {
        setNewJourneyTitle(title);
        setNewJourneyDescription(description);
        setShowCreateJourney(true);
        setMainTab("journeys");
      }} />
      {ENABLE_FAMILY_FEATURES && (<section className="family-card">
  <div className="family-card-overlay">
    <div className="family-card-top">
      <div className="family-title">
        <span className="family-home-icon">⌂</span>
        <span>
  {household?.name || "Nhà của mình"}
</span>
{household && household.created_by === currentUser?.id && (
  <button
    type="button"
    onClick={() => {
      setNewHouseholdName(household.name || "");
      setIsRenamingHousehold(true);
    }}
    title="Đổi tên Nhà"
    style={{
      border: "none",
      background: "transparent",
      cursor: "pointer",
      fontSize: "16px",
      marginLeft: "6px",
    }}
  >
    ✏️
  </button>
)}
{isRenamingHousehold && (
  <div>
    <input
      type="text"
      value={newHouseholdName}
      onChange={(e) => setNewHouseholdName(e.target.value)}
      placeholder="Nhập tên Nhà mới"
      maxLength={60}
    />
<button
  type="button"
  onClick={async () => {
    const name = newHouseholdName.trim();

    if (!name || !household || !currentUser) return;

    const { data, error } = await supabase
      .from("households")
      .update({ name })
      .eq("id", household.id)
      .eq("created_by", currentUser.id)
      .select()
      .single();

    if (error) {
      console.error("Rename household error:", error);
      alert("Không thể đổi tên Nhà: " + error.message);
      return;
    }

    setHousehold(data);
    setIsRenamingHousehold(false);
    alert("Đã đổi tên Nhà thành công!");
  }}
>
  Lưu
</button>
    <button
      type="button"
      onClick={() => {
        setIsRenamingHousehold(false);
        setNewHouseholdName("");
      }}
    >
      Hủy
    </button>
  </div>
)}
        <span className="family-chevron"></span>
      </div>

     <button
  className="invite-button"
  onClick={async () => {
  const code = window.prompt("Nhập mã mời tham gia Nhà:");

  if (!code?.trim()) return;

  const { data, error } = await supabase.rpc(
    "join_household_by_invite",
    {
      p_invite_code: code.trim(),
    }
  );

  if (error) {
    console.error("Join household error:", error);
    alert("Không thể tham gia Nhà: " + error.message);
    return;
  }

  console.log("JOIN HOUSEHOLD SUCCESS:", data);
  setHouseholdRefreshKey(key => key + 1);
  alert("Đã tham gia Nhà thành công!");
}}
  type="button"
>
  Tham gia Nhà
</button>
<button
  type="button"
  className="invite-button"
  onClick={createHouseholdInvite}
>
  Tạo mã mời
</button>
    </div>

    <div className="family-members">
  {householdMembers.map((member) => {
    const name = member.user_id === currentUser?.id ? "Bạn" : member.display_name;

    return (
  <button
    key={member.user_id}
    type="button"
    className="member-avatar"
    title={name}
   onClick={() => {
  setSelectedMember(member);
}}
  >
    {name.charAt(0).toUpperCase()}
  </button>
);
  })}
</div>
{selectedMember && (
  <div className="member-profile-card">
    <button
      type="button"
      onClick={() => setSelectedMember(null)}
      style={{ float: "right" }}
    >
      ✕
    </button>

    <h3>
      {selectedMember.user_id === currentUser?.id ? "Bạn" : selectedMember.display_name}
    </h3>

    <p>
      Vai trò:{" "}
      {selectedMember.role === "owner"
        ? "Chủ Nhà"
        : "Thành viên"}
    </p>
  </div>
)}
<div className="family-meta">
  <button type="button" onClick={() => { setShowOwnerMembers(value => !value); setSelectedMember(null); }}
    aria-expanded={showOwnerMembers}
    style={{ border: 0, background: "transparent", color: "inherit", font: "inherit", fontWeight: 700, cursor: "pointer" }}>
    {householdMembers.filter(member => member.role !== "owner").length} thành viên {showOwnerMembers ? "⌄" : "›"}
  </button>
  <span>•</span> Riêng tư
</div>
  </div>
</section>)}
{ENABLE_FAMILY_FEATURES && showOwnerMembers && household?.created_by === currentUser?.id && (
  <section style={{ margin: "12px 16px", padding: 16, borderRadius: 16, background: "#f7f8fb" }}>
    <h3 style={{ marginTop: 0 }}>Quản lý thành viên Nhà</h3>
    <p>👑 Bạn · Chủ Nhà</p>
    {householdMembers.length === 0 && <p>Nhà chưa có thành viên.</p>}
    {householdMembers.map((member) => (
      <div key={member.user_id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "12px 0", borderTop: "1px solid #e4e6eb" }}>
        <span style={{ overflowWrap: "anywhere" }}>👤 {member.display_name}</span>
        <button type="button" disabled={memberActionBusy} onClick={() => removeHouseMember(member)}
          style={{ marginLeft: "auto", border: "1px solid #e4b4b4", background: "#fff", color: "#b42318", borderRadius: 9, padding: "8px 10px", cursor: "pointer" }}>
          {memberActionBusy ? "Đang xử lý..." : "Xóa khỏi Nhà"}
        </button>
      </div>
    ))}
    {memberActionError && <p role="alert" style={{ color: "#b42318" }}>{memberActionError}</p>}
  </section>
)}
<section className="recent-section">
  {/* DANH SÁCH NHÀ ĐÃ THAM GIA */}
{ENABLE_FAMILY_FEATURES && (<section className="joined-households-section">
  <button
    type="button"
    onClick={() => setShowJoinedHouseholds(!showJoinedHouseholds)}
    style={{
      width: "100%",
      padding: "15px",
      borderRadius: "12px",
      border: "1px solid #ddd",
      background: "#fff",
      fontWeight: "bold",
      cursor: "pointer",
      marginBottom: "12px",
    }}
  >
    🏠 Nhà đã tham gia ({joinedHouseholds.length})
    {showJoinedHouseholds ? " ▲" : " ▼"}
  </button>

  {showJoinedHouseholds && (
    <div style={{ marginBottom: "20px" }}>
      {joinedHouseholds.length === 0 ? (
        <p>Bạn chưa tham gia Nhà nào.</p>
      ) : (
        joinedHouseholds.map((item) => (
          <div
            key={item.household_id}
            onClick={() => setOpenedHousehold(item.households)}
title="Bấm để vào không gian Nhà"
            style={{
              padding: "15px",
              marginBottom: "8px",
              background: "#f5f7fb",
              borderRadius: "12px",
              cursor: "pointer",
            }}
          >
            🏠 {item.households?.name || "Nhà chưa đặt tên"}
            <div style={{ fontSize: "12px", color: "#777" }}>
              Vai trò: Thành viên
            </div>
          </div>
        ))
      )}
    </div>
  )}
</section>)}
  <div className="section-heading">
    <h2>Gần đây</h2>
    <button
  className="see-all-button"
  type="button"
  onClick={onOpenMemory}
>
      Xem tất cả <span>›</span>
    </button>
  </div>

  <div className="recent-scroll">
    {recentFiles.map((file) => (
  <article
  className="moment-card"
  key={file.path}
  onClick={() => onOpenFile?.(file)}
>
    {file.type?.startsWith("video/") ? (
      <div className="moment-media">
        {file.thumbnail ? (
          <img src={file.thumbnail} alt={file.name} />
        ) : (
          <div className="moment-video-placeholder">▶</div>
        )}

        <span className="moment-video-icon">▶</span>
      </div>
    ) : (
      <img src={file.url} alt={file.name} />
    )}

    <div className="moment-info">
      <strong>Khoảnh khắc</strong>
      <span>{file.type?.startsWith("video/") ? "Video" : "Ảnh"}</span>
    </div>
  </article>
))}
  </div>
</section>
<section className="quick-save em-library-picker" aria-label="Thư viện ảnh">
  <div className="quick-actions">
    <button type="button" onClick={onPickMedia}>
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m3 17 5-5 4 4 4-5 5 6"/></svg>
      Thư viện ảnh
    </button>
  </div>
</section>
<section className="journeys">
  <div className="section-heading">
    <h2>Hành trình</h2>
    <button type="button" onClick={()=>setMainTab("journeys")}>Xem tất cả ›</button>
  </div>

  <div className="journey-list">
    
{Object.values(journeys)
  .map((journey) => (
    <div className="journey-custom-block" key={journey.id}>
      <article
        className="journey-item"
        onClick={() => {
          onSelectJourney?.(journey.id);
          onOpenJourney?.();
        }}
        role="button"
        tabIndex={0}
      >
        <div className="journey-icon">
          {journey.image_url ? (
            <img
              src={journey.image_url}
              alt={journey.title}
              className="journey-avatar-image"
            />
          ) : (
            journey.icon || "✨"
          )}
        </div>

        <div className="journey-content">
          <strong>{journey.title}</strong>
          <span>{journey.subtitle || "Hành trình mới"}</span>
        </div>

        <div className="journey-count">
          <span>
  {(journeyMomentsById[journey.id] || []).reduce(
    (total, moment) => total + (moment.files?.length || 0),
    0
  )}
</span>

          <div
            className="journey-menu-wrapper"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="journey-menu-button"
              aria-label="Tùy chọn hành trình"
              aria-expanded={openJourneyMenuId === journey.id}
              onClick={() =>
                setOpenJourneyMenuId((current) =>
                  current === journey.id ? null : journey.id
                )
              }
            >
              ...
            </button>

            {openJourneyMenuId === journey.id && (
              <div className="journey-menu">
                <button
                  type="button"
                  onClick={() => {
                    setOpenJourneyMenuId(null);
                    setEditingJourneyId(journey.id);
                    setEditJourneyTitle(journey.title || "");
                    setEditJourneyDescription(
                      journey.description || journey.subtitle || ""
                    );
                    setEditJourneyImage(null);
                  }}
                >
                  ✏️ Chỉnh sửa hành trình
                </button>

                <button
                  type="button"
                  className="journey-menu-delete"
                  onClick={() => {
                    const confirmed = window.confirm(
                      `Bạn có chắc muốn xóa hành trình "${journey.title}"?\n\nẢnh và video gốc trong Kho media sẽ không bị xóa.`
                    );

                    if (!confirmed) return;

                    setOpenJourneyMenuId(null);
                    onDeleteJourney?.(journey.id);
                  }}
                >
                  🗑️ Xóa hành trình
                </button>
              </div>
            )}
          </div>

          <b>›</b>
        </div>
      </article>

      {editingJourneyId === journey.id && (
        <div className="journey-edit-box">
          <label className="journey-edit-avatar">
            {editJourneyImage ? (
              <img
                src={URL.createObjectURL(editJourneyImage)}
                alt="Ảnh đại diện hành trình"
              />
            ) : journey.image_url ? (
              <img
                src={journey.image_url}
                alt={journey.title}
              />
            ) : (
              <span>{journey.icon || "✨"}</span>
            )}

            <span className="journey-edit-camera">📷</span>

            <input
              type="file"
              accept="image/*"
              onChange={(e) => {
                const file = e.target.files?.[0];

                if (file) {
                  setEditJourneyImage(file);
                }
              }}
            />
          </label>

          <input
            type="text"
            value={editJourneyTitle}
            onChange={(e) => setEditJourneyTitle(e.target.value)}
            placeholder="Tên hành trình"
          />

          <textarea
            value={editJourneyDescription}
            onChange={(e) => setEditJourneyDescription(e.target.value)}
            placeholder="Mô tả hành trình"
          />

          <div className="journey-edit-actions">
            <button
              type="button"
              onClick={() => {
                setEditingJourneyId(null);
                setEditJourneyImage(null);
              }}
            >
              Hủy
            </button>

            <button
              type="button"
              onClick={async () => {
                const cleanTitle = editJourneyTitle.trim();

                if (!cleanTitle) {
                  alert("Tên hành trình không được để trống.");
                  return;
                }

                const success = await onUpdateJourney?.(
                  journey.id,
                  cleanTitle,
                  editJourneyDescription.trim(),
                  editJourneyImage
                );

                if (success !== false) {
                  setEditingJourneyId(null);
                  setEditJourneyImage(null);
                }
              }}
            >
              Lưu thay đổi
            </button>
          </div>
        </div>
      )}
    </div>
  ))}
    {ENABLE_FAMILY_FEATURES && receivedError && <p role="alert" style={{ color: "#b42318" }}>Lỗi tải hành trình Nhà: {receivedError}</p>}
    {ENABLE_FAMILY_FEATURES && receivedJourneys.map(journey => (
      <div className="journey-custom-block" key={`shared-${journey.id}`}>
        <button type="button" className="journey-item"
          onClick={() => onOpenSharedJourney?.(journey, household, "home")}
          style={{ width: "100%", textAlign: "left", cursor: "pointer", border: 0 }}>
          <div className="journey-icon">
            {journey.image_url
              ? <img src={journey.image_url} alt={journey.title || "Hành trình"} className="journey-avatar-image" />
              : "🌿"}
          </div>
          <div className="journey-content">
            <strong>{journey.title || "Hành trình chưa đặt tên"}</strong>
            <span>{journey.description || "Được chia sẻ vào Nhà"} · Chỉ xem</span>
          </div>
          <div className="journey-count"><b>›</b></div>
        </button>
      </div>
    ))}
    

  </div>
</section>
<section className="memory-lookback">
  <div className="section-heading">
    <h2>Nhìn lại</h2>
    <button type="button">Xem thêm ›</button>
  </div>

  <div className="lookback-card">
    <div className="lookback-copy">
      {lookbackDate && (
  <span className="lookback-label">Ngày này năm trước</span>
)}

<h3>
  {lookbackDate
    ? "Một ngày bình thường của nhà mình"
    : "Chưa có kỷ niệm"}
</h3>

<p>
  {lookbackDate
    ? `${String(lookbackDate.getDate()).padStart(2, "0")}/${String(
        lookbackDate.getMonth() + 1
      ).padStart(2, "0")}/${lookbackDate.getFullYear()} • ${
        lookbackFiles.length
      } khoảnh khắc`
    : "Những năm sau, kỷ niệm hôm nay sẽ xuất hiện ở đây"}
</p>

      {lookbackFiles.length > 0 && (
  <button
    type="button"
    className="lookback-button"
    onClick={() => {
      onOpenFile?.(lookbackFiles[0]);
    }}
  >
    Xem lại kỷ niệm
  </button>
)}
    </div>

   {lookbackFiles.length > 0 && (
  <div className="lookback-preview">
  {lookbackFiles.slice(0, 3).map((file, index) => (
    <div
      key={file.path}
      className={`lookback-photo ${
        index === 0
          ? "photo-one"
          : index === 1
          ? "photo-two"
          : "photo-three"
      }`}
    >
      <img
        src={
          file.type?.startsWith("video/")
            ? file.thumbnail
            : file.url
        }
        alt={file.name || "Kỷ niệm"}
      />
    </div>
  ))}

  {lookbackFiles.length === 0 && (
    <>
      <div className="lookback-photo photo-one"></div>
      <div className="lookback-photo photo-two"></div>
      <div className="lookback-photo photo-three"></div>
    </>
  )}
</div>
)}
  </div>
</section>

      </>}
      {mainTab === "journeys" && <section className="em-tab-screen em-journeys-refined"><h1>Tất cả hành trình</h1><div className="em-tab-cards">{Object.values(journeys).map(journey => <button type="button" className="em-tab-card" key={journey.id} onClick={() => { onSelectJourney?.(journey.id); onOpenJourney?.(); }}><span className="em-tab-icon">{journey.image_url ? <img src={journey.image_url} alt="" /> : "🌿"}</span><span><strong>{journey.title || "Hành trình chưa đặt tên"}</strong><small>{(journeyMomentsById[journey.id] || []).length} khoảnh khắc · {journey.subtitle || "Hành trình của bạn"}</small></span><b>›</b></button>)}</div>{Object.keys(journeys).length === 0 && <p>Bạn chưa có hành trình nào.</p>}<button className="em-tab-primary" type="button" onClick={() => setShowCreateJourney(value => !value)}>＋ Hành trình mới</button>    {showCreateJourney && (
  <div className="create-journey-form">
    <h3>Tạo hành trình mới</h3>

    <input
      type="text"
      placeholder="Tên hành trình..."
      value={newJourneyTitle}
  onChange={(e) => setNewJourneyTitle(e.target.value)}
    />

    <textarea
  placeholder="Mô tả hành trình..."
  rows="3"
  value={newJourneyDescription}
  onChange={(e) => setNewJourneyDescription(e.target.value)}
/>

    <div className="create-journey-form-actions">
      <button
        type="button"
        onClick={() => setShowCreateJourney(false)}
      >
        Hủy
      </button>

      <button
  type="button"
  onClick={() => {
    if (!newJourneyTitle.trim()) return;

    onCreateJourney?.(
      newJourneyTitle.trim(),
      newJourneyDescription.trim()
    );

    setNewJourneyTitle("");
    setNewJourneyDescription("");
    setShowCreateJourney(false);
  }}
>
  Tạo hành trình
</button>
    </div>
  </div>
)}</section>}
      {ENABLE_FAMILY_FEATURES && mainTab === "notifications" && <section className="em-tab-screen em-notifications">
        <div className="em-notification-top"><h1>Thông báo</h1><button type="button" onClick={() => {
          const keys = [...myPostInteractions.map(item => "interaction:" + (item.id || item.post_id + ":" + item.user_id + ":" + item.type)), ...joinedHouseholds.filter(item => joinedHouseUpdates[item.household_id]).map(item => "house:" + item.household_id)];
          setReadNotificationKeys(previous => { const next = [...new Set([...previous, ...keys])]; localStorage.setItem("evermoment-notification-read", JSON.stringify(next.slice(-500))); return next; });
        }}>✓ Đánh dấu đã đọc</button></div>
        <div className="em-tab-filters">{[["all","Tất cả"],["unread","Chưa đọc"],["comments","Bình luận"],["reactions","Cảm xúc"]].map(([key,label]) => <button type="button" key={key} className={notificationFilter === key ? "selected" : ""} onClick={() => setNotificationFilter(key)}>{label}</button>)}</div>
        <div className="em-notification-section-title">🔔 Thông báo mới</div>
        <div className="em-notification-list">
          {myPostInteractions.filter(item => {
            const key = "interaction:" + (item.id || item.post_id + ":" + item.user_id + ":" + item.type);
            return notificationFilter === "all" || (notificationFilter === "unread" ? !readNotificationKeys.includes(key) : notificationFilter === "comments" ? item.type === "comment" : item.type !== "comment");
          }).slice(0, showAllFamilyPosts ? 30 : 5).map(item => {
            const key = "interaction:" + (item.id || item.post_id + ":" + item.user_id + ":" + item.type);
            return <div key={key} className={"em-notification-entry " + (!readNotificationKeys.includes(key) ? "is-unread" : "")}>
              <button type="button" className="em-notification-row" onClick={() => { markNotificationRead(key); setOpenedInteractionPost(openedInteractionPost === item.post_id ? null : item.post_id); }}>
                <span className="em-notification-avatar">{item.type === "comment" ? "💬" : (item.emoji || "❤️")}</span>
                <span className="em-notification-copy"><strong>{item.actorName}</strong> {item.type === "comment" ? "đã bình luận bài viết của bạn" : "đã thả cảm xúc vào bài viết của bạn"}<small>{item.post?.body?.slice(0, 65) || "Bài viết"} · {new Date(item.created_at).toLocaleString("vi-VN")}</small></span>
                {!readNotificationKeys.includes(key) && <i className="em-unread-dot" />}
              </button>
              {openedInteractionPost === item.post_id && <div className="em-notification-expanded"><FamilyPost post={item.post} userId={authUser?.id} authorName="Bạn" initiallyExpanded /></div>}
            </div>;
          })}
          {notificationFilter === "all" || notificationFilter === "unread" ? joinedHouseholds.filter(item => joinedHouseUpdates[item.household_id] && (notificationFilter !== "unread" || !readNotificationKeys.includes("house:" + item.household_id))).map(item => <button type="button" className="em-notification-row em-notification-entry" key={item.household_id} onClick={() => { markNotificationRead("house:" + item.household_id); setOpenedHouseholdTab("family"); setOpenedHousehold(item.households); }}><span className="em-notification-avatar">🏠</span><span className="em-notification-copy"><strong>{item.households?.name || "Nhà đã tham gia"}</strong> có hoạt động gia đình mới<small>Chạm để xem trong Nhà đã tham gia</small></span><b>›</b></button>) : null}
          {!myPostInteractions.length && !joinedHouseholds.some(item => joinedHouseUpdates[item.household_id]) && <p className="em-notification-empty">Chưa có tương tác mới.</p>}
        </div>
        {myPostInteractions.length > 5 && <button type="button" className="em-notification-more" onClick={() => setShowAllFamilyPosts(value => !value)}>{showAllFamilyPosts ? "Thu gọn" : "Xem thêm thông báo ›"}</button>}
        <div className="em-notification-section-title">🏠 Bảng tin gia đình <button type="button" onClick={() => setShowAllFamilyPosts(value => !value)}>{showAllFamilyPosts ? "Thu gọn" : "Xem tất cả ›"}</button></div>
        {familyActivityError && <p role="alert">{familyActivityError}</p>}
        <div className="em-notification-feed">
          {!familyActivities.length && !familyActivityError && <p className="em-notification-empty">Chưa có bài đăng nào gửi đến Nhà của mình.</p>}
          {(showAllFamilyPosts ? familyActivities : familyActivities.slice(0, 3)).map(item => <FamilyPost key={item.id} post={item} userId={authUser?.id} authorName={item.authorName} compact />)}
        </div>
      </section>}
      {mainTab === "profile" && <section className="em-tab-screen"><h1>👤 Cá nhân</h1><div className="em-profile-hero"><button type="button" className="em-profile-avatar" aria-label="Tùy chọn ảnh đại diện" aria-haspopup="dialog" onClick={openAvatarDialog} disabled={!profileUser?.id}><span className="em-avatar-content">{avatarContent}</span><span className="em-avatar-camera" aria-hidden="true"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M4 7h3l2-3h6l2 3h3a2 2 0 0 1 2 2v10H2V9a2 2 0 0 1 2-2Z"/><circle cx="12" cy="13" r="3.5"/></svg></span></button><h2>{profileUser?.user_metadata?.full_name || "Tài khoản EverMoment"}</h2><p>{profileUser?.email || ""}</p></div><div className="em-tab-cards">{ENABLE_FAMILY_FEATURES && (<button type="button" className="em-tab-card" onClick={() => setMainTab("home")}><span>🏠</span><strong>Nhà của tôi</strong><b>›</b></button>)}<button type="button" className="em-tab-card" onClick={() => setMainTab("journeys")}><span>🌿</span><strong>Hành trình của tôi</strong><b>›</b></button><div className="em-tab-card"><span>🔒</span><span><strong>Quyền riêng tư</strong><small>{ENABLE_FAMILY_FEATURES ? "Nhà riêng tư và nội dung được chia sẻ theo quyền thành viên." : "Quản lý nội dung cá nhân của bạn."}</small></span></div><button type="button" className="em-tab-card em-logout" onClick={() => onLogout?.()}><span>↪</span><strong>Đăng xuất</strong><b>›</b></button></div></section>}
<dialog className="em-avatar-dialog" ref={avatarDialogRef} aria-labelledby="em-avatar-dialog-title"
  onClick={event => { if (event.target === event.currentTarget && !avatarBusy) event.currentTarget.close(); }}
  onCancel={event => { if (avatarBusy) event.preventDefault(); }}>
  <div className="em-avatar-sheet">
    <header className="em-avatar-sheet-header"><h2 id="em-avatar-dialog-title">Ảnh đại diện</h2><button type="button" aria-label="Đóng" disabled={avatarBusy} onClick={() => avatarDialogRef.current?.close()}>×</button></header>
    {avatarView === "preview" && avatarUrl ? <><img className="em-avatar-preview" src={avatarUrl} alt="Ảnh đại diện hiện tại" /><button type="button" className="em-avatar-action" onClick={() => setAvatarView("menu")}>← Quay lại</button></> :
      <>
        {avatarUrl && <button type="button" className="em-avatar-action" disabled={avatarBusy} onClick={() => setAvatarView("preview")}><span>▧</span>Xem ảnh đại diện</button>}
        <button type="button" className="em-avatar-action" disabled={avatarBusy} onClick={() => avatarInputRef.current?.click()}><span>＋</span>{avatarUrl ? "Đổi ảnh đại diện" : "Thêm ảnh đại diện"}</button>
        {avatarUrl && <button type="button" className="em-avatar-action em-avatar-danger" disabled={avatarBusy} onClick={removeAvatar}><span>−</span>Gỡ ảnh đại diện</button>}
        <p className="em-avatar-hint">Ảnh được lưu cùng tài khoản và có thể xem qua liên kết ảnh trực tiếp.</p>
      </>}
    <input ref={avatarInputRef} type="file" accept="image/*" hidden onChange={event => { const file = event.target.files?.[0]; event.target.value = ""; if (file) changeAvatar(file); }} />
    {avatarBusy && <p role="status">Đang cập nhật ảnh…</p>}
    {avatarError && <p role="alert" className="em-avatar-error">{avatarError}</p>}
  </div>
</dialog>
<nav className={"bottom-nav fm-nav"+(!authUser?" bottom-nav-personal":"")} aria-label="Điều hướng EverMoment">
  {[
    ["home",authUser?"Nhà":"Trang chủ","M3 10 12 3l9 7v11h-6v-7H9v7H3Z"],
    ["journeys","Hành trình","M4 4h16v16H4z M8 4v16m4-11h4m-4 4h3"],
    ["add"],
    ...(authUser?[["private","Kho riêng","M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"]]:[]),
    ["profile","Cá nhân","M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 0 1 16 0"]
  ].map(([id,label,path])=>id==="add"?
    <button key={id} className="nav-add" type="button" onClick={authUser?()=>setCompose(true):onOpenCamera} aria-label="Thêm khoảnh khắc">+</button>:
    <button key={id} className={"nav-item "+(mainTab===id?"active":"")} aria-current={mainTab===id?"page":undefined} type="button" onClick={()=>setMainTab(id)}>
      <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true"><path d={path}/></svg>
      <small>{label}</small>
    </button>)}
</nav>
    </main>
  );
}
