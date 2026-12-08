import type { AxiosInstance } from "axios";

declare const apiClient: AxiosInstance;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type ApiResult = Promise<any>;
type ApiPayload = Record<string, unknown>;

type AccountsApi = {
  getAll(): ApiResult;
  create(data: ApiPayload): ApiResult;
  remove(id: string): ApiResult;
  getProfile(): ApiResult;
  updateProfile(data: ApiPayload): ApiResult;
};

export const apiService: {
  auth: {
    login(email: string, password: string): ApiResult;
    logout(): Promise<void>;
    getMe(): ApiResult;
    getSetupStatus(): ApiResult;
    setupAdmin(data: ApiPayload): ApiResult;
  };
  students: {
    getAll(params?: ApiPayload): ApiResult;
    getById(id: string): ApiResult;
    create(data: ApiPayload): ApiResult;
    update(id: string, data: ApiPayload): ApiResult;
    remove(id: string): ApiResult;
  };
  faculty: {
    getAll(params?: ApiPayload): ApiResult;
    getById(id: string): ApiResult;
    getAssignments(id: string): ApiResult;
    create(data: ApiPayload): ApiResult;
    update(id: string, data: ApiPayload): ApiResult;
    remove(id: string): ApiResult;
  };
  courses: {
    getAll(params?: ApiPayload): ApiResult;
    getById(id: string): ApiResult;
    create(data: ApiPayload): ApiResult;
    update(id: string, data: ApiPayload): ApiResult;
    assignFaculty(id: string, facultyId: string | null): ApiResult;
    enrollStudent(id: string, studentId: string): ApiResult;
    remove(id: string): ApiResult;
  };
  attendance: {
    getAll(params?: ApiPayload): ApiResult;
    getPercentage(params?: ApiPayload): ApiResult;
    getReports(params?: ApiPayload): ApiResult;
    mark(data: ApiPayload): ApiResult;
    update(id: string, data: ApiPayload): ApiResult;
    remove(id: string): ApiResult;
  };
  announcements: {
    getAll(params?: ApiPayload): ApiResult;
    getById(id: string): ApiResult;
    create(data: ApiPayload): ApiResult;
    update(id: string, data: ApiPayload): ApiResult;
    updateVisibility(id: string, data: ApiPayload): ApiResult;
    remove(id: string): ApiResult;
  };
  dashboard: {
    getStats(params?: ApiPayload): ApiResult;
  };
  accounts: AccountsApi;
  users: AccountsApi;
  gateway: {
    getHealth(): ApiResult;
    getServicesHealth(): ApiResult;
  };
};

export default apiClient;
