/**
 * CliSelector - Dropdown to select CLI provider.
 *
 * Shows all available providers and allows switching between them.
 * Displays the current provider's displayName.
 */

import { useStore } from '@renderer/store';
import { DEFAULT_CLI_TYPE } from '@shared/types';
import type { CliType } from '@shared/types';
import { useEffect, useState } from 'react';

export function CliSelector() {
  const {
    selectedCliType,
    availableProviders,
    providersLoading,
    fetchProviders,
    setSelectedCliType,
  } = useStore();
  const [isOpen, setIsOpen] = useState(false);

  // Fetch providers on mount
  useEffect(() => {
    void fetchProviders();
  }, [fetchProviders]);

  const currentProvider = availableProviders.find((p) => p.id === selectedCliType);
  const displayName = currentProvider?.displayName ?? 'Claude Code';

  const handleSelect = (cliType: CliType) => {
    setSelectedCliType(cliType);
    setIsOpen(false);
  };

  if (providersLoading || availableProviders.length <= 1) {
    // Don't show selector if only one provider is available
    return null;
  }

  return (
    <div className="relative">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 rounded-md border border-border bg-surface-raised px-3 py-1.5 text-sm transition-colors hover:bg-surface-overlay"
        title={`Current provider: ${displayName}`}
      >
        <span className="text-text">{displayName}</span>
        <svg
          className={`h-4 w-4 text-text-muted transition-transform ${isOpen ? 'rotate-180' : ''}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {isOpen && (
        <>
          {/* Backdrop */}
          <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} />

          {/* Dropdown */}
          <div className="absolute left-0 top-full z-50 mt-1 w-48 overflow-hidden rounded-md border border-border bg-surface-raised shadow-lg">
            {availableProviders.map((provider) => (
              <button
                key={provider.id}
                onClick={() => handleSelect(provider.id)}
                className={`w-full px-3 py-2 text-left text-sm transition-colors ${
                  provider.id === selectedCliType
                    ? 'bg-surface-overlay text-text'
                    : 'text-text-secondary hover:bg-surface-overlay hover:text-text'
                }`}
              >
                {provider.displayName}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
