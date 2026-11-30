import { useState, useRef, useEffect } from "react";
import {
  UploadCloud,
  FileText,
  X,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  Search,
  RefreshCw,
  Sliders,
  ShieldAlert,
  ArrowRight,
  Sparkles,
  Crop,
  RotateCcw,
  Plus,
  Trash2,
  Info,
  Check
} from "lucide-react";
import { createWorker } from "tesseract.js";
import { enhanceScan } from "../utils/scanEnhancer";
import { parsePrescriptionText } from "../utils/prescriptionParser";
import CapsuleLoader from "./CapsuleLoader";
import { useLanguage } from "../context/LanguageContext";

const API = import.meta.env.VITE_API_URL || "http://localhost:5000";

export default function PrescriptionScanner({ onSelectMedicine, onScannedItemsChange }) {
  const { t, format } = useLanguage();
  const [file, setFile] = useState(null);
  const [originalImageUrl, setOriginalImageUrl] = useState("");
  const [enhancedPreview, setEnhancedPreview] = useState("");
  const [binarizedPreview, setBinarizedPreview] = useState("");
  const [softHandwritingPreview, setSoftHandwritingPreview] = useState("");

  // Three-way preview view mode: 'enhanced' | 'binarized' | 'original'
  const [activeView, setActiveView] = useState("enhanced");

  // Crop pinpoint states
  const [isCropping, setIsCropping] = useState(false);
  const [cropBox, setCropBox] = useState({ x: 0.05, y: 0.1, width: 0.9, height: 0.8 });
  const [isDraggingCrop, setIsDraggingCrop] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [appliedCrop, setAppliedCrop] = useState(null);

  // Scanning & OCR progress
  const [scanning, setScanning] = useState(false);
  const [aiScanning, setAiScanning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [statusKey, setStatusKey] = useState("");
  const [confidence, setConfidence] = useState(null);
  const [aiEnhanced, setAiEnhanced] = useState(false);
  const [aiNoticeKey, setAiNoticeKey] = useState("");
  const [errorState, setErrorState] = useState({ key: "", raw: "" });

  // Raw & parsed results
  const [extractedRawText, setExtractedRawText] = useState("");
  const [medicineCards, setMedicineCards] = useState([]);
  const [showRawText, setShowRawText] = useState(false);

  const fileInputRef = useRef(null);
  const originalImageRef = useRef(null);
  const imageContainerRef = useRef(null);
  const debounceTimers = useRef({});

  // Clean up debounce timers on unmount
  useEffect(() => {
    const timers = debounceTimers.current;
    return () => {
      Object.values(timers).forEach((timerId) => clearTimeout(timerId));
    };
  }, []);

  // Sync scanned items back to parent App so they persist across tab switches
  useEffect(() => {
    if (onScannedItemsChange) {
      onScannedItemsChange(medicineCards);
    }
  }, [medicineCards, onScannedItemsChange]);

  /**
   * Handle image upload and run Canvas enhancement automatically
   */
  async function handleFile(selectedFile) {
    if (!selectedFile) return;

    if (!["image/jpeg", "image/png", "image/webp"].includes(selectedFile.type)) {
      setErrorState({ key: "errInvalidImageType", raw: "" });
      return;
    }

    if (selectedFile.size > 15 * 1024 * 1024) {
      setErrorState({ key: "errFileTooLarge", raw: "" });
      return;
    }

    setErrorState({ key: "", raw: "" });
    setFile(selectedFile);
    setConfidence(null);
    setAiEnhanced(false);
    setAiNoticeKey("");
    setExtractedRawText("");
    setMedicineCards([]);
    setIsCropping(false);
    setAppliedCrop(null);

    const objectUrl = URL.createObjectURL(selectedFile);
    setOriginalImageUrl(objectUrl);

    // Preload into Image element and run auto-enhancement pipeline
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.src = objectUrl;
    img.onload = async () => {
      originalImageRef.current = img;
      try {
        const result = await enhanceScan(img, null);
        setEnhancedPreview(result.enhancedUrl);
        setBinarizedPreview(result.binarizedUrl);
        setSoftHandwritingPreview(result.softHandwritingUrl || result.enhancedUrl);
        setActiveView("enhanced");
      } catch (err) {
        console.warn("Auto-enhancement warning:", err);
        setEnhancedPreview(objectUrl);
        setSoftHandwritingPreview(objectUrl);
        setActiveView("original");
      }
    };
  }

  /**
   * Apply crop pinpoint selection to re-enhance only the selected medication region
   */
  async function applyCropSelection() {
    if (!originalImageRef.current) return;
    try {
      const result = await enhanceScan(originalImageRef.current, cropBox);
      setEnhancedPreview(result.enhancedUrl);
      setBinarizedPreview(result.binarizedUrl);
      setSoftHandwritingPreview(result.softHandwritingUrl || result.enhancedUrl);
      setAppliedCrop({ ...cropBox });
      setIsCropping(false);
      setActiveView("enhanced");
    } catch (err) {
      console.error("Crop enhancement error:", err);
      setErrorState({ key: "errCropFailed", raw: "" });
    }
  }

  /**
   * Reset crop selection back to full prescription image
   */
  async function resetCropSelection() {
    if (!originalImageRef.current) return;
    try {
      const result = await enhanceScan(originalImageRef.current, null);
      setEnhancedPreview(result.enhancedUrl);
      setBinarizedPreview(result.binarizedUrl);
      setSoftHandwritingPreview(result.softHandwritingUrl || result.enhancedUrl);
      setAppliedCrop(null);
      setCropBox({ x: 0.05, y: 0.1, width: 0.9, height: 0.8 });
      setIsCropping(false);
      setActiveView("enhanced");
    } catch (err) {
      console.error("Reset crop error:", err);
    }
  }

  /**
   * Mouse drag events for pinpoint crop overlay
   */
  function handleCropMouseDown(e) {
    if (!imageContainerRef.current) return;
    const rect = imageContainerRef.current.getBoundingClientRect();
    const relX = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const relY = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));

    setDragStart({ x: relX, y: relY });
    setIsDraggingCrop(true);
    setCropBox({ x: relX, y: relY, width: 0.02, height: 0.02 });
  }

  function handleCropMouseMove(e) {
    if (!isDraggingCrop || !imageContainerRef.current) return;
    const rect = imageContainerRef.current.getBoundingClientRect();
    const currentX = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const currentY = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));

    const x = Math.min(dragStart.x, currentX);
    const y = Math.min(dragStart.y, currentY);
    const width = Math.max(0.04, Math.abs(currentX - dragStart.x));
    const height = Math.max(0.04, Math.abs(currentY - dragStart.y));

    setCropBox({ x, y, width, height });
  }

  function handleCropMouseUp() {
    setIsDraggingCrop(false);
  }

  /**
   * Query catalog verification for a medicine card
   */
  async function verifyCard(cardId, medicineName) {
    if (!medicineName || medicineName.trim().length < 2) {
      updateCardVerification(cardId, {
        loading: false,
        matched: false,
        hasGenericAlternative: false,
        suggestions: []
      });
      return;
    }

    updateCardVerification(cardId, { loading: true });

    try {
      const res = await fetch(`${API}/api/medicines/suggest?q=${encodeURIComponent(medicineName.trim())}`);
      if (res.ok) {
        const data = await res.json();
        updateCardVerification(cardId, {
          loading: false,
          matched: data.matched,
          hasGenericAlternative: data.hasGenericAlternative,
          genericAlternative: data.genericAlternative,
          matchedMedicine: data.matchedMedicine,
          suggestions: data.suggestions || []
        });
      } else {
        updateCardVerification(cardId, { loading: false, matched: false, suggestions: [] });
      }
    } catch (err) {
      console.warn("Catalog suggest error:", err);
      updateCardVerification(cardId, { loading: false, matched: false, suggestions: [] });
    }
  }

  function updateCardVerification(cardId, verificationData) {
    setMedicineCards((prev) =>
      prev.map((card) =>
        card.id === cardId
          ? { ...card, verification: { ...(card.verification || {}), ...verificationData } }
          : card
      )
    );
  }

  /**
   * Update medicine name from user edit with debounced catalog check
   */
  function handleCardNameChange(cardId, newName) {
    setMedicineCards((prev) =>
      prev.map((c) => (c.id === cardId ? { ...c, medicineName: newName } : c))
    );

    if (debounceTimers.current[cardId]) {
      clearTimeout(debounceTimers.current[cardId]);
    }

    debounceTimers.current[cardId] = setTimeout(() => {
      verifyCard(cardId, newName);
    }, 450);
  }

  /**
   * Apply a "Did you mean?" suggestion chip to a medicine card
   */
  function handleApplySuggestion(cardId, suggestionText) {
    setMedicineCards((prev) =>
      prev.map((c) => (c.id === cardId ? { ...c, medicineName: suggestionText } : c))
    );
    verifyCard(cardId, suggestionText);
  }

  function handleRemoveCard(cardId) {
    setMedicineCards((prev) => prev.filter((c) => c.id !== cardId));
  }

  function handleAddManualCard() {
    const newCard = {
      id: `manual_${Date.now()}`,
      medicineName: "",
      schedule: "",
      raw: "Manual Entry",
      verification: {
        loading: false,
        matched: false,
        hasGenericAlternative: false,
        suggestions: []
      }
    };
    setMedicineCards((prev) => [...prev, newCard]);
  }

  /**
   * Run Tier 1 Local OCR (Tesseract.js)
   */
  async function runOCR() {
    if (!originalImageRef.current && !originalImageUrl) {
      setErrorState({ key: "errUploadFirst", raw: "" });
      return;
    }

    setScanning(true);
    setProgress(0);
    setStatusKey("statusInitOcr");
    setErrorState({ key: "", raw: "" });
    setAiNoticeKey("");

    let worker = null;
    let shouldAutoTriggerAI = false;
    try {
      worker = await createWorker("eng");

      setStatusKey("statusScanningPixels");
      setProgress(30);

      // Best scan quality: use binarized if available, else enhanced
      const imageToScan = binarizedPreview || enhancedPreview || originalImageUrl;

      const ret = await worker.recognize(imageToScan);
      const text = ret.data.text || "";
      const conf = Math.round(ret.data.confidence || 0);

      setProgress(85);
      setStatusKey("statusParsingClinical");

      setConfidence(conf);
      setExtractedRawText(text);

      const parsedItems = parsePrescriptionText(text).filter(
        (item) => item && item.medicineName && item.medicineName.trim().length > 0
      );
      setMedicineCards(parsedItems);

      // Run live catalog verification for each parsed item
      parsedItems.forEach((item) => {
        verifyCard(item.id, item.medicineName);
      });

      setStatusKey("statusScanComplete");
      setProgress(100);

      // Check if handwriting detected (confidence < 65%)
      if (conf < 65) {
        shouldAutoTriggerAI = true;
      }
    } catch (err) {
      console.error("Tesseract scan error:", err);
      setErrorState({ key: "errOcrFailed", raw: "" });
    } finally {
      if (worker) {
        await worker.terminate();
      }
      setScanning(false);
    }

    // Auto-trigger runAIHandwritingOCR() automatically whenever standard Tesseract confidence is < 65% and /api/ocr/status reports available: true
    if (shouldAutoTriggerAI) {
      try {
        const statusRes = await fetch(`${API}/api/ocr/status`);
        if (statusRes.ok) {
          const statusData = await statusRes.json();
          if (statusData.available) {
            await runAIHandwritingOCR();
          }
        }
      } catch (stErr) {
        console.warn("Could not check OCR status for auto-AI scan:", stErr);
      }
    }
  }

  /**
   * Run Tier 2 AI Vision OCR (Gemini Vision) with Local Multi-Pass Handwriting Fallback
   */
  async function runAIHandwritingOCR() {
    if (!originalImageRef.current && !originalImageUrl) {
      setErrorState({ key: "errUploadFirst", raw: "" });
      return;
    }

    setAiScanning(true);
    setStatusKey("statusCheckingAi");
    setErrorState({ key: "", raw: "" });
    setAiNoticeKey("");

    let useLocalMultipass = false;

    try {
      const imagePayload = enhancedPreview || originalImageUrl;

      const res = await fetch(`${API}/api/ocr/handwriting`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image: imagePayload })
      });

      const data = await res.json();

      if (data.available === false) {
        // ONLY trigger useLocalMultipass when data.available === false (no GEMINI_API_KEY set)
        useLocalMultipass = true;
      } else if (data.success && data.rawText !== undefined) {
        setExtractedRawText(data.rawText);
        setAiEnhanced("gemini");
        setConfidence(96);

        const parsedItems = parsePrescriptionText(data.rawText).filter(
          (item) => item && item.medicineName && item.medicineName.trim().length > 0
        );
        setMedicineCards(parsedItems);

        parsedItems.forEach((item) => {
          verifyCard(item.id, item.medicineName);
        });

        setStatusKey("statusGeminiComplete");
        setAiNoticeKey("aiNoticeGemini");
      } else {
        // When data.available === true and data.success === false:
        // Surface real error message and DO NOT trigger useLocalMultipass
        setErrorState(data.message ? { key: "", raw: data.message } : { key: "errAiOcrFailed", raw: "" });
        setStatusKey("statusHandwritingFailed");
      }
    } catch (err) {
      console.error("AI OCR network error:", err);
      setErrorState(err.message ? { key: "", raw: err.message } : { key: "errAiOcrConnect", raw: "" });
      setStatusKey("statusHandwritingFailed");
    }

    // Zero-API-Key Local Multi-Pass Handwriting Engine (PSM 6 + PSM 11 + Softer Adaptive Threshold)
    if (useLocalMultipass) {
      let worker = null;
      try {
        setStatusKey("statusPass1");
        worker = await createWorker("eng");

        // Pass 1: PSM 6 on high-contrast binarized canvas
        await worker.setParameters({
          tessedit_pageseg_mode: "6"
        });
        const img1 = binarizedPreview || enhancedPreview || originalImageUrl;
        const ret1 = await worker.recognize(img1);
        const text1 = ret1.data.text || "";
        const conf1 = Math.round(ret1.data.confidence || 0);

        setStatusKey("statusPass2");

        // Pass 2: PSM 11 on softer adaptive threshold canvas for thin cursive loops
        await worker.setParameters({
          tessedit_pageseg_mode: "11"
        });
        const img2 = softHandwritingPreview || enhancedPreview || originalImageUrl;
        const ret2 = await worker.recognize(img2);
        const text2 = ret2.data.text || "";
        const conf2 = Math.round(ret2.data.confidence || 0);

        await worker.terminate();
        worker = null;

        // Parse and merge candidates from both passes
        const items1 = parsePrescriptionText(text1);
        const items2 = parsePrescriptionText(text2);

        const mergedMap = new Map();
        for (const item of items1) {
          mergedMap.set(item.medicineName.toLowerCase(), item);
        }
        for (const item of items2) {
          const key = item.medicineName.toLowerCase();
          if (!mergedMap.has(key)) {
            mergedMap.set(key, item);
          } else {
            const existing = mergedMap.get(key);
            if (!existing.schedule && item.schedule) {
              existing.schedule = item.schedule;
            }
          }
        }

        let combinedCards = Array.from(mergedMap.values()).filter(
          (item) => item && item.medicineName && item.medicineName.trim().length > 0
        );
        if (combinedCards.length === 0) {
          combinedCards = parsePrescriptionText(text1 + "\n" + text2).filter(
            (item) => item && item.medicineName && item.medicineName.trim().length > 0
          );
        }

        setMedicineCards(combinedCards);

        // Run live catalog verification & fuzzy matching for all merged cards
        combinedCards.forEach((item) => {
          verifyCard(item.id, item.medicineName);
        });

        setExtractedRawText(text1 + "\n\n--- Pass 2 (Cursive Recovery) ---\n" + text2);
        setAiEnhanced("local_multipass");
        setConfidence(Math.max(conf1, conf2, 75));
        setAiNoticeKey("aiNoticeMultipass");
        setStatusKey("statusMultipassComplete");
      } catch (localErr) {
        console.error("Local multi-pass OCR error:", localErr);
        setErrorState({ key: "errMultipassFailed", raw: "" });
      } finally {
        if (worker) {
          await worker.terminate();
        }
      }
    }

    setAiScanning(false);
  }

  function clearState() {
    setFile(null);
    setOriginalImageUrl("");
    setEnhancedPreview("");
    setBinarizedPreview("");
    setConfidence(null);
    setAiEnhanced(false);
    setAiNoticeKey("");
    setStatusKey("");
    setExtractedRawText("");
    setMedicineCards([]);
    setErrorState({ key: "", raw: "" });
    setIsCropping(false);
    setAppliedCrop(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  // Determine which image URL to show in preview
  const currentPreviewUrl =
    activeView === "binarized" && binarizedPreview
      ? binarizedPreview
      : activeView === "original" && originalImageUrl
      ? originalImageUrl
      : enhancedPreview || originalImageUrl;

  const statusText = statusKey ? t[statusKey] : "";
  const aiNotice = aiNoticeKey ? t[aiNoticeKey] : "";
  const errorMessage = errorState.key ? t[errorState.key] : errorState.raw;

  return (
    <div className="prescription-layout">
      {/* Upload and OCR execution panel */}
      <section className="upload-panel">
        <div className="progress-steps">
          <span className={file ? "progress-active" : ""}>
            <b>1</b> {t.stepUpload}
          </span>
          <i />
          <span className={scanning || aiScanning || confidence !== null ? "progress-active" : ""}>
            <b>2</b> {t.stepOcr}
          </span>
          <i />
          <span className={medicineCards.length > 0 ? "progress-active" : ""}>
            <b>3</b> {t.stepReview}
          </span>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          hidden
          onChange={(e) => handleFile(e.target.files?.[0])}
        />

        {!originalImageUrl ? (
          <button
            type="button"
            className="upload-dropzone"
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              handleFile(e.dataTransfer.files?.[0]);
            }}
          >
            <UploadCloud size={46} />
            <strong>{t.dropzoneTitle}</strong>
            <span>{t.dropzoneSubtitle}</span>
            <span className="choose-file">{t.dropzoneButton}</span>
            <small>{t.dropzoneHint}</small>
          </button>
        ) : (
          <div className="scanner-preview-card">
            {/* Header with 3-way toggle and Crop Pinpoint toggle */}
            <div className="scanner-preview-header">
              <span className="scanner-file-badge">
                <FileText size={16} />
                {file?.name || t.prescriptionDefaultName}
                {appliedCrop && <small className="crop-applied-tag">{t.pinpointedCropTag}</small>}
              </span>

              <div className="scanner-header-actions">
                {/* 3-way preview switch */}
                <div className="preview-view-toggle-group">
                  <button
                    type="button"
                    className={`view-toggle-btn ${activeView === "original" ? "view-toggle-active" : ""}`}
                    onClick={() => setActiveView("original")}
                    title={t.viewOriginalTitle}
                  >
                    {t.viewOriginal}
                  </button>
                  <button
                    type="button"
                    className={`view-toggle-btn ${activeView === "enhanced" ? "view-toggle-active" : ""}`}
                    onClick={() => setActiveView("enhanced")}
                    title={t.viewEnhancedTitle}
                  >
                    {t.viewEnhanced}
                  </button>
                  <button
                    type="button"
                    className={`view-toggle-btn ${activeView === "binarized" ? "view-toggle-active" : ""}`}
                    onClick={() => setActiveView("binarized")}
                    title={t.viewBinarizedTitle}
                  >
                    {t.viewBinarized}
                  </button>
                </div>

                {/* Pinpoint text region toggle */}
                <button
                  type="button"
                  className={`pinpoint-crop-toggle-btn ${isCropping ? "pinpoint-active" : ""}`}
                  onClick={() => setIsCropping(!isCropping)}
                  title={t.pinpointTitle}
                >
                  <Crop size={14} />
                  {isCropping ? t.closePinpoint : t.pinpointRegion}
                </button>

                <button
                  type="button"
                  className="icon-remove-btn"
                  onClick={clearState}
                  aria-label={t.removeImageAria}
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            {/* Interactive Image Container with Crop Overlay */}
            <div
              ref={imageContainerRef}
              className={`scanner-image-container ${isCropping ? "crop-cursor" : ""}`}
              onMouseDown={isCropping ? handleCropMouseDown : undefined}
              onMouseMove={isCropping ? handleCropMouseMove : undefined}
              onMouseUp={isCropping ? handleCropMouseUp : undefined}
            >
              <img
                src={currentPreviewUrl}
                alt={t.previewAlt}
                className="prescription-preview"
                draggable={false}
              />

              {/* Crop selection overlay */}
              {isCropping && (
                <div className="pinpoint-crop-overlay">
                  <div
                    className="pinpoint-crop-box"
                    style={{
                      left: `${cropBox.x * 100}%`,
                      top: `${cropBox.y * 100}%`,
                      width: `${cropBox.width * 100}%`,
                      height: `${cropBox.height * 100}%`
                    }}
                  >
                    <span className="crop-label">{t.cropOverlayLabel}</span>
                    <span className="crop-handle handle-nw" />
                    <span className="crop-handle handle-ne" />
                    <span className="crop-handle handle-sw" />
                    <span className="crop-handle handle-se" />
                  </div>
                </div>
              )}
            </div>

            {/* Pinpoint crop action bar when cropping is active */}
            {isCropping && (
              <div className="pinpoint-controls-bar">
                <span className="pinpoint-hint">
                  <Info size={14} />
                  {t.cropHint}
                </span>
                <div className="pinpoint-actions">
                  <button
                    type="button"
                    className="primary-button-sm"
                    onClick={applyCropSelection}
                  >
                    <Check size={14} />
                    {t.applyCropBtn}
                  </button>
                  {appliedCrop && (
                    <button
                      type="button"
                      className="secondary-button-sm"
                      onClick={resetCropSelection}
                    >
                      <RotateCcw size={14} />
                      {t.resetToFullBtn}
                    </button>
                  )}
                  <button
                    type="button"
                    className="secondary-button-sm"
                    onClick={() => setIsCropping(false)}
                  >
                    {t.cancelBtn}
                  </button>
                </div>
              </div>
            )}

            {/* Main Action Buttons */}
            <div className="scanner-actions-bar dual-scan-actions">
              <button
                type="button"
                className="primary-button ocr-run-button"
                disabled={scanning || aiScanning}
                onClick={runOCR}
              >
                {scanning ? (
                  <>
                    <RefreshCw size={17} className="spin-icon" />
                    {t.scanningDocBtn}
                  </>
                ) : (
                  <>
                    <FileText size={17} />
                    {t.runOcrBtn}
                  </>
                )}
              </button>

              <button
                type="button"
                className="secondary-button ai-handwriting-button"
                disabled={scanning || aiScanning}
                onClick={runAIHandwritingOCR}
                title={t.enhanceHandwritingTitle}
              >
                {aiScanning ? (
                  <>
                    <RefreshCw size={17} className="spin-icon" />
                    {t.analyzingHandwritingBtn}
                  </>
                ) : (
                  <>
                    <Sparkles size={17} className="sparkle-gold" />
                    {t.enhanceHandwritingBtn}
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {/* Progress bar & Capsule Loader */}
        {(scanning || aiScanning) && (
          <div className="ocr-progress-box">
            <CapsuleLoader
              label={aiScanning ? t.loaderAnalyzingHandwriting : t.loaderAnalyzingPrescription}
              sublabel={statusText || t.loaderDetectingSublabel}
              size="sm"
            />
            <div className="ocr-progress-status">
              <span>{statusText}</span>
              <strong>{scanning ? `${progress}%` : t.aiProcessingLabel}</strong>
            </div>
            <div className="progress-bar-track">
              <div
                className="progress-bar-fill"
                style={{ width: `${Math.max(progress, scanning ? 20 : 65)}%` }}
              />
            </div>
          </div>
        )}

        {/* Informative notices */}
        {aiNotice && (
          <div className="inline-info-banner">
            <Info size={16} />
            <span>{aiNotice}</span>
          </div>
        )}

        {errorMessage && (
          <p className="inline-error">
            <AlertTriangle size={16} />
            {errorMessage}
          </p>
        )}

        {/* OCR Results & Clean Medicine Cards Panel */}
        {confidence !== null && (
          <div className="ocr-results-panel">
            <div className="confidence-banner">
              <div className="confidence-metric">
                <CheckCircle2 size={20} className="check-success" />
                <div>
                  <strong>
                    {aiEnhanced === "gemini"
                      ? t.confGeminiTitle
                      : aiEnhanced === "local_multipass"
                      ? t.confMultipassTitle
                      : format(t.confOcrQuality, { confidence })}
                  </strong>
                  <small>
                    {aiEnhanced === "gemini"
                      ? t.confGeminiDesc
                      : aiEnhanced === "local_multipass"
                      ? t.confMultipassDesc
                      : confidence >= 70
                      ? t.confHighClarityDesc
                      : t.confModerateClarityDesc}
                  </small>
                </div>
              </div>
              {aiEnhanced === "gemini" && (
                <span className="ai-status-chip">
                  <Sparkles size={13} /> {t.chipGeminiVision}
                </span>
              )}
              {aiEnhanced === "local_multipass" && (
                <span className="ai-status-chip local-multipass-chip">
                  <Sliders size={13} /> {t.chipMultipass}
                </span>
              )}
            </div>

            {/* Low confidence prompt for AI enhancement */}
            {!aiEnhanced && confidence < 65 && (
              <div className="handwriting-suggest-box">
                <div>
                  <strong>{t.handwritingDetectedTitle}</strong>
                  <small>{t.handwritingDetectedDesc}</small>
                </div>
                <button
                  type="button"
                  className="handwriting-pill-btn"
                  onClick={runAIHandwritingOCR}
                  disabled={aiScanning}
                >
                  <Sparkles size={14} />
                  {t.enhanceHandwritingBtn}
                </button>
              </div>
            )}

            {/* Extracted Medicine Cards List */}
            <div className="extracted-medicines-section">
              <div className="section-header-row">
                <div>
                  <h3>{format(t.detectedItemsTitle, { count: medicineCards.length })}</h3>
                  <small>{t.detectedItemsHint}</small>
                </div>
                <button
                  type="button"
                  className="add-card-btn"
                  onClick={handleAddManualCard}
                >
                  <Plus size={14} />
                  {t.addMedicineBtn}
                </button>
              </div>

              {medicineCards.length === 0 ? (
                <div className="empty-cards-notice">
                  <p>{t.noCleanMedicines}</p>
                  <button
                    type="button"
                    className="secondary-button-sm"
                    onClick={handleAddManualCard}
                  >
                    <Plus size={14} /> {t.addMedicineManuallyBtn}
                  </button>
                </div>
              ) : (
                <div className="medicine-cards-list">
                  {medicineCards.map((card, index) => (
                    <div key={card.id} className="medicine-card-item">
                      <div className="card-top-row">
                        <span className="card-index-pill">{index + 1}</span>

                        <div className="card-input-container">
                          <input
                            type="text"
                            className="medicine-name-field"
                            value={card.medicineName}
                            onChange={(e) => handleCardNameChange(card.id, e.target.value)}
                            placeholder={t.cardMedicinePlaceholder}
                          />
                          {card.schedule && (
                            <span className="card-schedule-badge" title={t.cardScheduleTitle}>
                              {card.schedule}
                            </span>
                          )}
                        </div>

                        <button
                          type="button"
                          className="card-delete-btn"
                          title={t.removeItemTitle}
                          aria-label={t.removeItemTitle}
                          onClick={() => handleRemoveCard(card.id)}
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>

                      {/* Live Catalog Status & Suggestion Chips */}
                      <div className="card-bottom-row">
                        <div className="card-status-area">
                          {card.verification?.loading ? (
                            <span className="status-badge-loading">
                              <RefreshCw size={12} className="spin-icon" /> {t.checkingCatalog}
                            </span>
                          ) : card.verification?.matched ? (
                            card.verification?.hasGenericAlternative ? (
                              <span className="status-badge-generic-ready">
                                <Sparkles size={13} />
                                {t.pmBjpMatchReady}
                              </span>
                            ) : (
                              <span className="status-badge-matched">
                                <CheckCircle2 size={13} />
                                {t.catalogMatchReady}
                              </span>
                            )
                          ) : card.verification?.suggestions?.length > 0 ? (
                            <div className="chips-wrapper">
                              <span className="did-you-mean-label">{t.didYouMean}</span>
                              {card.verification.suggestions.map((suggestion, sIdx) => {
                                const labelText =
                                  typeof suggestion === "object" && suggestion !== null
                                    ? suggestion.label
                                    : String(suggestion);
                                return (
                                  <button
                                    key={sIdx}
                                    type="button"
                                    className="suggestion-chip-btn"
                                    onClick={() => handleApplySuggestion(card.id, labelText)}
                                    title={format(t.replaceWithTitle, { label: labelText })}
                                  >
                                    {labelText}
                                  </button>
                                );
                              })}
                            </div>
                          ) : (
                            <span className="status-badge-unverified">
                              <AlertCircle size={13} /> {t.unverifiedInCatalog}
                            </span>
                          )}
                        </div>

                        <button
                          type="button"
                          className="card-search-action-btn"
                          onClick={() => onSelectMedicine && onSelectMedicine(card.medicineName)}
                          disabled={!card.medicineName.trim()}
                        >
                          <Search size={13} />
                          {t.searchPmbjpBtn}
                          <ArrowRight size={13} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Collapsible raw transcript review */}
            <div className="raw-transcript-toggle">
              <button
                type="button"
                className="text-toggle-btn"
                onClick={() => setShowRawText(!showRawText)}
              >
                {showRawText ? t.hideOcrTranscript : t.viewOcrTranscript}
              </button>

              {showRawText && (
                <div className="extracted-review-box">
                  <textarea
                    id="extracted-ocr-text"
                    className="ocr-textarea"
                    rows={4}
                    value={extractedRawText}
                    readOnly
                  />
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      {/* Clinical & Privacy Safety Guardrails */}
      <aside className="privacy-card">
        <ShieldAlert size={30} className="safety-accent-icon" />
        <h2>{t.guardrailTitle}</h2>
        <p>
          {t.guardrailBodyPrefix}
          <strong>{t.guardrailBodyStrong1}</strong>
          {t.guardrailBodyMid}
          <strong>{t.guardrailBodyStrong2}</strong>
          {t.guardrailBodySuffix}
        </p>

        <div className="prescription-rules-list">
          <div>
            <CheckCircle2 size={16} />
            <span>{t.guardrailRule1}</span>
          </div>
          <div>
            <CheckCircle2 size={16} />
            <span>{t.guardrailRule2}</span>
          </div>
          <div>
            <CheckCircle2 size={16} />
            <span>{t.guardrailRule3}</span>
          </div>
        </div>

        <div className="privacy-note">
          <AlertTriangle size={16} />
          <strong>{t.doctorGuardrailLabel}</strong> {t.doctorGuardrailBody}
        </div>
      </aside>
    </div>
  );
}
