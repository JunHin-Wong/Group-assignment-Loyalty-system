import { localEnvironment } from './environment.local';

export const environment = {
  production: false,
  apiBaseUrl: localEnvironment.apiBaseUrl,
  apiUserName: localEnvironment.apiUserName,
  apiPassword: localEnvironment.apiPassword,
};
