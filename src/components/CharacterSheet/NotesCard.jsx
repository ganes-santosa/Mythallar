import React, { useState, useRef, useEffect, useLayoutEffect, useMemo } from 'react';
import SmoothSize from '../Common/SmoothSize';
import {
  Plus,
  Trash2,
  ChevronLeft,
  ChevronDown,
  Search,
  Pin,
  ArrowDownWideNarrow,
  ArrowUp,
  ArrowDown,
  Bold,
  Italic,
  Underline,
  Strikethrough,
  Heading,
  Check,
} from 'lucide-react';
import useTwoClickConfirm from '../../hooks/useTwoClickConfirm';
import useClickOutside from '../../hooks/useClickOutside';
import FloatingLayer, { DROPDOWN_SURFACE_CLASS } from '../Common/FloatingLayer';
import {
  sanitizeRichNoteHtml,
  extractPlainTextFromHtml,
  isNoteContentEmpty,
} from '../../utils/richNoteUtils';

const SORT_MODES = [
  { id: 'recent', label: 'Recent' },
  { id: 'date', label: 'Date' },
  { id: 'alpha', label: 'Alphabetical' },
];

const TEXT_SIZES = [
  { id: 'heading', label: 'Heading', previewClass: 'text-sm text-slate-200' },
  { id: 'subheading', label: 'Subheading', previewClass: 'text-xs text-slate-200' },
  { id: 'body', label: 'Body', previewClass: 'text-[11px] text-slate-300' },
];

/**
 * Normalizes legacy string notes or empty arrays into structured note objects.
 * Prunes empty 'New Note' artifacts that have no content or custom title.
 */
export function normalizeNotes(rawNotes) {
  const now = new Date().toISOString();
  if (Array.isArray(rawNotes)) {
    const cleaned = rawNotes.filter((n) => {
      const hasContent = !isNoteContentEmpty(n?.content);
      const titleTrim = typeof n?.title === 'string' ? n.title.trim() : '';
      const isClutter = (titleTrim === 'New Note' || titleTrim === '') && !hasContent;
      return !isClutter;
    });

    return cleaned.map((n, i) => ({
      id: n?.id || `note_${i}_${Date.now()}`,
      title: typeof n?.title === 'string' ? n.title : '',
      content: typeof n?.content === 'string' ? n.content : '',
      ...(n?.createdAt ? { createdAt: n.createdAt } : {}),
      updatedAt: n?.updatedAt || now,
      pinned: Boolean(n?.pinned),
    }));
  }
  if (typeof rawNotes === 'string' && rawNotes.trim().length > 0) {
    return [{ id: 'note_default', title: 'General', content: rawNotes, updatedAt: now, pinned: false }];
  }
  return [];
}

function NoteDeleteButton({ title, onDelete }) {
  const { armed, handleClick } = useTwoClickConfirm(onDelete);

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={armed ? `Click again to delete ${title}` : `Delete note ${title}`}
      title={armed ? `Click again to delete ${title}` : `Delete note ${title}`}
      className={`p-1.5 rounded-md transition-colors ${
        armed
          ? 'text-red-500 bg-red-950/70 ring-1 ring-red-500/60'
          : 'text-slate-400 hover:text-red-400 hover:bg-dnd-hover'
      }`}
    >
      <Trash2 size={13} />
    </button>
  );
}

/**
 * Phone-style notes app with dark inset containers for title and notes body,
 * pin-to-top feature, and zero empty-note clutter saving.
 */
export default function NotesCard({
  notes = [],
  onUpdateNotes,
}) {
  const normalizedNotes = normalizeNotes(notes);
  const [activeNoteId, setActiveNoteId] = useState(() => normalizedNotes[0]?.id || null);
  const [pendingNote, setPendingNote] = useState(null);
  const [viewMode, setViewMode] = useState('list'); // 'list' | 'editor'
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('recent'); // 'recent' | 'date' | 'alpha'
  const [sortDir, setSortDir] = useState('desc'); // 'desc' | 'asc'
  const [isSortMenuOpen, setIsSortMenuOpen] = useState(false);
  const sortMenuRef = useClickOutside(isSortMenuOpen, () => setIsSortMenuOpen(false));

  const [activeTextSize, setActiveTextSize] = useState('body');
  const [isTextSizeMenuOpen, setIsTextSizeMenuOpen] = useState(false);
  const textSizeMenuRef = useClickOutside(isTextSizeMenuOpen, () => setIsTextSizeMenuOpen(false));

  // Prune any legacy empty clutter notes from storage on load
  useEffect(() => {
    if (Array.isArray(notes) && notes.length > normalizedNotes.length) {
      onUpdateNotes?.(normalizedNotes);
    }
  }, []);

  const activeNote = (pendingNote && pendingNote.id === activeNoteId)
    ? pendingNote
    : normalizedNotes.find((n) => n.id === activeNoteId) || normalizedNotes[0] || null;

  const editorRef = useRef(null);
  const cardRef = useRef(null);
  const listScrollRef = useRef(null);
  const savedSheetScrollTopRef = useRef(null);
  const savedListScrollTopRef = useRef(0);
  const lastLoadedNoteIdRef = useRef(null);

  const captureScrollPositions = () => {
    if (savedSheetScrollTopRef.current === null) {
      if (listScrollRef.current) {
        savedListScrollTopRef.current = listScrollRef.current.scrollTop;
      }
      const parentScroller = cardRef.current?.closest('.overflow-y-auto');
      if (parentScroller) {
        savedSheetScrollTopRef.current = parentScroller.scrollTop;
      }
    }
  };

  useLayoutEffect(() => {
    if (viewMode === 'list') {
      if (listScrollRef.current) {
        listScrollRef.current.scrollTop = savedListScrollTopRef.current;
      }
      const targetScroll = savedSheetScrollTopRef.current;
      savedSheetScrollTopRef.current = null;
      const parentScroller = cardRef.current?.closest('.overflow-y-auto');
      if (targetScroll === null || !parentScroller) return undefined;

      // One eased sweep, re-applied every frame while the list grows back. A single scrollTo
      // gets clamped by the still-short scrollHeight mid-transition and stops above the target.
      const startScroll = parentScroller.scrollTop;
      const DURATION = 300;
      let startTime = null;
      let frameId = null;
      const step = (now) => {
        if (startTime === null) startTime = now;
        const t = Math.min(1, (now - startTime) / DURATION);
        const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        parentScroller.scrollTop = startScroll + (targetScroll - startScroll) * eased;
        if (t < 1) {
          frameId = requestAnimationFrame(step);
        } else {
          parentScroller.scrollTop = targetScroll;
        }
      };
      frameId = requestAnimationFrame(step);
      return () => {
        if (frameId) cancelAnimationFrame(frameId);
        parentScroller.scrollTop = targetScroll;
      };
    } else if (viewMode === 'editor') {
      // Find parent scroll container and Notes section container
      const parentScroller = cardRef.current?.closest('.overflow-y-auto');
      const accordionSection = cardRef.current?.closest('.bg-dnd-panel') || cardRef.current;
      if (parentScroller && accordionSection) {
        // Calculate offsetTop of Notes accordion relative to parentScroller
        const parentRect = parentScroller.getBoundingClientRect();
        const accordionRect = accordionSection.getBoundingClientRect();
        const targetScroll = parentScroller.scrollTop + (accordionRect.top - parentRect.top);

        // No artificial min-height: card is exactly as tall as its content, never padded with blank space.
        // Explicitly clear any leftover inline value (older builds/HMR sessions set one).
        if (cardRef.current) cardRef.current.style.minHeight = '';
        // One geometry rule for every note length: sweep toward "header at top bar", clamped each
        // frame to the real max scroll. The editor grows over the 300ms grid transition, so the
        // clamp is re-read per frame; short notes stop at page bottom, long notes reach the top bar.
        const startScroll = parentScroller.scrollTop;
        const DURATION = 360;
        let startTime = null;
        let frameId = null;
        const step = (now) => {
          if (startTime === null) startTime = now;
          const t = Math.min(1, (now - startTime) / DURATION);
          const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
          const maxScroll = parentScroller.scrollHeight - parentScroller.clientHeight;
          const goal = Math.max(0, Math.min(targetScroll, maxScroll));
          parentScroller.scrollTop = startScroll + (goal - startScroll) * eased;
          if (t < 1) frameId = requestAnimationFrame(step);
        };
        frameId = requestAnimationFrame(step);

        // Grow upward while typing: when the card gets taller, scroll by the same amount so the
        // caret stays put, until the Notes header reaches the top bar (then the editor scrolls itself).
        let observer = null;
        if (typeof ResizeObserver !== 'undefined' && cardRef.current) {
          let lastHeight = cardRef.current.getBoundingClientRect().height;
          observer = new ResizeObserver(() => {
            const card = cardRef.current;
            if (!card) return;
            const height = card.getBoundingClientRect().height;
            const delta = height - lastHeight;
            lastHeight = height;
            if (delta <= 0 || startTime === null || performance.now() - startTime < DURATION) return;
            const scrollerRect = parentScroller.getBoundingClientRect();
            // Only follow when the card's bottom was already near the viewport edge before growing
            if (card.getBoundingClientRect().bottom - delta < scrollerRect.bottom - 40) return;
            const headerOffset = accordionSection.getBoundingClientRect().top - scrollerRect.top;
            if (headerOffset > 0) parentScroller.scrollTop += Math.min(delta, headerOffset);
          });
          observer.observe(cardRef.current);
        }

        return () => {
          if (frameId) cancelAnimationFrame(frameId);
          observer?.disconnect();
        };
      }
    }
  }, [viewMode, activeNote?.id]);

  useEffect(() => {
    if (viewMode === 'editor' && editorRef.current) {
      // Only re-populate innerHTML when switching to a different note ID or entering editor
      if (lastLoadedNoteIdRef.current !== activeNote?.id) {
        lastLoadedNoteIdRef.current = activeNote?.id;
        editorRef.current.innerHTML = activeNote?.content || '';
      }
    } else {
      lastLoadedNoteIdRef.current = null;
    }
  }, [activeNote?.id, viewMode]);

  // ponytail: When switching between List and Editor, both views are rendered simultaneously inside
  // two grid-rows CSS transitions (300ms). When exiting, the editor row collapses from 1fr to 0fr
  // while the list row expands from 0fr to 1fr, providing a smooth animated height change.
  const handleSelectNote = (id) => {
    captureScrollPositions();
    setPendingNote(null);
    setActiveNoteId(id);
    setViewMode('editor');
  };

  const handleAddNote = () => {
    captureScrollPositions();
    const now = new Date().toISOString();
    const newId = `note_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const newNote = {
      id: newId,
      title: '',
      content: '',
      createdAt: now,
      updatedAt: now,
      pinned: false,
    };
    // Kept in pending state in memory; not saved until user inputs content or title
    setPendingNote(newNote);
    setActiveNoteId(newId);
    setViewMode('editor');
  };

  const handleBackToList = () => {
    if (pendingNote) {
      // Discard un-entered pending note
      setPendingNote(null);
      setActiveNoteId(normalizedNotes[0]?.id || null);
    } else if (activeNote) {
      // If user cleared out an existing note completely (no title AND no content), prune it on exit
      const hasContent = !isNoteContentEmpty(activeNote.content);
      const hasTitle = activeNote.title.trim().length > 0;
      if (!hasContent && !hasTitle) {
        const remaining = normalizedNotes.filter((n) => n.id !== activeNote.id);
        onUpdateNotes?.(remaining);
        setActiveNoteId(remaining[0]?.id || null);
      }
    }
    setViewMode('list');
  };

  const handleUpdateActiveField = (field, value) => {
    const now = new Date().toISOString();
    if (pendingNote && pendingNote.id === activeNote.id) {
      const updatedPending = { ...pendingNote, [field]: value, updatedAt: now };
      const hasContent = !isNoteContentEmpty(updatedPending.content);
      const hasTitle = updatedPending.title.trim().length > 0;

      if (hasContent || hasTitle) {
        // Save new note at the top now that user entered text
        const updated = [updatedPending, ...normalizedNotes];
        setPendingNote(null);
        onUpdateNotes?.(updated);
      } else {
        setPendingNote(updatedPending);
      }
    } else {
      const editedNote = { ...activeNote, [field]: value, updatedAt: now };
      const updated = [
        editedNote,
        ...normalizedNotes.filter((n) => n.id !== activeNote.id),
      ];
      onUpdateNotes?.(updated);
    }
  };

  const applyFormat = (command) => {
    // Preserve selection range within editor
    let range = null;
    if (typeof window !== 'undefined' && window.getSelection) {
      const sel = window.getSelection();
      if (sel && sel.rangeCount > 0) {
        range = sel.getRangeAt(0);
      }
    }

    if (editorRef.current) {
      editorRef.current.focus({ preventScroll: true });
    }

    if (range && typeof window !== 'undefined' && window.getSelection) {
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
    }

    if (typeof document !== 'undefined' && typeof document.execCommand === 'function') {
      document.execCommand(command, false, null);
      if (editorRef.current) {
        handleUpdateActiveField('content', editorRef.current.innerHTML);
      }
    }
  };

  const getSelectedTextSize = () => {
    if (typeof window === 'undefined' || !window.getSelection) return 'body';
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return 'body';
    let node = sel.anchorNode;
    if (!node) return 'body';
    if (node.nodeType === Node.TEXT_NODE) {
      node = node.parentElement;
    }
    while (node && node !== editorRef.current) {
      const size = node.getAttribute?.('data-size');
      if (size === 'heading') return 'heading';
      if (size === 'subheading') return 'subheading';
      const tag = node.tagName?.toLowerCase();
      if (tag === 'h1' || tag === 'h2') return 'heading';
      if (tag === 'h3' || tag === 'h4' || tag === 'h5' || tag === 'h6') return 'subheading';
      node = node.parentElement;
    }
    return 'body';
  };

  const applyTextSize = (sizeId) => {
    let range = null;
    let sel = null;
    if (typeof window !== 'undefined' && window.getSelection) {
      sel = window.getSelection();
      if (sel && sel.rangeCount > 0) {
        range = sel.getRangeAt(0);
      }
    }

    if (editorRef.current) {
      editorRef.current.focus({ preventScroll: true });
    }

    if (range && sel) {
      sel.removeAllRanges();
      sel.addRange(range);
    }

    if (!range || !editorRef.current || !editorRef.current.contains(range.commonAncestorContainer)) {
      setActiveTextSize(sizeId);
      setIsTextSizeMenuOpen(false);
      return;
    }

    // Expand collapsed range to the word at cursor if possible
    let effectiveRange = range;
    if (range.collapsed) {
      const node = range.startContainer;
      if (node && node.nodeType === 3) {
        const text = node.textContent || '';
        let start = range.startOffset;
        let end = range.startOffset;
        while (start > 0 && /\S/.test(text[start - 1])) start--;
        while (end < text.length && /\S/.test(text[end])) end++;
        if (start < end) {
          const r = document.createRange();
          r.setStart(node, start);
          r.setEnd(node, end);
          effectiveRange = r;
        }
      }
    }

    const cleanSizes = (node) => {
      if (!node) return;
      if (node.nodeType === 1) {
        node.removeAttribute?.('data-size');
        if (/^h[1-6]$/i.test(node.tagName)) {
          const span = document.createElement('span');
          while (node.firstChild) span.appendChild(node.firstChild);
          node.parentNode?.replaceChild(span, node);
        }
      }
      if (node.childNodes) {
        Array.from(node.childNodes).forEach(cleanSizes);
      }
    };

    let parentSizeElem = null;
    let curr = effectiveRange.commonAncestorContainer;
    while (curr && curr !== editorRef.current) {
      if (curr.nodeType === 1 && (curr.hasAttribute('data-size') || /^h[1-6]$/i.test(curr.tagName))) {
        parentSizeElem = curr;
        break;
      }
      curr = curr.parentNode;
    }

    let targetElement = null;

    if (parentSizeElem) {
      const isFull = effectiveRange.toString() === parentSizeElem.textContent || effectiveRange.collapsed;
      if (isFull) {
        if (sizeId === 'body') {
          const parent = parentSizeElem.parentNode;
          while (parentSizeElem.firstChild) {
            parent.insertBefore(parentSizeElem.firstChild, parentSizeElem);
          }
          parentSizeElem.remove();
        } else {
          if (/^h[1-6]$/i.test(parentSizeElem.tagName)) {
            const span = document.createElement('span');
            span.setAttribute('data-size', sizeId);
            while (parentSizeElem.firstChild) {
              span.appendChild(parentSizeElem.firstChild);
            }
            parentSizeElem.parentNode?.replaceChild(span, parentSizeElem);
            targetElement = span;
          } else {
            parentSizeElem.setAttribute('data-size', sizeId);
            targetElement = parentSizeElem;
          }
        }
      } else {
        const existingSize = parentSizeElem.getAttribute?.('data-size') ||
          (/^h[1-2]$/i.test(parentSizeElem.tagName) ? 'heading' : 'subheading');

        if (effectiveRange.startContainer === effectiveRange.endContainer && effectiveRange.startContainer.nodeType === Node.TEXT_NODE) {
          const textNode = effectiveRange.startContainer;
          const start = effectiveRange.startOffset;
          const end = effectiveRange.endOffset;

          const mid = textNode.splitText(start);
          const post = mid.splitText(end - start);

          const parent = parentSizeElem.parentNode;
          const nextSibling = parentSizeElem.nextSibling;

          if (post.textContent) {
            const postSpan = document.createElement('span');
            postSpan.setAttribute('data-size', existingSize);
            postSpan.appendChild(post);
            parent.insertBefore(postSpan, nextSibling);
          }

          if (sizeId === 'body') {
            parent.insertBefore(mid, post.parentNode ? post.parentNode : nextSibling);
          } else {
            const midSpan = document.createElement('span');
            midSpan.setAttribute('data-size', sizeId);
            midSpan.appendChild(mid);
            parent.insertBefore(midSpan, post.parentNode ? post.parentNode : nextSibling);
            targetElement = midSpan;
          }

          if (!textNode.textContent) {
            parentSizeElem.remove();
          }
        } else {
          const frag = effectiveRange.extractContents();
          cleanSizes(frag);
          if (sizeId === 'body') {
            effectiveRange.insertNode(frag);
          } else {
            const span = document.createElement('span');
            span.setAttribute('data-size', sizeId);
            span.appendChild(frag);
            effectiveRange.insertNode(span);
            targetElement = span;
          }
        }
      }
    } else {
      if (sizeId === 'body') {
        const frag = effectiveRange.extractContents();
        cleanSizes(frag);
        effectiveRange.insertNode(frag);
      } else {
        const frag = effectiveRange.extractContents();
        cleanSizes(frag);
        const span = document.createElement('span');
        span.setAttribute('data-size', sizeId);
        span.appendChild(frag);
        effectiveRange.insertNode(span);
        targetElement = span;
      }
    }

    if (editorRef.current) {
      const emptySpans = editorRef.current.querySelectorAll('span:empty');
      emptySpans.forEach((s) => s.remove());
      handleUpdateActiveField('content', editorRef.current.innerHTML);
    }

    if (sel && targetElement) {
      try {
        const newRange = document.createRange();
        newRange.selectNodeContents(targetElement);
        sel.removeAllRanges();
        sel.addRange(newRange);
      } catch {
        // Range restoration optional
      }
    }

    setActiveTextSize(sizeId);
    setIsTextSizeMenuOpen(false);
  };

  const handleEditorKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      if (typeof window === 'undefined' || !window.getSelection) return;
      const sel = window.getSelection();
      if (!sel || sel.rangeCount === 0) return;
      const range = sel.getRangeAt(0);

      // Check if cursor is inside a data-size or heading element
      let sizeElem = null;
      let curr = range.startContainer;
      while (curr && curr !== editorRef.current) {
        if (curr.nodeType === 1 && (curr.hasAttribute?.('data-size') || /^h[1-6]$/i.test(curr.tagName))) {
          sizeElem = curr;
          break;
        }
        curr = curr.parentNode;
      }

      if (!sizeElem) return; // Normal text, let browser handle naturally

      e.preventDefault();

      const isAtEnd = (range.startContainer === sizeElem.lastChild || range.startContainer === sizeElem) &&
        (range.startOffset === (range.startContainer.textContent?.length || 0));

      if (isAtEnd) {
        const br = document.createElement('br');
        sizeElem.parentNode.insertBefore(br, sizeElem.nextSibling);

        const newRange = document.createRange();
        newRange.setStartAfter(br);
        newRange.collapse(true);
        sel.removeAllRanges();
        sel.addRange(newRange);
      } else if (range.startContainer.nodeType === Node.TEXT_NODE) {
        const textNode = range.startContainer;
        const postText = textNode.splitText(range.startOffset);
        const br = document.createElement('br');
        sizeElem.parentNode.insertBefore(br, sizeElem.nextSibling);
        sizeElem.parentNode.insertBefore(postText, br.nextSibling);

        const newRange = document.createRange();
        newRange.setStart(postText, 0);
        newRange.collapse(true);
        sel.removeAllRanges();
        sel.addRange(newRange);
      }

      if (editorRef.current) {
        handleUpdateActiveField('content', editorRef.current.innerHTML);
      }
    }
  };

  const handlePasteContent = (e) => {
    e.preventDefault();
    const clipboardData = e.clipboardData;
    if (!clipboardData) return;

    const html = clipboardData.getData('text/html');
    const text = clipboardData.getData('text/plain');

    if (html) {
      const sanitized = sanitizeRichNoteHtml(html);
      if (typeof document !== 'undefined' && typeof document.execCommand === 'function') {
        document.execCommand('insertHTML', false, sanitized);
      } else if (editorRef.current) {
        editorRef.current.innerHTML += sanitized;
      }
    } else if (text) {
      if (typeof document !== 'undefined' && typeof document.execCommand === 'function') {
        document.execCommand('insertText', false, text);
      } else if (editorRef.current) {
        editorRef.current.innerText += text;
      }
    }

    if (editorRef.current) {
      handleUpdateActiveField('content', editorRef.current.innerHTML);
    }
  };

  const handleTogglePin = (id, e) => {
    if (e && typeof e.stopPropagation === 'function') {
      e.stopPropagation();
    }
    if (pendingNote && pendingNote.id === id) {
      setPendingNote({ ...pendingNote, pinned: !pendingNote.pinned });
      return;
    }
    const updated = normalizedNotes.map((n) =>
      n.id === id ? { ...n, pinned: !n.pinned } : n
    );
    onUpdateNotes?.(updated);
  };

  const handleDeleteActive = () => {
    if (!activeNote) return;
    if (pendingNote && pendingNote.id === activeNote.id) {
      setPendingNote(null);
      setActiveNoteId(normalizedNotes[0]?.id || null);
      setViewMode('list');
      return;
    }
    const remaining = normalizedNotes.filter((n) => n.id !== activeNote.id);
    setActiveNoteId(remaining[0]?.id || null);
    setViewMode('list');
    onUpdateNotes?.(remaining);
  };

  const handleSelectSortBy = (nextMode) => {
    setSortBy(nextMode);
    setIsSortMenuOpen(false);
  };

  const currentSortLabel = SORT_MODES.find((m) => m.id === sortBy)?.label || 'Recent';

  const filteredAndSortedNotes = useMemo(() => {
    const filtered = searchQuery.trim()
      ? normalizedNotes.filter((n) => {
          const q = searchQuery.toLowerCase();
          const cleanTitle = (n.title || '').toLowerCase();
          const cleanContent = extractPlainTextFromHtml(n.content || '').toLowerCase();
          return cleanTitle.includes(q) || cleanContent.includes(q);
        })
      : normalizedNotes;

    // Pinned notes sort to the top; sort within each tier by selected mode & direction
    return [...filtered].sort((a, b) => {
      const aPinned = Boolean(a.pinned);
      const bPinned = Boolean(b.pinned);
      if (aPinned !== bPinned) return aPinned ? -1 : 1;

      if (sortBy === 'alpha') {
        const aTitle = (a.title || 'Untitled Note').toLowerCase();
        const bTitle = (b.title || 'Untitled Note').toLowerCase();
        const cmp = aTitle.localeCompare(bTitle);
        return sortDir === 'desc' ? cmp : -cmp;
      }

      if (sortBy === 'date') {
        const aTime = new Date(a.createdAt || a.updatedAt || 0).getTime() || 0;
        const bTime = new Date(b.createdAt || b.updatedAt || 0).getTime() || 0;
        if (aTime !== bTime) {
          return sortDir === 'desc' ? bTime - aTime : aTime - bTime;
        }
        return 0;
      }

      // 'recent': most recently edited/made first when desc
      const aTime = new Date(a.updatedAt || 0).getTime() || 0;
      const bTime = new Date(b.updatedAt || 0).getTime() || 0;
      if (aTime !== bTime) {
        return sortDir === 'desc' ? bTime - aTime : aTime - bTime;
      }
      return 0;
    });
  }, [normalizedNotes, searchQuery, sortBy, sortDir]);

  return (
    <div ref={cardRef} className="w-full rounded-xl bg-dnd-card shadow-sm p-3">
      {/* List View */}
      <div
        className={`grid transition-[grid-template-rows,opacity] duration-300 ease-in-out ${
          viewMode === 'list' ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0 pointer-events-none'
        }`}
      >
        <div className="overflow-hidden space-y-2.5">
          {/* Navigation, Sort & Search Bar Container */}
          <div className="flex items-center gap-1.5">
            <div className="relative flex-1 min-w-0">
              <Search size={11} className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                aria-label="Search notes"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search notes..."
                tabIndex={viewMode === 'list' ? 0 : -1}
                className="w-full pl-6 pr-2.5 py-0.5 rounded-lg bg-dnd-panel/60 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-white/20 transition-colors"
              />
            </div>

            {/* Left Button: Sort Direction (ArrowDown = desc, ArrowUp = asc) */}
            <button
              type="button"
              onClick={() => setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'))}
              aria-label={`Toggle sort direction (${sortDir === 'desc' ? 'Descending' : 'Ascending'})`}
              title={sortDir === 'desc' ? 'Sorting Top to Bottom (click for Bottom to Top)' : 'Sorting Bottom to Top (click for Top to Bottom)'}
              tabIndex={viewMode === 'list' ? 0 : -1}
              className="flex items-center justify-center p-1.5 rounded-lg bg-dnd-panel/60 hover:bg-dnd-hover text-slate-300 hover:text-dnd-gold transition-colors shrink-0 cursor-pointer"
            >
              {sortDir === 'desc' ? <ArrowDown size={13} /> : <ArrowUp size={13} />}
            </button>

            {/* Right Button: Sort By Dropdown with ArrowDownWideNarrow icon */}
            <div className="relative shrink-0" ref={sortMenuRef}>
              <button
                type="button"
                onClick={() => setIsSortMenuOpen((prev) => !prev)}
                aria-label="Sort By"
                title={`Sort By: ${currentSortLabel}`}
                tabIndex={viewMode === 'list' ? 0 : -1}
                className="flex items-center gap-1 px-2 py-1 rounded-lg bg-dnd-panel/60 hover:bg-dnd-hover text-slate-300 hover:text-dnd-ivory text-[11px] font-medium transition-colors cursor-pointer"
              >
                <ArrowDownWideNarrow size={11} className="text-dnd-gold shrink-0" />
                <span className="text-slate-200">Sort By</span>
                <ChevronDown size={10} className={`text-slate-400 transition-transform ${isSortMenuOpen ? 'rotate-180' : ''}`} />
              </button>

              <FloatingLayer
                anchorRef={sortMenuRef}
                open={isSortMenuOpen}
                align="right"
                gap={6}
                className={`py-1 ${DROPDOWN_SURFACE_CLASS} min-w-[120px]`}
              >
                  {SORT_MODES.map((mode) => {
                    const isSelected = sortBy === mode.id;
                    return (
                      <button
                        key={mode.id}
                        type="button"
                        aria-label={`Sort by ${mode.label}`}
                        onClick={() => handleSelectSortBy(mode.id)}
                        className={`w-full text-left px-3 py-1.5 text-[11px] font-medium transition-colors cursor-pointer ${
                          isSelected
                            ? 'text-dnd-gold font-bold bg-dnd-panel/60'
                            : 'text-slate-300 hover:text-dnd-ivory hover:bg-dnd-hover'
                        }`}
                      >
                        {mode.label}
                      </button>
                    );
                  })}
              </FloatingLayer>
            </div>

            <button
              type="button"
              onClick={handleAddNote}
              aria-label="New Note"
              tabIndex={viewMode === 'list' ? 0 : -1}
              className="flex items-center space-x-1 px-2 py-1 rounded-lg bg-dnd-panel/60 hover:bg-dnd-hover text-dnd-gold hover:text-dnd-gold-light text-xs transition-colors shrink-0 cursor-pointer"
            >
              <Plus size={11} />
              <span className="text-[11px]">New Note</span>
            </button>
          </div>

          {/* Notes Grid / Stack */}
          <div ref={listScrollRef} className="space-y-1.5 max-h-[420px] overflow-y-auto custom-scroll -m-0.5 p-0.5">
            {normalizedNotes.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500 bg-dnd-panel/60 rounded-lg shadow-sm">
                No Notes
              </div>
            ) : filteredAndSortedNotes.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500 bg-dnd-panel/60 rounded-lg shadow-sm">
                No notes match &ldquo;{searchQuery}&rdquo;
              </div>
            ) : (
              filteredAndSortedNotes.map((note) => {
                const plain = extractPlainTextFromHtml(note.content || '');
                const snippet = plain ? plain.replace(/\n+/g, ' ') : 'No additional text';
                const isPinned = Boolean(note.pinned);
                return (
                  <div
                    key={note.id}
                    onClick={() => handleSelectNote(note.id)}
                    role="button"
                    tabIndex={viewMode === 'list' ? 0 : -1}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleSelectNote(note.id);
                      }
                    }}
                    className="w-full text-left p-3 rounded-lg transition-colors shadow-sm block bg-dnd-panel/60 hover:bg-dnd-panel/90 cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <h4 className="text-xs font-semibold text-dnd-ivory truncate min-w-0">
                        {note.title || 'Untitled Note'}
                      </h4>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="text-[10px] text-slate-400">
                          {note.updatedAt ? new Date(note.updatedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : ''}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => handleTogglePin(note.id, e)}
                          aria-label={isPinned ? `Unpin note ${note.title}` : `Pin note ${note.title}`}
                          title={isPinned ? 'Unpin note' : 'Pin note to top'}
                          tabIndex={viewMode === 'list' ? 0 : -1}
                          className={`p-1 rounded transition-colors ${
                            isPinned
                              ? 'text-dnd-gold hover:text-dnd-gold-light'
                              : 'text-slate-500 hover:text-slate-300'
                          }`}
                        >
                          <Pin size={12} className={isPinned ? 'fill-dnd-gold rotate-45' : ''} />
                        </button>
                      </div>
                    </div>
                    <p className="text-[11px] text-slate-400 line-clamp-2 leading-relaxed">
                      {snippet}
                    </p>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Document Canvas View (Editor) */}
      <div
        className={`grid transition-[grid-template-rows,opacity] duration-300 ease-in-out ${
          viewMode === 'editor' ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0 pointer-events-none'
        }`}
      >
        <div className="overflow-hidden space-y-2.5 p-1 -m-1">
          {/* 1. Header Toolbar */}
          <div className="flex items-center justify-between gap-2 text-xs pb-0.5">
            <button
              type="button"
              onClick={handleBackToList}
              aria-label="All Notes"
              tabIndex={viewMode === 'editor' ? 0 : -1}
              className="flex items-center gap-1 px-2 py-1 -ml-1 rounded-md text-slate-300 hover:text-dnd-gold hover:bg-dnd-hover transition-colors font-medium"
            >
              <ChevronLeft size={14} />
              <span>All Notes ({normalizedNotes.length})</span>
            </button>

            <div className="flex items-center gap-1.5 p-0.5 -m-0.5">
              <button
                type="button"
                onClick={(e) => handleTogglePin(activeNote?.id, e)}
                aria-label={activeNote?.pinned ? `Unpin note ${activeNote?.title || 'Note'}` : `Pin note ${activeNote?.title || 'Note'}`}
                title={activeNote?.pinned ? 'Unpin note' : 'Pin note to top'}
                tabIndex={viewMode === 'editor' ? 0 : -1}
                className={`p-1.5 rounded-md transition-colors ${
                  activeNote?.pinned
                    ? 'text-dnd-gold hover:text-dnd-gold-light'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-dnd-hover'
                }`}
              >
                <Pin size={13} className={activeNote?.pinned ? 'fill-dnd-gold rotate-45' : ''} />
              </button>

              <NoteDeleteButton
                title={activeNote?.title || 'Untitled'}
                onDelete={handleDeleteActive}
              />
            </div>
          </div>

          {/* 2. Note Title Container (Dark Inset bg-dnd-panel/60) */}
          <div className="w-full px-3 py-2.5 rounded-lg bg-dnd-panel/60 shadow-sm flex items-center justify-between gap-2">
            <input
              type="text"
              id="note-title"
              aria-label="Note Title"
              value={activeNote?.title || ''}
              onChange={(e) => handleUpdateActiveField('title', e.target.value)}
              placeholder="Note Title"
              tabIndex={viewMode === 'editor' ? 0 : -1}
              className="w-full bg-transparent text-[1.05rem] font-bold text-dnd-ivory placeholder-slate-500 focus:outline-none transition-colors"
            />
          </div>

          {/* 3. Note Content Body Container (Dark Inset bg-dnd-panel/60) */}
          <div className="w-full p-3 rounded-lg bg-dnd-panel/60 shadow-sm space-y-2">
            {/* Formatting Toolbar */}
            <div className="flex items-center gap-1 pb-1 border-b border-white/5">
              {/* Text Size Dropdown (Heading, Subheading, Body) */}
              <div className="relative" ref={textSizeMenuRef}>
                <button
                  type="button"
                  aria-label="Text size"
                  title="Text size"
                  tabIndex={viewMode === 'editor' ? 0 : -1}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    setActiveTextSize(getSelectedTextSize());
                    setIsTextSizeMenuOpen((prev) => !prev);
                  }}
                  className="flex items-center gap-1 px-1.5 py-0.5 rounded text-slate-300 hover:text-dnd-ivory hover:bg-white/5 text-[11px] font-medium transition-colors cursor-pointer"
                >
                  <Heading size={12} className="text-dnd-gold shrink-0" />
                  <span className="text-slate-200">Text Size</span>
                  <ChevronDown size={10} className={`text-slate-400 transition-transform ${isTextSizeMenuOpen ? 'rotate-180' : ''}`} />
                </button>

                <FloatingLayer
                  anchorRef={textSizeMenuRef}
                  open={isTextSizeMenuOpen}
                  align="left"
                  gap={6}
                  className={`py-1 ${DROPDOWN_SURFACE_CLASS} min-w-[125px]`}
                >
                    {TEXT_SIZES.map((size) => {
                      const isSelected = activeTextSize === size.id;
                      return (
                        <button
                          key={size.id}
                          type="button"
                          aria-label={`Format as ${size.label}`}
                          onMouseDown={(e) => {
                            e.preventDefault();
                            applyTextSize(size.id);
                          }}
                          className={`w-full text-left px-2.5 py-1.5 text-xs flex items-center justify-between transition-colors cursor-pointer ${
                            isSelected ? 'text-dnd-gold bg-dnd-panel/80 font-bold' : 'text-slate-300 hover:text-dnd-ivory hover:bg-dnd-hover'
                          }`}
                        >
                          <span className={size.previewClass}>{size.label}</span>
                          {isSelected && <Check size={11} className="text-dnd-gold shrink-0 ml-1" />}
                        </button>
                      );
                    })}
                </FloatingLayer>
              </div>

              {/* Vertical Divider */}
              <div className="h-3 w-px bg-white/10 mx-0.5" />

              <button
                type="button"
                aria-label="Bold"
                title="Bold (Ctrl+B)"
                tabIndex={viewMode === 'editor' ? 0 : -1}
                onMouseDown={(e) => {
                  e.preventDefault();
                  applyFormat('bold');
                }}
                className="p-1 rounded text-slate-400 hover:text-dnd-ivory hover:bg-white/5 transition-colors"
              >
                <Bold size={13} />
              </button>
              <button
                type="button"
                aria-label="Italic"
                title="Italic (Ctrl+I)"
                tabIndex={viewMode === 'editor' ? 0 : -1}
                onMouseDown={(e) => {
                  e.preventDefault();
                  applyFormat('italic');
                }}
                className="p-1 rounded text-slate-400 hover:text-dnd-ivory hover:bg-white/5 transition-colors"
              >
                <Italic size={13} />
              </button>
              <button
                type="button"
                aria-label="Underline"
                title="Underline (Ctrl+U)"
                tabIndex={viewMode === 'editor' ? 0 : -1}
                onMouseDown={(e) => {
                  e.preventDefault();
                  applyFormat('underline');
                }}
                className="p-1 rounded text-slate-400 hover:text-dnd-ivory hover:bg-white/5 transition-colors"
              >
                <Underline size={13} />
              </button>
              <button
                type="button"
                aria-label="Strikethrough"
                title="Strikethrough"
                tabIndex={viewMode === 'editor' ? 0 : -1}
                onMouseDown={(e) => {
                  e.preventDefault();
                  applyFormat('strikeThrough');
                }}
                className="p-1 rounded text-slate-400 hover:text-dnd-ivory hover:bg-white/5 transition-colors"
              >
                <Strikethrough size={13} />
              </button>
            </div>

            {/* Rich ContentEditable Editor Canvas. The box around it animates its height, so a new
                line eases the card open instead of snapping (no watchKey: it follows the editor's size). */}
            <SmoothSize data-testid="note-editor-size" duration={160}>
            <div
              ref={editorRef}
              id="note-content"
              role="textbox"
              aria-label="Note Content"
              contentEditable
              draggable={false}
              tabIndex={viewMode === 'editor' ? 0 : -1}
              onDragStart={(e) => e.preventDefault()}
              suppressContentEditableWarning
              onInput={(e) => {
                const html = e.currentTarget.innerHTML ?? e.target.innerHTML;
                handleUpdateActiveField('content', html);
              }}
              onPaste={handlePasteContent}
              onKeyDown={handleEditorKeyDown}
              data-placeholder="Start writing campaign notes, quest logs, NPC details, reminders, or session recaps..."
              className="w-full bg-transparent text-xs font-light text-slate-200 leading-relaxed focus:outline-none custom-scroll min-h-[140px] max-h-[500px] overflow-y-auto whitespace-pre-wrap break-words empty:before:content-[attr(data-placeholder)] empty:before:text-slate-500 empty:before:pointer-events-none select-text"
            />
            </SmoothSize>

            {/* Content Footer Status */}
            <div className="pt-2 border-t border-white/5 flex items-center justify-between text-[10px] text-slate-400">
              <span className="flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block" />
                <span>Auto-saved to cloud</span>
              </span>
              <span className="text-slate-400">
                {activeNote?.updatedAt ? new Date(activeNote.updatedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : ''}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
