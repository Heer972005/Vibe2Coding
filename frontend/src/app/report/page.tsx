"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { fetchWithAuth } from "@/lib/api";
import dynamic from "next/dynamic";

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
  { value: "low", label: "Low", color: "border-emerald-500 text-emerald-400 bg-emerald-500/5 hover:bg-emerald-500/10" },
  { value: "medium", label: "Medium", color: "border-amber-500 text-amber-400 bg-amber-500/5 hover:bg-amber-500/10" },
  { value: "high", label: "High", color: "border-orange-500 text-orange-400 bg-orange-500/5 hover:bg-orange-500/10" },
  { value: "critical", label: "Critical", color: "border-rose-500 text-rose-400 bg-rose-500/5 hover:bg-rose-500/10" },
];

// Preset realistic mock image URLs matching categories for beautiful presentation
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
      <ReportContent />
    </ProtectedRoute>
  );
}

function ReportContent() {
  const router = useRouter();
  const { user } = useAuth();
  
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
  const [isSos, setIsSos] = useState<boolean | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      // Local preview URL
      const previewUrl = URL.createObjectURL(file);
      setImagePreview(previewUrl);
      setAiConfidence(null);
      setIsSos(null);
    }
  };

  const removeImage = () => {
    setImagePreview(null);
    setSelectedFile(null);
    setAiConfidence(null);
    setIsSos(null);
  };

  const handleAnalyze = async () => {
    if (!selectedFile) return;
    setIsAnalyzing(true);
    setError(null);
    setAiConfidence(null);
    setIsSos(null);
    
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
      if (data.isSos !== undefined) setIsSos(data.isSos);
      
    } catch (err: unknown) {
      console.error("AI analysis error:", err);
      const msg = err instanceof Error ? err.message : "AI analysis failed.";
      setError(msg);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleLocationChange = (newLat: number, newLng: number, newAddress: string) => {
    setLat(newLat);
    setLng(newLng);
    setAddress(newAddress);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    // Frontend Validations
    if (!title.trim() || title.length < 3) {
      setError("Title must be at least 3 characters long.");
      return;
    }
    if (!description.trim() || description.length < 10) {
      setError("Description must be at least 10 characters long.");
      return;
    }
    if (!address.trim() || address.length < 3) {
      setError("Please select a location on the map or type an address.");
      return;
    }

    setIsSubmitting(true);
    try {
      // If user uploaded an image, we use the local preview URL,
      // and append a realistic mock image matching the category for database display.
      const mediaUrls = [];
      if (imagePreview) {
        mediaUrls.push(imagePreview);
      }
      
      // Fallback/additional placeholder based on category for server persistence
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

      router.push("/issues");
    } catch (err: unknown) {
      console.error("Create issue error:", err);
      const msg = err instanceof Error ? err.message : "Failed to create issue report.";
      setError(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 font-sans relative overflow-x-hidden pb-12">
      {/* Background Glows */}
      <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-indigo-500/5 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-violet-600/5 rounded-full blur-[120px] pointer-events-none" />

      {/* Navigation Header */}
      <header className="border-b border-zinc-900 bg-zinc-950/80 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-4xl mx-auto px-6 h-20 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button 
              onClick={() => router.push("/issues")} 
              className="p-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-400 hover:text-white transition-colors"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M15 19l-7-7 7-7"></path>
              </svg>
            </button>
            <span className="font-bold text-lg text-white">Report New Issue</span>
          </div>
          <span className="text-xs text-zinc-500 font-medium">Logged in as {user?.displayName}</span>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-2xl mx-auto px-6 mt-8 relative z-10">
        <div className="bg-zinc-900/40 border border-zinc-800/80 rounded-2xl p-8 backdrop-blur-sm">
          <div className="mb-6">
            <h1 className="text-xl font-bold text-white">Issue Details</h1>
            <p className="text-xs text-zinc-500 mt-1">Please provide accurate description and media previews for faster community verification.</p>
          </div>

          {error && (
            <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm mb-6 flex items-start gap-3">
              <svg className="w-5 h-5 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"></path>
              </svg>
              <div>{error}</div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Media Upload (Placed at top for better AI flow) */}
            <div>
              <label className="block text-zinc-400 text-xs font-semibold uppercase tracking-wider mb-2">Upload Image</label>
              
              {!imagePreview ? (
                <div className="mt-2 flex justify-center px-6 pt-5 pb-6 border-2 border-zinc-800 border-dashed rounded-xl hover:border-indigo-500/50 transition-colors cursor-pointer relative bg-zinc-950/20">
                  <div className="space-y-1 text-center">
                    <svg className="mx-auto h-12 w-12 text-zinc-600" stroke="currentColor" fill="none" viewBox="0 0 48 48" aria-hidden="true">
                      <path d="M28 8H12a4 4 0 00-4 4v20m32-12v8m0 0v8a4 4 0 01-4 4H12a4 4 0 01-4-4v-4m32-4l-3.172-3.172a4 4 0 00-5.656 0L28 28M8 32l9.172-9.172a4 4 0 015.656 0L28 28m0 0l4 4m4-24h8m-4-4v8m-12 4h.02" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    <div className="flex text-sm text-zinc-400">
                      <span className="relative rounded-md font-semibold text-indigo-400 hover:text-indigo-300">
                        Upload an image
                      </span>
                      <p className="pl-1">or drag and drop</p>
                    </div>
                    <p className="text-xs text-zinc-500">PNG, JPG, GIF up to 5MB</p>
                  </div>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageChange}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                    disabled={isSubmitting || isAnalyzing}
                  />
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="mt-2 relative rounded-xl overflow-hidden border border-zinc-800 max-h-56">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={imagePreview}
                      alt="Upload Preview"
                      className="w-full h-full object-cover max-h-56"
                    />
                    <button
                      type="button"
                      onClick={removeImage}
                      className="absolute top-2 right-2 p-1.5 rounded-lg bg-black/60 hover:bg-black/85 text-zinc-300 hover:text-white transition-colors"
                      disabled={isSubmitting || isAnalyzing}
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path>
                      </svg>
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 mt-3">
                    <button
                      type="button"
                      onClick={handleAnalyze}
                      disabled={isSubmitting || isAnalyzing}
                      className="px-4 py-2.5 rounded-xl bg-indigo-650 hover:bg-indigo-750 disabled:bg-zinc-800 disabled:text-zinc-500 text-white text-xs font-bold transition-all active:scale-[0.98] flex items-center gap-2"
                    >
                      {isAnalyzing ? (
                        <>
                          <svg className="animate-spin h-3.5 w-3.5 text-white" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                          </svg>
                          Analyzing...
                        </>
                      ) : (
                        <>
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M13 10V3L4 14h7v7l9-11h-7z"></path>
                          </svg>
                          Analyze with AI
                        </>
                      )}
                    </button>

                    {aiConfidence !== null && (
                      <div className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-xs font-semibold">
                        <span className="text-zinc-500">AI Confidence:</span>
                        <span className="text-indigo-400 font-mono font-bold">{(aiConfidence * 100).toFixed(0)}%</span>
                      </div>
                    )}

                    {isSos && (
                      <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-500/10 border border-rose-500/20 text-[10px] text-rose-400 font-bold uppercase tracking-wider animate-pulse">
                        <span className="h-1.5 w-1.5 rounded-full bg-rose-500"></span>
                        Critical Emergency (SOS)
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Title */}
            <div>
              <label className="block text-zinc-400 text-xs font-semibold uppercase tracking-wider mb-2">Issue Title</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Deep pothole causing vehicles to swerve"
                className="w-full bg-zinc-950/80 border border-zinc-800 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-indigo-500 transition-colors"
                disabled={isSubmitting || isAnalyzing}
              />
            </div>

            {/* Description */}
            <div>
              <label className="block text-zinc-400 text-xs font-semibold uppercase tracking-wider mb-2">Detailed Description</label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe the issue, its size, exact details, and any safety hazards it poses..."
                rows={4}
                className="w-full bg-zinc-950/80 border border-zinc-800 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-indigo-500 transition-colors resize-none"
                disabled={isSubmitting || isAnalyzing}
              />
            </div>

            {/* Grid for Category & Severity */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-zinc-400 text-xs font-semibold uppercase tracking-wider mb-2">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full bg-zinc-950/80 border border-zinc-800 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-indigo-500 transition-colors text-zinc-300"
                  disabled={isSubmitting || isAnalyzing}
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat.value} value={cat.value} className="bg-zinc-955">
                      {cat.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-zinc-400 text-xs font-semibold uppercase tracking-wider mb-2">Severity Level</label>
                <div className="grid grid-cols-4 gap-2 h-11">
                  {SEVERITIES.map((sev) => (
                    <button
                      key={sev.value}
                      type="button"
                      onClick={() => setSeverity(sev.value)}
                      className={`h-full rounded-xl text-[11px] font-bold border transition-all ${
                        severity === sev.value
                          ? sev.color.split(" hover:")[0] + " border-2"
                          : "bg-zinc-950/60 border-zinc-800 text-zinc-500 hover:text-zinc-350"
                      }`}
                      disabled={isSubmitting || isAnalyzing}
                    >
                      {sev.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Interactive Map Picker */}
            <div>
              <label className="block text-zinc-400 text-xs font-semibold uppercase tracking-wider mb-2">Select Issue Location</label>
              <MapPicker
                lat={lat}
                lng={lng}
                address={address}
                severity={severity}
                onChange={handleLocationChange}
              />
            </div>

            {/* Manual Address Fallback */}
            <div>
              <label className="block text-zinc-400 text-xs font-semibold uppercase tracking-wider mb-2">Address (Manual Fallback / Edit)</label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="e.g. 5th Main St, Sector 4, opposite City Park"
                className="w-full bg-zinc-950/80 border border-zinc-800 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-indigo-500 transition-colors"
                disabled={isSubmitting || isAnalyzing}
              />
            </div>

            {/* Actions */}
            <div className="flex justify-end gap-4 pt-4 border-t border-zinc-800/80">
              <button
                type="button"
                onClick={() => router.push("/issues")}
                className="px-5 py-3 rounded-xl bg-zinc-900 border border-zinc-850 hover:bg-zinc-800 text-sm font-semibold transition-all"
                disabled={isSubmitting || isAnalyzing}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-6 py-3 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-600 hover:from-indigo-600 hover:to-violet-750 text-white font-semibold text-sm shadow-lg shadow-indigo-500/20 active:scale-[0.98] transition-all flex items-center gap-2"
                disabled={isSubmitting || isAnalyzing}
              >
                {isSubmitting ? (
                  <>
                    <svg className="animate-spin h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Submitting...
                  </>
                ) : (
                  "Submit Report"
                )}
              </button>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}

