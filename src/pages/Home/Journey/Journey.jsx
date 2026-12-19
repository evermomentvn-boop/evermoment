import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { supabase } from "../../../supabase";
import "./Journey.css";

export default function Journey({
    selectedJourney,
    allFiles = [],
    journeyMoments = [],
    setJourneyMoments,
    onOpenFile,
    onBack,
    readOnly = false,
    momentsLoading = false,
    momentsError = "",
}) {
    const [showPicker, setShowPicker] = useState(false);
    const [selectedFiles, setSelectedFiles] = useState([]);
    const [showMomentMenu, setShowMomentMenu] = useState(false);
    useEffect(() => {
      if (!showMomentMenu) return;
      const outside = event => {
        if (!(event.target instanceof Element) || !event.target.closest(".journey-more-button, .journey-moment-menu")) {
          setShowMomentMenu(false);
        }
      };
      const escape = event => { if (event.key === "Escape") setShowMomentMenu(false); };
      document.addEventListener("pointerdown", outside, true);
      document.addEventListener("keydown", escape);
      return () => {
        document.removeEventListener("pointerdown", outside, true);
        document.removeEventListener("keydown", escape);
      };
    }, [showMomentMenu]);
    const [isSelectingMoments, setIsSelectingMoments] = useState(false);
const [selectedMomentFiles, setSelectedMomentFiles] = useState([]);
    const pickerRef = useRef(null);
    const addButtonRef = useRef(null);
    const savingPickerRef = useRef(false);
    const [savingPicker, setSavingPicker] = useState(false);
    const [pickerError, setPickerError] = useState("");

    useLayoutEffect(() => {
      if (!showPicker || readOnly) return;
      const dialog = pickerRef.current;
      if (!dialog) return;
      const previousBodyOverflow = document.body.style.overflow;
      const previousRootOverflow = document.documentElement.style.overflow;
      const scrollX = window.scrollX;
      const scrollY = window.scrollY;
      const trigger = addButtonRef.current;
      document.body.style.overflow = "hidden";
      document.documentElement.style.overflow = "hidden";
      if (!dialog.open) dialog.showModal();
      return () => {
        if (dialog.open) dialog.close();
        document.body.style.overflow = previousBodyOverflow;
        document.documentElement.style.overflow = previousRootOverflow;
        window.scrollTo(scrollX, scrollY);
        trigger?.focus({ preventScroll: true });
      };
    }, [showPicker, readOnly]);

    function openPicker() {
      setSelectedFiles([]);
      setPickerError("");
      setShowMomentMenu(false);
      setIsSelectingMoments(false);
      setSelectedMomentFiles([]);
      setShowPicker(true);
    }

    function closePicker() {
      if (savingPickerRef.current) return;
      setSelectedFiles([]);
      setPickerError("");
      setShowPicker(false);
    }

    async function savePicker() {
      if (savingPickerRef.current || !selectedFiles.length || readOnly) return;
      const customerId = localStorage.getItem("customerId");
      if (!customerId || !selectedJourney?.id) {
        setPickerError("Không xác định được hành trình hoặc kho đang đăng nhập.");
        return;
      }
      savingPickerRef.current = true;
      setSavingPicker(true);
      setPickerError("");
      const today = new Date();
      const newMoment = {
        id: Date.now(),
        date: {
          day: today.getDate(),
          month: `Tháng ${today.getMonth() + 1}, ${today.getFullYear()}`,
        },
        files: [...selectedFiles],
      };
      try {
        const { data, error } = await supabase.functions.invoke("save-journey-moment", {
          body: { customerId, journeyId: selectedJourney.id, momentData: newMoment },
        });
        if (error || data?.success === false) throw error || new Error(data?.error || "Không lưu được khoảnh khắc.");
        setJourneyMoments(current => {
          const sameDayIndex = current.findIndex(moment =>
            moment.date.day === newMoment.date.day && moment.date.month === newMoment.date.month);
          if (sameDayIndex === -1) return [newMoment, ...current];
          return current.map((moment, index) => {
            if (index !== sameDayIndex) return moment;
            const existingPaths = new Set(moment.files.map(file => file.path));
            return { ...moment, files: [...moment.files, ...newMoment.files.filter(file => !existingPaths.has(file.path))] };
          });
        });
        setSelectedFiles([]);
        setShowPicker(false);
      } catch (error) {
        console.error("Không lưu được khoảnh khắc:", error);
        setPickerError("Không lưu được khoảnh khắc. Vui lòng thử lại.");
      } finally {
        savingPickerRef.current = false;
        setSavingPicker(false);
      }
    }
    return (
        <main className="journey-page">
            <header className="journey-header">
                <button
                    type="button"
                    className="journey-back"
                    onClick={onBack}
                    aria-label="Trở về trang trước"
                >
                    ←
                </button>

                <div>
                    <h1>{selectedJourney?.title || "Con lớn lên – An"}</h1>
                    <p>{selectedJourney?.subtitle || "2 tuổi 4 tháng"}</p>
                </div>
            </header>

            <section className="journey-intro">
  <span>
  {selectedJourney?.image_url ? (
    <img
      src={selectedJourney.image_url}
      alt={selectedJourney?.title || "Ảnh hành trình"}
      className="journey-intro-image"
    />
  ) : (
    selectedJourney?.icon || "👶"
  )}
</span>

  <div>
    <strong>{selectedJourney?.title || "Con lớn lên – An"}</strong>
    <p>
      {selectedJourney?.description ||
        "Những khoảnh khắc trên hành trình con lớn lên."}
    </p>
  </div>
</section>

            <section className="journey-moments">
                <div className="journey-section-title">
    <h2>Khoảnh khắc</h2>

    {!readOnly && <div className="journey-section-actions">
        <button
            type="button"
            className="journey-add-moment"
            ref={addButtonRef}
            aria-haspopup="dialog"
            onClick={openPicker}
        >
            + Thêm khoảnh khắc
        </button>

        <button
            type="button"
            className="journey-more-button"
            onClick={() => setShowMomentMenu((current) => !current)}
            aria-label="Tùy chọn khoảnh khắc"
            aria-expanded={showMomentMenu}
        >
            •••
        </button>
    </div>}
</div>
{momentsLoading && <p>Đang tải khoảnh khắc...</p>}
{momentsError && <p role="alert">Không thể tải khoảnh khắc: {momentsError}</p>}
{!readOnly && isSelectingMoments && (
    <div className="journey-selection-bar">
        <button
            type="button"
            onClick={() => {
                setIsSelectingMoments(false);
                setSelectedMomentFiles([]);
            }}
        >
            Hủy
        </button>

        <span>Đã chọn {selectedMomentFiles.length}</span>

    <button
  type="button"
  className="journey-remove-selected"
  disabled={selectedMomentFiles.length === 0}
  onClick={async () => {
    const customerId = localStorage.getItem("customerId");

    if (!customerId) {
      alert("Không xác định được kho đang đăng nhập.");
      return;
    }

    const selectedPaths = new Set(
      selectedMomentFiles.map((file) => file.path)
    );

    const momentsToUpdate = journeyMoments
      .map((moment) => ({
        ...moment,
        files: moment.files.filter(
          (file) => !selectedPaths.has(file.path)
        ),
      }));

    for (const oldMoment of journeyMoments) {
      const updatedMoment = momentsToUpdate.find(
        (moment) => moment.id === oldMoment.id
      );

      if (!updatedMoment) continue;

      if (updatedMoment.files.length === 0) {
        const { error } = await supabase.functions.invoke(
          "delete-journey-moment",
          {
            body: {
              customerId,
              journeyId: selectedJourney.id,
              momentId: oldMoment.id,
            },
          }
        );

        if (error) {
          console.error("Không xóa được khoảnh khắc:", error);
          alert("Không xóa được khoảnh khắc. Vui lòng thử lại.");
          return;
        }
      }
    else {
  const { error } = await supabase.functions.invoke(
    "update-journey-moment",
    {
      body: {
        customerId,
        journeyId: selectedJourney.id,
        momentId: oldMoment.id,
        momentData: updatedMoment,
      },
    }
  );

  if (error) {
    console.error("Không cập nhật được khoảnh khắc:", error);
    alert("Không cập nhật được khoảnh khắc. Vui lòng thử lại.");
    return;
  }
}
 }   
    setJourneyMoments(
      momentsToUpdate.filter((moment) => moment.files.length > 0)
    );

    setSelectedMomentFiles([]);
    setIsSelectingMoments(false);
  }}
>
  Xóa khỏi hành trình
</button>
    </div>
)}
{!readOnly && showMomentMenu && (
    <div className="journey-moment-menu">
        <button
            type="button"
            onClick={() => {
                setIsSelectingMoments(true);
                setSelectedMomentFiles([]);
                setShowMomentMenu(false);
            }}
        >
            Chọn khoảnh khắc
        </button>
    </div>
)}
                {journeyMoments.map((moment) => (
                    <div className="journey-timeline-entry" key={moment.id}>
                        <div className="journey-timeline-date">
                            <span>{moment.date.day}</span>

                            <div>
                                <strong>{moment.date.month}</strong>
                                {selectedJourney?.id === "an" && (
                                <small>{selectedJourney.subtitle}</small>
                                )}
                            </div>
                        </div>

                        <div className="journey-moment-grid">
                            {moment.files.map((file, index) => (
                                <div
    className="journey-moment-item"
    key={file.path || index}
    onClick={() => {
    if (isSelectingMoments) {
        setSelectedMomentFiles((current) => {
            const exists = current.some(
                (item) => item.path === file.path
            );

            if (exists) {
                return current.filter(
                    (item) => item.path !== file.path
                );
            }

            return [...current, file];
        });

        return;
    }

    onOpenFile?.(file, moment.files);
}}
    role="button"
    tabIndex={0}
>
                                    {file.type?.startsWith("video") ? (
    <>
        <video
            src={file.url}
            poster={file.thumbnail || undefined}
            muted
            playsInline
            preload="metadata"
            onLoadedMetadata={(e) => {
                if (!file.thumbnail && e.currentTarget.duration > 0.2) {
                    e.currentTarget.currentTime = 0.2;
                }
            }}
        />

        <span className="journey-video-play">▶</span>
    </>
) : (
    
                                        <img
                                            src={file.thumbnail || file.url}
                                            alt=""
                                        />
                                    )}
                                    {isSelectingMoments &&
    selectedMomentFiles.some((item) => item.path === file.path) && (
        <span className="journey-selected-mark">✓</span>
    )}
                                </div>
                            ))}
                        </div>
                    </div>
                ))}
            </section>
            {!readOnly && showPicker && (
              <dialog ref={pickerRef} className="journey-picker-screen"
                aria-labelledby="journey-picker-title"
                onCancel={event => { event.preventDefault(); closePicker(); }}>
                <div className="journey-picker-screen-layout">
                  <header className="journey-picker-toolbar">
                    <button type="button" className="journey-picker-cancel" disabled={savingPicker} onClick={closePicker}>Hủy</button>
                    <h2 id="journey-picker-title">Chọn khoảnh khắc</h2>
                    <button type="button" className="journey-picker-confirm"
                      disabled={savingPicker || selectedFiles.length === 0} onClick={savePicker}>
                      {savingPicker ? "Đang lưu…" : `Xong (${selectedFiles.length})`}
                    </button>
                  </header>
                  {pickerError && <p role="alert" className="journey-picker-error">{pickerError}</p>}
                  <div className="journey-picker-scroll">
                    {!allFiles.length && <p className="journey-picker-empty">Thư viện chưa có ảnh hoặc video.</p>}
                    <div className="journey-picker-grid">
                      {allFiles.map((file, index) => {
                        const isSelected = selectedFiles.some(item => item.path === file.path);
                        const isVideo = file.type?.startsWith("video");
                        return (
                          <button type="button" key={file.path || index}
                            className={`journey-picker-item${isSelected ? " selected" : ""}`}
                            aria-pressed={isSelected} aria-label={`${isSelected ? "Bỏ chọn" : "Chọn"} ${file.name || (isVideo ? "video" : "ảnh")}`}
                            disabled={savingPicker}
                            onClick={() => setSelectedFiles(current => current.some(item => item.path === file.path)
                              ? current.filter(item => item.path !== file.path) : [...current, file])}>
                            {isVideo && !file.thumbnail ? (
                              <video src={file.url} muted playsInline preload="metadata"
                                onLoadedMetadata={event => {
                                  const video = event.currentTarget;
                                  if (video.duration > 0.2) video.currentTime = 0.1;
                                }} />
                            ) : (
                              <img src={file.thumbnail || file.url} alt="" loading="lazy" decoding="async" />
                            )}
                            {isVideo && <span className="journey-video-play" aria-hidden="true">▶</span>}
                            <span className={`journey-picker-check${isSelected ? " is-selected" : ""}`} aria-hidden="true">{isSelected ? "✓" : ""}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </dialog>
            )}
        </main>
    );
}