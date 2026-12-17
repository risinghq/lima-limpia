import type { AssignmentStatus } from '../assignments/models';

export interface Truck {
  id: string;
  name: string;
  license_plate: string;
  is_active: boolean;
  created_at: Date;
}

export interface TruckWithDetails extends Truck {
  organization_id: string;
  lat?: number;
  lng?: number;
  location_updated_at?: Date;
  assignment_status?: AssignmentStatus;
  driver_name?: string;
}

export interface CreateTruckRequest {
  name: string;
  license_plate: string;
}
