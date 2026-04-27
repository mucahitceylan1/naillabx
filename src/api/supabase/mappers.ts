import type {
  Appointment,
  Client,
  ClientPhoto,
  Service,
  ServiceCategory,
  TimeSlot,
  Transaction,
} from '../../types';

export type ServiceRow = {
  id: string;
  name: string;
  category: string;
  price: number | string;
  duration: number;
  description: string | null;
  is_active: boolean;
  sort_order: number;
};

export type ClientRow = {
  id: string;
  name: string;
  phone: string;
  phone_normalized: string;
  notes: string | null;
  created_at: string;
};

export type PhotoRow = {
  id: string;
  client_id: string;
  photo_type: string;
  storage_path: string;
  image_url: string;
  service_id: string | null;
  photo_date: string;
  notes: string | null;
  is_public: boolean;
};

export type AppointmentRow = {
  id: string;
  client_id: string;
  client_name: string;
  client_phone: string;
  service_ids: unknown;
  date: string;
  time_slot: string;
  status: string;
  total_price: number | string;
  notes: string | null;
  created_at: string;
};

export type TransactionRow = {
  id: string;
  type: string;
  amount: number | string;
  category: string;
  description: string;
  date: string;
  appointment_id: string | null;
};

export function mapServiceRow(row: ServiceRow): Service {
  return {
    id: row.id,
    name: row.name,
    category: row.category as ServiceCategory,
    price: Number(row.price),
    duration: row.duration,
    description: row.description ?? undefined,
    isActive: row.is_active,
  };
}

export function mapClientRow(row: ClientRow, photos: ClientPhoto[]): Client {
  return {
    id: row.id,
    name: row.name,
    phone: row.phone,
    createdAt: row.created_at,
    notes: row.notes ?? undefined,
    photos,
  };
}

export function mapPhotoRow(row: PhotoRow): ClientPhoto {
  return {
    id: row.id,
    clientId: row.client_id,
    type: row.photo_type as 'before' | 'after',
    imageData: row.image_url,
    storagePath: row.storage_path,
    serviceId: row.service_id ?? undefined,
    date: row.photo_date,
    notes: row.notes ?? undefined,
    isPublic: row.is_public,
  };
}

export function mapAppointmentRow(row: AppointmentRow): Appointment {
  const ids = Array.isArray(row.service_ids)
    ? (row.service_ids as string[])
    : typeof row.service_ids === 'string'
      ? (JSON.parse(row.service_ids) as string[])
      : [];

  return {
    id: row.id,
    clientId: row.client_id,
    clientName: row.client_name,
    clientPhone: row.client_phone,
    serviceIds: ids,
    date: row.date,
    timeSlot: row.time_slot as TimeSlot,
    status: row.status as Appointment['status'],
    totalPrice: Number(row.total_price),
    notes: row.notes ?? undefined,
    createdAt: row.created_at,
  };
}

export function mapTransactionRow(row: TransactionRow): Transaction {
  return {
    id: row.id,
    type: row.type as Transaction['type'],
    amount: Number(row.amount),
    category: row.category,
    description: row.description,
    date: row.date,
    appointmentId: row.appointment_id ?? undefined,
  };
}
