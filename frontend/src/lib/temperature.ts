/**
 * Temperature conversion utilities
 */

export type TemperatureUnit = 'celsius' | 'fahrenheit';

/**
 * Convert Celsius to Fahrenheit
 */
export function celsiusToFahrenheit(celsius: number): number {
  return (celsius * 9/5) + 32;
}

/**
 * Convert Fahrenheit to Celsius
 */
export function fahrenheitToCelsius(fahrenheit: number): number {
  return (fahrenheit - 32) * 5/9;
}

/**
 * Convert temperature based on target unit
 */
export function convertTemperature(
  temperature: number, 
  fromUnit: TemperatureUnit, 
  toUnit: TemperatureUnit
): number {
  if (fromUnit === toUnit) {
    return temperature;
  }

  if (fromUnit === 'celsius' && toUnit === 'fahrenheit') {
    return celsiusToFahrenheit(temperature);
  }

  if (fromUnit === 'fahrenheit' && toUnit === 'celsius') {
    return fahrenheitToCelsius(temperature);
  }

  return temperature;
}

/**
 * Format temperature with unit symbol
 */
export function formatTemperature(
  temperature: number, 
  unit: TemperatureUnit, 
  decimals: number = 1
): string {
  const rounded = Math.round(temperature * Math.pow(10, decimals)) / Math.pow(10, decimals);
  const symbol = unit === 'celsius' ? '°C' : '°F';
  return `${rounded}${symbol}`;
}

/**
 * Convert and format temperature
 */
export function convertAndFormatTemperature(
  temperature: number,
  fromUnit: TemperatureUnit,
  toUnit: TemperatureUnit,
  decimals: number = 1
): string {
  const converted = convertTemperature(temperature, fromUnit, toUnit);
  return formatTemperature(converted, toUnit, decimals);
}

/**
 * Get temperature unit symbol
 */
export function getTemperatureSymbol(unit: TemperatureUnit): string {
  return unit === 'celsius' ? '°C' : '°F';
}
