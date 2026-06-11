/**
 * CliSelector - Dropdown to select CLI provider.
 *
 * Shows all available providers and allows switching between them.
 * Displays the current provider's displayName.
 */

import { useEffect, useState } from 'react';

import { useStore } from '@renderer/store';
import { DEFAULT_CLI_TYPE } from '@shared/types';
import { getCacCliProviderDisplayName } from '@shared/utils/cliProviderDisplay-cac';
import type { CliType } from '@shared/types';

// region CAC web runtime UI initialization
const FALLBACK_PROVIDERS = [
  { id: 'claude-code' as CliType, displayName: 'Claude Code' },
  { id: 'codeagent' as CliType, displayName: 'CodeAgent' },
  { id: 'opencode' as CliType, displayName: 'OpenCode' },
];
// endregion CAC

export function CliSelector() {
  const {
    selectedCliType,
    availableProviders,
    providersLoading,
    // region CAC web runtime UI initialization
    providersError,
    // endregion CAC
    fetchProviders,
    setSelectedCliType,
  } = useStore();
  const [isOpen, setIsOpen] = useState(false);

  // Fetch providers on mount
  useEffect(() => {
    void fetchProviders();
  }, [fetchProviders]);

  // region CAC web runtime UI initialization
  const providers = availableProviders.length > 0 ? availableProviders : FALLBACK_PROVIDERS;
  const currentProvider = providers.find((p) => p.id === selectedCliType);
  // endregion CAC
  const displayName = currentProvider?.displayName ?? getCacCliProviderDisplayName(selectedCliType);

  const handleSelect = (cliType: CliType) => {
    setSelectedCliType(cliType);
    setIsOpen(false);
  };

  // region CAC web runtime UI initialization
  const selectorContainerClass = 'relative shrink-0';
  const selectorContainerStyle = { minWidth: '9.5rem' };
  const selectorButtonClass =
    'flex w-full items-center justify-between gap-2 rounded-md border border-border bg-surface-raised px-3 py-1.5 text-sm transition-colors hover:bg-surface-overlay';
  const selectorLabelClass = 'whitespace-nowrap text-text';
  const providerItemClass =
    'w-full whitespace-nowrap px-3 py-2 text-left text-sm transition-colors';
  // endregion CAC

  return (
    <div className={selectorContainerClass} style={selectorContainerStyle}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={selectorButtonClass}
        title={providersError ? `Provider loading failed: ${providersError}` : `Current provider: ${displayName}`}
      >
        <span className={selectorLabelClass}>{providersLoading ? 'Loading CLI...' : displayName}</span>
        {providersError && (
          <span className="size-1.5 rounded-full bg-red-400" aria-label="Provider loading failed" />
        )}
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
            {/* region CAC web runtime UI initialization */}
            {providersError && (
              <div className="border-b border-border px-3 py-2">
                <p className="mb-1 text-xs text-red-400">{providersError}</p>
                <button
                  type="button"
                  onClick={() => void fetchProviders()}
                  className="text-xs text-text-muted transition-colors hover:text-text"
                >
                  Retry loading providers
                </button>
              </div>
            )}
            {/* endregion CAC */}
            {providers.map((provider) => (
              <button
                key={provider.id}
                onClick={() => handleSelect(provider.id)}
                className={`${providerItemClass} ${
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
