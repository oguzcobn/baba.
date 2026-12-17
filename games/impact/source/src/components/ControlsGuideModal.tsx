import React from 'react';
import { Camera, Gamepad2, Gauge, Keyboard, Wrench, X } from 'lucide-react';

interface ControlsGuideModalProps {
  open: boolean;
  onClose: () => void;
}

const KEY_GROUPS = [
  {
    title: 'Sürüş & Araç Kontrolü',
    icon: <Gamepad2 className="h-4 w-4 text-amber-400" />,
    items: [
      { keys: 'W / ↑', desc: 'Gaz' },
      { keys: 'S / ↓', desc: 'Fren & Geri Vites' },
      { keys: 'A · D / ← · →', desc: 'Direksiyon' },
      { keys: 'Space', desc: 'El Freni (Drift)' },
      { keys: 'Q / E', desc: 'Manuel Vites Düşür / Yükselt' },
      { keys: 'L', desc: 'Farları Aç / Kapat' },
    ],
  },
  {
    title: 'Kamera & 360° Görünüm',
    icon: <Camera className="h-4 w-4 text-amber-400" />,
    items: [
      { keys: 'C', desc: 'Kamera Modu Değiştir' },
      { keys: 'Fare Sürükle', desc: 'Chase Kamerada 360° Serbest Dönüş' },
      { keys: 'Fare Tekerleği', desc: 'Chase Kamerada Yakınlaş / Uzaklaş' },
      { keys: 'Çift Tık', desc: 'Chase Kamerasını Araca Ortala' },
      { keys: 'H', desc: 'Sinema Modu (Arayüzü Gizle)' },
    ],
  },
  {
    title: 'Tamir, Fizik & Ağır Çekim',
    icon: <Wrench className="h-4 w-4 text-amber-400" />,
    items: [
      { keys: 'R', desc: 'Aracı Anında Tamir Et' },
      { keys: 'T', desc: 'Canlı Ağır Çekim (%25 / %100)' },
      { keys: 'F1', desc: 'Bu Kontrol Rehberini Aç / Kapat' },
      { keys: 'Esc', desc: 'Aktif Pencereyi Kapat' },
    ],
  },
];

export const ControlsGuideModal: React.FC<ControlsGuideModalProps> = ({ open, onClose }) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      onClick={onClose}
    >
      <div
        className="anim-modal-reveal w-full max-w-2xl rounded-xl border border-white/14 bg-[#0D1016] p-6 text-[#F1F5F9] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-3.5">
          <div className="flex items-center gap-2.5">
            <Keyboard className="h-5 w-5 text-amber-400" />
            <div>
              <h2
                className="text-lg font-bold tracking-wide text-white"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                Kontroller & Kısayol Rehberi
              </h2>
              <p className="text-xs text-[#8E98A8]">
                Tüm sürüş, 360° kamera ve fizik kontrollerine hızlı bakış
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="impact-btn-press rounded-md border border-white/12 bg-[#14181F] p-1.5 text-[#94A3B8] hover:border-white/30 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4">
          {KEY_GROUPS.map((group) => (
            <div
              key={group.title}
              className="flex flex-col gap-2.5 rounded-lg border border-white/10 bg-[#12161E] p-3.5"
            >
              <div className="flex items-center gap-2 text-xs font-semibold text-white">
                {group.icon}
                <span>{group.title}</span>
              </div>
              <div className="flex flex-col gap-2">
                {group.items.map((item) => (
                  <div key={item.keys} className="flex flex-col gap-0.5 border-b border-white/5 pb-1.5 last:border-b-0 last:pb-0">
                    <span className="font-mono text-[11px] font-semibold text-amber-300">
                      {item.keys}
                    </span>
                    <span className="text-[11px] text-[#CBD5E1]">{item.desc}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-3.5">
          <div className="flex items-center gap-2 text-xs text-[#94A3B8]">
            <Gauge className="h-4 w-4 text-amber-400 shrink-0" />
            <span>
              İpucu: Çarpışma sonrası <strong className="text-white">Tekrar</strong> sekmesinden %1 hızda kare kare analiz yapabilirsin.
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="impact-btn-press rounded-md bg-amber-500 px-4 py-1.5 text-xs font-bold text-black hover:bg-amber-400"
          >
            Anladım
          </button>
        </div>
      </div>
    </div>
  );
};
