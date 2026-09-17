import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '../src/lib/supabase';

export type Market = {
  market_code: string;       // e.g. 'KW', 'SA', 'AE'
  name_en: string;
  name_ar: string;
  currency_code: string;
  currency_symbol: string;
  exchange_rate: number;     // multiplier vs KWD base price
  flag_emoji: string;
  is_active: boolean;
  sort_order: number;
};

type MarketContextType = {
  activeCountry: Market | null;    // kept as 'activeCountry' for compatibility with consuming components
  countries: Market[];             // kept as 'countries' for compatibility
  setCountry: (code: string) => void;
  isLoading: boolean;
};

const MarketContext = createContext<MarketContextType>({
  activeCountry: null,
  countries: [],
  setCountry: () => {},
  isLoading: true,
});

export const useMarket = () => useContext(MarketContext);

export const MarketProvider = ({ children }: { children: ReactNode }) => {
  const [countries, setCountries] = useState<Market[]>([]);
  const [activeCountry, setActiveCountry] = useState<Market | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    fetchMarkets();
  }, []);

  const fetchMarkets = async () => {
    try {
      // Query app_markets — the commercial market table.
      // NOTE: app_countries is a separate table used for user nationality lookups.
      const { data, error } = await supabase
        .from('app_markets')
        .select('*')
        .eq('is_active', true)
        .order('sort_order', { ascending: true });

      if (error) throw error;
      
      if (data && data.length > 0) {
        setCountries(data);
        const storedCode = await AsyncStorage.getItem('user_market_code');
        const defaultMarket = data.find((c) => c.market_code === storedCode) || data.find((c) => c.market_code === 'KW') || data[0];
        setActiveCountry(defaultMarket);
      }
    } catch (e) {
      console.error('[MarketContext] Error fetching markets:', e);
    } finally {
      setIsLoading(false);
    }
  };

  const setCountry = async (code: string) => {
    const market = countries.find((c) => c.market_code === code);
    if (market) {
      setActiveCountry(market);
      await AsyncStorage.setItem('user_market_code', code);
    }
  };

  return (
    <MarketContext.Provider value={{ activeCountry, countries, setCountry, isLoading }}>
      {children}
    </MarketContext.Provider>
  );
};
