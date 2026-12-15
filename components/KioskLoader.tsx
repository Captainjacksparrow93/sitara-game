"use client";
import dynamic from "next/dynamic";

const Kiosk = dynamic(() => import("./Kiosk"), {
  ssr: false,
  loading: () => (
    <div className="loading">
      <div className="logo logo-lg" role="img" aria-label="Sitara by Vini" />
    </div>
  ),
});

export default function KioskLoader() {
  return <Kiosk />;
}
