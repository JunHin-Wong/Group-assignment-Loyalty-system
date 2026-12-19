import { localEnvironment } from './environment.local';

export const environment = {
  production: true,
  apiBaseUrl: localEnvironment.apiBaseUrl,
  apiUserName: localEnvironment.apiUserName,
  apiPassword: localEnvironment.apiPassword,
};
