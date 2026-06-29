"use client";

import React, { useEffect, useRef, useState } from "react";
import "leaflet/dist/leaflet.css";

// Default coordinates for Ahmedabad, Gujarat, India
const DEFAULT_LAT = 23.0225;
const DEFAULT_LNG = 72.5714;

interface HeatmapPoint {
  lat: number;
  lng: number;
  weight: number;
  title: string;
  category: string;
  severity: string;
  status: string;
}

interface HeatmapViewProps {
  points: HeatmapPoint[];
}

const CATEGORY_COLORS: Record<string, string> = {
  pothole: "#ef4444", // red
  garbage: "#eab308", // yellow
  water_leakage: "#3b82f6", // blue
  streetlight_failure: "#a855f7", // purple
  damaged_road: "#f97316", // orange
  fallen_tree: "#22c55e", // green
  public_hazard: "#ec4899", // pink
};

export default function HeatmapView({ points }: HeatmapViewProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState(true);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const mapInstanceRef = useRef<any>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const layersRef = useRef<any[]>([]);

  useEffect(() => {
    if (!containerRef.current) return;

    // Filter valid points
    const validPoints = points.filter(p => p.lat !== null && p.lng !== null);

    // Calculate map center
    let centerLat = DEFAULT_LAT;
    let centerLng = DEFAULT_LNG;

    if (validPoints.length > 0) {
      const sumLat = validPoints.reduce((sum, p) => sum + p.lat, 0);
      const sumLng = validPoints.reduce((sum, p) => sum + p.lng, 0);
      centerLat = sumLat / validPoints.length;
      centerLng = sumLng / validPoints.length;
    }

    setLoading(true);

    import("leaflet").then((L) => {
      if (!containerRef.current) return;

      // Clean up previous Leaflet map if it exists
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }

      const map = L.map(containerRef.current, {
        center: [centerLat, centerLng],
        zoom: validPoints.length > 1 ? 12 : 14,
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

      // Clear existing layers
      layersRef.current.forEach(layer => layer.remove());
      layersRef.current = [];

      // Render Heatmap density circles
      validPoints.forEach((point) => {
        const color = CATEGORY_COLORS[point.category] || "#6366f1";
        
        // Dynamic radius based on weight (severity and priority score)
        const radius = 180 + (point.weight * 120); // in meters

        // Draw outer glowing circle representing density
        const glowCircle = L.circle([point.lat, point.lng], {
          radius: radius * 1.5,
          color: "transparent",
          fillColor: color,
          fillOpacity: point.weight * 0.15,
        }).addTo(map);

        // Draw inner high-density hot spot
        const coreCircle = L.circle([point.lat, point.lng], {
          radius: radius * 0.6,
          color: color,
          weight: 1.5,
          opacity: 0.6,
          fillColor: color,
          fillOpacity: point.weight * 0.45,
        }).addTo(map);

        // Bind information popup
        const popupContent = `
          <div style="color: #09090b; font-family: sans-serif; padding: 4px; min-width: 140px;">
            <span style="font-size: 8px; font-weight: bold; text-transform: uppercase; color: ${color}; letter-spacing: 0.05em; display: block; margin-bottom: 2px;">
              ${point.category.replace("_", " ")}
            </span>
            <h4 style="margin: 0 0 6px 0; font-size: 11px; font-weight: 700; color: #18181b;">
              ${point.title}
            </h4>
            <div style="font-size: 9px; color: #71717a; border-top: 1px solid #f4f4f5; padding-top: 4px; display: flex; justify-content: space-between;">
              <span style="font-weight: 600; text-transform: capitalize;">${point.severity}</span>
              <span>Density: ${Math.round(point.weight * 100)}%</span>
            </div>
          </div>
        `;
        coreCircle.bindPopup(popupContent);
        glowCircle.bindPopup(popupContent);

        layersRef.current.push(glowCircle);
        layersRef.current.push(coreCircle);
      });

      setLoading(false);
    });

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, [points]);

  return (
    <div className="relative rounded-2xl overflow-hidden border border-zinc-800/80 h-[420px] bg-zinc-950 flex items-center justify-center">
      {loading && (
        <div className="absolute z-10 text-zinc-500 text-xs flex flex-col items-center gap-2">
          <div className="h-6 w-6 border-2 border-indigo-500/20 border-t-indigo-500 rounded-full animate-spin"></div>
          Generating Heatmap Layer...
        </div>
      )}
      <div ref={containerRef} className="w-full h-full" />
    </div>
  );
}
