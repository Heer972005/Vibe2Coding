"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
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

interface Issue {
  id: string;
  title: string;
  description: string;
  category: string;
  severity: string;
  status: string;
  reportedBy: string;
  reportedAt: string;
  location: {
    lat: number | null;
    lng: number | null;
    address: string;
  };
  votes: number;
}

interface MapViewProps {
  issues: Issue[];
}

const CATEGORIES = [
  { value: "pothole", label: "Pothole" },
  { value: "garbage", label: "Garbage & Waste" },
  { value: "water_leakage", label: "Water Leakage" },
  { value: "streetlight_failure", label: "Streetlight Failure" },
  { value: "damaged_road", label: "Damaged Road" },
  { value: "fallen_tree", label: "Fallen Tree" },
  { value: "public_hazard", label: "Public Hazard" },
];

const getSeverityColor = (severity: string) => {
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

const getCategoryLabel = (cat: string) => {
  const found = CATEGORIES.find(c => c.value === cat);
  return found ? found.label : cat;
};

export default function MapView({ issues }: MapViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const [mapEngine, setMapEngine] = useState<"google" | "leaflet" | "loading">("loading");
  
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const mapInstanceRef = useRef<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const markersRef = useRef<any[]>([]);

  const googleApiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;

  useEffect(() => {
    if (!containerRef.current) return;

    // Filter issues with valid coordinates
    const geocodedIssues = issues.filter(
      (iss) => iss.location && iss.location.lat !== null && iss.location.lng !== null
    );

    // Calculate map center
    let centerLat = DEFAULT_LAT;
    let centerLng = DEFAULT_LNG;

    if (geocodedIssues.length > 0) {
      const sumLat = geocodedIssues.reduce((sum, iss) => sum + (iss.location.lat || 0), 0);
      const sumLng = geocodedIssues.reduce((sum, iss) => sum + (iss.location.lng || 0), 0);
      centerLat = sumLat / geocodedIssues.length;
      centerLng = sumLng / geocodedIssues.length;
    }

    let isGoogleLoaded = false;
    if (googleApiKey && googleApiKey !== "your_google_maps_api_key_here") {
      isGoogleLoaded = true;
    }

    if (isGoogleLoaded) {
      setMapEngine("google");

      const loadGoogleMap = () => {
        if (!containerRef.current || !window.google) return;

        const mapOptions = {
          center: { lat: centerLat, lng: centerLng },
          zoom: geocodedIssues.length > 1 ? 12 : 14,
          mapId: "DEMO_MAP_ID",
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

        // Clear existing markers
        markersRef.current.forEach((m) => m.setMap(null));
        markersRef.current = [];

        const infoWindow = new window.google.maps.InfoWindow();

        // Render markers
        geocodedIssues.forEach((issue) => {
          const lat = issue.location.lat as number;
          const lng = issue.location.lng as number;

          const marker = new window.google.maps.Marker({
            position: { lat, lng },
            map: map,
            title: issue.title,
          });

          marker.addListener("click", () => {
            const popupContent = `
              <div style="color: #09090b; font-family: sans-serif; padding: 4px; max-width: 200px;">
                <span style="font-size: 9px; font-weight: bold; text-transform: uppercase; color: #6366f1; letter-spacing: 0.05em;">
                  ${getCategoryLabel(issue.category)}
                </span>
                <h4 style="margin: 4px 0; font-size: 13px; font-weight: 700; color: #18181b;">
                  ${issue.title}
                </h4>
                <div style="display: flex; gap: 4px; align-items: center; margin-top: 6px;">
                  <span style="font-size: 10px; padding: 2px 6px; border-radius: 4px; background: #f4f4f5; border: 1px solid #e4e4e7; font-weight: 600; text-transform: capitalize;">
                    ${issue.severity}
                  </span>
                  <span style="font-size: 10px; color: #71717a; margin-left: auto;">
                    ${issue.status}
                  </span>
                </div>
                <button 
                  id="btn-goto-${issue.id}" 
                  style="margin-top: 10px; width: 100%; padding: 6px; background: #4f46e5; color: #ffffff; border: none; border-radius: 6px; font-size: 11px; font-weight: 600; cursor: pointer; text-align: center;"
                >
                  View Details
                </button>
              </div>
            `;
            infoWindow.setContent(popupContent);
            infoWindow.open(map, marker);

            // Click listener for details page
            setTimeout(() => {
              const btn = document.getElementById(`btn-goto-${issue.id}`);
              if (btn) {
                btn.onclick = () => {
                  router.push(`/issues/${issue.id}`);
                };
              }
            }, 100);
          });

          markersRef.current.push(marker);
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
      setMapEngine("leaflet");

      import("leaflet").then((L) => {
        if (!containerRef.current) return;

        // Clean up previous Leaflet map if it exists
        if (mapInstanceRef.current) {
          mapInstanceRef.current.remove();
          mapInstanceRef.current = null;
        }

        const map = L.map(containerRef.current, {
          center: [centerLat, centerLng],
          zoom: geocodedIssues.length > 1 ? 12 : 14,
          zoomControl: false,
        });
        mapInstanceRef.current = map;

        // Custom Leaflet Zoom control
        L.control.zoom({ position: "bottomright" }).addTo(map);

        // Dark theme OpenStreetMap tiles
        L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png", {
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
          subdomains: "abcd",
          maxZoom: 20,
        }).addTo(map);

        // Custom Glowing Icon generator
        const getCustomIcon = (color: string) => {
          return L.divIcon({
            html: `
              <div style="position: relative; display: flex; align-items: center; justify-content: center; width: 28px; height: 28px;">
                <span style="position: absolute; display: inline-flex; height: 24px; width: 24px; border-radius: 50%; background-color: ${color}; opacity: 0.2; transform: scale(1); animation: leaflet-marker-pulse 2s infinite;"></span>
                <div style="position: relative; height: 12px; width: 12px; border-radius: 50%; border: 2px solid #ffffff; background-color: ${color}; box-shadow: 0 1px 3px rgba(0,0,0,0.4);"></div>
              </div>
              <style>
                @keyframes leaflet-marker-pulse {
                  0% { transform: scale(0.6); opacity: 0.8; }
                  100% { transform: scale(1.6); opacity: 0; }
                }
              </style>
            `,
            className: "custom-leaflet-marker-view",
            iconSize: [28, 28],
            iconAnchor: [14, 14],
          });
        };

        // Clear existing markers
        markersRef.current.forEach((m) => m.remove());
        markersRef.current = [];

        // Render Leaflet Markers
        geocodedIssues.forEach((issue) => {
          const lat = issue.location.lat as number;
          const lng = issue.location.lng as number;
          const markerColor = getSeverityColor(issue.severity);

          const marker = L.marker([lat, lng], {
            icon: getCustomIcon(markerColor),
          }).addTo(map);

          const popupContent = document.createElement("div");
          popupContent.className = "p-1 font-sans text-zinc-950";
          popupContent.style.minWidth = "180px";
          popupContent.innerHTML = `
            <span style="font-size: 8px; font-weight: 700; text-transform: uppercase; color: #4f46e5; letter-spacing: 0.05em; display: block;">
              ${getCategoryLabel(issue.category)}
            </span>
            <h4 style="margin: 2px 0 6px 0; font-size: 12px; font-weight: 700; color: #18181b; line-height: 1.3;">
              ${issue.title}
            </h4>
            <div style="display: flex; gap: 4px; align-items: center; justify-content: space-between; border-top: 1px solid #f4f4f5; padding-top: 6px;">
              <span style="font-size: 9px; padding: 1.5px 5px; border-radius: 4px; background: #f4f4f5; border: 1px solid #e4e4e7; font-weight: 600; text-transform: capitalize;">
                ${issue.severity}
              </span>
              <span style="font-size: 9px; color: #71717a; font-weight: 500;">
                ${issue.status}
              </span>
            </div>
            <button 
              id="leaflet-goto-${issue.id}" 
              style="margin-top: 8px; width: 100%; padding: 5px; background: #4f46e5; color: #ffffff; border: none; border-radius: 6px; font-size: 10px; font-weight: 600; cursor: pointer; text-align: center;"
            >
              View Details
            </button>
          `;

          marker.bindPopup(popupContent, {
            className: "custom-leaflet-popup",
          });

          // Bind details navigation button after popup opens
          marker.on("popupopen", () => {
            const btn = document.getElementById(`leaflet-goto-${issue.id}`);
            if (btn) {
              btn.onclick = () => {
                router.push(`/issues/${issue.id}`);
              };
            }
          });

          markersRef.current.push(marker);
        });
      });
    }

    return () => {
      if (mapInstanceRef.current && mapEngine === "leaflet") {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [issues, mapEngine]);

  return (
    <div className="relative rounded-2xl overflow-hidden border border-zinc-800/80 h-[500px] bg-zinc-950 flex items-center justify-center">
      {mapEngine === "loading" && (
        <div className="text-zinc-500 text-xs flex flex-col items-center gap-2">
          <div className="h-6 w-6 border-2 border-indigo-500/20 border-t-indigo-500 rounded-full animate-spin"></div>
          Loading Map View...
        </div>
      )}
      <div ref={containerRef} className="w-full h-full" />
    </div>
  );
}
