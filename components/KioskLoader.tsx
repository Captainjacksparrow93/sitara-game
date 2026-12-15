"use client";
import dynamic from "next/dynamic";

const Kiosk = dynamic(() => import("./Kiosk"), {
  ssr: false,
  loading: () => (
    <div className="loading">
      <div className="brand brand-lg">
        <div className="brand-name">Sitara</div>
        <div className="brand-by">by Winnie</div>
      </div>
    </div>
  ),
});

export default function KioskLoader() {
  return <Kiosk />;
}
