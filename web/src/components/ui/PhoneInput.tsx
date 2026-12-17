import { useQuery } from '@tanstack/react-query';
import { ChevronDown, Search } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { sanitizeDigitsOnly } from '@/lib/format';
import { locationApi } from '@/lib/locationApi';

export interface CountryOption {
  name: string;
  code: string;
  dialCode: string;
  flag: string;
}

const FALLBACK_COUNTRIES: CountryOption[] = [
  { name: 'India', code: 'IN', dialCode: '+91', flag: '🇮🇳' },
  { name: 'United States', code: 'US', dialCode: '+1', flag: '🇺🇸' },
  { name: 'United Kingdom', code: 'GB', dialCode: '+44', flag: '🇬🇧' },
];

async function fetchAllCountries(): Promise<CountryOption[]> {
  try {
    const raw = await locationApi.getCountries();
    const list: CountryOption[] = [];
    for (const c of raw) {
      if (!c.name || !c.iso2 || !c.phonecode) continue;
      const primaryCode = c.phonecode.split(',')[0].trim();
      const dialCode = primaryCode.startsWith('+')
        ? primaryCode
        : `+${primaryCode}`;
      list.push({
        name: c.name,
        code: c.iso2,
        dialCode,
        flag: c.emoji ?? '',
      });
    }
    return list.sort((a, b) => {
      if (a.code === 'IN') return -1;
      if (b.code === 'IN') return 1;
      return a.name.localeCompare(b.name);
    });
  } catch {
    return FALLBACK_COUNTRIES;
  }
}

function splitPhoneValue(
  fullValue: string,
  countries: CountryOption[],
): { dialCode: string; localNumber: string } {
  const trimmed = fullValue.trim();
  if (!trimmed.startsWith('+')) {
    return {
      dialCode: '+91',
      localNumber: sanitizeDigitsOnly(trimmed, 12),
    };
  }
  const sorted = [...countries].sort(
    (a, b) => b.dialCode.length - a.dialCode.length,
  );
  const matched = sorted.find((c) => trimmed.startsWith(c.dialCode));
  if (matched) {
    return {
      dialCode: matched.dialCode,
      localNumber: sanitizeDigitsOnly(
        trimmed.slice(matched.dialCode.length),
        12,
      ),
    };
  }
  return {
    dialCode: '+91',
    localNumber: sanitizeDigitsOnly(trimmed.replace(/^\+\d{1,3}/, ''), 12),
  };
}

interface PhoneInputProps {
  value: string;
  onChange: (fullPhone: string) => void;
  placeholder?: string;
  required?: boolean;
  className?: string;
}

export function PhoneInput({
  value,
  onChange,
  placeholder = '9876543210',
  required = false,
  className = '',
}: PhoneInputProps) {
  const { data: countries = FALLBACK_COUNTRIES } = useQuery({
    queryKey: ['csc-countries'],
    queryFn: fetchAllCountries,
    staleTime: Infinity,
    gcTime: Infinity,
  });

  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [open]);

  const { dialCode, localNumber } = splitPhoneValue(value, countries);
  const selectedCountry =
    countries.find((c) => c.dialCode === dialCode) ?? FALLBACK_COUNTRIES[0];

  const q = search.trim().toLowerCase();
  const filtered = q
    ? countries.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.dialCode.toLowerCase().includes(q) ||
          c.code.toLowerCase().includes(q),
      )
    : countries;

  return (
    <div ref={containerRef} className={`relative flex ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label="Select country code"
        className="flex shrink-0 items-center gap-1.5 rounded-l-[2px] border border-r-0 border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface)]"
      >
        <span>{selectedCountry.flag}</span>
        <span className="font-mono-code">{selectedCountry.dialCode}</span>
        <ChevronDown className="h-3.5 w-3.5 text-[var(--text-muted)]" />
      </button>

      <input
        type="tel"
        inputMode="numeric"
        required={required}
        value={localNumber}
        placeholder={placeholder}
        onChange={(e) => {
          const digits = sanitizeDigitsOnly(e.target.value, 12);
          onChange(digits ? `${selectedCountry.dialCode}${digits}` : '');
        }}
        className="min-w-0 flex-1 rounded-r-[2px] border border-[var(--border-strong)] bg-[var(--bg-canvas)] px-3 py-2 text-sm text-[var(--text-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
      />

      {open && (
        <div className="absolute top-full left-0 z-50 mt-1 w-72 rounded-[2px] border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-xl">
          <div className="flex items-center border-b border-[var(--border-subtle)] px-2.5 py-2">
            <Search className="mr-2 h-3.5 w-3.5 text-[var(--text-muted)]" />
            <input
              type="text"
              autoFocus
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search country or +code..."
              className="w-full bg-transparent text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
            />
          </div>
          <ul className="max-h-56 overflow-y-auto py-1">
            {filtered.length === 0 ? (
              <li className="px-3 py-2 text-xs text-[var(--text-muted)]">
                No matching country
              </li>
            ) : (
              filtered.map((c) => (
                <li key={`${c.code}-${c.dialCode}`}>
                  <button
                    type="button"
                    onClick={() => {
                      onChange(
                        localNumber ? `${c.dialCode}${localNumber}` : '',
                      );
                      setOpen(false);
                      setSearch('');
                    }}
                    className="flex w-full items-center justify-between px-3 py-2 text-left text-xs hover:bg-[var(--bg-elevated)]"
                  >
                    <span className="flex items-center gap-2 truncate">
                      <span>{c.flag}</span>
                      <span className="truncate font-medium text-[var(--text-primary)]">
                        {c.name}
                      </span>
                    </span>
                    <span className="ml-2 shrink-0 font-mono-code text-[11px] text-[var(--text-secondary)]">
                      {c.dialCode}
                    </span>
                  </button>
                </li>
              ))
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
