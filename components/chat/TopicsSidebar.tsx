"use client";

import { useState } from "react";
import { useTopics } from "@/hooks/useTopics";
import { addTopic } from "@/lib/groups";
import { useAuth } from "@/hooks/useAuth";
import type { Topic } from "@/types";
import toast from "react-hot-toast";

interface Props {
  chatId: string;
  activeTopicId: string | null;
  onSelectTopic: (topic: Topic) => void;
}

export function TopicsSidebar({ chatId, activeTopicId, onSelectTopic }: Props) {
  const { user } = useAuth();
  const { data: topics = [], isLoading } = useTopics(chatId);
  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState("");
  const [adding, setAdding] = useState(false);

  const handleAddTopic = async () => {
    if (!newName.trim() || !user) return;

    setAdding(true);
    try {
      await addTopic(chatId, newName.trim(), user.uid);
      setNewName("");
      setShowAdd(false);
      toast.success("Topic created!");
    } catch {
      toast.error("Failed to create topic.");
    } finally {
      setAdding(false);
    }
  };

  return (
    <div className="flex h-full w-56 flex-col border-r border-green-100 bg-white">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-green-100 px-3 py-3 bg-white shadow-sm">
        <h3 className="text-sm font-semibold text-gray-800">Topics</h3>
        <button
          onClick={() => setShowAdd(!showAdd)}
          className="flex h-7 w-7 items-center justify-center rounded-md text-gray-400 transition-colors hover:bg-green-50 hover:text-green-600 cursor-pointer"
          title="Add topic"
        >
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
          </svg>
        </button>
      </div>

      {/* Add topic form */}
      {showAdd && (
        <div className="border-b border-green-100 p-3 space-y-2 bg-green-50/50">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleAddTopic()}
            placeholder="Topic name…"
            maxLength={40}
            className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs text-gray-800 placeholder-gray-400 outline-none focus:border-green-400 focus:ring-1 focus:ring-green-400/25"
            autoFocus
          />
          <div className="flex gap-2">
            <button
              onClick={handleAddTopic}
              disabled={adding || !newName.trim()}
              className="flex-1 rounded-lg bg-green-500 py-1.5 text-xs font-medium text-white hover:bg-green-600 disabled:opacity-40 cursor-pointer transition-colors"
            >
              {adding ? "…" : "Add"}
            </button>
            <button
              onClick={() => { setShowAdd(false); setNewName(""); }}
              className="flex-1 rounded-lg border border-gray-200 py-1.5 text-xs text-gray-500 hover:bg-gray-50 cursor-pointer transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Topic list */}
      <div className="flex-1 overflow-y-auto p-2 space-y-0.5">
        {isLoading ? (
          <div className="space-y-2 p-2">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="h-8 rounded-lg bg-gray-100 animate-pulse" />
            ))}
          </div>
        ) : topics.length === 0 ? (
          <p className="px-3 py-6 text-center text-xs text-gray-400">No topics yet</p>
        ) : (
          topics.map((topic) => {
            const isActive = activeTopicId === topic.id;
            return (
              <button
                key={topic.id}
                onClick={() => onSelectTopic(topic)}
                className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left transition-all cursor-pointer ${
                  isActive
                    ? "bg-green-100 text-green-700 border border-green-200"
                    : "text-gray-600 hover:bg-gray-50 hover:text-gray-800"
                }`}
              >
                <span className="text-sm text-gray-400">#</span>
                <span className="text-xs font-medium truncate">{topic.name}</span>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
