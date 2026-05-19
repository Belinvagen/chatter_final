"use client";

import { useCall } from "@/providers/CallProvider";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";

export function IncomingCallToast() {
  const { callStatus, incomingCall, acceptCall, declineCall } = useCall();
  const [toastId, setToastId] = useState<string | null>(null);

  useEffect(() => {
    if (callStatus === "ringing" && incomingCall) {
      const id = toast.custom(
        (t) => (
          <div
            className={`${
              t.visible ? "animate-enter" : "animate-leave"
            } max-w-sm w-full bg-white border border-green-200 shadow-xl shadow-green-100/50 rounded-2xl pointer-events-auto flex flex-col p-4`}
          >
            <div className="flex items-center gap-4 mb-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-green-100 text-green-600 text-xl font-bold">
                {incomingCall.callerName.charAt(0).toUpperCase()}
              </div>
              <div>
                <p className="text-sm font-semibold text-gray-900">
                  {incomingCall.callerName}
                </p>
                <p className="text-xs text-gray-500">
                  Incoming {incomingCall.isVideo ? "Video" : "Audio"} Call...
                </p>
              </div>
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => {
                  toast.dismiss(t.id);
                  acceptCall();
                }}
                className="flex-1 rounded-xl bg-green-500 py-2.5 text-sm font-semibold text-white shadow-md shadow-green-200 hover:brightness-105 transition-all cursor-pointer"
              >
                Accept
              </button>
              <button
                onClick={() => {
                  toast.dismiss(t.id);
                  declineCall();
                }}
                className="flex-1 rounded-xl bg-red-50 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-100 transition-colors cursor-pointer"
              >
                Decline
              </button>
            </div>
          </div>
        ),
        { duration: Infinity }
      );
      setToastId(id);
    } else if (toastId) {
      toast.dismiss(toastId);
      setToastId(null);
    }
  }, [callStatus, incomingCall, acceptCall, declineCall]); // eslint-disable-line react-hooks/exhaustive-deps

  return null;
}
