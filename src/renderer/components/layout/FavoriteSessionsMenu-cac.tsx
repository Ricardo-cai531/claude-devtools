// region CAC favorite sessions
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { useStore } from '@renderer/store';
import { getCacCliProviderDisplayName } from '@shared/utils/cliProviderDisplay-cac';
import { Clock, ExternalLink, Loader2, Star, Trash2, X } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';

import type { FavoriteSessionEntry } from '@shared/types';

function formatFavoriteTime(timestamp: number): string {
  const diffMs = Math.max(Date.now() - timestamp, 0);
  const minutes = Math.floor(diffMs / 60_000);
  if (minutes < 1) return 'now';
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months}mo`;
  return `${Math.floor(months / 12)}y`;
}

function favoriteTitle(favorite: FavoriteSessionEntry): string {
  return favorite.label?.trim() || favorite.sessionId;
}

function favoriteProjectLabel(favorite: FavoriteSessionEntry): string {
  return favorite.projectName?.trim() || favorite.projectPath?.trim() || favorite.projectId;
}

export const FavoriteSessionsMenu = (): React.JSX.Element => {
  const {
    favoriteSessions,
    favoriteSessionsLoading,
    favoriteSessionsError,
    loadFavoriteSessions,
    refreshFavoriteSessions,
    openFavoriteSession,
    removeFavoriteSession,
  } = useStore(
    useShallow((s) => ({
      favoriteSessions: s.favoriteSessions,
      favoriteSessionsLoading: s.favoriteSessionsLoading,
      favoriteSessionsError: s.favoriteSessionsError,
      loadFavoriteSessions: s.loadFavoriteSessions,
      refreshFavoriteSessions: s.refreshFavoriteSessions,
      openFavoriteSession: s.openFavoriteSession,
      removeFavoriteSession: s.removeFavoriteSession,
    }))
  );

  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [hover, setHover] = useState(false);
  const [manageMode, setManageMode] = useState(false);
  const [position, setPosition] = useState<{ top: number; right: number } | null>(null);

  const sortedFavorites = useMemo(
    () => [...favoriteSessions].sort((a, b) => b.favoritedAt - a.favoritedAt),
    [favoriteSessions]
  );
  const unavailableCount = sortedFavorites.filter((favorite) => favorite.unavailable).length;

  useEffect(() => {
    if (!open) return;
    void loadFavoriteSessions();
    void refreshFavoriteSessions();
  }, [open, loadFavoriteSessions, refreshFavoriteSessions]);

  useEffect(() => {
    if (!open) return;
    const rect = buttonRef.current?.getBoundingClientRect();
    if (!rect) return;
    setPosition({
      top: rect.bottom + 8,
      right: Math.max(window.innerWidth - rect.right, 8),
    });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleMouseDown = (event: MouseEvent): void => {
      const target = event.target as Node;
      if (buttonRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      setOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleMouseDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const handleOpenFavorite =
    (favorite: FavoriteSessionEntry) =>
    (event: React.MouseEvent): void => {
      if (favorite.unavailable) return;
      openFavoriteSession(favorite, { forceNewTab: event.ctrlKey || event.metaKey });
      setOpen(false);
    };

  const handleRemoveFavorite =
    (favorite: FavoriteSessionEntry) =>
    (event: React.MouseEvent): void => {
      event.stopPropagation();
      void removeFavoriteSession(favorite);
    };

  const handleRemoveUnavailable = (): void => {
    for (const favorite of sortedFavorites) {
      if (favorite.unavailable) {
        void removeFavoriteSession(favorite);
      }
    }
  };

  return (
    <>
      <button
        ref={buttonRef}
        onClick={() => {
          setOpen((value) => !value);
          setManageMode(false);
        }}
        onMouseEnter={() => setHover(true)}
        onMouseLeave={() => setHover(false)}
        className="relative rounded-md p-2 transition-colors"
        style={{
          color: hover || open ? 'var(--color-text)' : 'var(--color-text-muted)',
          backgroundColor: hover || open ? 'var(--color-surface-raised)' : 'transparent',
        }}
        title="Favorite sessions"
      >
        <Star className={favoriteSessions.length > 0 ? 'size-4 fill-amber-400 text-amber-400' : 'size-4'} />
        {favoriteSessions.length > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-[16px] min-w-[16px] items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-medium text-white">
            {favoriteSessions.length > 9 ? '9+' : favoriteSessions.length}
          </span>
        )}
      </button>

      {open &&
        position &&
        createPortal(
          <div
            ref={menuRef}
            className="fixed z-50 w-[340px] overflow-hidden rounded-md border shadow-xl"
            style={{
              top: position.top,
              right: position.right,
              backgroundColor: 'var(--color-surface-overlay)',
              borderColor: 'var(--color-border-emphasis)',
              color: 'var(--color-text)',
            }}
          >
            <div className="flex h-10 items-center justify-between border-b px-3" style={{ borderColor: 'var(--color-border)' }}>
              <div className="flex items-center gap-2 text-sm font-medium">
                <Star className="size-4 fill-amber-400 text-amber-400" />
                <span>{manageMode ? 'Manage Favorites' : 'Favorite Sessions'}</span>
              </div>
              <div className="flex items-center gap-1">
                {unavailableCount > 0 && manageMode && (
                  <button
                    onClick={handleRemoveUnavailable}
                    className="rounded px-2 py-1 text-xs transition-colors hover:bg-[var(--color-surface-raised)]"
                    style={{ color: 'var(--color-text-muted)' }}
                  >
                    Clean
                  </button>
                )}
                <button
                  onClick={() => setManageMode((value) => !value)}
                  className="rounded px-2 py-1 text-xs transition-colors hover:bg-[var(--color-surface-raised)]"
                  style={{ color: 'var(--color-text-muted)' }}
                >
                  {manageMode ? 'Done' : 'Manage'}
                </button>
                <button
                  onClick={() => setOpen(false)}
                  className="rounded p-1 transition-colors hover:bg-[var(--color-surface-raised)]"
                  title="Close"
                >
                  <X className="size-4" />
                </button>
              </div>
            </div>

            <div className="max-h-[420px] overflow-y-auto py-1">
              {favoriteSessionsLoading && sortedFavorites.length === 0 && (
                <div className="flex items-center gap-2 px-3 py-6 text-sm" style={{ color: 'var(--color-text-muted)' }}>
                  <Loader2 className="size-4 animate-spin" />
                  Loading favorites
                </div>
              )}

              {favoriteSessionsError && (
                <div className="px-3 py-3 text-sm" style={{ color: 'rgb(248, 113, 113)' }}>
                  {favoriteSessionsError}
                </div>
              )}

              {!favoriteSessionsLoading && sortedFavorites.length === 0 && !favoriteSessionsError && (
                <div className="px-3 py-8 text-center text-sm" style={{ color: 'var(--color-text-muted)' }}>
                  No favorite sessions yet
                </div>
              )}

              {sortedFavorites.map((favorite) => (
                <button
                  key={`${favorite.cliType}:${favorite.projectId}:${favorite.sessionId}`}
                  onClick={handleOpenFavorite(favorite)}
                  disabled={favorite.unavailable}
                  className="flex w-full items-center gap-3 px-3 py-2 text-left transition-colors hover:bg-[var(--color-surface-raised)] disabled:cursor-default"
                  style={{ opacity: favorite.unavailable ? 0.55 : 1 }}
                >
                  <Star className="size-4 shrink-0 fill-amber-400 text-amber-400" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{favoriteTitle(favorite)}</span>
                    <span className="mt-0.5 flex min-w-0 items-center gap-1.5 text-[11px]" style={{ color: 'var(--color-text-muted)' }}>
                      <span className="truncate">{favoriteProjectLabel(favorite)}</span>
                      <span>{getCacCliProviderDisplayName(favorite.cliType)}</span>
                      <Clock className="size-3 shrink-0" />
                      <span className="shrink-0">{formatFavoriteTime(favorite.favoritedAt)}</span>
                      {favorite.unavailable && <span className="shrink-0 text-red-400">Unavailable</span>}
                    </span>
                  </span>
                  {manageMode ? (
                    <span
                      role="button"
                      tabIndex={0}
                      onClick={handleRemoveFavorite(favorite)}
                      className="rounded p-1 transition-colors hover:bg-[var(--color-surface)]"
                      title="Remove favorite"
                    >
                      <Trash2 className="size-4" />
                    </span>
                  ) : (
                    <ExternalLink className="size-4 shrink-0" style={{ color: 'var(--color-text-muted)' }} />
                  )}
                </button>
              ))}
            </div>
          </div>,
          document.body
        )}
    </>
  );
};
// endregion CAC
