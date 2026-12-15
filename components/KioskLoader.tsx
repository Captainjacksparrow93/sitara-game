"use client";
import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { isPhone } from "@/lib/device";

const Loading = () => (
  <div className="loading">
    <div className="logo logo-lg" role="img" aria-label="Sitara by Vini" />
  </div>
);

const Kiosk = dynamic(() => import("./Kiosk"), { ssr: false, loading: Loading });

export default function KioskLoader() {
  const [device, setDevice] = useState<"checking" | "phone" | "ok">("checking");
  useEffect(() => setDevice(isPhone() ? "phone" : "ok"), []);
  if (device === "checking") return <Loading />;
  if (device === "phone") return <PhoneBlock />;
  return <Kiosk />;
}

function PhoneBlock() {
  return (
    <div className="loading phone-block">
      <div className="logo logo-lg" role="img" aria-label="Sitara by Vini" />
      <h1>
        Play at our <em>booth</em>
      </h1>
      <p>This game is made for the Sitara by Vini touch screen. Visit our booth to play and win up to 20% off.</p>
      <a href="https://sitarabyvini.com" className="cta gold">
        Shop sitarabyvini.com
      </a>
    </div>
  );
}
