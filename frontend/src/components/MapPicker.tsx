"use client";

import React, { useEffect, useRef, useState } from "react";
import "leaflet/dist/leaflet.css";

declare global {
  interface Window {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    google?: any;
  }
}

// Default coordinates for Ahmedabad, Gujarat, India
const DEFAULT_LAT = 23.0225;
const DEFAULT_LNG = 72.5714;
const DEFAULT_ADDRESS = "Ahmedabad, Gujarat, India";

interface MapPickerProps {
  lat: number | null;
  lng: number | null;
  address: string;
  severity?: string;
  onChange: (lat: number, lng: number, address: string) => void;
}

const getSeverityColor = (severity?: string) => {
  switch (severity) {
    case "critical":
      return "#f43f5e"; // rose-500
    case "high":
      return "#f97316"; // orange-500
    case "medium":
      return "#f59e0b"; // amber-500
    default:
      return "#10b981"; // emerald-500
  }
};

export default function MapPicker({ lat, lng, address, severity, onChange }: MapPickerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [mapEngine, setMapEngine] = useState<"google" | "leaflet" | "loading">("loading");
  const [isLocating, setIsLocating] = useState(false);
  const [localAddress, setLocalAddress] = useState(address || DEFAULT_ADDRESS);

  // Instantiated map instances for clean cleanup
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const mapInstanceRef = useRef<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const markerInstanceRef = useRef<any>(null);

  const googleApiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;

  // Nominatim Reverse Geocoding for Leaflet
  const reverseGeocodeLeaflet = async (latitude: number, longitude: number): Promise<string> => {
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}`,
        {
          headers: {
            "Accept-Language": "en",
          },
        }
      );
      if (!res.ok) throw new Error("Reverse geocoding failed");
      const data = await res.json();
      return data.display_name || `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;
    } catch (err) {
      console.error("Leaflet reverse geocoding error:", err);
      return `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;
    }
  };

  // Google Reverse Geocoding
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const reverseGeocodeGoogle = async (latitude: number, longitude: number, geocoder: any): Promise<string> => {
    return new Promise((resolve) => {
      geocoder.geocode(
        { location: { lat: latitude, lng: longitude } },
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (results: any[], status: string) => {
          if (status === "OK" && results[0]) {
            resolve(results[0].formatted_address);
          } else {
            resolve(`${latitude.toFixed(5)}, ${longitude.toFixed(5)}`);
          }
        }
      );
    });
  };

  // Detect and apply browser location
  const handleLocateMe = () => {
    if (!navigator.geolocation) {
      alert("Geolocation is not supported by your browser.");
      return;
    }

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const currentLat = position.coords.latitude;
        const currentLng = position.coords.longitude;
        
        let currentAddress = "";
        if (mapEngine === "google" && window.google) {
          const geocoder = new window.google.maps.Geocoder();
          currentAddress = await reverseGeocodeGoogle(currentLat, currentLng, geocoder);
        } else {
          currentAddress = await reverseGeocodeLeaflet(currentLat, currentLng);
        }

        setLocalAddress(currentAddress);
        onChange(currentLat, currentLng, currentAddress);
        setIsLocating(false);
      },
      async (error) => {
        console.warn("Geolocation access denied or failed:", error.message);
        // Default Fallback
        const fallbackLat = DEFAULT_LAT;
        const fallbackLng = DEFAULT_LNG;
        const fallbackAddress = DEFAULT_ADDRESS;
        
        setLocalAddress(fallbackAddress);
        onChange(fallbackLat, fallbackLng, fallbackAddress);
        setIsLocating(false);
        alert("Location access denied or failed. Defaulting to Ahmedabad, Gujarat, India.");
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  useEffect(() => {
    if (address) {
      setLocalAddress(address);
    }
  }, [address]);

  useEffect(() => {
    if (!containerRef.current) return;

    const initialLat = lat || DEFAULT_LAT;
    const initialLng = lng || DEFAULT_LNG;
    const markerColor = getSeverityColor(severity);

    let isGoogleLoaded = false;
    if (googleApiKey && googleApiKey !== "your_google_maps_api_key_here") {
      isGoogleLoaded = true;
    }

    if (isGoogleLoaded) {
      // Initialize Google Maps
      setMapEngine("google");

      const loadGoogleMap = () => {
        if (!containerRef.current || !window.google) return;

        const mapOptions = {
          center: { lat: initialLat, lng: initialLng },
          zoom: 15,
          mapId: "DEMO_MAP_ID", // standard map ID for advanced markers if needed
          styles: [
            { elementType: "geometry", stylers: [{ color: "#212121" }] },
            { elementType: "labels.icon", stylers: [{ visibility: "off" }] },
            { elementType: "labels.text.fill", stylers: [{ color: "#757575" }] },
            { elementType: "labels.text.stroke", stylers: [{ color: "#212121" }] },
            { featureType: "administrative", elementType: "geometry", stylers: [{ color: "#757575" }] },
            { featureType: "road", elementType: "geometry.fill", stylers: [{ color: "#2c2c2c" }] },
            { featureType: "road", elementType: "geometry.stroke", stylers: [{ color: "#212121" }] },
            { featureType: "water", elementType: "geometry", stylers: [{ color: "#18181c" }] },
          ],
        };

        const map = new window.google.maps.Map(containerRef.current, mapOptions);
        mapInstanceRef.current = map;

        const geocoder = new window.google.maps.Geocoder();

        // Create Google Marker
        const marker = new window.google.maps.Marker({
          position: { lat: initialLat, lng: initialLng },
          map: map,
          draggable: true,
          title: "Drag to select location",
        });
        markerInstanceRef.current = marker;

        // Click on map to place/move marker
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        map.addListener("click", async (e: any) => {
          if (!e.latLng) return;
          const clickedLat = e.latLng.lat();
          const clickedLng = e.latLng.lng();
          marker.setPosition(e.latLng);
          
          const newAddress = await reverseGeocodeGoogle(clickedLat, clickedLng, geocoder);
          setLocalAddress(newAddress);
          onChange(clickedLat, clickedLng, newAddress);
        });

        // Drag marker to select location
        marker.addListener("dragend", async () => {
          const position = marker.getPosition();
          if (!position) return;
          const draggedLat = position.lat();
          const draggedLng = position.lng();
          
          const newAddress = await reverseGeocodeGoogle(draggedLat, draggedLng, geocoder);
          setLocalAddress(newAddress);
          onChange(draggedLat, draggedLng, newAddress);
        });
      };

      if (window.google && window.google.maps) {
        loadGoogleMap();
      } else {
        const scriptId = "google-maps-script";
        let script = document.getElementById(scriptId) as HTMLScriptElement;
        if (!script) {
          script = document.createElement("script");
          script.id = scriptId;
          script.src = `https://maps.googleapis.com/maps/api/js?key=${googleApiKey}&libraries=places`;
          script.async = true;
          script.defer = true;
          script.onload = loadGoogleMap;
          document.head.appendChild(script);
        } else {
          script.addEventListener("load", loadGoogleMap);
        }
      }
    } else {
      // Fallback to Leaflet + OpenStreetMap
      setMapEngine("leaflet");

      // Dynamic import leaflet to run client-side only
      import("leaflet").then((L) => {
        if (!containerRef.current) return;

        // Clean up previous Leaflet map if it exists
        if (mapInstanceRef.current) {
          mapInstanceRef.current.remove();
          mapInstanceRef.current = null;
        }

        const map = L.map(containerRef.current, {
          center: [initialLat, initialLng],
          zoom: 15,
          zoomControl: false,
        });
        mapInstanceRef.current = map;

        // Custom Leaflet Zoom control
        L.control.zoom({ position: "bottomright" }).addTo(map);

        // Dark theme OpenStreetMap tiles (CartoDB Dark Matter)
        L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png", {
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
          subdomains: "abcd",
          maxZoom: 20,
        }).addTo(map);

        // Custom Glowing Icon
        const getCustomIcon = (color: string) => {
          return L.divIcon({
            html: `
              <div style="position: relative; display: flex; align-items: center; justify-content: center; width: 32px; height: 32px;">
                <span style="position: absolute; display: inline-flex; height: 32px; width: 32px; border-radius: 50%; background-color: ${color}; opacity: 0.2; transform: scale(1); animation: leaflet-ping 1.5s infinite;"></span>
                <div style="position: relative; height: 14px; width: 14px; border-radius: 50%; border: 2px solid #ffffff; background-color: ${color}; box-shadow: 0 2px 4px rgba(0,0,0,0.5);"></div>
              </div>
              <style>
                @keyframes leaflet-ping {
                  0% { transform: scale(0.5); opacity: 0.8; }
                  100% { transform: scale(1.8); opacity: 0; }
                }
              </style>
            `,
            className: "custom-leaflet-marker",
            iconSize: [32, 32],
            iconAnchor: [16, 16],
          });
        };

        // Create Leaflet Marker
        const marker = L.marker([initialLat, initialLng], {
          icon: getCustomIcon(markerColor),
          draggable: true,
        }).addTo(map);
        markerInstanceRef.current = marker;

        // Click map to select location
        map.on("click", async (e: L.LeafletMouseEvent) => {
          const clickedLat = e.latlng.lat;
          const clickedLng = e.latlng.lng;
          marker.setLatLng(e.latlng);
          map.panTo(e.latlng);
          
          const newAddress = await reverseGeocodeLeaflet(clickedLat, clickedLng);
          setLocalAddress(newAddress);
          onChange(clickedLat, clickedLng, newAddress);
        });

        // Drag marker to select location
        marker.on("dragend", async () => {
          const pos = marker.getLatLng();
          const draggedLat = pos.lat;
          const draggedLng = pos.lng;
          map.panTo(pos);
          
          const newAddress = await reverseGeocodeLeaflet(draggedLat, draggedLng);
          setLocalAddress(newAddress);
          onChange(draggedLat, draggedLng, newAddress);
        });
      });
    }

    return () => {
      // Clean up Leaflet map
      if (mapInstanceRef.current && mapEngine === "leaflet") {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [severity]);

  // Update map center when coordinates are changed from parent/locate me
  useEffect(() => {
    if (mapInstanceRef.current && markerInstanceRef.current && lat !== null && lng !== null) {
      if (mapEngine === "google" && window.google) {
        const latLng = new window.google.maps.LatLng(lat, lng);
        markerInstanceRef.current.setPosition(latLng);
        mapInstanceRef.current.panTo(latLng);
      } else if (mapEngine === "leaflet") {
        const leafletLatLng: [number, number] = [lat, lng];
        markerInstanceRef.current.setLatLng(leafletLatLng);
        mapInstanceRef.current.panTo(leafletLatLng);
      }
    }
  }, [lat, lng, mapEngine]);

  return (
    <div className="space-y-3">
      {/* Geolocation Button overlay & status */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-zinc-950/80 p-4 border border-zinc-800 rounded-xl">
        <div className="flex-1 min-w-0">
          <span className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider block">Selected Location</span>
          <p className="text-zinc-350 text-xs mt-0.5 truncate select-all" title={localAddress}>
            {localAddress}
          </p>
          {lat !== null && lng !== null && (
            <span className="text-[10px] text-indigo-400 font-mono mt-1 block">
              Lat: {lat.toFixed(6)} | Lng: {lng.toFixed(6)}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={handleLocateMe}
          disabled={isLocating}
          className="px-4 py-2.5 rounded-lg bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 hover:bg-indigo-500/25 hover:text-white text-xs font-semibold flex items-center justify-center gap-2 transition-all active:scale-[0.98] shrink-0"
        >
          {isLocating ? (
            <>
              <svg className="animate-spin h-3.5 w-3.5 text-white" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              Detecting...
            </>
          ) : (
            <>
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"></path>
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"></path>
              </svg>
              Use Current Location
            </>
          )}
        </button>
      </div>

      {/* Map Element */}
      <div className="relative rounded-xl overflow-hidden border border-zinc-800 h-[280px] bg-zinc-950 flex items-center justify-center">
        {mapEngine === "loading" && (
          <div className="text-zinc-500 text-xs flex flex-col items-center gap-2">
            <div className="h-6 w-6 border-2 border-indigo-500/20 border-t-indigo-500 rounded-full animate-spin"></div>
            Loading Map Engine...
          </div>
        )}
        <div ref={containerRef} className="w-full h-full" />
      </div>
      <p className="text-[10px] text-zinc-500 italic">
        * Drag the marker pin or click anywhere on the map to fine-tune the issue coordinates.
      </p>
    </div>
  );
}
