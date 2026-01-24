export type Visibility = 'public' | 'private';
export type CommunityStatus = 'active' | 'archived';

export interface MediaPopulate {
  _id: string;
  url?: string;
  kind?: 'image' | 'video' | 'file';
  mimeType?: string;
  width?: number;
  height?: number;
}

export interface SkoolCommunity {
  _id?: string;         // por si viene de Mongoose
  id?: string;          // normalizamos a id donde sea posible
  name: string;
  slug: string;
  description?: string;

  // 👇 Ahora pueden ser string (id) o el objeto poblado
  avatarMediaId?: string | MediaPopulate;
  bannerMediaId?: string | MediaPopulate;

  visibility: Visibility;
  status: CommunityStatus;
  ownerId: string;
  settings?: Record<string, any>;
  createdAt?: string | Date;
  updatedAt?: string | Date;
}

export interface ListCommunitiesParams {
  q?: string;
  visibility?: Visibility | '';
  status?: CommunityStatus | '';
  ownerId?: string;
  limit?: number;
  skip?: number;
}
