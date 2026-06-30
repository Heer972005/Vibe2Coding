"use client";

import React, { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import "leaflet/dist/leaflet.css";

const DEFAULT_LAT = 12.9716;
const DEFAULT_LNG = 77.5946;

interface IssueLocation {
  lat: number;
  lng: number;
  address?: string;
}

interface Issue {
  id: string;
  title: string;
  category: string;
  severity: string;
  status: string;
  location: IssueLocation;
}

interface RepairCrew {
  uid: string;
  displayName?: string;
  email?: string;
  role?: string;
  skills?: string[];
  currentWorkload: number;
  location?: IssueLocation;
}

interface Hotspot {
  lat: number;
  lng: number;
  address: string;
  issueCount: number;
  category: string;
  hotspotScore: number;
  reasoning: string;
}

interface DigitalTwinMapProps {
  issues: Issue[];
  crews: RepairCrew[];
  hotspots: Hotspot[];
  activeLayers: {
    issues: boolean;
    crews: boolean;
    resolved: boolean;
    hotspots: boolean;
    statusColors: boolean;
  };
}

export default function DigitalTwinMap({ issues, crews, hotspots, activeLayers }: DigitalTwinMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<unknown>(null);
  const layersRef = useRef<unknown[]>([]);
  const router = useRouter();

  useEffect(() => {
    if (!containerRef.current) return;

    // Center map around issues/crews/hotspots average, or fallback
    let centerLat = DEFAULT_LAT;
    let centerLng = DEFAULT_LNG;
    let count = 0;
    let sumLat = 0;
    let sumLng = 0;

    issues.forEach(iss => {
      if (iss.location?.lat && iss.location?.lng) {
        sumLat += iss.location.lat;
        sumLng += iss.location.lng;
        count++;
      }
    });

    if (count > 0) {
      centerLat = sumLat / count;
      centerLng = sumLng / count;
    }

    import("leaflet").then((L) => {
      if (!containerRef.current) return;

      if (mapInstanceRef.current) {
        (mapInstanceRef.current as { remove: () => void }).remove();
        mapInstanceRef.current = null;
      }

      const map = L.map(containerRef.current, {
        center: [centerLat, centerLng],
        zoom: 13,
        zoomControl: false,
      });
      mapInstanceRef.current = map;

      L.control.zoom({ position: "bottomright" }).addTo(map);

      // Dark theme map tiles
      L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png", {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
        subdomains: "abcd",
        maxZoom: 20,
      }).addTo(map);

      // Clear old layers
      (layersRef.current as { remove: () => void }[]).forEach(layer => layer.remove());
      layersRef.current = [];

      // Helper to generate custom icons
      const getIssueIcon = (color: string) => {
        return L.divIcon({
          html: `
            <div class="relative flex items-center justify-center w-8 h-8">
              <span class="absolute inline-flex h-6 w-6 rounded-full opacity-25 animate-ping" style="background-color: ${color};"></span>
              <div class="relative h-3.5 w-3.5 rounded-full border border-white shadow-md" style="background-color: ${color}; animate: pulse 2s infinite;"></div>
            </div>
          `,
          className: "custom-leaflet-marker",
          iconSize: [32, 32],
          iconAnchor: [16, 16],
        });
      };

      const getCrewIcon = () => {
        return L.divIcon({
          html: `
            <div class="relative flex items-center justify-center w-9 h-9 bg-zinc-900 border border-indigo-500 rounded-xl shadow-lg">
              <span class="absolute -top-1 -right-1 flex h-2 w-2">
                <span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-75"></span>
                <span class="relative inline-flex rounded-full h-2 w-2 bg-indigo-500"></span>
              </span>
              <svg class="w-4 h-4 text-indigo-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
              </svg>
            </div>
          `,
          className: "custom-leaflet-crew",
          iconSize: [36, 36],
          iconAnchor: [18, 18],
        });
      };

      // 1. Plot issues (active vs resolved)
      issues.forEach((issue) => {
        const lat = issue.location?.lat;
        const lng = issue.location?.lng;
        if (!lat || !lng) return;

        const isResolved = issue.status === "resolved";

        // Filter based on toggles
        if (isResolved && !activeLayers.resolved) return;
        if (!isResolved && !activeLayers.issues) return;

        let markerColor = "#6366f1"; // Default indigo
        if (activeLayers.statusColors) {
          // Color-code by Status
          switch (issue.status) {
            case "reported":
              markerColor = "#3b82f6"; // blue
              break;
            case "assigned":
              markerColor = "#6366f1"; // indigo
              break;
            case "in_progress":
              markerColor = "#f59e0b"; // amber
              break;
            case "resolved":
              markerColor = "#10b981"; // emerald
              break;
          }
        } else {
          // Color-code by Severity
          switch (issue.severity) {
            case "critical":
              markerColor = "#f43f5e"; // rose-500
              break;
            case "high":
              markerColor = "#f97316"; // orange-500
              break;
            case "medium":
              markerColor = "#f59e0b"; // amber-500
              break;
            default:
              markerColor = "#10b981"; // emerald-500
          }
        }

        const marker = L.marker([lat, lng], {
          icon: getIssueIcon(markerColor),
        }).addTo(map);

        const popupContent = document.createElement("div");
        popupContent.className = "p-1 font-sans text-zinc-950";
        popupContent.style.minWidth = "180px";
        popupContent.innerHTML = `
          <span style="font-size: 8px; font-weight: 700; text-transform: uppercase; color: ${markerColor}; letter-spacing: 0.05em; display: block;">
            ${issue.category.replace("_", " ")}
          </span>
          <h4 style="margin: 2px 0 6px 0; font-size: 12px; font-weight: 700; color: #18181b; line-height: 1.3;">
            ${issue.title}
          </h4>
          <div style="display: flex; gap: 4px; align-items: center; justify-content: space-between; border-top: 1px solid #f4f4f5; padding-top: 6px;">
            <span style="font-size: 9px; padding: 1.5px 5px; border-radius: 4px; background: #f4f4f5; border: 1px solid #e4e4e7; font-weight: 600; text-transform: capitalize;">
              ${issue.severity}
            </span>
            <span style="font-size: 9px; color: #71717a; font-weight: 600; text-transform: capitalize;">
              ${issue.status}
            </span>
          </div>
          <button 
            id="twin-goto-${issue.id}" 
            style="margin-top: 8px; width: 100%; padding: 6px; background: #4f46e5; color: #ffffff; border: none; border-radius: 6px; font-size: 10px; font-weight: 600; cursor: pointer; text-align: center;"
          >
            View Issue Details
          </button>
        `;

        marker.bindPopup(popupContent, { className: "custom-leaflet-popup" });
        marker.on("popupopen", () => {
          const btn = document.getElementById(`twin-goto-${issue.id}`);
          if (btn) {
            btn.onclick = () => {
              router.push(`/issues/${issue.id}`);
            };
          }
        });

        layersRef.current.push(marker);
      });

      // 2. Plot Repair Crews
      if (activeLayers.crews) {
        crews.forEach((crew) => {
          const lat = crew.location?.lat;
          const lng = crew.location?.lng;
          if (!lat || !lng) return;

          const marker = L.marker([lat, lng], {
            icon: getCrewIcon(),
          }).addTo(map);

          const popupContent = `
            <div style="color: #09090b; font-family: sans-serif; padding: 4px; min-width: 160px;">
              <span style="font-size: 8px; font-weight: bold; text-transform: uppercase; color: #6366f1; letter-spacing: 0.05em; display: block; margin-bottom: 2px;">
                MUNICIPAL REPAIR CREW
              </span>
              <h4 style="margin: 0 0 6px 0; font-size: 12px; font-weight: 700; color: #18181b;">
                ${crew.displayName || "Alpha Crew"}
              </h4>
              <div style="font-size: 10px; color: #52525b; border-top: 1px solid #f4f4f5; padding-top: 6px;">
                <div><strong>Workload:</strong> ${crew.currentWorkload ?? 0} active tasks</div>
                <div style="margin-top: 2px;"><strong>Skills:</strong> ${crew.skills ? crew.skills.join(", ") : "general"}</div>
              </div>
            </div>
          `;
          marker.bindPopup(popupContent);
          layersRef.current.push(marker);
        });
      }

      // 3. Plot Predicted Hotspots
      if (activeLayers.hotspots) {
        hotspots.forEach((hs) => {
          const lat = hs.lat;
          const lng = hs.lng;
          if (!lat || !lng) return;

          const color = "#f43f5e"; // rose-500

          const glowCircle = L.circle([lat, lng], {
            radius: 250,
            color: color,
            weight: 1,
            dashArray: "4 4",
            fillColor: color,
            fillOpacity: 0.15,
          }).addTo(map);

          const innerCircle = L.circle([lat, lng], {
            radius: 80,
            color: color,
            weight: 2,
            fillColor: color,
            fillOpacity: 0.4,
          }).addTo(map);

          const popupContent = `
            <div style="color: #09090b; font-family: sans-serif; padding: 4px; min-width: 180px;">
              <span style="font-size: 8px; font-weight: bold; text-transform: uppercase; color: ${color}; letter-spacing: 0.05em; display: block; margin-bottom: 2px;">
                AI PREDICTED HOTSPOT
              </span>
              <h4 style="margin: 0 0 6px 0; font-size: 11px; font-weight: 700; color: #18181b;">
                ${hs.address}
              </h4>
              <div style="font-size: 10px; color: #52525b; border-top: 1px solid #f4f4f5; padding-top: 6px;">
                <div><strong>Clustering:</strong> ${hs.category.replace("_", " ")}</div>
                <div style="margin-top: 2px;"><strong>Expected Density:</strong> ${hs.issueCount} cases</div>
                <div style="margin-top: 2px;"><strong>Clustering Risk:</strong> ${hs.hotspotScore} score</div>
                <div style="margin-top: 4px; border-top: 1px dashed #e4e4e7; padding-top: 4px;"><strong>AI Reasoning:</strong> <span style="font-style: italic; color: #71717a;">${hs.reasoning}</span></div>
              </div>
            </div>
          `;

          glowCircle.bindPopup(popupContent);
          innerCircle.bindPopup(popupContent);

          layersRef.current.push(glowCircle);
          layersRef.current.push(innerCircle);
        });
      }
    });

    return () => {
      if (mapInstanceRef.current) {
        (mapInstanceRef.current as { remove: () => void }).remove();
        mapInstanceRef.current = null;
      }
    };
  }, [issues, crews, hotspots, activeLayers, router]);

  return <div ref={containerRef} className="w-full h-full min-h-[500px]" />;
}
