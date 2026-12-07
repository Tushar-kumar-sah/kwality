"use client";

import React from "react";
import Link from "next/link";
import { Utensils, ShoppingBag, Truck, Sparkles } from "lucide-react";

const PILLARS = [
  {
    icon: Utensils,
    title: "Dine-In",
    desc: "Enjoy a comfortable dining experience",
    href: "/dine-in",
  },
  {
    icon: ShoppingBag,
    title: "Takeout",
    desc: "Order ahead & pick up easily",
    href: "/takeout",
  },
  {
    icon: Truck,
    title: "Delivery",
    desc: "Get your favorites delivered to your door",
    href: "/delivery",
  },
  {
    icon: Sparkles,
    title: "Catering",
    desc: "Perfect for parties & special events",
    href: "/catering",
  },
];

function DetailedTree({
  x,
  y,
  scale = 1,
}: {
  x: number;
  y: number;
  scale?: number;
}) {
  return (
    <g transform={`translate(${x}, ${y}) scale(${scale})`}>
      {/* Multi-lobed olive-green foliage with soft shadow */}
      <ellipse cx="0" cy="-22" rx="14" ry="15" fill="#B6BE7C" />
      <ellipse cx="-10" cy="-14" rx="10" ry="11" fill="#A6AF6C" />
      <ellipse cx="10" cy="-13" rx="10" ry="10.5" fill="#C4CB8D" />
      <ellipse cx="0" cy="-31" rx="9" ry="9.5" fill="#C4CB8D" />
      {/* Wood trunk & Y-branches */}
      <path
        d="M-1.5 14 L-1 -14 L1 -14 L1.5 14 Z"
        fill="#8E6747"
      />
      <path
        d="M0 -4 L-7 -13 M0 -8 L7 -14 M0 -12 L-3 -20"
        stroke="#8E6747"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </g>
  );
}

function MultiPaneWindow({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x}, ${y})`}>
      <rect width="10" height="12" rx="1" fill="#FAF2E4" opacity="0.92" />
      <line x1="5" y1="0" x2="5" y2="12" stroke="#D5B28E" strokeWidth="1" />
      <line x1="0" y1="6" x2="10" y2="6" stroke="#D5B28E" strokeWidth="1" />
    </g>
  );
}

export function DeliveryRoadTransition() {
  return (
    <section className="relative -mt-28 sm:-mt-36 z-20 overflow-hidden">
      {/* Seamless full-height mist blending directly over hero bottom with ZERO hard line */}
      <div
        className="relative w-full pt-12 sm:pt-16"
        style={{
          background:
            "linear-gradient(180deg, rgba(250, 246, 240, 0) 0%, rgba(250, 246, 240, 0.38) 28%, rgba(250, 246, 240, 0.82) 55%, #FAF6F0 78%)",
        }}
      >
        <div className="relative h-40 sm:h-48 w-full overflow-hidden">
          <svg
            viewBox="0 0 1440 210"
            fill="none"
            preserveAspectRatio="none"
            aria-hidden="true"
            className="absolute inset-0 w-full h-full"
          >
            <defs>
              <linearGradient id="hillFar" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#EAD6BF" stopOpacity="0" />
                <stop offset="55%" stopColor="#EAD6BF" stopOpacity="0.6" />
                <stop offset="100%" stopColor="#E3CCB1" stopOpacity="0.85" />
              </linearGradient>
              <linearGradient id="hillNear" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#F5EADB" stopOpacity="0.25" />
                <stop offset="100%" stopColor="#FAF6F0" stopOpacity="1" />
              </linearGradient>
              <linearGradient id="wallLight" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#E5BA93" />
                <stop offset="100%" stopColor="#F1D7BD" />
              </linearGradient>
              <linearGradient id="wallWarm" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#DDA97E" />
                <stop offset="100%" stopColor="#ECCBB0" />
              </linearGradient>
              <linearGradient id="roadSurface" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#9C846E" />
                <stop offset="100%" stopColor="#BDA792" />
              </linearGradient>
            </defs>

            {/* Rolling misty sandstone hills fading into hero */}
            <path
              d="M-20 82 C 180 28, 360 95, 580 56 C 780 20, 960 90, 1180 48 C 1320 24, 1410 52, 1460 44 L 1460 175 L -20 175 Z"
              fill="url(#hillFar)"
            />
            <path
              d="M-20 108 C 220 74, 460 122, 740 88 C 1020 56, 1240 110, 1460 82 L 1460 175 L -20 175 Z"
              fill="url(#hillNear)"
            />

            {/* Distant faint rooftops */}
            <g opacity="0.45" fill="#DFBE9E">
              <rect x="215" y="108" width="38" height="44" />
              <polygon points="212,108 256,108 250,98 218,98" fill="#CE9A70" />
              <rect x="650" y="102" width="44" height="50" />
              <rect x="860" y="110" width="36" height="42" />
              <rect x="1290" y="105" width="40" height="47" />
            </g>

            {/* Building 1: Left 3-Story Townhouse */}
            <g transform="translate(36, 70)">
              <rect x="0" y="16" width="84" height="72" fill="url(#wallWarm)" rx="1" />
              <polygon points="-5,16 89,16 83,2 1,2" fill="#C68454" />
              {/* Side wing */}
              <rect x="-26" y="34" width="26" height="54" fill="url(#wallLight)" />
              <polygon points="-29,34 0,34 0,24 -25,24" fill="#CE8E5E" />
              {/* Multi-pane windows */}
              <MultiPaneWindow x={9} y={24} />
              <MultiPaneWindow x={27} y={24} />
              <MultiPaneWindow x={47} y={24} />
              <MultiPaneWindow x={65} y={24} />
              <MultiPaneWindow x={9} y={46} />
              <MultiPaneWindow x={27} y={46} />
              <MultiPaneWindow x={47} y={46} />
              <MultiPaneWindow x={65} y={46} />
              <MultiPaneWindow x={-19} y={44} />
              <rect x="52" y="66" width="14" height="22" fill="#C9976E" rx="1" />
              <MultiPaneWindow x={12} y={67} />
            </g>

            {/* Building 2: Storefront & Stepped Cafe */}
            <g transform="translate(268, 78)">
              <rect x="0" y="28" width="42" height="52" fill="url(#wallLight)" />
              <polygon points="-3,28 45,28 42,20 0,20" fill="#CE8E5E" />
              <rect x="42" y="14" width="66" height="66" fill="url(#wallWarm)" />
              <polygon points="38,14 112,14 106,3 44,3" fill="#C68454" />
              {/* Shop Awning */}
              <polygon points="44,44 106,44 110,52 40,52" fill="#C98A5B" />
              <rect x="52" y="54" width="46" height="26" fill="#FAF2E4" opacity="0.85" />
              <line x1="67" y1="54" x2="67" y2="80" stroke="#D5B28E" strokeWidth="1.2" />
              <line x1="83" y1="54" x2="83" y2="80" stroke="#D5B28E" strokeWidth="1.2" />
              <MultiPaneWindow x={48} y={22} />
              <MultiPaneWindow x={64} y={22} />
              <MultiPaneWindow x={80} y={22} />
              <MultiPaneWindow x={94} y={22} />
              <MultiPaneWindow x={10} y={38} />
              <MultiPaneWindow x={24} y={38} />
              <rect x="108" y="34" width="34" height="46" fill="url(#wallLight)" />
              <polygon points="108,34 145,34 141,25 108,25" fill="#CE8E5E" />
              <MultiPaneWindow x={118} y={44} />
            </g>

            {/* Building 3: Mid-Center Cozy House */}
            <g transform="translate(528, 76)">
              <rect x="0" y="18" width="76" height="64" fill="url(#wallWarm)" />
              <polygon points="-4,18 80,18 74,4 2,4" fill="#C68454" />
              <MultiPaneWindow x={10} y={28} />
              <MultiPaneWindow x={27} y={28} />
              <MultiPaneWindow x={44} y={28} />
              <MultiPaneWindow x={60} y={28} />
              <MultiPaneWindow x={10} y={50} />
              <rect x="31" y="52" width="14" height="30" fill="#C9976E" rx="1" />
              <MultiPaneWindow x={55} y={50} />
            </g>

            {/* Building 4: Right-Center Boutique Shop */}
            <g transform="translate(760, 82)">
              <rect x="0" y="24" width="54" height="52" fill="url(#wallLight)" />
              <polygon points="-3,24 57,24 52,14 2,14" fill="#CE8E5E" />
              <MultiPaneWindow x={9} y={34} />
              <MultiPaneWindow x={24} y={34} />
              <MultiPaneWindow x={39} y={34} />
              <rect x="8" y="54" width="38" height="22" fill="#FAF2E4" opacity="0.85" />
            </g>

            {/* Building 5: Right Tall Bakery & Corner Cafe */}
            <g transform="translate(970, 68)">
              <rect x="0" y="18" width="60" height="72" fill="url(#wallWarm)" />
              <polygon points="-4,18 64,18 59,6 1,6" fill="#C68454" />
              <MultiPaneWindow x={8} y={26} />
              <MultiPaneWindow x={25} y={26} />
              <MultiPaneWindow x={42} y={26} />
              <MultiPaneWindow x={8} y={46} />
              <MultiPaneWindow x={25} y={46} />
              <MultiPaneWindow x={42} y={46} />
              <rect x="22" y="65" width="16" height="25" fill="#C9976E" />
            </g>

            {/* Building 6: Far Right Terraced Homes */}
            <g transform="translate(1155, 70)">
              <rect x="0" y="16" width="88" height="72" fill="url(#wallWarm)" />
              <polygon points="-5,16 93,16 86,2 2,2" fill="#C68454" />
              <MultiPaneWindow x={10} y={26} />
              <MultiPaneWindow x={28} y={26} />
              <MultiPaneWindow x={48} y={26} />
              <MultiPaneWindow x={66} y={26} />
              <MultiPaneWindow x={10} y={48} />
              <MultiPaneWindow x={66} y={48} />
              <rect x="34" y="52" width="20" height="36" fill="#FAF2E4" opacity="0.85" />
              <rect x="88" y="34" width="50" height="54" fill="url(#wallLight)" />
              <polygon points="88,34 142,34 136,23 88,23" fill="#CE8E5E" />
              <MultiPaneWindow x={100} y={44} />
              <MultiPaneWindow x={118} y={44} />
            </g>

            {/* Detailed Branching Olive-Green Trees */}
            <DetailedTree x={158} y={142} scale={1.1} />
            <DetailedTree x={198} y={146} scale={0.85} />
            <DetailedTree x={442} y={144} scale={1.05} />
            <DetailedTree x={482} y={148} scale={0.82} />
            <DetailedTree x={685} y={142} scale={1.05} />
            <DetailedTree x={895} y={144} scale={1.0} />
            <DetailedTree x={1082} y={144} scale={1.08} />
            <DetailedTree x={1358} y={144} scale={1.0} />

            {/* Left & Right Branch Location Pins */}
            <g transform="translate(96, 124)">
              <path
                d="M12 0C5.4 0 0 5.4 0 12c0 9 12 20 12 20s12-11 12-20C24 5.4 18.6 0 12 0z"
                fill="#A81820"
              />
              <circle cx="12" cy="11" r="4.5" fill="#FAF6F0" />
            </g>
            <g transform="translate(1118, 126)">
              <path
                d="M12 0C5.4 0 0 5.4 0 12c0 9 12 20 12 20s12-11 12-20C24 5.4 18.6 0 12 0z"
                fill="#7A1219"
              />
              <circle cx="12" cy="11" r="4.5" fill="#FAF6F0" />
            </g>

            {/* Smooth Winding Road */}
            <path
              d="M-20 172 C 280 144, 520 184, 820 160 C 1080 140, 1260 174, 1460 152 L 1460 210 L -20 210 Z"
              fill="url(#roadSurface)"
            />
            <path
              d="M-20 172 C 280 144, 520 184, 820 160 C 1080 140, 1260 174, 1460 152"
              stroke="#FFFFFF"
              strokeWidth="2.5"
              opacity="0.8"
            />
            {/* Dashed Center Road Line */}
            <path
              d="M-20 188 C 280 160, 520 198, 820 175 C 1080 156, 1260 188, 1460 168"
              stroke="#FFFFFF"
              strokeWidth="2"
              strokeDasharray="13 12"
              opacity="0.92"
            />
          </svg>

          {/* Animated Kwality Delivery Rider */}
          <div className="pointer-events-none absolute bottom-3 sm:bottom-4 left-0 animate-scooter-drive">
            <img
              src="/images/kwality-rider.png"
              alt="Kwality Ice Cream Delivery Rider"
              className="w-24 sm:w-32 h-auto drop-shadow-md select-none"
            />
          </div>
        </div>
      </div>

      {/* Full-Width 4-Pillar Service Bar Directly Below Road */}
      <div className="w-full bg-[#FDFBF7] border-y border-[#EDE4D8]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 md:gap-0 md:divide-x md:divide-[#EADFD2]">
            {PILLARS.map((item) => (
              <Link
                key={item.title}
                href={item.href}
                className="group flex flex-col items-center justify-center text-center px-3 md:px-6 py-2 rounded-xl hover:bg-[#FAF6F0] transition"
              >
                <item.icon className="w-6 h-6 text-[#A81820] mb-2 stroke-[1.6] group-hover:scale-110 transition-transform" />
                <h3 className="font-serif font-bold text-sm text-[#241918] group-hover:text-[#A81820] transition-colors">
                  {item.title}
                </h3>
                <p className="text-[11px] text-[#6C5B57] mt-1 leading-snug max-w-[175px]">
                  {item.desc}
                </p>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
