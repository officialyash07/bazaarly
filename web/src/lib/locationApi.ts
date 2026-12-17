import { apiClient } from './axios';

export interface CscCountry {
  id?: number;
  name: string;
  iso2: string;
  phonecode?: string;
  emoji?: string;
}

export interface CscState {
  id?: number;
  name: string;
  iso2: string;
}

export interface CscCity {
  id?: number;
  name: string;
}

export interface PincodeLookupResult {
  city: string;
  state: string;
}

export const locationApi = {
  getCountries: async (): Promise<CscCountry[]> => {
    const { data } = await apiClient.get<CscCountry[]>('/locations/countries');
    return data;
  },
  getStates: async (countryIso = 'IN'): Promise<CscState[]> => {
    const { data } = await apiClient.get<CscState[]>(
      `/locations/countries/${countryIso}/states`,
    );
    return [...data].sort((a, b) => a.name.localeCompare(b.name));
  },
  getCities: async (
    countryIso: string,
    stateIso: string,
  ): Promise<CscCity[]> => {
    const { data } = await apiClient.get<CscCity[]>(
      `/locations/countries/${countryIso}/states/${stateIso}/cities`,
    );
    return [...data].sort((a, b) => a.name.localeCompare(b.name));
  },
  lookupPincode: async (
    pincode: string,
  ): Promise<PincodeLookupResult | null> => {
    if (!/^\d{6}$/.test(pincode)) return null;
    try {
      const { data } = await apiClient.get<PincodeLookupResult>(
        `/locations/pincode/${pincode}`,
      );
      if (data?.city && data?.state) {
        return data;
      }
      return null;
    } catch {
      return null;
    }
  },
};

export function findMatchingState(
  targetState: string,
  states: CscState[],
): CscState | undefined {
  const norm = targetState.trim().toLowerCase();
  if (!norm) return undefined;
  return (
    states.find((s) => s.name.toLowerCase() === norm) ??
    states.find(
      (s) =>
        s.name.toLowerCase().includes(norm) ||
        norm.includes(s.name.toLowerCase()),
    )
  );
}
