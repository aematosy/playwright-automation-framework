import { APIRequestContext, APIResponse } from '@playwright/test';
import type { CandidateData } from '../data/factories';

const PATH = 'api/v2/recruitment/candidates';

export class CandidatesService {
  constructor(private readonly request: APIRequestContext) {}

  get(id: number): Promise<APIResponse> {
    return this.request.get(`${PATH}/${id}`);
  }

  findByKeywords(keywords: string): Promise<APIResponse> {
    return this.request.get(PATH, { params: { model: 'list', keywords } });
  }

  /** Crea el candidato sin vacante. */
  create(data: CandidateData): Promise<APIResponse> {
    return this.request.post(PATH, {
      data: {
        middleName: null,
        contactNumber: null,
        comment: null,
        dateOfApplication: '2026-01-15',
        consentToKeepData: false,
        ...data,
      },
    });
  }

  delete(ids: number[]): Promise<APIResponse> {
    return this.request.delete(PATH, { data: { ids } });
  }
}
