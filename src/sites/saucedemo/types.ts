export interface UserCredentials {
  username: string;
  password: string;
}
export type UserKey = 'standard' | 'locked' | 'problem' | 'performance';
export interface Product {
  name: string;
  price: number;
  /** Inicio del nombre del archivo; el resto (medidas y hash) puede cambiar en cada despliegue. */
  photo: string;
}
export type SortOption = 'az' | 'za' | 'lohi' | 'hilo';
