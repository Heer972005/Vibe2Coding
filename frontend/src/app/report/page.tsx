"use client";

import React, { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { useTranslation } from "@/context/LanguageContext";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { fetchWithAuth } from "@/lib/api";
import SaaSLayout from "@/components/SaaSLayout";
import dynamic from "next/dynamic";
import { motion, AnimatePresence } from "framer-motion";

const MapPicker = dynamic(() => import("@/components/MapPicker"), { ssr: false });

const CATEGORIES = [
  { value: "pothole", label: "Pothole" },
  { value: "garbage", label: "Garbage & Waste" },
  { value: "water_leakage", label: "Water Leakage" },
  { value: "streetlight_failure", label: "Streetlight Failure" },
  { value: "damaged_road", label: "Damaged Road" },
  { value: "fallen_tree", label: "Fallen Tree" },
  { value: "public_hazard", label: "Public Hazard" },
];

const SEVERITIES = [
  { value: "low", label: "Low", color: "border-[#6FCF97] text-emerald-600 bg-emerald-50/50 hover:bg-emerald-50" },
  { value: "medium", label: "Medium", color: "border-[#F2C94C] text-amber-600 bg-amber-50/50 hover:bg-amber-50" },
  { value: "high", label: "High", color: "border-orange-300 text-orange-600 bg-orange-50/50 hover:bg-orange-55" },
  { value: "critical", label: "Critical", color: "border-[#FF6B6B] text-rose-600 bg-rose-50/50 hover:bg-rose-50" },
];

const MOCK_CATEGORY_IMAGES: Record<string, string> = {
  pothole: "https://images.unsplash.com/photo-1515162305285-0293e4767cc2?w=800&auto=format&fit=crop&q=60",
  garbage: "https://images.unsplash.com/photo-1611284446314-60a58ac0deb9?w=800&auto=format&fit=crop&q=60",
  water_leakage: "https://images.unsplash.com/photo-1504328345606-18bbc8c9d7d1?w=800&auto=format&fit=crop&q=60",
  streetlight_failure: "https://images.unsplash.com/photo-1517059224940-d4af9eec41b7?w=800&auto=format&fit=crop&q=60",
  damaged_road: "https://images.unsplash.com/photo-1584467541268-b029fb3482a8?w=800&auto=format&fit=crop&q=60",
  fallen_tree: "https://images.unsplash.com/photo-1542273917363-3b1817f69a2d?w=800&auto=format&fit=crop&q=60",
  public_hazard: "https://images.unsplash.com/photo-1580618672591-eb180b1a973f?w=800&auto=format&fit=crop&q=60",
};

export default function ReportPage() {
  return (
    <ProtectedRoute>
      <SaaSLayout>
        <ReportContent />
      </SaaSLayout>
    </ProtectedRoute>
  );
}

function ReportContent() {
  const router = useRouter();
  const { t, language } = useTranslation();

  const [step, setStep] = useState(1);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("pothole");
  const [severity, setSeverity] = useState("low");
  const [address, setAddress] = useState("");
  const [lat, setLat] = useState<number | null>(null);
  const [lng, setLng] = useState<number | null>(null);

  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [aiConfidence, setAiConfidence] = useState<number | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Voice recording states
  const [isRecording, setIsRecording] = useState(false);
  const [speechSupported, setSpeechSupported] = useState(true);
  const [isVoiceAnalyzing, setIsVoiceAnalyzing] = useState(false);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setSpeechSupported(false);
    } else {
      const rec = new SpeechRecognition();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = language === "hi" ? "hi-IN" : language === "gu" ? "gu-IN" : "en-US";

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      rec.onresult = (event: any) => {
        let interimTranscript = "";
        let finalTranscript = "";
        for (let i = event.resultIndex; i < event.results.length; ++i) {
          if (event.results[i].isFinal) {
            finalTranscript += event.results[i][0].transcript;
          } else {
            interimTranscript += event.results[i][0].transcript;
          }
        }
        const fullTranscript = finalTranscript || interimTranscript;
        if (fullTranscript) {
          setDescription(fullTranscript);
        }
      };

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      rec.onerror = (e: any) => {
        console.error("Speech recognition error", e);
        setIsRecording(false);
      };

      rec.onend = () => {
        setIsRecording(false);
      };

      recognitionRef.current = rec;
    }
  }, [language]);

  const startRecording = () => {
    if (!speechSupported) return;
    setError(null);
    setIsRecording(true);
    try {
      recognitionRef.current?.start();
    } catch (err) {
      console.error(err);
      setError("Microphone access failed or already recording.");
      setIsRecording(false);
    }
  };

  const stopRecording = () => {
    setIsRecording(false);
    try {
      recognitionRef.current?.stop();
    } catch (err) {
      console.error(err);
    }
  };

  const handleVoiceAnalyze = async () => {
    if (!description.trim()) return;
    setIsVoiceAnalyzing(true);
    setError(null);
    try {
      const data = await fetchWithAuth("/api/ai/analyze-voice", {
        method: "POST",
        body: JSON.stringify({ transcript: description }),
      });
      if (data.title) setTitle(data.title);
      if (data.category) setCategory(data.category);
      if (data.severity) setSeverity(data.severity);
      if (data.description) setDescription(data.description);
    } catch (err: unknown) {
      console.error("Voice analysis error:", err);
      setError("AI voice analysis failed. Feel free to type details manually.");
    } finally {
      setIsVoiceAnalyzing(false);
    }
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      const previewUrl = URL.createObjectURL(file);
      setImagePreview(previewUrl);
      setAiConfidence(null);
    }
  };

  const removeImage = () => {
    setImagePreview(null);
    setSelectedFile(null);
    setAiConfidence(null);
  };

  const handleAnalyze = async () => {
    if (!selectedFile) return;
    setIsAnalyzing(true);
    setError(null);
    setAiConfidence(null);

    try {
      const formData = new FormData();
      formData.append("image", selectedFile);

      const data = await fetchWithAuth("/api/ai/analyze", {
        method: "POST",
        body: formData,
      });

      if (data.title) setTitle(data.title);
      if (data.description) setDescription(data.description);
      if (data.category) setCategory(data.category);
      if (data.severity) setSeverity(data.severity);
      if (data.confidence !== undefined) setAiConfidence(data.confidence);

    } catch (err: unknown) {
      console.error("AI analysis error:", err);
      const message = err instanceof Error ? err.message : "AI analysis failed.";
      setError(message);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleLocationChange = (newLat: number, newLng: number, newAddress: string) => {
    setLat(newLat);
    setLng(newLng);
    setAddress(newAddress);
  };

  const validateStep = (currentStep: number) => {
    setError(null);
    if (currentStep === 1) {
      if (!title.trim() || title.length < 3) {
        setError(t("report.validationTitle") || "Title must be at least 3 characters long.");
        return false;
      }
      if (!description.trim() || description.length < 10) {
        setError(t("report.validationDesc") || "Description must be at least 10 characters long.");
        return false;
      }
    } else if (currentStep === 2) {
      if (!address.trim() || address.length < 3) {
        setError(t("report.validationAddress") || "Please select a location on the map or type an address.");
        return false;
      }
    }
    return true;
  };

  const nextStep = () => {
    if (validateStep(step)) {
      setStep((prev) => prev + 1);
    }
  };

  const prevStep = () => {
    setError(null);
    setStep((prev) => prev - 1);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateStep(2)) return;

    setIsSubmitting(true);
    setError(null);
    try {
      const mediaUrls = [];
      if (imagePreview) {
        mediaUrls.push(imagePreview);
      }

      const categoryKey = category.trim();
      const presetUrl = MOCK_CATEGORY_IMAGES[categoryKey] || MOCK_CATEGORY_IMAGES.pothole;
      mediaUrls.push(presetUrl);

      const payload = {
        title,
        description,
        category: category.trim(),
        severity,
        location: {
          lat,
          lng,
          address: address.trim()
        },
        mediaUrls
      };

      await fetchWithAuth("/api/issues", {
        method: "POST",
        body: JSON.stringify(payload)
      });

      setStep(4);
      setTimeout(() => {
        router.push("/issues");
      }, 1500);
    } catch (err: unknown) {
      console.error("Create issue error:", err);
      const message = err instanceof Error ? err.message : "Failed to create issue report.";
      setError(message);
      setIsSubmitting(false);
    }
  };

  const steps = [
    t("report.stepDescribe") || "Describe",
    t("report.stepLocation") || "Location",
    t("report.stepReview") || "Review",
    t("report.stepSubmit") || "Submit"
  ];

  return (
    <div className="max-w-2xl mx-auto">
      {/* Visual Stepper */}
      <div className="glass-panel p-6 mb-6">
        <div className="flex items-center justify-between">
          {steps.map((label, idx) => {
            const sNum = idx + 1;
            const active = step === sNum;
            const completed = step > sNum;
            return (
              <div key={label} className="flex items-center gap-2">
                <div className={`h-8.5 w-8.5 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                  active 
                    ? "bg-[#5B8DEF] text-white shadow-md shadow-[#5B8DEF]/20" 
                    : completed 
                    ? "bg-emerald-500 text-white" 
                    : "bg-slate-100 text-[#64748B]"
                }`}>
                  {completed ? "✓" : sNum}
                </div>
                <span className={`text-xs font-bold hidden sm:inline ${
                  active ? "text-[#1E293B]" : "text-[#64748B]"
                }`}>
                  {label}
                </span>
                {idx < steps.length - 1 && (
                  <div className={`h-0.5 w-8 sm:w-16 ml-2 transition-all ${completed ? "bg-emerald-500" : "bg-slate-100"}`} />
                )}
              </div>
            );
          })}
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-50 border border-[#EB5757]/30 text-red-600 text-sm mb-6 flex items-start gap-3">
          <span>⚠️</span>
          <div>{error}</div>
        </div>
      )}

      {/* Stepper Card */}
      <div className="glass-panel p-6 md:p-8 min-h-[400px] flex flex-col justify-between">
        
        <AnimatePresence mode="wait">
          {step === 1 && (
            <motion.div
              key="step1"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.2 }}
              className="space-y-6"
            >
              <div>
                <h2 className="text-lg font-bold text-[#1E293B]">{t("report.step1Title") || "Step 1: Describe the Incident"}</h2>
                <p className="text-xs text-[#64748B] mt-1">{t("report.step1Subtitle") || "Provide images and descriptions to help Gemini classify safety urgency."}</p>
              </div>

              {/* Voice Complaint Section */}
              <div className="p-4 bg-slate-50 border border-[#DCE7F5] rounded-xl space-y-3">
                <span className="text-[10px] font-bold text-[#5B8DEF] uppercase tracking-wider block">{t("report.voiceIntake") || "🎤 Voice Intake (Optional)"}</span>
                <div className="flex flex-wrap items-center gap-3">
                  {!isRecording ? (
                    <button
                      type="button"
                      onClick={startRecording}
                      className="px-4 py-2 bg-[#5B8DEF]/10 hover:bg-[#5B8DEF]/20 text-[#5B8DEF] rounded-xl text-xs font-bold transition-all cursor-pointer"
                    >
                      {t("report.startRecord") || "Start Speaking"}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={stopRecording}
                      className="px-4 py-2 bg-red-500/10 hover:bg-red-500/20 text-red-500 rounded-xl text-xs font-bold transition-all animate-pulse cursor-pointer"
                    >
                      {t("report.stopRecord") || "Stop Recording"}
                    </button>
                  )}
                  {description.trim() && (
                    <button
                      type="button"
                      onClick={handleVoiceAnalyze}
                      disabled={isVoiceAnalyzing}
                      className="px-4 py-2 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-600 rounded-xl text-xs font-bold transition-all cursor-pointer"
                    >
                      {isVoiceAnalyzing ? (t("report.analyzing") || "Analyzing Voice...") : (t("report.aiAnalyzeVoice") || "🪄 AI Transcribe")}
                    </button>
                  )}
                </div>
              </div>

              {/* Image Upload Block */}
              <div>
                <label className="block text-[#1E293B] text-xs font-bold uppercase tracking-wider mb-2">{t("report.uploadImage") || "Upload Photo"}</label>
                {!imagePreview ? (
                  <div className="border-2 border-dashed border-[#DCE7F5] rounded-xl p-6 text-center cursor-pointer hover:border-[#5B8DEF] transition-colors relative bg-slate-50">
                    <span className="text-3xl block mb-2">📸</span>
                    <span className="text-xs font-bold text-[#5B8DEF] block">{t("report.clickUpload") || "Click to upload photo"}</span>
                    <span className="text-[10px] text-[#64748B] block mt-1">{t("report.uploadLimit") || "JPEG or PNG up to 5MB"}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageChange}
                      className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                    />
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="relative rounded-xl overflow-hidden max-h-48 border border-[#DCE7F5]">
                      <img src={imagePreview} alt="Intake Preview" className="w-full h-full object-cover max-h-48" />
                      <button onClick={removeImage} className="absolute top-2 right-2 p-1.5 bg-black/60 hover:bg-black text-white rounded-lg text-xs cursor-pointer">
                        ✕
                      </button>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={handleAnalyze}
                        disabled={isAnalyzing}
                        className="px-4 py-2 bg-gradient-to-r from-[#5B8DEF] to-[#7AA9FF] hover:opacity-95 text-white text-xs font-bold rounded-xl transition-all cursor-pointer"
                      >
                        {isAnalyzing ? (t("report.analyzing") || "AI Analyzing Image...") : (t("report.analyzeImage") || "🪄 Autofill details with AI")}
                      </button>
                      {aiConfidence !== null && (
                        <span className="text-xs text-emerald-600 bg-emerald-50 border border-[#6FCF97] px-3 py-1.5 rounded-xl font-bold">
                          {t("report.aiConfidence") || "AI Confidence:"} {(aiConfidence * 100).toFixed(0)}%
                        </span>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Input Fields */}
              <div className="space-y-4">
                <div>
                  <label className="block text-[#1F2937] text-xs font-bold uppercase tracking-wider mb-2">{t("report.issueTitle") || "Incident Title"}</label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder={t("report.titlePlaceholder") || "e.g. Broken water pipe leaking onto sidewalk"}
                    className="w-full glass-input rounded-xl px-4 py-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[#1F2937] text-xs font-bold uppercase tracking-wider mb-2">{t("report.descriptionLabel") || "Detailed Description"}</label>
                  <textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder={t("report.descPlaceholder") || "Provide full description of the severity and safety impacts..."}
                    rows={4}
                    className="w-full glass-input rounded-xl px-4 py-3 text-sm resize-none"
                  />
                </div>
              </div>
            </motion.div>
          )}

          {step === 2 && (
            <motion.div
              key="step2"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.2 }}
              className="space-y-6"
            >
              <div>
                <h2 className="text-lg font-bold text-[#1E293B]">{t("report.step2Title") || "Step 2: Geolocation"}</h2>
                <p className="text-xs text-[#64748B] mt-1">{t("report.step2Subtitle") || "Select the location of the issue on the map."}</p>
              </div>

              <div className="border border-[#DCE7F5] rounded-xl overflow-hidden">
                <MapPicker lat={lat} lng={lng} address={address} severity={severity} onChange={handleLocationChange} />
              </div>

              <div>
                <label className="block text-[#1E293B] text-xs font-bold uppercase tracking-wider mb-2">{t("report.address") || "Detected Address"}</label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder={t("report.addressPlaceholder") || "Address automatically geocoded or type manual fallback..."}
                  className="w-full glass-input rounded-xl px-4 py-3 text-sm"
                />
              </div>
            </motion.div>
          )}

          {step === 3 && (
            <motion.div
              key="step3"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.2 }}
              className="space-y-6"
            >
              <div>
                <h2 className="text-lg font-bold text-[#1E293B]">{t("report.step3Title") || "Step 3: Review & Submit"}</h2>
                <p className="text-xs text-[#64748B] mt-1">{t("report.step3Subtitle") || "Verify details, adjust category/severity, and submit to the city grid."}</p>
              </div>

              <div className="p-4 bg-slate-50 border border-[#DCE7F5] rounded-xl space-y-4 text-sm text-[#1E293B]">
                <div className="flex justify-between border-b border-slate-100 pb-2">
                  <span className="text-[#64748B] font-bold">{t("report.issueTitle") || "Title"}:</span>
                  <span className="font-semibold">{title}</span>
                </div>
                <div className="flex justify-between border-b border-slate-100 pb-2">
                  <span className="text-[#64748B] font-bold">{t("report.descriptionLabel") || "Description"}:</span>
                  <span className="font-semibold truncate max-w-[300px]" title={description}>{description}</span>
                </div>
                <div className="flex justify-between border-b border-slate-100 pb-2">
                  <span className="text-[#64748B] font-bold">{t("report.address") || "Address"}:</span>
                  <span className="font-semibold text-right max-w-[300px] break-all">{address}</span>
                </div>
              </div>

              {/* Adjust Category & Severity */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-[#1E293B] text-xs font-bold uppercase tracking-wider mb-2">{t("report.category") || "Category"}</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full glass-input rounded-xl px-4 py-3 text-sm"
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat.value} value={cat.value}>
                        {t("categories." + cat.value) || cat.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[#1E293B] text-xs font-bold uppercase tracking-wider mb-2">{t("report.severity") || "Severity"}</label>
                  <div className="grid grid-cols-4 gap-2 h-11">
                    {SEVERITIES.map((sev) => (
                      <button
                        key={sev.value}
                        type="button"
                        onClick={() => setSeverity(sev.value)}
                        className={`h-full rounded-xl text-[11px] font-bold border transition-all cursor-pointer ${
                          severity === sev.value
                            ? sev.color.split(" hover:")[0] + " border-2"
                            : "bg-slate-50 border-[#DCE7F5] text-slate-400"
                        }`}
                      >
                        {t("severities." + sev.value) || sev.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {step === 4 && (
            <motion.div
              key="step4"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="flex flex-col items-center justify-center text-center py-12"
            >
              <div className="h-16 w-16 bg-emerald-100 rounded-full flex items-center justify-center text-emerald-600 text-3xl mb-4 animate-bounce">
                ✓
              </div>
              <h2 className="text-xl font-bold text-[#1E293B]">{t("report.successTitle") || "Incident Successfully Filed!"}</h2>
              <p className="text-sm text-[#64748B] mt-1.5">{t("report.successSubtitle") || "Your ticket is now registered on the blockchain ledger and city map."}</p>
              <span className="text-xs text-[#5B8DEF] font-bold mt-4 block">{t("report.redirecting") || "Redirecting to issues feed..."}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Navigation Buttons */}
        {step < 4 && (
          <div className="flex justify-between items-center border-t border-[#DCE7F5] pt-6 mt-8">
            {step > 1 ? (
              <button
                type="button"
                onClick={prevStep}
                className="px-5 py-3 rounded-xl border border-[#DCE7F5] text-xs font-bold text-[#1E293B] hover:bg-[#F8FBFF] transition-colors cursor-pointer"
              >
                {t("report.backBtn") || "Back"}
              </button>
            ) : (
              <div />
            )}

            {step < 3 ? (
              <button
                type="button"
                onClick={nextStep}
                className="px-5 py-3 rounded-xl bg-gradient-to-r from-[#5B8DEF] to-[#7AA9FF] hover:opacity-95 text-white text-xs font-bold shadow-md shadow-[#5B8DEF]/10 transition-all cursor-pointer"
              >
                {t("report.continueBtn") || "Continue"}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSubmit}
                disabled={isSubmitting}
                className="px-6 py-3 rounded-xl bg-gradient-to-r from-[#5B8DEF] to-[#7AA9FF] hover:opacity-95 text-white text-xs font-bold shadow-md shadow-[#5B8DEF]/10 transition-all cursor-pointer"
              >
                {isSubmitting ? (t("report.submitting") || "Submitting...") : (t("report.submit") || "Submit Incident Report")}
              </button>
            )}
          </div>
        )}

      </div>
    </div>
  );
}
