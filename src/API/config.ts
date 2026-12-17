import axios, { AxiosError } from "axios";

import type {
  AxiosInstance,
  InternalAxiosRequestConfig,
  AxiosResponse,
} from "axios";
import {
  getApiBaseUrl,
  getSessionMarkerName,
  rememberCurrentAuthReturnPath,
} from "../utils/scripts/index.ts";
import { csrfService } from "./services/csrf";

export interface ApiConfig {
  baseURL: string;
  timeout: number;
}

class ApiClient {
  private static instance: ApiClient;
  private axiosInstance: AxiosInstance;
  private refreshTokenPromise: Promise<void> | null = null;

  private constructor() {
    this.axiosInstance = axios.create({
      baseURL: getApiBaseUrl(),
      timeout: 30000,
      withCredentials: true, // Envoie les cookies httpOnly automatiquement
      headers: {
        "Content-Type": "application/json",
      },
    });

    this.setupInterceptors();
  }

  public static getInstance(): ApiClient {
    if (!ApiClient.instance) {
      ApiClient.instance = new ApiClient();
    }
    return ApiClient.instance;
  }

  private setupInterceptors(): void {
    // Pas d'injection de Bearer token — le cookie httpOnly est envoyé automatiquement

    this.axiosInstance.interceptors.request.use(async (config) => {
      config.baseURL = getApiBaseUrl();

      const protectedMethods = new Set(['post', 'put', 'patch', 'delete']);
      const method = config.method?.toLowerCase() || '';
      const isLoginRoute = config.url?.includes('/auth/login') === true;
      const isCSRFRoute = config.url?.includes('/csrf-token') === true;

      if (protectedMethods.has(method) && !isLoginRoute && !isCSRFRoute) {
        const csrfHeaders = await csrfService.getHeaders();
        Object.entries(csrfHeaders).forEach(([name, value]) => {
          config.headers.set(name, value);
        });
      }

      return config;
    });

    this.axiosInstance.interceptors.response.use(
      (response: AxiosResponse) => response,
      async (error: AxiosError) => {
        const originalRequest = error.config as InternalAxiosRequestConfig & {
          _retry?: boolean;
        };

        const refreshExcludedEndpoints = ['/auth/login', '/auth/refresh', '/csrf-token'];
        const skipRefresh = refreshExcludedEndpoints.some(endpoint =>
          originalRequest?.url?.includes(endpoint)
        );

        if (
          error.response?.status === 401 &&
          originalRequest &&
          !originalRequest._retry &&
          !skipRefresh
        ) {
          originalRequest._retry = true;

          try {
            await this.handleTokenRefresh();
            // Le cookie rafraîchi est posé par le serveur — on rejoue la requête
            return this.axiosInstance(originalRequest);
          } catch (refreshError) {
            this.clearSession();
            // Le contexte utilisateur gère les échecs du bootstrap et de la déconnexion.
            if (!['/auth/me', '/auth/logout'].includes(originalRequest.url ?? '')) {
              rememberCurrentAuthReturnPath();
              window.location.assign("/login");
            }
            return Promise.reject(refreshError);
          }
        }

        if (error.response?.status === 403) {
          csrfService.clearToken();
        }

        return Promise.reject(error);
      }
    );
  }

  private async handleTokenRefresh(): Promise<void> {
    if (this.refreshTokenPromise) {
      return this.refreshTokenPromise;
    }

    this.refreshTokenPromise = (async () => {
      try {
        // Le refresh token httpOnly est envoyé automatiquement via withCredentials
        csrfService.clearToken();
        const csrfHeaders = await csrfService.getHeaders();
        await axios.post(
          `${getApiBaseUrl()}/auth/refresh`,
          {},
          {
            withCredentials: true,
            headers: csrfHeaders
          }
        );
      } finally {
        this.refreshTokenPromise = null;
      }
    })();

    return this.refreshTokenPromise;
  }

  public getAxiosInstance(): AxiosInstance {
    return this.axiosInstance;
  }

  /**
   * Vérifie si une session est active via le cookie lisible `session_active`
   * (le token JWT lui-même est httpOnly et inaccessible au JS)
   */
  public hasValidToken(): boolean {
    const markerName = getSessionMarkerName();
    return document.cookie.split(';').some(c => c.trim().startsWith(`${markerName}=`));
  }

  /** Supprime les données de session côté client (les cookies httpOnly sont effacés par le serveur) */
  public clearSession(): void {
    csrfService.clearToken();
    localStorage.removeItem("employe");
  }
}

export const apiClient = ApiClient.getInstance();
export default apiClient.getAxiosInstance();
