import { Injectable } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, ILike } from 'typeorm';
import { CacheManagerService } from './cache-manager.service';
import { Country } from '../Countries/country.entity';
import {
  BASE_EXCHANGE_CURRENCY,
  countryCurrencyMap,
  // CACHE_KEY,
  // CACHE_TTL_SECONDS,
  CURRENCY_CONFIG,
  // CURRENCY_SYMBOL_MAP,
  DEFAULT_CURRENCY,
  EXCHANGE_RATE_URL,
  INR_CURRENCY_CODE,
  REST_COUNTRIES_CURRENCY_URL,
  REST_COUNTRIES_URL,
  // TWENTY_FOUR_HOURS_MS,
} from './constants';

interface RestCountryCurrency {
  name?: string;
  symbol?: string;
}

interface RestCountry {
  currencies?: Record<string, RestCountryCurrency>;
}

interface ExchangeRateResponse {
  rates: Record<string, number>;
}

interface CurrencyInfo {
  code: string;
  symbol: string;
  rate: number;
  name?: string;
  timestamp?: number;
}

@Injectable()
export class ExternalCurrencyService {
  constructor(
    private httpService: HttpService,
    @InjectRepository(Country)
    private countryRepository: Repository<Country>,
    private cacheService: CacheManagerService,
  ) {}

  private async isCountrySupported(countryName: string): Promise<boolean> {
    const supportedCountry = await this.countryRepository.findOne({
      where: { name: ILike(countryName) },
    });
    return !!supportedCountry;
  }

  private async fetchCountryCurrencyData(
    countryName: string,
  ): Promise<{ code: string; symbol: string; name: string }> {
    const countryResponse = await firstValueFrom(
      this.httpService.get<RestCountry[]>(
        `${REST_COUNTRIES_URL}/${encodeURIComponent(countryName)}?fullText=true`,
      ),
    );
    const countryData = countryResponse.data;
    if (!countryData || countryData.length === 0) {
      throw new Error(`No data found for country: ${countryName}`);
    }

    const currenciesObj = countryData[0].currencies;
    if (!currenciesObj || Object.keys(currenciesObj).length === 0) {
      throw new Error(`No currencies found for ${countryName}`);
    }

    const code = Object.keys(currenciesObj)[0];
    const currInfo = currenciesObj[code];
    return {
      code,
      symbol: currInfo?.symbol ?? '',
      name: currInfo?.name ?? '',
    };
  }

  private async fetchCurrencyDetailsByCode(
    code: string,
  ): Promise<{ symbol: string; name: string }> {
    const countryResponse = await firstValueFrom(
      this.httpService.get<RestCountry[]>(
        `${REST_COUNTRIES_CURRENCY_URL}/${code}`,
      ),
    );
    const countries = countryResponse.data;
    if (countries && countries.length > 0) {
      const currInfo = countries[0].currencies?.[code];
      if (currInfo) {
        return {
          symbol: currInfo.symbol ?? '',
          name: currInfo.name ?? '',
        };
      }
    }
    throw new Error(`No details found for currency: ${code}`);
  }

  private async fetchExchangeRate(code: string): Promise<number> {
    if (code === BASE_EXCHANGE_CURRENCY) {
      return 1;
    }
    const rateResponse = await firstValueFrom(
      this.httpService.get<ExchangeRateResponse>(
        `${EXCHANGE_RATE_URL}?from=${BASE_EXCHANGE_CURRENCY}&to=${code}`,
      ),
    );
    const rateData = rateResponse.data;
    if (!rateData.rates || typeof rateData.rates[code] !== 'number') {
      throw new Error(`No exchange rate found for ${code}`);
    }
    return rateData.rates[code];
  }

  getCurrencyInfo(countryName: string): Promise<CurrencyInfo> {
    const trimmedCountryName = countryName.trim().toLowerCase();

    return Promise.resolve(
      countryCurrencyMap[trimmedCountryName] ?? {
        code: DEFAULT_CURRENCY.code,
        symbol: DEFAULT_CURRENCY.symbol,
        rate: DEFAULT_CURRENCY.rate,
        name: 'US Dollar',
      },
    );
  }

  async getCurrencyInfoByCode(currencyCode: string): Promise<CurrencyInfo> {
    const code = currencyCode.toUpperCase();
    return Promise.resolve(
      CURRENCY_CONFIG[code.toUpperCase()] ?? CURRENCY_CONFIG.USD,
    );
  }

  async convertFromINR(
    amountInINR: number,
    targetCurrencyCode: string,
  ): Promise<number> {
    const upperCode = targetCurrencyCode.toUpperCase();

    if (upperCode === INR_CURRENCY_CODE) {
      return amountInINR;
    }

    try {
      const targetCurrencyInfo = await this.getCurrencyInfoByCode(upperCode);

      const inrCurrencyInfo =
        await this.getCurrencyInfoByCode(INR_CURRENCY_CODE);

      if (!inrCurrencyInfo || !inrCurrencyInfo.rate) {
        console.error(
          `Conversion failed: Unable to fetch rate for ${INR_CURRENCY_CODE}`,
        );
        return amountInINR;
      }

      const amountInBase = amountInINR / inrCurrencyInfo.rate;
      const convertedAmount = amountInBase * targetCurrencyInfo.rate;

      return parseFloat(convertedAmount.toFixed(2));
    } catch (error) {
      console.error(
        `Currency conversion error from INR to ${upperCode}:`,
        error,
      );
      return amountInINR;
    }
  }
}
