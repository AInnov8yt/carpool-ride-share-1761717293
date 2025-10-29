import axios, { AxiosInstance, AxiosRequestConfig, AxiosResponse } from 'axios';

type AuthCredentials = {
  email?: string;
  password?: string;
  socialToken?: string;
  provider?: 'google' | 'facebook' | 'apple';
};

type UserProfile = {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string;
  phoneNumber?: string;
  preferences?: Record<string, any>;
};

type RideParams = {
  origin: string;
  destination: string;
  departureTime: string; // ISO string
  seatsAvailable: number;
  preferences?: Record<string, any>;
};

type RideSearchParams = {
  origin?: string;
  destination?: string;
  earliestDeparture?: string; // ISO string
  latestDeparture?: string; // ISO string
  seatsRequired?: number;
};

type Ride = {
  id: string;
  driverId: string;
  origin: string;
  destination: string;
  departureTime: string;
  seatsAvailable: number;
  passengers: string[];
  status: 'scheduled' | 'ongoing' | 'completed' | 'cancelled';
  route?: any; // route optimization data
  eta?: number; // estimated time of arrival in minutes
};

type PaymentDetails = {
  amount: number;
  currency: string;
  method: 'card' | 'paypal' | 'wallet';
  cardId?: string;
  splitWith?: string[]; // user ids for fare splitting
};

type PaymentTransaction = {
  id: string;
  rideId: string;
  amount: number;
  currency: string;
  status: 'pending' | 'completed' | 'failed' | 'refunded';
  createdAt: string;
  updatedAt: string;
};

type AnalyticsEvent = {
  eventType: string;
  timestamp: string;
  metadata?: Record<string, any>;
};

type WebSocketEventHandler = (data: any) => void;

class ApiService {
  private static instance: ApiService;
  private axiosInstance: AxiosInstance;
  private authToken: string | null = null;
  private ws: WebSocket | null = null;
  private wsEventHandlers: Map<string, Set<WebSocketEventHandler>> = new Map();
  private wsReconnectAttempts = 0;
  private wsMaxReconnectAttempts = 5;
  private wsUrl: string;

  private constructor() {
    this.axiosInstance = axios.create({
      baseURL: 'https://api.carpoolapp.com/v1',
      timeout: 10000,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    this.axiosInstance.interceptors.request.use(
      (config: AxiosRequestConfig) => {
        if (this.authToken) {
          config.headers = config.headers || {};
          config.headers['Authorization'] = `Bearer ${this.authToken}`;
        }
        return config;
      },
      (error) => Promise.reject(error)
    );

    this.axiosInstance.interceptors.response.use(
      (response: AxiosResponse) => response,
      async (error) => {
        if (error.response && error.response.status === 401) {
          // Token expired or unauthorized, could trigger logout or token refresh here
          this.authToken = null;
          // Optionally notify app to logout user
        }
        return Promise.reject(error);
      }
    );

    this.wsUrl = 'wss://ws.carpoolapp.com/realtime';
  }

  public static getInstance(): ApiService {
    if (!ApiService.instance) {
      ApiService.instance = new ApiService();
    }
    return ApiService.instance;
  }

  // Authentication APIs
  async login(credentials: AuthCredentials): Promise<UserProfile> {
    try {
      const response = await this.axiosInstance.post('/auth/login', credentials);
      const { token, user } = response.data;
      this.authToken = token;
      return user;
    } catch (error) {
      throw this._handleError(error);
    }
  }

  async register(userData: UserProfile & { password: string }): Promise<UserProfile> {
    try {
      const response = await this.axiosInstance.post('/auth/register', userData);
      const { token, user } = response.data;
      this.authToken = token;
      return user;
    } catch (error) {
      throw this._handleError(error);
    }
  }

  async logout(): Promise<void> {
    try {
      await this.axiosInstance.post('/auth/logout');
      this.authToken = null;
      this._closeWebSocket();
    } catch (error) {
      throw this._handleError(error);
    }
  }

  async getProfile(): Promise<UserProfile> {
    try {
      const response = await this.axiosInstance.get('/user/profile');
      return response.data;
    } catch (error) {
      throw this._handleError(error);
    }
  }

  async updateProfile(profileUpdates: Partial<UserProfile>): Promise<UserProfile> {
    try {
      const response = await this.axiosInstance.put('/user/profile', profileUpdates);
      return response.data;
    } catch (error) {
      throw this._handleError(error);
    }
  }

  // Ride Management APIs
  async createRide(rideParams: RideParams): Promise<Ride> {
    try {
      const response = await this.axiosInstance.post('/rides', rideParams);
      return response.data;
    } catch (error) {
      throw this._handleError(error);
    }
  }

  async searchRides(params: RideSearchParams): Promise<Ride[]> {
    try {
      const response = await this.axiosInstance.get('/rides/search', { params });
      return response.data;
    } catch (error) {
      throw this._handleError(error);
    }
  }

  async joinRide(rideId: string): Promise<Ride> {
    try {
      const response = await this.axiosInstance.post(`/rides/${rideId}/join`);
      return response.data;
    } catch (error) {
      throw this._handleError(error);
    }
  }

  async leaveRide(rideId: string): Promise<void> {
    try {
      await this.axiosInstance.post(`/rides/${rideId}/leave`);
    } catch (error) {
      throw this._handleError(error);
    }
  }

  async getRideDetails(rideId: string): Promise<Ride> {
    try {
      const response = await this.axiosInstance.get(`/rides/${rideId}`);
      return response.data;
    } catch (error) {
      throw this._handleError(error);
    }
  }

  async rateRide(rideId: string, rating: number, feedback?: string): Promise<void> {
    try {
      await this.axiosInstance.post(`/rides/${rideId}/rating`, { rating, feedback });
    } catch (error) {
      throw this._handleError(error);
    }
  }

  // Payment APIs
  async processPayment(rideId: string, paymentDetails: PaymentDetails): Promise<PaymentTransaction> {
    try {
      const response = await this.axiosInstance.post(`/payments`, { rideId, ...paymentDetails });
      return response.data;
    } catch (error) {
      throw this._handleError(error);
    }
  }

  async getPaymentHistory(): Promise<PaymentTransaction[]> {
    try {
      const response = await this.axiosInstance.get('/payments/history');
      return response.data;
    } catch (error) {
      throw this._handleError(error);
    }
  }

  async requestRefund(transactionId: string, reason: string): Promise<void> {
    try {
      await this.axiosInstance.post(`/payments/${transactionId}/refund`, { reason });
    } catch (error) {
      throw this._handleError(error);
    }
  }

  // Analytics APIs
  async sendAnalyticsEvent(event: AnalyticsEvent): Promise<void> {
    try {
      await this.axiosInstance.post('/analytics/events', event);
    } catch (error) {
      // Analytics failures should not block user flow, so just log
      console.warn('Analytics event failed', error);
    }
  }

  // WebSocket Real-time APIs
  connectWebSocket(): void {
    if (this.ws) {
      return; // Already connected
    }

    this.ws = new WebSocket(this.wsUrl);

    this.ws.onopen = () => {
      this.wsReconnectAttempts = 0;
      // Authenticate WebSocket connection if token exists
      if (this.authToken && this.ws) {
        this.ws.send(JSON.stringify({ type: 'authenticate', token: this.authToken }));
      }
    };

    this.ws.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data);
        this._dispatchWsEvent(message.type, message.payload);
      } catch {
        // Ignore malformed messages
      }
    };

    this.ws.onclose = () => {
      this.ws = null;
      if (this.wsReconnectAttempts < this.wsMaxReconnectAttempts) {
        const delay = Math.pow(2, this.wsReconnectAttempts) * 1000;
        setTimeout(() => {
          this.wsReconnectAttempts++;
          this.connectWebSocket();
        }, delay);
      }
    };

    this.ws.onerror = () => {
      // Close socket to trigger reconnect logic
      if (this.ws) {
        this.ws.close();
      }
    };
  }

  disconnectWebSocket(): void {
    this._closeWebSocket();
  }

  subscribeToWsEvent(eventType: string, handler: WebSocketEventHandler): void {
    if (!this.wsEventHandlers.has(eventType)) {
      this.wsEventHandlers.set(eventType, new Set());
    }
    this.wsEventHandlers.get(eventType)!.add(handler);
  }

  unsubscribeFromWsEvent(eventType: string, handler: WebSocketEventHandler): void {
    this.wsEventHandlers.get(eventType)?.delete(handler);
  }

  private _dispatchWsEvent(eventType: string, data: any): void {
    const handlers = this.wsEventHandlers.get(eventType);
    if (handlers) {
      handlers.forEach((handler) => {
        try {
          handler(data);
        } catch {
          // Ignore handler errors to avoid breaking event dispatch
        }
      });
    }
  }

  private _closeWebSocket(): void {
    if (this.ws) {
      this.ws.onopen = null;
      this.ws.onmessage = null;
      this.ws.onclose = null;
      this.ws.onerror = null;
      this.ws.close();
      this.ws = null;
    }
    this.wsEventHandlers.clear();
  }

  // Utility for error handling
  private _handleError(error: any): Error {
    if (axios.isAxiosError(error)) {
      if (error.response) {
        const message = error.response.data?.message || error.response.statusText;
        return new Error(`API Error: ${message}`);
      }
      if (error.request) {
        return new Error('Network error: No response received from server');
      }
      return new Error(`Request error: ${error.message}`);
    }
    return new Error('Unexpected error occurred');
  }
}

export default ApiService.getInstance();