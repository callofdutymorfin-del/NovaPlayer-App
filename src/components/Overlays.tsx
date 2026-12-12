import React, { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowDown,
  ArrowUp,
  FolderPlus,
  GripVertical,
  Pause,
  Play,
  Trash2,
  X,
} from 'lucide-react';
import { AudioTrack } from '../types/media';
import { formatTime } from '../utils/playerLogic';
import { CinematicArtwork } from './CinematicArtwork';

interface QueueDrawerProps {
  isOpen: boolean;
  queue: AudioTrack[];
  currentTrackIndex: number;
  isPlaying: boolean;
  elevated?: boolean;
  onSelectTrack: (index: number) => void;
  onReorderTrack: (fromIndex: number, toIndex: number) => void;
  onRemoveTrack: (index: number) => void;
  onImportLocalFiles: (files: FileList) => void;
  onClose: () => void;
}

export const QueueDrawer: React.FC<QueueDrawerProps> = ({
  isOpen,
  queue,
  currentTrackIndex,
  isPlaying,
  elevated = false,
  onSelectTrack,
  onReorderTrack,
  onRemoveTrack,
  onImportLocalFiles,
  onClose,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.aside
          data-testid="queue-drawer"
          aria-label="Playback queue"
          initial={{ opacity: 0, y: 14, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.98 }}
          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          className={`fixed ${
            elevated ? 'bottom-28 z-[60]' : 'bottom-[98px] z-50'
          } right-4 w-[372px] max-w-[calc(100vw-2rem)] rounded-2xl bg-[#0D0D1A]/95 backdrop-blur-2xl border border-[rgba(var(--accent-secondary-rgb),0.35)] shadow-[0_20px_60px_rgba(0,0,0,0.88)] overflow-hidden`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="video/*,audio/*,.mkv,.mp4,.webm,.avi,.mov,.flv,.wmv,.mp3,.flac,.wav"
            multiple
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                onImportLocalFiles(e.target.files);
              }
              e.target.value = '';
            }}
            className="hidden"
            aria-hidden="true"
          />

          <div className="flex items-center justify-between gap-2 px-4 py-3.5 border-b border-white/[0.08]">
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-white">Up Next Queue</h3>
              <p className="text-[11px] text-[#9999AB] font-mono tabular-nums truncate">
                {queue.length} {queue.length === 1 ? 'item' : 'items'}
                {queue.length > 0 ? ' · Drag or use arrows' : ''}
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                aria-label="Add local media files to queue"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[rgba(var(--accent-rgb),0.25)] hover:bg-[rgba(var(--accent-rgb),0.4)] border border-[rgba(var(--accent-secondary-rgb),0.45)] text-[11px] font-medium text-[var(--accent-tint)] whitespace-nowrap shrink-0 transition-colors"
              >
                <FolderPlus className="w-3.5 h-3.5 shrink-0" />
                <span>Add File</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close playback queue"
                className="p-1.5 rounded-lg text-[#9999AB] hover:text-white hover:bg-white/[0.08] shrink-0 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="max-h-[340px] overflow-y-auto nova-scroll p-2 space-y-1">
            {queue.length === 0 ? (
              <div className="py-10 px-4 text-center">
                <p className="text-[13px] font-medium text-[#D8D8E8] mb-1">
                  Playback queue is empty
                </p>
                <p className="text-[11.5px] text-[#8E8EA6]">
                  Play any movie, episode, or local file to populate your queue.
                </p>
              </div>
            ) : (
              queue.map((track, idx) => {
                const active = idx === currentTrackIndex;
                const isDropTarget = dragOverIndex === idx && dragIndex !== null && dragIndex !== idx;
                return (
                  <div
                    key={track.id}
                    data-testid={`queue-item-${idx}`}
                    draggable
                    onDragStart={() => setDragIndex(idx)}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragOverIndex(idx);
                    }}
                    onDragLeave={() => setDragOverIndex((prev) => (prev === idx ? null : prev))}
                    onDrop={(e) => {
                      e.preventDefault();
                      if (dragIndex !== null && dragIndex !== idx) {
                        onReorderTrack(dragIndex, idx);
                      }
                      setDragIndex(null);
                      setDragOverIndex(null);
                    }}
                    onDragEnd={() => {
                      setDragIndex(null);
                      setDragOverIndex(null);
                    }}
                    className={`group flex items-center gap-2 p-2 rounded-xl transition-colors border ${
                      isDropTarget
                        ? 'border-[var(--accent-soft)] bg-[rgba(var(--accent-rgb),0.3)]'
                        : active
                          ? 'bg-[rgba(var(--accent-rgb),0.25)] border-[rgba(var(--accent-secondary-rgb),0.45)]'
                          : 'hover:bg-white/[0.06] border-transparent'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className="text-[#6E6E84] group-hover:text-[#A0A0B8] cursor-grab active:cursor-grabbing shrink-0"
                    >
                      <GripVertical className="w-3.5 h-3.5" />
                    </span>

                    <button
                      type="button"
                      onClick={() => onSelectTrack(idx)}
                      className="flex items-center gap-2.5 flex-1 min-w-0 text-left"
                    >
                      <div className="relative w-10 h-10 rounded-lg overflow-hidden shrink-0 border border-white/10">
                        <CinematicArtwork
                          image={track.image}
                          variant={track.artworkVariant}
                          alt={track.title}
                          className="w-full h-full"
                        />
                        {active && (
                          <div className="absolute inset-0 bg-black/45 flex items-center justify-center">
                            {isPlaying ? (
                              <Pause className="w-3.5 h-3.5 text-[var(--accent-soft)] fill-current" />
                            ) : (
                              <Play className="w-3.5 h-3.5 text-white fill-current ml-0.5" />
                            )}
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div
                          className={`text-[13px] font-medium truncate ${
                            active ? 'text-white' : 'text-[#E4E4F0]'
                          }`}
                        >
                          {track.title}
                        </div>
                        <div className="text-[11px] text-[#9999AB] truncate">
                          {track.artist} · {formatTime(track.durationSec)}
                        </div>
                      </div>
                    </button>

                    {/* Accessible Reorder & Remove Actions */}
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => onReorderTrack(idx, idx - 1)}
                        aria-label={`Move ${track.title} up in queue`}
                        className="p-1 rounded-md text-[#9999AB] hover:text-white hover:bg-white/[0.08] disabled:opacity-25 disabled:pointer-events-none transition-colors"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === queue.length - 1}
                        onClick={() => onReorderTrack(idx, idx + 1)}
                        aria-label={`Move ${track.title} down in queue`}
                        className="p-1 rounded-md text-[#9999AB] hover:text-white hover:bg-white/[0.08] disabled:opacity-25 disabled:pointer-events-none transition-colors"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveTrack(idx)}
                        aria-label={`Remove ${track.title} from queue`}
                        className="p-1 rounded-md text-[#9999AB] hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
};

interface CloseWindowModalProps {
  isOpen: boolean;
  onCancel: () => void;
  onResetSession: () => void;
}

export const CloseWindowModal: React.FC<CloseWindowModalProps> = ({
  isOpen,
  onCancel,
  onResetSession,
}) => {
  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="close-window-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onCancel}
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[380px] rounded-2xl bg-[#0D0D1A] border border-white/[0.12] p-6 shadow-2xl"
          >
            <h2 id="close-window-title" className="text-base font-semibold text-white mb-1.5">
              NovaPlayer Desktop Preview
            </h2>
            <p className="text-sm text-[#9999AB] mb-5">
              Window close is simulated in browser preview mode. Pause playback and return to Home?
            </p>
            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onCancel}
                className="px-4 py-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-sm text-[#D8D8E8]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={onResetSession}
                className="nova-accent-gradient-btn px-4 py-2 rounded-lg text-sm font-medium text-white"
              >
                Pause & Reset View
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
