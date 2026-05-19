"use client";

import { createContext, useContext, useEffect, useState, useRef } from "react";
import { useAuth } from "@/hooks/useAuth";
import { db } from "@/lib/firebase";
import {
  collection,
  doc,
  setDoc,
  onSnapshot,
  query,
  where,
  updateDoc,
  deleteDoc,
  addDoc,
  getDocs,
  serverTimestamp,
} from "firebase/firestore";
import type { Chat } from "@/types";
import toast from "react-hot-toast";

interface CallData {
  chatId: string;
  callerId: string;
  callerName: string;
  isVideo: boolean;
  status: "ringing" | "connected" | "ended" | "declined";
  participants: string[];
}

interface CallContextType {
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
  callStatus: "idle" | "ringing" | "calling" | "connected";
  incomingCall: CallData | null;
  activeChat: Chat | null; // The chat being called
  isVideo: boolean;
  startCall: (chat: Chat, isVideo: boolean, callerName: string) => Promise<void>;
  acceptCall: () => Promise<void>;
  declineCall: () => Promise<void>;
  endCall: () => Promise<void>;
  toggleMic: () => void;
  toggleVideo: () => void;
  isMicMuted: boolean;
  isVideoMuted: boolean;
}

const CallContext = createContext<CallContextType | null>(null);

const servers = {
  iceServers: [
    {
      urls: ["stun:stun1.l.google.com:19302", "stun:stun2.l.google.com:19302"],
    },
  ],
  iceCandidatePoolSize: 10,
};

export function CallProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [callStatus, setCallStatus] = useState<"idle" | "ringing" | "calling" | "connected">("idle");
  const [incomingCall, setIncomingCall] = useState<CallData | null>(null);
  const [activeChat, setActiveChat] = useState<Chat | null>(null);
  const [isVideo, setIsVideo] = useState(false);
  const [isMicMuted, setIsMicMuted] = useState(false);
  const [isVideoMuted, setIsVideoMuted] = useState(false);

  const pc = useRef<RTCPeerConnection | null>(null);
  const activeCallId = useRef<string | null>(null); // typically the chatId

  // ── Listen for incoming calls ──
  useEffect(() => {
    if (!user) return;
    const q = query(
      collection(db, "calls"),
      where("participants", "array-contains", user.uid),
      where("status", "==", "ringing")
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      snapshot.docChanges().forEach((change) => {
        if (change.type === "added") {
          const data = change.doc.data() as CallData;
          if (data.callerId !== user.uid && callStatus === "idle") {
            setIncomingCall({ ...data, chatId: change.doc.id });
            setCallStatus("ringing");
            setIsVideo(data.isVideo);
            activeCallId.current = change.doc.id;
          }
        }
      });
    });

    return () => unsubscribe();
  }, [user, callStatus]);

  // Listen for call ending remotely
  useEffect(() => {
    if (!activeCallId.current) return;
    const docRef = doc(db, "calls", activeCallId.current);
    const unsubscribe = onSnapshot(docRef, (docSnap) => {
      if (!docSnap.exists()) {
        if (callStatus !== "idle") cleanupCall();
        return;
      }
      const data = docSnap.data() as CallData;
      if (data.status === "ended" || data.status === "declined") {
        cleanupCall();
      }
    });
    return () => unsubscribe();
  }, [callStatus]);

  const initMedia = async (video: boolean) => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: video,
        audio: true,
      });
      setLocalStream(stream);
      setIsMicMuted(false);
      setIsVideoMuted(false);
      return stream;
    } catch (err) {
      toast.error("Could not access camera/microphone");
      throw err;
    }
  };

  const createPeerConnection = (stream: MediaStream) => {
    const peerConnection = new RTCPeerConnection(servers);
    
    // Push tracks from local stream to peer connection
    stream.getTracks().forEach((track) => {
      peerConnection.addTrack(track, stream);
    });

    // Pull tracks from remote stream, add to video stream
    const remoteMediaStream = new MediaStream();
    peerConnection.ontrack = (event) => {
      event.streams[0].getTracks().forEach((track) => {
        remoteMediaStream.addTrack(track);
      });
      setRemoteStream(remoteMediaStream);
    };

    pc.current = peerConnection;
    return peerConnection;
  };

  const startCall = async (chat: Chat, withVideo: boolean, callerName: string) => {
    if (!user) return;
    try {
      const stream = await initMedia(withVideo);
      setActiveChat(chat);
      setIsVideo(withVideo);
      setCallStatus("calling");
      activeCallId.current = chat.id;

      const peerConnection = createPeerConnection(stream);
      const callDoc = doc(db, "calls", chat.id);
      const offerCandidates = collection(callDoc, "offerCandidates");
      const answerCandidates = collection(callDoc, "answerCandidates");

      peerConnection.onicecandidate = (event) => {
        event.candidate && addDoc(offerCandidates, event.candidate.toJSON());
      };

      const offerDescription = await peerConnection.createOffer();
      await peerConnection.setLocalDescription(offerDescription);

      const offer = {
        sdp: offerDescription.sdp,
        type: offerDescription.type,
      };

      await setDoc(callDoc, {
        callerId: user.uid,
        callerName,
        isVideo: withVideo,
        status: "ringing",
        participants: chat.participants,
        offer,
        timestamp: serverTimestamp(),
      });

      // Listen for remote answer
      onSnapshot(callDoc, (snapshot) => {
        const data = snapshot.data();
        if (!peerConnection.currentRemoteDescription && data?.answer) {
          const answerDescription = new RTCSessionDescription(data.answer);
          peerConnection.setRemoteDescription(answerDescription);
          setCallStatus("connected");
        }
      });

      // Listen for remote ICE candidates
      onSnapshot(answerCandidates, (snapshot) => {
        snapshot.docChanges().forEach((change) => {
          if (change.type === "added") {
            const candidate = new RTCIceCandidate(change.doc.data());
            peerConnection.addIceCandidate(candidate);
          }
        });
      });

    } catch (e) {
      console.error(e);
      cleanupCall();
    }
  };

  const acceptCall = async () => {
    if (!incomingCall || !activeCallId.current) return;
    try {
      const stream = await initMedia(incomingCall.isVideo);
      setCallStatus("connected");

      const peerConnection = createPeerConnection(stream);
      const callDoc = doc(db, "calls", activeCallId.current);
      const offerCandidates = collection(callDoc, "offerCandidates");
      const answerCandidates = collection(callDoc, "answerCandidates");

      peerConnection.onicecandidate = (event) => {
        event.candidate && addDoc(answerCandidates, event.candidate.toJSON());
      };

      const callData = (await getDocs(query(collection(db, "calls")))).docs.find(d => d.id === activeCallId.current)?.data();
      if (!callData?.offer) {
        toast.error("Call already ended");
        cleanupCall();
        return;
      }

      const offerDescription = callData.offer;
      await peerConnection.setRemoteDescription(new RTCSessionDescription(offerDescription));

      const answerDescription = await peerConnection.createAnswer();
      await peerConnection.setLocalDescription(answerDescription);

      const answer = {
        type: answerDescription.type,
        sdp: answerDescription.sdp,
      };

      await updateDoc(callDoc, { answer, status: "connected" });

      onSnapshot(offerCandidates, (snapshot) => {
        snapshot.docChanges().forEach((change) => {
          if (change.type === "added") {
            const data = change.doc.data();
            peerConnection.addIceCandidate(new RTCIceCandidate(data));
          }
        });
      });
    } catch (e) {
      console.error(e);
      cleanupCall();
    }
  };

  const declineCall = async () => {
    if (activeCallId.current) {
      await updateDoc(doc(db, "calls", activeCallId.current), { status: "declined" });
    }
    cleanupCall();
  };

  const endCall = async () => {
    if (activeCallId.current) {
      const callDoc = doc(db, "calls", activeCallId.current);
      // Delete the document entirely to clean up
      await deleteDoc(callDoc);
    }
    cleanupCall();
  };

  const cleanupCall = () => {
    if (pc.current) {
      pc.current.close();
      pc.current = null;
    }
    if (localStream) {
      localStream.getTracks().forEach((track) => track.stop());
    }
    setLocalStream(null);
    setRemoteStream(null);
    setCallStatus("idle");
    setIncomingCall(null);
    setActiveChat(null);
    activeCallId.current = null;
    setIsMicMuted(false);
    setIsVideoMuted(false);
  };

  const toggleMic = () => {
    if (localStream) {
      localStream.getAudioTracks().forEach((track) => {
        track.enabled = !track.enabled;
        setIsMicMuted(!track.enabled);
      });
    }
  };

  const toggleVideo = () => {
    if (localStream) {
      localStream.getVideoTracks().forEach((track) => {
        track.enabled = !track.enabled;
        setIsVideoMuted(!track.enabled);
      });
    }
  };

  return (
    <CallContext.Provider
      value={{
        localStream,
        remoteStream,
        callStatus,
        incomingCall,
        activeChat,
        isVideo,
        startCall,
        acceptCall,
        declineCall,
        endCall,
        toggleMic,
        toggleVideo,
        isMicMuted,
        isVideoMuted,
      }}
    >
      {children}
    </CallContext.Provider>
  );
}

export function useCall() {
  const context = useContext(CallContext);
  if (!context) throw new Error("useCall must be used within CallProvider");
  return context;
}
