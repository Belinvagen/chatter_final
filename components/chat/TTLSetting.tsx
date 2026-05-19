"use client";

import { updateTTLTimer } from "@/lib/chats";
import toast from "react-hot-toast";

interface Props {
  chatId: string;
  currentTTL?: number;
  disabled?: boolean;
}

const TTL_OPTIONS = [
  { label: "Off", value: 0 },
  { label: "1 Minute (Demo)", value: 60 },
  { label: "24 Hours", value: 24 * 60 * 60 },
  { label: "7 Days", value: 7 * 24 * 60 * 60 },
];

export function TTLSetting({ chatId, currentTTL = 0, disabled }: Props) {
  const handleChange = async (e: React.ChangeEvent<HTMLSelectElement>) => {
    const ttl = Number(e.target.value);
    try {
      await updateTTLTimer(chatId, ttl);
      if (ttl === 0) {
        toast.success("Disappearing messages turned off");
      } else {
        const option = TTL_OPTIONS.find(o => o.value === ttl);
        toast.success(`Messages will disappear after ${option?.label}`);
      }
    } catch (err) {
      toast.error("Failed to update disappearing messages setting");
    }
  };

  return (
    <div className="flex items-center justify-between py-1">
      <span className="text-xs text-gray-700 font-medium">Disappearing messages</span>
      <select
        value={currentTTL}
        onChange={handleChange}
        disabled={disabled}
        className="rounded-lg border border-gray-200 bg-white px-2 py-1 text-xs text-gray-800 outline-none cursor-pointer focus:border-green-400 disabled:opacity-50"
      >
        {TTL_OPTIONS.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  );
}
