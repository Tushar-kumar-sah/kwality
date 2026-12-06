import React from "react";

export function IndianHeritageBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-0 overflow-hidden select-none text-[#B89872]"
    >
      {/* Top-Left Background Silhouette: Hawa Mahal & Mughal Palace */}
      <svg
        viewBox="0 0 320 260"
        fill="currentColor"
        className="absolute top-[580px] -left-6 w-64 sm:w-80 opacity-[0.14]"
      >
        <path d="M0 260V150H32V112C32 95 48 84 62 84C76 84 92 95 92 112V150H118V96L138 72L158 96V150H192V122C192 106 206 96 220 96C234 96 248 106 248 122V150H282V260H0ZM48 195V168C48 158 55 152 62 152C69 152 76 158 76 168V195H48ZM126 195V165C126 155 132 148 138 148C144 148 150 155 150 165V195H126ZM206 195V168C206 158 213 152 220 152C227 152 234 158 234 168V195H206Z" />
      </svg>

      {/* Top-Right Background Silhouette: Taj Mahal Dome & Minaret */}
      <svg
        viewBox="0 0 340 280"
        fill="currentColor"
        className="absolute top-[560px] -right-6 w-64 sm:w-80 opacity-[0.14]"
      >
        {/* Central Taj Dome */}
        <path d="M128 130V108H204V130H128ZM126 108C118 76 142 46 166 30C190 46 214 76 206 108H126Z" />
        <rect x="164" y="12" width="4" height="22" />
        {/* Main Facade */}
        <path d="M68 260V142H264V260H68ZM142 260V188C142 168 154 156 166 156C178 156 190 168 190 188V260H142ZM88 230V196C88 186 96 180 104 180C112 180 120 186 120 196V230H88ZM212 230V196C212 186 220 180 228 180C236 180 244 186 244 196V230H212Z" />
        {/* Side Minaret */}
        <path d="M276 260L282 104H296L302 260H276Z" />
        <rect x="278" y="152" width="22" height="5" />
        <rect x="280" y="198" width="18" height="5" />
        <path d="M282 104C282 94 289 88 289 88C289 88 296 94 296 104H282Z" />
      </svg>

      {/* Bottom-Left Background Silhouette: Qutub Minar & Arches */}
      <svg
        viewBox="0 0 280 300"
        fill="currentColor"
        className="absolute bottom-72 -left-4 w-56 sm:w-72 opacity-[0.13]"
      >
        <path d="M44 290L62 46H94L112 290H44Z" />
        <rect x="42" y="218" width="72" height="8" rx="2" />
        <rect x="47" y="158" width="62" height="7" rx="2" />
        <rect x="52" y="104" width="52" height="7" rx="2" />
        <path d="M66 46C66 32 72 24 78 24C84 24 90 32 90 46H66Z" />
        <path d="M118 290V182H212V290H118ZM142 290V226C142 208 154 198 165 198C176 198 188 208 188 226V290H142Z" />
      </svg>

      {/* Bottom-Right Background Silhouette: India Gate & Domes */}
      <svg
        viewBox="0 0 300 240"
        fill="currentColor"
        className="absolute bottom-72 -right-4 w-60 sm:w-72 opacity-[0.13]"
      >
        <path d="M72 230V76H196V230H72ZM106 230V134C106 110 120 98 134 98C148 98 162 110 162 134V230H106Z" />
        <rect x="64" y="60" width="140" height="16" />
        <rect x="82" y="46" width="104" height="14" />
        <path d="M114 46C114 34 124 28 134 28C144 28 154 34 154 46H114Z" />
        <path d="M204 230V142H272V230H204ZM220 142C220 122 230 112 238 112C246 112 256 122 256 142H220Z" />
      </svg>
    </div>
  );
}
