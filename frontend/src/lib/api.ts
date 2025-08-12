// API client for weather app microservices

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost';

// Service ports (should match backend configuration)
const SERVICES = {
  weather: `${API_BASE_URL}:5001`,
  user: `${API_BASE_URL}:5002`,
  alert: `${API_BASE_URL}:5003`,
  chatbot: `${API_BASE_URL}:5004`,
  location: `${API_BASE_URL}:5005`,
  irrigation: `${API_BASE_URL}:5006`,
  crop: `${API_BASE_URL}:5007`,
  plantAnalyzer: `${API_BASE_URL}:5008`,
};

// Types
export interface WeatherData {
  city_id: number;
  city_name: string;
  country: string;
  coordinates: {
    lat: number;
    lon: number;
  };
  temperature: number;
  feels_like: number;
  humidity: number;
  pressure: number;
  wind_speed: number;
  wind_direction: number;
  visibility: number;
  uv_index: number;
  ph_level?: number;
  moisture?: number;
  sky_conditions: string;
  weather_icon: string;
  sunrise: string;
  sunset: string;
  fetched_at: string;
}

export interface User {
  id: number;
  email: string;
  name: string;
  profile_picture?: string;
  favorite_city_id?: number;
  favorite_city_name?: string;
  favorite_city_country?: string;
  weather_alerts_enabled: boolean;
  push_notifications_enabled: boolean;
  auto_refresh_enabled: boolean;
  temperature_unit: 'celsius' | 'fahrenheit';
  created_at: string;
}

export interface Alert {
  id: number;
  city_id: number;
  alert_type: string;
  severity: string;
  message: string;
  triggered_at: string;
}

export interface City {
  id: number;
  name: string;
  country: string;
  lat: number;
  lon: number;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp?: string;
}

// API client class
class ApiClient {
  private token: string | null = null;

  constructor() {
    // Load token from localStorage
    this.token = localStorage.getItem('auth_token');
  }

  setToken(token: string) {
    this.token = token;
    localStorage.setItem('auth_token', token);
  }

  clearToken() {
    this.token = null;
    localStorage.removeItem('auth_token');
  }

  private async request<T>(
    url: string,
    options: RequestInit = {}
  ): Promise<{ data: T; error: boolean; message: string }> {
    const headers: HeadersInit = {
      'Content-Type': 'application/json',
      ...options.headers,
    };

    if (this.token) {
      headers.Authorization = `Bearer ${this.token}`;
    }

    try {
      const response = await fetch(url, {
        ...options,
        headers,
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || `HTTP error! status: ${response.status}`);
      }

      return result;
    } catch (error) {
      console.error('API request failed:', error);
      throw error;
    }
  }

  // Weather Service APIs
  async getWeatherByCoordinates(lat: number, lon: number): Promise<{
    temperature: number;
    description: string;
    humidity: number;
    windSpeed: number;
    city: string;
    country: string;
  }> {
    const response = await this.request<WeatherData>(
      `${SERVICES.weather}/weather/coordinates?lat=${lat}&lng=${lon}`
    );

    // Transform the response to match the expected format
    const data = response.data;
    return {
      temperature: data.temperature,
      description: data.description,
      humidity: data.humidity,
      windSpeed: data.wind_speed,
      city: data.city_name || 'Unknown',
      country: data.country || 'Unknown'
    };
  }

  async getWeatherByCity(city: string): Promise<WeatherData> {
    const response = await this.request<WeatherData>(
      `${SERVICES.weather}/weather/city?city=${encodeURIComponent(city)}`
    );
    return response.data;
  }

  async getWeatherByCityId(cityId: number): Promise<WeatherData> {
    const response = await this.request<WeatherData>(
      `${SERVICES.alert}/weather/city/${cityId}`
    );
    return response.data;
  }

  async getWeatherHistory(cityId: number, days: number = 7): Promise<any[]> {
    const response = await this.request<any[]>(
      `${SERVICES.weather}/weather/history/${cityId}?days=${days}`
    );
    return response.data;
  }

  async getWeatherForecast(cityId: number, days: number = 30): Promise<{
    city_id: number;
    city_name: string;
    forecast_days: number;
    forecast: Array<{
      date: string;
      temperature: number;
      temperature_min: number;
      temperature_max: number;
      humidity: number;
      pressure: number;
      wind_speed: number;
      wind_direction: number;
      description: string;
      icon: string;
      clouds: number;
    }>;
  }> {
    const response = await this.request<{
      city_id: number;
      city_name: string;
      forecast_days: number;
      forecast: Array<{
        date: string;
        temperature: number;
        temperature_min: number;
        temperature_max: number;
        humidity: number;
        pressure: number;
        wind_speed: number;
        wind_direction: number;
        description: string;
        icon: string;
        clouds: number;
      }>;
    }>(
      `${SERVICES.weather}/weather/forecast/${cityId}?days=${days}`
    );
    return response.data;
  }

  async getCombinedWeatherData(cityId: number, days: number = 7, type: 'history' | 'forecast' | 'mixed' = 'mixed'): Promise<{
    city_id: number;
    city_name: string;
    days_requested: number;
    data_type: string;
    weather_data: Array<{
      date: string;
      temperature: number;
      humidity: number;
      pressure: number;
      wind_speed: number;
      wind_direction: number;
      description: string;
      icon: string;
      clouds: number;
      uv_index: number;
      data_type: 'historical' | 'forecast';
    }>;
  }> {
    const response = await this.request<{
      city_id: number;
      city_name: string;
      days_requested: number;
      data_type: string;
      weather_data: Array<{
        date: string;
        temperature: number;
        humidity: number;
        pressure: number;
        wind_speed: number;
        wind_direction: number;
        description: string;
        icon: string;
        clouds: number;
        uv_index: number;
        data_type: 'historical' | 'forecast';
      }>;
    }>(
      `${SERVICES.weather}/weather/combined-data/${cityId}?days=${days}&type=${type}`
    );
    return response.data;
  }

  async getHistoricalWeatherArchive(cityId: number, days: number = 7): Promise<{
    city_id: number;
    city_name: string;
    days_requested: number;
    start_date: string;
    end_date: string;
    weather_data: Array<{
      date: string;
      temperature: number;
      humidity: number;
      pressure: number;
      wind_speed: number;
      wind_direction: number;
      description: string;
      icon: string;
      data_type: string;
    }>;
  }> {
    const response = await this.request<{
      city_id: number;
      city_name: string;
      days_requested: number;
      start_date: string;
      end_date: string;
      weather_data: Array<{
        date: string;
        temperature: number;
        humidity: number;
        pressure: number;
        wind_speed: number;
        wind_direction: number;
        description: string;
        icon: string;
        data_type: string;
      }>;
    }>(
      `${SERVICES.weather}/weather/historical-archive/${cityId}?days=${days}`
    );
    return response.data;
  }

  async getForecastOpenMeteo(cityId: number, days: number = 7): Promise<{
    city_id: number;
    city_name: string;
    days_requested: number;
    forecast_data: Array<{
      date: string;
      temperature: number;
      temperature_max: number;
      temperature_min: number;
      humidity: number;
      humidity_max?: number;
      humidity_min?: number;
      pressure: number;
      wind_speed: number;
      wind_direction: number;
      precipitation: number;
      weathercode: number;
      description: string;
      icon: string;
      data_type: string;
    }>;
  }> {
    const response = await this.request<{
      city_id: number;
      city_name: string;
      days_requested: number;
      forecast_data: Array<{
        date: string;
        temperature: number;
        temperature_max: number;
        temperature_min: number;
        humidity: number;
        humidity_max?: number;
        humidity_min?: number;
        pressure: number;
        wind_speed: number;
        wind_direction: number;
        precipitation: number;
        weathercode: number;
        description: string;
        icon: string;
        data_type: string;
      }>;
    }>(
      `${SERVICES.weather}/weather/forecast-openmeteo/${cityId}?days=${days}`
    );
    return response.data;
  }

  // User Service APIs
  async register(email: string, password: string, name: string): Promise<{ user: User; access_token: string }> {
    const response = await this.request<{ user: User; access_token: string }>(
      `${SERVICES.user}/auth/register`,
      {
        method: 'POST',
        body: JSON.stringify({ email, password, name }),
      }
    );
    return response.data;
  }

  async login(email: string, password: string): Promise<{ user: User; access_token: string }> {
    const response = await this.request<{ user: User; access_token: string }>(
      `${SERVICES.user}/auth/login`,
      {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      }
    );
    return response.data;
  }

  async googleAuth(token: string): Promise<{ user: User; access_token: string }> {
    const response = await this.request<{ user: User; access_token: string }>(
      `${SERVICES.user}/auth/google`,
      {
        method: 'POST',
        body: JSON.stringify({ token }),
      }
    );
    return response.data;
  }

  async getProfile(): Promise<User> {
    const response = await this.request<User>(`${SERVICES.user}/auth/profile`);
    return response.data;
  }

  async updateFavoriteCity(cityId: number): Promise<User> {
    const response = await this.request<User>(
      `${SERVICES.user}/users/favorite-city`,
      {
        method: 'PUT',
        body: JSON.stringify({ city_id: cityId }),
      }
    );
    return response.data;
  }

  async addFavoriteLocation(location: {
    name: string;
    latitude: number;
    longitude: number;
  }): Promise<{ success: boolean; message: string }> {
    const response = await this.request<{ success: boolean; message: string }>(
      `${SERVICES.user}/users/favorite-locations`,
      {
        method: 'POST',
        body: JSON.stringify(location),
      }
    );
    return response.data;
  }

  async getAlertThresholds(): Promise<{
    temp_high_critical: number;
    temp_high_warning: number;
    temp_low_critical: number;
    temp_feels_like_diff: number;
    humidity_low_critical: number;
    humidity_low_warning: number;
    humidity_high_warning: number;
    wind_critical: number;
    wind_high: number;
    wind_moderate: number;
    uv_extreme: number;
    uv_very_high: number;
    uv_high: number;
    pressure_very_low: number;
    pressure_low: number;
    pressure_high: number;
    visibility_critical: number;
    visibility_low: number;
    ph_high: number;
    ph_low: number;
    moisture_low: number;
  }> {
    const response = await this.request<{
      temp_high_critical: number;
      temp_high_warning: number;
      temp_low_critical: number;
      temp_feels_like_diff: number;
      humidity_low_critical: number;
      humidity_low_warning: number;
      humidity_high_warning: number;
      wind_critical: number;
      wind_high: number;
      wind_moderate: number;
      uv_extreme: number;
      uv_very_high: number;
      uv_high: number;
      pressure_very_low: number;
      pressure_low: number;
      pressure_high: number;
      visibility_critical: number;
      visibility_low: number;
      ph_high: number;
      ph_low: number;
      moisture_low: number;
    }>(`${SERVICES.user}/users/alert-thresholds`);
    return response.data;
  }

  async updateAlertThresholds(thresholds: Partial<{
    temp_high_critical: number;
    temp_high_warning: number;
    temp_low_critical: number;
    temp_feels_like_diff: number;
    humidity_low_critical: number;
    humidity_low_warning: number;
    humidity_high_warning: number;
    wind_critical: number;
    wind_high: number;
    wind_moderate: number;
    uv_extreme: number;
    uv_very_high: number;
    uv_high: number;
    pressure_very_low: number;
    pressure_low: number;
    pressure_high: number;
    visibility_critical: number;
    visibility_low: number;
    ph_high: number;
    ph_low: number;
    moisture_low: number;
  }>): Promise<{ updated_fields: string[] }> {
    const response = await this.request<{ updated_fields: string[] }>(
      `${SERVICES.user}/users/alert-thresholds`,
      {
        method: 'PUT',
        body: JSON.stringify(thresholds),
      }
    );
    return response.data;
  }

  async updateUserPreferences(preferences: Partial<Pick<User, 'weather_alerts_enabled' | 'push_notifications_enabled' | 'auto_refresh_enabled' | 'temperature_unit'>>): Promise<User> {
    const response = await this.request<{ user: User }>(
      `${SERVICES.user}/users/preferences`,
      {
        method: 'PUT',
        body: JSON.stringify(preferences),
      }
    );
    return response.data.user;
  }

  async searchCities(query: string, limit: number = 10): Promise<City[]> {
    const response = await this.request<City[]>(
      `${SERVICES.user}/users/search?q=${encodeURIComponent(query)}&limit=${limit}`
    );
    return response.data;
  }

  // Alert Service APIs
  async getCityAlerts(cityId: number, limit: number = 10): Promise<Alert[]> {
    const response = await this.request<Alert[]>(
      `${SERVICES.alert}/alerts/city/${cityId}?limit=${limit}`
    );
    return response.data;
  }

  async getActiveAlerts(hours: number = 24): Promise<Alert[]> {
    const response = await this.request<Alert[]>(
      `${SERVICES.alert}/alerts/active?hours=${hours}`
    );
    return response.data;
  }

  async getAlertsSummary(): Promise<any> {
    const response = await this.request<any>(`${SERVICES.alert}/alerts/summary`);
    return response.data;
  }

  // Location Service APIs
  async getLocationByCoordinates(lat: number, lon: number): Promise<any> {
    const response = await this.request<any>(
      `${SERVICES.location}/location/coordinates?lat=${lat}&lon=${lon}`
    );
    return response.data;
  }

  async searchLocations(query: string, limit: number = 10): Promise<City[]> {
    const response = await this.request<City[]>(
      `${SERVICES.location}/location/search?q=${encodeURIComponent(query)}&limit=${limit}`
    );
    return response.data;
  }

  async getNearbyLocations(lat: number, lon: number, radius: number = 50): Promise<City[]> {
    const response = await this.request<City[]>(
      `${SERVICES.location}/location/nearby?lat=${lat}&lon=${lon}&radius=${radius}`
    );
    return response.data;
  }

  async getPopularLocations(limit: number = 20): Promise<City[]> {
    const response = await this.request<City[]>(
      `${SERVICES.location}/location/popular?limit=${limit}`
    );
    return response.data;
  }

  async getCityInfo(cityId: number): Promise<City> {
    const response = await this.request<City>(`${SERVICES.location}/location/city/${cityId}`);
    return response.data;
  }

  // Chatbot Service APIs
  async sendChatMessage(
    message: string,
    cityId?: number,
    includeHistory: boolean = true
  ): Promise<{ response: string; context_used: boolean; history_used: boolean }> {
    const response = await this.request<{ response: string; context_used: boolean; history_used: boolean }>(
      `${SERVICES.chatbot}/chat`,
      {
        method: 'POST',
        body: JSON.stringify({
          message,
          city_id: cityId,
          include_history: includeHistory,
        }),
      }
    );
    return response.data;
  }

  async getChatHistory(limit: number = 20): Promise<ChatMessage[]> {
    const response = await this.request<ChatMessage[]>(
      `${SERVICES.chatbot}/chat/history?limit=${limit}`
    );
    return response.data;
  }

  async clearChatHistory(): Promise<{ rows_deleted: number }> {
    const response = await this.request<{ rows_deleted: number }>(
      `${SERVICES.chatbot}/chat/clear`,
      {
        method: 'DELETE',
      }
    );
    return response.data;
  }

  async getChatSuggestions(cityId?: number): Promise<string[]> {
    const url = cityId
      ? `${SERVICES.chatbot}/chat/suggestions?city_id=${cityId}`
      : `${SERVICES.chatbot}/chat/suggestions`;

    const response = await this.request<string[]>(url);
    return response.data;
  }

  // Irrigation Service APIs
  async getIrrigationPrediction(moisture: number, temperature: number): Promise<{
    prediction: number;
    recommendation: string;
    confidence: number;
    risk_level: string;
    probabilities: {
      pump_off: number;
      pump_on: number;
    };
  }> {
    const response = await this.request<{
      success: boolean;
      prediction: {
        prediction: number;
        recommendation: string;
        confidence: number;
        risk_level: string;
        probabilities: {
          pump_off: number;
          pump_on: number;
        };
      };
    }>(
      `${SERVICES.irrigation}/predict`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          moisture,
          temperature,
        }),
      }
    );
    return response.data.prediction;
  }

  async getIrrigationAlerts(cityId: number): Promise<{
    city_id: number;
    city_name: string;
    current_conditions: {
      moisture: number;
      temperature: number;
      humidity: number;
      last_updated: string;
    };
    irrigation_recommendation: {
      prediction: number;
      recommendation: string;
      confidence: number;
      risk_level: string;
    };
    alert: {
      level: string;
      message: string;
      priority: number;
      timestamp: string;
    };
  }> {
    const response = await this.request<{
      city_id: number;
      city_name: string;
      current_conditions: {
        moisture: number;
        temperature: number;
        humidity: number;
        last_updated: string;
      };
      irrigation_recommendation: {
        prediction: number;
        recommendation: string;
        confidence: number;
        risk_level: string;
      };
      alert: {
        level: string;
        message: string;
        priority: number;
        timestamp: string;
      };
    }>(
      `${SERVICES.irrigation}/irrigation/alerts/${cityId}`
    );
    return response.data;
  }

  // Crop Recommendation Service APIs
  async getAvailableCrops(): Promise<{
    crops: string[];
    total_crops: number;
  }> {
    const response = await this.request<{
      crops: string[];
      total_crops: number;
    }>(`${SERVICES.crop}/crops/available`);
    return response.data;
  }

  async getCropRecommendation(data: {
    N: number;
    P: number;
    K: number;
    temperature?: number;
    humidity?: number;
    ph?: number;
    rainfall?: number;
    manual?: boolean;
    lat?: number;
    lon?: number;
  }): Promise<{
    recommended_crop: string;
    confidence: number;
    all_probabilities: Record<string, number>;
    features_used: {
      N: number;
      P: number;
      K: number;
      temperature: number;
      humidity: number;
      ph: number;
      rainfall: number;
    };
  }> {
    const response = await this.request<{
      recommended_crop: string;
      confidence: number;
      all_probabilities: Record<string, number>;
      features_used: {
        N: number;
        P: number;
        K: number;
        temperature: number;
        humidity: number;
        ph: number;
        rainfall: number;
      };
    }>(
      `${SERVICES.crop}/crops/recommend`,
      {
        method: 'POST',
        body: JSON.stringify(data),
      }
    );
    return response.data;
  }

  async getBatchCropRecommendations(predictions: Array<{
    N: number;
    P: number;
    K: number;
    temperature: number;
    humidity: number;
    ph: number;
    rainfall: number;
  }>): Promise<{
    predictions: Array<{
      recommended_crop: string;
      confidence: number;
      all_probabilities: Record<string, number>;
      features_used: {
        N: number;
        P: number;
        K: number;
        temperature: number;
        humidity: number;
        ph: number;
        rainfall: number;
      };
    }>;
    total_predictions: number;
  }> {
    const response = await this.request<{
      predictions: Array<{
        recommended_crop: string;
        confidence: number;
        all_probabilities: Record<string, number>;
        features_used: {
          N: number;
          P: number;
          K: number;
          temperature: number;
          humidity: number;
          ph: number;
          rainfall: number;
        };
      }>;
      total_predictions: number;
    }>(
      `${SERVICES.crop}/crops/batch-recommend`,
      {
        method: 'POST',
        body: JSON.stringify({ predictions }),
      }
    );
    return response.data;
  }

  // Plant Analyzer Service APIs
  async getPlantClasses(): Promise<{
    classes: Array<{
      class_name: string;
      plant_type: string;
      condition: string;
      is_healthy: boolean;
    }>;
    total_classes: number;
    plant_types: string[];
  }> {
    const response = await this.request<{
      classes: Array<{
        class_name: string;
        plant_type: string;
        condition: string;
        is_healthy: boolean;
      }>;
      total_classes: number;
      plant_types: string[];
    }>(`${SERVICES.plantAnalyzer}/plants/classes`);
    return response.data;
  }

  async analyzePlantImage(imageFile: File): Promise<{
    predicted_class: string;
    confidence: number;
    plant_type: string;
    condition: string;
    recommendation: {
      treatment: string;
      severity: string;
      prevention: string;
    };
    top_predictions: Array<{
      class: string;
      confidence: number;
      plant: string;
      condition: string;
    }>;
    analysis_timestamp: string;
  }> {
    const formData = new FormData();
    formData.append('image', imageFile);

    // Use fetch directly for file uploads to avoid JSON processing
    const token = localStorage.getItem('token');
    const headers: Record<string, string> = {};
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const response = await fetch(`${SERVICES.plantAnalyzer}/plants/analyze`, {
      method: 'POST',
      body: formData,
      headers,
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({ error: 'Network error' }));
      throw new Error(errorData.error || `HTTP ${response.status}`);
    }

    const result = await response.json();
    if (!result.success) {
      throw new Error(result.error || 'Analysis failed');
    }

    return result.data;
  }

  async analyzePlantImageBase64(imageData: string): Promise<{
    predicted_class: string;
    confidence: number;
    plant_type: string;
    condition: string;
    recommendation: {
      treatment: string;
      severity: string;
      prevention: string;
    };
    top_predictions: Array<{
      class: string;
      confidence: number;
      plant: string;
      condition: string;
    }>;
    analysis_timestamp: string;
  }> {
    const response = await this.request<{
      predicted_class: string;
      confidence: number;
      plant_type: string;
      condition: string;
      recommendation: {
        treatment: string;
        severity: string;
        prevention: string;
      };
      top_predictions: Array<{
        class: string;
        confidence: number;
        plant: string;
        condition: string;
      }>;
      analysis_timestamp: string;
    }>(
      `${SERVICES.plantAnalyzer}/plants/analyze`,
      {
        method: 'POST',
        body: JSON.stringify({ image_data: imageData }),
      }
    );
    return response.data;
  }

  async batchAnalyzePlants(imageDataArray: string[]): Promise<{
    analyses: Array<{
      predicted_class?: string;
      confidence?: number;
      plant_type?: string;
      condition?: string;
      recommendation?: {
        treatment: string;
        severity: string;
        prevention: string;
      };
      top_predictions?: Array<{
        class: string;
        confidence: number;
        plant: string;
        condition: string;
      }>;
      analysis_timestamp?: string;
      image_index: number;
      error?: string;
    }>;
    total_images: number;
    successful_analyses: number;
  }> {
    const response = await this.request<{
      analyses: Array<{
        predicted_class?: string;
        confidence?: number;
        plant_type?: string;
        condition?: string;
        recommendation?: {
          treatment: string;
          severity: string;
          prevention: string;
        };
        top_predictions?: Array<{
          class: string;
          confidence: number;
          plant: string;
          condition: string;
        }>;
        analysis_timestamp?: string;
        image_index: number;
        error?: string;
      }>;
      total_images: number;
      successful_analyses: number;
    }>(
      `${SERVICES.plantAnalyzer}/plants/batch-analyze`,
      {
        method: 'POST',
        body: JSON.stringify({ images: imageDataArray }),
      }
    );
    return response.data;
  }

  async getPlantRecommendation(className: string): Promise<{
    class_name: string;
    plant_type: string;
    condition: string;
    is_healthy: boolean;
    treatment: string;
    severity: string;
    prevention: string;
    additional_info: {
      common_name: string;
      urgency: string;
    };
  }> {
    const response = await this.request<{
      class_name: string;
      plant_type: string;
      condition: string;
      is_healthy: boolean;
      treatment: string;
      severity: string;
      prevention: string;
      additional_info: {
        common_name: string;
        urgency: string;
      };
    }>(`${SERVICES.plantAnalyzer}/plants/recommendations/${encodeURIComponent(className)}`);
    return response.data;
  }

  // Utility methods
  async getCurrentLocation(): Promise<{ lat: number; lon: number }> {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error('Geolocation is not supported by this browser'));
        return;
      }

      navigator.geolocation.getCurrentPosition(
        (position) => {
          resolve({
            lat: position.coords.latitude,
            lon: position.coords.longitude,
          });
        },
        (error) => {
          reject(new Error(`Geolocation error: ${error.message}`));
        },
        {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 300000, // 5 minutes
        }
      );
    });
  }
}

// Create and export a singleton instance
export const apiClient = new ApiClient();

// Export types and utilities
export { ApiClient };
export default apiClient;
