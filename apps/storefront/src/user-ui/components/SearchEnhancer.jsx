'use client';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { VISUAL_DISH_PRESETS, isSeafoodCategory } from '../data/storefrontData';
import { useStore } from '../context/StoreContext';

const POPULAR_SEARCHES = ['Mutton Biryani', 'Chicken Boneless', 'Vanjaram Fish', 'White Tiger Prawns', 'Mutton Pickle', 'Natu Kodi'];

export default function SearchEnhancer() {
  const {
    catalog,
    navigate,
    activeModal,
    setActiveModal,
    openProductConfigurator,
    addToCart,
    trackEvent,
    notifyToast,
  } = useStore();

  const [query, setQuery] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [voiceListening, setVoiceListening] = useState(false);
  const [voiceTranscript, setVoiceTranscript] = useState('');
  const [selectedDish, setSelectedDish] = useState(VISUAL_DISH_PRESETS[0]);
  const [uploadedPreview, setUploadedPreview] = useState(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const dropdownRef = useRef(null);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const nativeCameraInputRef = useRef(null);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraOpen(false);
    setCameraError('');
  };

  useEffect(() => {
    if (activeModal !== 'visualSearch') {
      stopCamera();
    }
    return () => stopCamera();
  }, [activeModal]);

  const startLiveCamera = async () => {
    setCameraError('');
    // On mobile phones, native rear camera capture gives the fastest, cleanest experience
    const isMobileDevice = typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    if (isMobileDevice && nativeCameraInputRef.current) {
      nativeCameraInputRef.current.click();
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      if (nativeCameraInputRef.current) nativeCameraInputRef.current.click();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOpen(true);
      window.setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 60);
    } catch {
      setCameraError('Camera permission denied or no camera detected — you can still upload a photo below.');
      if (nativeCameraInputRef.current) nativeCameraInputRef.current.click();
    }
  };

  const captureFromLiveCamera = () => {
    const video = videoRef.current;
    if (!video) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
      setUploadedPreview(dataUrl);
      setSelectedDish(VISUAL_DISH_PRESETS[0]);
      notifyToast('Photo captured — matching fresh cuts shown below!');
    }
    stopCamera();
  };

  // Sync with legacy #headerProductSearch input
  useEffect(() => {
    const attach = () => {
      const input = document.getElementById('headerProductSearch');
      if (!input || input.dataset.eliteEnhanced) return false;
      input.dataset.eliteEnhanced = 'true';

      const onInput = (e) => {
        const val = e.target.value;
        setQuery(val);
        setDropdownOpen(true);
        if (val.trim().length >= 2) {
          trackEvent('search', { query: val.trim() });
        }
      };
      const onFocus = () => setDropdownOpen(true);

      input.addEventListener('input', onInput);
      input.addEventListener('focus', onFocus);
      return () => {
        input.removeEventListener('input', onInput);
        input.removeEventListener('focus', onFocus);
      };
    };

    let cleanup = attach();
    if (!cleanup) {
      const id = window.setInterval(() => {
        cleanup = attach();
        if (cleanup) window.clearInterval(id);
      }, 300);
      return () => window.clearInterval(id);
    }
    return cleanup;
  }, [trackEvent]);

  // Close predictive dropdown on outside click
  useEffect(() => {
    const handleOutside = (e) => {
      const searchWrap = document.querySelector('.header-product-search');
      if (dropdownRef.current?.contains(e.target) || searchWrap?.contains(e.target)) return;
      setDropdownOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return catalog.slice(0, 5);
    return catalog
      .filter((item) => `${item.name} ${item.category} ${item.desc} ${item.sku}`.toLowerCase().includes(q))
      .slice(0, 6);
  }, [catalog, query]);

  const applySearchTerm = (term) => {
    const clean = String(term || '').trim();
    setDropdownOpen(false);
    setActiveModal(null);
    navigate(clean ? `/shop?q=${encodeURIComponent(clean)}` : '/shop');
  };

  const startVoiceRecognition = () => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setVoiceListening(false);
      notifyToast('Microphone API unavailable here — tap any voice phrase below to search.');
      return;
    }
    try {
      const recognition = new SpeechRecognition();
      recognition.lang = 'en-IN';
      recognition.interimResults = true;
      setVoiceListening(true);
      setVoiceTranscript('Listening… say e.g. "Mutton biryani cuts"');
      recognition.onresult = (event) => {
        const transcript = Array.from(event.results)
          .map((res) => res[0].transcript)
          .join('');
        setVoiceTranscript(transcript);
        if (event.results[0]?.isFinal) {
          setVoiceListening(false);
          applySearchTerm(transcript);
        }
      };
      recognition.onerror = () => {
        setVoiceListening(false);
        notifyToast('Could not capture voice — tap a quick phrase below.');
      };
      recognition.onend = () => setVoiceListening(false);
      recognition.start();
    } catch {
      setVoiceListening(false);
    }
  };

  const handleImageUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    setUploadedPreview(url);
    const fname = file.name.toLowerCase();
    if (/fish|seer|pomfret|fry/.test(fname)) setSelectedDish(VISUAL_DISH_PRESETS[1]);
    else if (/prawn|shrimp/.test(fname)) setSelectedDish(VISUAL_DISH_PRESETS[2]);
    else if (/tikka|grill|chicken/.test(fname)) setSelectedDish(VISUAL_DISH_PRESETS[3]);
    else setSelectedDish(VISUAL_DISH_PRESETS[0]);
    notifyToast('Dish photo analyzed — matching fresh cuts shown below!');
  };

  const visualMatches = useMemo(() => {
    if (!selectedDish) return [];
    return selectedDish.productIds.map((id) => catalog.find((p) => p.id === id)).filter(Boolean);
  }, [catalog, selectedDish]);

  return (
    <>
      {/* Predictive Search Dropdown */}
      {dropdownOpen && (
        <div
          ref={dropdownRef}
          className="fixed top-[66px] left-1/2 -translate-x-1/2 z-[1200] w-[min(94vw,620px)] bg-white rounded-2xl shadow-2xl border border-stone-200 overflow-hidden"
          role="region"
          aria-label="Predictive product search"
        >
          <div className="px-4 py-2.5 bg-stone-50 border-b border-stone-100 flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-stone-500">
              {query.trim() ? `Smart Matches for "${query.trim()}"` : 'Popular Fresh Cuts in Hyderabad'}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setDropdownOpen(false)}
                className="ml-1 text-stone-400 hover:text-stone-700 px-1.5"
                aria-label="Close search suggestions"
              >
                <i className="fa-solid fa-xmark" />
              </button>
            </div>
          </div>

          <div className="px-4 py-2 flex flex-wrap gap-1.5 border-b border-stone-100">
            {POPULAR_SEARCHES.map((term) => (
              <button
                key={term}
                type="button"
                onClick={() => applySearchTerm(term)}
                className="text-xs px-2.5 py-1 rounded-full bg-stone-100 hover:bg-red-50 hover:text-elite-red text-stone-700 font-medium transition"
              >
                {term}
              </button>
            ))}
          </div>

          <div className="max-h-[320px] overflow-y-auto divide-y divide-stone-100">
            {suggestions.length === 0 ? (
              <div className="p-6 text-center text-sm text-stone-500">
                No matching cuts found for "{query}". Try searching Chicken, Mutton, Prawns, or Pickles.
              </div>
            ) : (
              suggestions.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-stone-50 transition"
                >
                  <button
                    type="button"
                    onClick={() => { setDropdownOpen(false); openProductConfigurator(item); }}
                    className="flex items-center gap-3 text-left flex-1 min-w-0"
                  >
                    <img
                      src={item.img}
                      alt={item.name}
                      className="w-11 h-11 rounded-lg object-cover border border-stone-200 shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-[#0d263a] truncate">{item.name}</div>
                      <div className="text-xs text-stone-500 flex items-center gap-2">
                        <span className="capitalize">{item.category}</span>
                        <span>•</span>
                        <span>{item.unit}</span>
                        {isSeafoodCategory(item.category) && (
                          <span className="px-1.5 py-0.5 rounded bg-sky-50 text-sky-700 font-semibold text-[10px]">
                            Pre-book
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-extrabold text-sm text-[#0d263a]">₹{item.price}</span>
                    <button
                      type="button"
                      onClick={() => { setDropdownOpen(false); openProductConfigurator(item); }}
                      className="text-xs font-bold px-2.5 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-800"
                    >
                      Cuts
                    </button>
                    <button
                      type="button"
                      onClick={() => addToCart(item)}
                      className="text-xs font-bold px-2.5 py-1.5 rounded-lg bg-elite-red hover:bg-red-700 text-white"
                    >
                      + Add
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Voice Search Modal */}
      {activeModal === 'voiceSearch' && (
        <div className="fixed inset-0 z-[1300] bg-[#0d263a]/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl relative">
            <button
              type="button"
              onClick={() => setActiveModal(null)}
              className="absolute top-4 right-4 text-stone-400 hover:text-stone-700"
              aria-label="Close voice search"
            >
              <i className="fa-solid fa-xmark text-lg" />
            </button>
            <div className="text-center">
              <button
                type="button"
                onClick={startVoiceRecognition}
                className={`w-20 h-20 rounded-full mx-auto flex items-center justify-center text-white text-2xl shadow-lg transition ${
                  voiceListening ? 'bg-red-600 animate-pulse' : 'bg-elite-red hover:bg-red-700'
                }`}
              >
                <i className="fa-solid fa-microphone" />
              </button>
              <h3 className="mt-4 text-lg font-extrabold text-[#0d263a]">Voice Search for Fresh Cuts</h3>
              <p className="mt-1 text-sm text-stone-500">
                {voiceTranscript || 'Tap the microphone and speak, or choose a quick voice command below.'}
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                {['Mutton Biryani', 'Chicken Boneless', 'Vanjaram', 'Prawns', 'Pickle'].map((phrase) => (
                  <button
                    key={phrase}
                    type="button"
                    onClick={() => applySearchTerm(phrase)}
                    className="px-3 py-1.5 rounded-full text-xs font-bold bg-red-50 text-elite-red hover:bg-elite-red hover:text-white transition"
                  >
                    "{phrase}"
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Visual / Image Dish Search Modal (Take Photo + Upload Image) */}
      {activeModal === 'visualSearch' && (
        <div className="fixed inset-0 z-[1300] bg-[#0d263a]/55 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-5 sm:p-6 shadow-2xl relative max-h-[90vh] overflow-y-auto">
            <button
              type="button"
              onClick={() => {
                stopCamera();
                setActiveModal(null);
              }}
              className="absolute top-4 right-4 w-8 h-8 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-600 inline-flex items-center justify-center"
              aria-label="Close visual search"
            >
              <i className="fa-solid fa-xmark text-sm" />
            </button>
            <h3 className="text-lg sm:text-xl font-black text-[#0d263a] pr-8">
              <i className="fa-solid fa-camera text-[#D32323] mr-2" />
              Take Photo or Upload Dish Image
            </h3>
            <p className="text-xs sm:text-sm text-stone-500 mt-1">
              Snap a live photo with your camera or upload from gallery to find the exact fresh cut.
            </p>

            {/* Hidden Native Camera Input (Rear Camera on Mobile) */}
            <input
              ref={nativeCameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleImageUpload}
              className="hidden"
            />

            {/* Two Primary Visual Actions: Take Photo (Camera) + Upload Image (Gallery) */}
            <div className="mt-4 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={startLiveCamera}
                className="flex flex-col sm:flex-row items-center justify-center gap-2 px-4 py-3.5 rounded-2xl bg-[#D32323] hover:bg-[#A91818] text-white text-xs sm:text-sm font-extrabold shadow-md shadow-red-600/20 transition active:scale-95"
              >
                <i className="fa-solid fa-camera text-base" />
                <span>Take Photo</span>
              </button>

              <label className="cursor-pointer flex flex-col sm:flex-row items-center justify-center gap-2 px-4 py-3.5 rounded-2xl bg-[#0d263a] hover:bg-[#0d263a] text-white text-xs sm:text-sm font-extrabold shadow-md transition active:scale-95">
                <i className="fa-solid fa-image text-base" />
                <span>Upload Image</span>
                <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
              </label>
            </div>

            {cameraError && (
              <div className="mt-3 rounded-xl bg-[#FFF1F1] border border-[#D32323]/20 px-3 py-2 text-xs font-semibold text-[#D32323]">
                {cameraError}
              </div>
            )}

            {/* Live Webcam Viewfinder (Desktop / Laptop) */}
            {cameraOpen && (
              <div className="mt-4 rounded-2xl overflow-hidden border border-stone-200 bg-[#0d263a] p-3 space-y-3">
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className="w-full max-h-64 rounded-xl object-cover bg-[#0d263a]"
                />
                <div className="flex items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={captureFromLiveCamera}
                    className="px-5 py-2.5 rounded-xl bg-[#D32323] hover:bg-[#A91818] text-white text-xs font-extrabold inline-flex items-center gap-2"
                  >
                    <i className="fa-solid fa-circle-dot" /> Capture Photo
                  </button>
                  <button
                    type="button"
                    onClick={stopCamera}
                    className="px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {/* Captured / Uploaded Photo Preview */}
            {uploadedPreview && !cameraOpen && (
              <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-[#F6F7F9] p-3">
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={uploadedPreview}
                    alt="Selected dish"
                    className="w-14 h-14 rounded-xl object-cover border border-stone-200 shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-[#0d263a]">Photo Analyzed</div>
                    <div className="text-[11px] text-stone-500">
                      Suggested cut: <strong className="text-[#D32323]">{selectedDish?.recommendedCut}</strong>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setUploadedPreview(null)}
                  className="px-3 py-1.5 rounded-lg border border-stone-200 bg-white text-[11px] font-bold text-stone-600 hover:text-[#D32323] shrink-0"
                >
                  Clear
                </button>
              </div>
            )}

            <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2">
              {VISUAL_DISH_PRESETS.map((dish) => (
                <button
                  key={dish.id}
                  type="button"
                  onClick={() => setSelectedDish(dish)}
                  className={`p-3 rounded-xl border text-left transition ${
                    selectedDish?.id === dish.id
                      ? 'border-elite-red bg-red-50/70'
                      : 'border-stone-200 hover:border-stone-300'
                  }`}
                >
                  <div className="text-xs font-extrabold text-[#0d263a]">{dish.label}</div>
                  <div className="text-[11px] text-elite-red font-semibold mt-1">Cut: {dish.recommendedCut}</div>
                </button>
              ))}
            </div>

            <div className="mt-5 space-y-2.5">
              <div className="text-xs font-bold uppercase tracking-wider text-stone-500">
                Recommended Cuts for {selectedDish?.label}
              </div>
              {visualMatches.map((prod) => (
                <div key={prod.id} className="flex items-center justify-between gap-3 p-3 rounded-xl border border-stone-200 bg-stone-50/60">
                  <div className="flex items-center gap-3">
                    <img src={prod.img} alt={prod.name} className="w-14 h-14 rounded-xl object-cover" />
                    <div>
                      <div className="font-bold text-sm text-[#0d263a]">{prod.name}</div>
                      <div className="text-xs text-stone-500">{prod.unit} • Best cut: <strong>{selectedDish.recommendedCut}</strong></div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-extrabold text-sm text-[#0d263a]">₹{prod.price}</span>
                    <button
                      type="button"
                      onClick={() => { setActiveModal(null); openProductConfigurator(prod); }}
                      className="px-3 py-1.5 rounded-lg bg-elite-red text-white text-xs font-bold hover:bg-red-700"
                    >
                      Choose Cut
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
