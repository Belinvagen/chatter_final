"use client";

import { useEffect, useRef } from "react";
import { useCall } from "@/providers/CallProvider";
import { Avatar } from "@/components/Avatar";

export function CallOverlay() {
  const {
    callStatus,
    activeChat,
    localStream,
    remoteStream,
    endCall,
    toggleMic,
    toggleVideo,
    isMicMuted,
    isVideoMuted,
    isVideo,
    incomingCall,
  } = useCall();

  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (localVideoRef.current && localStream) {
      localVideoRef.current.srcObject = localStream;
    }
  }, [localStream]);

  useEffect(() => {
    if (remoteVideoRef.current && remoteStream) {
      remoteVideoRef.current.srcObject = remoteStream;
    }
  }, [remoteStream]);

  if (callStatus === "idle" || callStatus === "ringing") return null;

  // Determine the name to display
  let displayName = "Unknown";
  if (callStatus === "calling" && activeChat) {
    // If calling out, we use chat name or other participant's name
    displayName = activeChat.name || "Calling...";
  } else if (incomingCall) {
    displayName = incomingCall.callerName;
  }

  return (
    <div className="fixed inset-0 z-[100] flex flex-col bg-gray-900 animate-fade-in-up">
      {/* Remote Video / Audio Placeholder */}
      <div className="relative flex-1 flex items-center justify-center bg-black overflow-hidden">
        {isVideo && remoteStream ? (
          <video
            ref={remoteVideoRef}
            autoPlay
            playsInline
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex flex-col items-center gap-4">
            <div className="flex h-32 w-32 items-center justify-center rounded-full bg-green-500/20 text-4xl text-green-500">
              {displayName.charAt(0).toUpperCase()}
            </div>
            <p className="text-xl font-medium text-white">{displayName}</p>
            <p className="text-sm text-gray-400">
              {callStatus === "calling" ? "Calling..." : "Connected"}
            </p>
          </div>
        )}

        {/* Local Video Picture-in-Picture */}
        {isVideo && localStream && (
          <div className="absolute bottom-24 right-6 h-48 w-32 overflow-hidden rounded-xl bg-gray-800 shadow-xl border-2 border-gray-700">
            <video
              ref={localVideoRef}
              autoPlay
              playsInline
              muted
              className="h-full w-full object-cover"
            />
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="absolute bottom-0 left-0 right-0 p-6 flex justify-center gap-6 bg-gradient-to-t from-black/80 to-transparent">
        <button
          onClick={toggleMic}
          className={`flex h-14 w-14 items-center justify-center rounded-full transition-colors cursor-pointer ${
            isMicMuted ? "bg-gray-100 text-gray-900" : "bg-gray-700/80 text-white hover:bg-gray-600"
          }`}
        >
          {isMicMuted ? (
            <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 18.75a6 6 0 0 0 6-6v-1.5m-6 7.5a6 6 0 0 1-6-6v-1.5m6 7.5v3.75m-3.75 0h7.5M12 15.75a3 3 0 0 1-3-3V4.5a3 3 0 1 1 6 0v8.25a3 3 0 0 1-3 3Z" />
              <line x1="4" y1="4" x2="20" y2="20" stroke="currentColor" strokeWidth={1.5} />
            </svg>
          ) : (
            <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 18.75a6 6 0 0 0 6-6v-1.5m-6 7.5a6 6 0 0 1-6-6v-1.5m6 7.5v3.75m-3.75 0h7.5M12 15.75a3 3 0 0 1-3-3V4.5a3 3 0 1 1 6 0v8.25a3 3 0 0 1-3 3Z" />
            </svg>
          )}
        </button>

        {isVideo && (
          <button
            onClick={toggleVideo}
            className={`flex h-14 w-14 items-center justify-center rounded-full transition-colors cursor-pointer ${
              isVideoMuted ? "bg-gray-100 text-gray-900" : "bg-gray-700/80 text-white hover:bg-gray-600"
            }`}
          >
            {isVideoMuted ? (
              <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" d="m15.75 10.5 4.72-4.72a.75.75 0 0 1 1.28.53v11.38a.75.75 0 0 1-1.28.53l-4.72-4.72M4.5 18.75h9a2.25 2.25 0 0 0 2.25-2.25v-9a2.25 2.25 0 0 0-2.25-2.25h-9A2.25 2.25 0 0 0 2.25 7.5v9a2.25 2.25 0 0 0 2.25 2.25Z" />
                <line x1="4" y1="4" x2="20" y2="20" stroke="currentColor" strokeWidth={1.5} />
              </svg>
            ) : (
              <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" d="m15.75 10.5 4.72-4.72a.75.75 0 0 1 1.28.53v11.38a.75.75 0 0 1-1.28.53l-4.72-4.72M4.5 18.75h9a2.25 2.25 0 0 0 2.25-2.25v-9a2.25 2.25 0 0 0-2.25-2.25h-9A2.25 2.25 0 0 0 2.25 7.5v9a2.25 2.25 0 0 0 2.25 2.25Z" />
              </svg>
            )}
          </button>
        )}

        <button
          onClick={endCall}
          className="flex h-14 w-14 items-center justify-center rounded-full bg-red-500 text-white hover:bg-red-600 transition-colors cursor-pointer"
        >
          <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 12H9m12 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
          </svg>
        </button>
      </div>
    </div>
  );
}
