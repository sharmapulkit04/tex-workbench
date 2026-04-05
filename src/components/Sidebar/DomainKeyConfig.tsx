import React, { useState } from 'react';
import { DomainKeyResponse } from '../../types';
import { bridge } from '../../bridge';
import { useAppDispatch } from '../../context/AppContext';

interface DomainKeyConfigProps {
  domainKeys: DomainKeyResponse[];
}

export const DomainKeyConfig: React.FC<DomainKeyConfigProps> = ({ domainKeys }) => {
  const dispatch = useAppDispatch();
  const [isExpanded, setIsExpanded] = useState(false);
  const [newKeyName, setNewKeyName] = useState('');
  const [newAliases, setNewAliases] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  const [isBusy, setIsBusy] = useState(false);

  const refreshTraces = async () => {
    setIsBusy(true);
    try {
      await bridge.reExtractDomainKeys();
      const traces = await bridge.listTraces();
      dispatch({ type: 'SET_TRACES', traces });
    } catch (err: any) {
      console.error('Re-extraction failed:', err);
    } finally {
      setIsBusy(false);
    }
  };

  const handleAddKey = async () => {
    const keyName = newKeyName.trim();
    if (!keyName) return;

    try {
      const aliases = newAliases
        .split(',')
        .map((a) => a.trim())
        .filter(Boolean);
      const result = await bridge.addDomainKey({ key_name: keyName, aliases });
      dispatch({ type: 'ADD_DOMAIN_KEY', key: result });
      setNewKeyName('');
      setNewAliases('');
      setIsAdding(false);
      await refreshTraces();
    } catch (err: any) {
      console.error('Failed to add domain key:', err);
    }
  };

  const handleRemoveKey = async (keyName: string) => {
    try {
      await bridge.removeDomainKey(keyName);
      dispatch({ type: 'REMOVE_DOMAIN_KEY', keyName });
      await refreshTraces();
    } catch (err: any) {
      console.error('Failed to remove domain key:', err);
    }
  };

  if (!isExpanded) {
    return (
      <div
        style={{
          padding: '6px 12px',
          borderBottom: '0.5px solid var(--border-subtle)',
          flexShrink: 0,
        }}
      >
        <button
          onClick={() => setIsExpanded(true)}
          style={{
            fontSize: 11,
            color: 'var(--text-secondary)',
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            padding: 0,
            fontFamily: 'var(--font-sans)',
          }}
          title="Configure domain keys for grouping and tagging"
        >
          Domain Keys ({domainKeys.length})
        </button>
      </div>
    );
  }

  return (
    <div
      style={{
        padding: '10px 12px',
        borderBottom: '0.5px solid var(--border-subtle)',
        flexShrink: 0,
        fontFamily: 'var(--font-sans)',
      }}
    >
      {/* Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 8,
        }}
      >
        <button
          onClick={() => setIsExpanded(false)}
          style={{
            fontSize: 12,
            fontWeight: 600,
            color: 'var(--text-primary)',
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            padding: 0,
            fontFamily: 'var(--font-sans)',
          }}
        >
          Domain Keys
        </button>
        {isBusy && (
          <span style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>
            Extracting...
          </span>
        )}
      </div>

      {/* Key list */}
      {domainKeys.length === 0 && !isAdding && (
        <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginBottom: 6 }}>
          No keys configured. Add a key to tag and group traces by parameter values.
        </div>
      )}
      {domainKeys.map((dk) => (
        <div
          key={dk.key_name}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '3px 0',
            gap: 8,
          }}
        >
          <div style={{ minWidth: 0, overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>
            <span
              style={{
                fontFamily: 'var(--font-mono)',
                fontSize: 12,
                color: 'var(--text-primary)',
              }}
            >
              {dk.key_name}
            </span>
            {dk.aliases.length > 0 && (
              <span
                style={{
                  fontSize: 11,
                  color: 'var(--text-tertiary)',
                  marginLeft: 6,
                }}
              >
                ({dk.aliases.join(', ')})
              </span>
            )}
          </div>
          <button
            onClick={() => handleRemoveKey(dk.key_name)}
            style={{
              fontSize: 14,
              color: 'var(--text-tertiary)',
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              padding: '0 4px',
              lineHeight: 1,
              flexShrink: 0,
            }}
            title={`Remove ${dk.key_name}`}
          >
            &times;
          </button>
        </div>
      ))}

      {/* Add key form */}
      {isAdding ? (
        <div style={{ marginTop: 6, display: 'flex', flexDirection: 'column', gap: 5 }}>
          <input
            type="text"
            placeholder="Key name (e.g. orderId)"
            value={newKeyName}
            onChange={(e) => setNewKeyName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleAddKey();
              if (e.key === 'Escape') setIsAdding(false);
            }}
            autoFocus
            style={{
              fontFamily: 'var(--font-mono)',
              fontSize: 12,
              padding: '4px 8px',
              border: '1px solid var(--border-medium)',
              borderRadius: 3,
              background: 'var(--bg-primary)',
              color: 'var(--text-primary)',
            }}
          />
          <input
            type="text"
            placeholder="Aliases (e.g. order_id, orderNumber)"
            value={newAliases}
            onChange={(e) => setNewAliases(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleAddKey();
              if (e.key === 'Escape') setIsAdding(false);
            }}
            style={{
              fontFamily: 'var(--font-mono)',
              fontSize: 12,
              padding: '4px 8px',
              border: '1px solid var(--border-medium)',
              borderRadius: 3,
              background: 'var(--bg-primary)',
              color: 'var(--text-primary)',
            }}
          />
          <div style={{ display: 'flex', gap: 6 }}>
            <button
              onClick={handleAddKey}
              style={{
                fontSize: 11,
                padding: '4px 12px',
                borderRadius: 4,
                background: 'var(--accent-info)',
                color: '#fff',
                border: 'none',
                cursor: 'pointer',
                fontWeight: 500,
              }}
            >
              Add
            </button>
            <button
              onClick={() => { setIsAdding(false); setNewKeyName(''); setNewAliases(''); }}
              style={{
                fontSize: 11,
                padding: '4px 12px',
                borderRadius: 4,
                background: 'var(--bg-tertiary)',
                color: 'var(--text-secondary)',
                border: 'none',
                cursor: 'pointer',
              }}
            >
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <button
          onClick={() => setIsAdding(true)}
          style={{
            marginTop: 6,
            fontSize: 11,
            color: 'var(--accent-info)',
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            padding: 0,
            fontWeight: 500,
          }}
        >
          + Add key
        </button>
      )}
    </div>
  );
};
