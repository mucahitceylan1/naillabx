import { supabase } from '../../lib/supabase';
import { normalizePhoneDigits } from '../../utils/formatters';
import type { Appointment, Client, ClientPhoto, Service, Transaction } from '../../types';
import { INITIAL_SERVICES } from '../../types';
import {
  mapAppointmentRow,
  mapClientRow,
  mapPhotoRow,
  mapServiceRow,
  mapTransactionRow,
  type AppointmentRow,
  type ClientRow,
  type PhotoRow,
  type ServiceRow,
  type TransactionRow,
} from './mappers';

const BUCKET = 'client-photos';

export async function dbCheckIsAdmin(): Promise<boolean> {
  const c = requireClient();
  const { data, error } = await c.rpc('is_admin');
  if (error) throw error;
  return Boolean(data);
}

function requireClient() {
  const c = supabase;
  if (!c) throw new Error('Supabase yapılandırılmadı');
  return c;
}

export async function dbFetchServices(): Promise<Service[]> {
  const c = requireClient();
  const { data, error } = await c
    .from('services')
    .select('*')
    .order('sort_order', { ascending: true });
  if (error) throw error;
  return (data ?? []).map((r) => mapServiceRow(r as ServiceRow));
}

export async function dbSeedServicesIfEmpty(): Promise<void> {
  const c = requireClient();
  const { count, error: countErr } = await c
    .from('services')
    .select('*', { count: 'exact', head: true });
  if (countErr) throw countErr;
  if ((count ?? 0) > 0) return;
  const rows = INITIAL_SERVICES.map((s, i) => ({
    id: s.id,
    name: s.name,
    category: s.category,
    price: s.price,
    duration: s.duration,
    description: s.description ?? null,
    is_active: s.isActive,
    sort_order: i,
  }));
  const { error } = await c.from('services').insert(rows);
  if (error) throw error;
}

export async function dbUpdateService(id: string, patch: Partial<Service>): Promise<void> {
  const c = requireClient();
  const row: Record<string, unknown> = {};
  if (patch.name !== undefined) row.name = patch.name;
  if (patch.category !== undefined) row.category = patch.category;
  if (patch.price !== undefined) row.price = patch.price;
  if (patch.duration !== undefined) row.duration = patch.duration;
  if (patch.description !== undefined) row.description = patch.description ?? null;
  if (patch.isActive !== undefined) row.is_active = patch.isActive;
  row.updated_at = new Date().toISOString();
  const { error } = await c.from('services').update(row).eq('id', id);
  if (error) throw error;
}

export async function dbInsertService(data: Omit<Service, 'id'>): Promise<Service> {
  const c = requireClient();
  const id = crypto.randomUUID();
  
  // Get max sort_order to append to the end
  const { data: maxRow } = await c
    .from('services')
    .select('sort_order')
    .order('sort_order', { ascending: false })
    .limit(1)
    .maybeSingle();
    
  const sort_order = (maxRow?.sort_order ?? -1) + 1;

  const { error } = await c
    .from('services')
    .insert({
      id,
      name: data.name,
      category: data.category,
      price: data.price,
      duration: data.duration,
      description: data.description ?? null,
      is_active: data.isActive,
      sort_order,
    });
    
  if (error) throw error;
  
  return {
    ...data,
    id,
  };
}

export async function dbDeleteService(id: string): Promise<void> {
  const c = requireClient();
  const { error } = await c.from('services').delete().eq('id', id);
  if (error) throw error;
}

export async function dbReorderServices(orderedIds: string[]): Promise<void> {
  const c = requireClient();
  await Promise.all(
    orderedIds.map((id, sort_order) =>
      c.from('services').update({ sort_order, updated_at: new Date().toISOString() }).eq('id', id)
    )
  );
}

export async function dbFetchClientsWithPhotos(): Promise<Client[]> {
  const c = requireClient();
  const { data: clients, error: e1 } = await c
    .from('clients')
    .select('*')
    .order('created_at', { ascending: false });
  if (e1) throw e1;
  const { data: photos, error: e2 } = await c.from('client_photos').select('*');
  if (e2) throw e2;
  const photoMap = new Map<string, ClientPhoto[]>();
  for (const p of photos ?? []) {
    const cp = mapPhotoRow(p as PhotoRow);
    const list = photoMap.get(cp.clientId) ?? [];
    list.push(cp);
    photoMap.set(cp.clientId, list);
  }
  return (clients ?? []).map((row) =>
    mapClientRow(row as ClientRow, photoMap.get((row as ClientRow).id) ?? [])
  );
}

export async function dbFetchPublicPhotos(): Promise<ClientPhoto[]> {
  const c = requireClient();
  const { data, error } = await c.from('client_photos').select('*').eq('is_public', true);
  if (error) throw error;
  return (data ?? []).map((p) => mapPhotoRow(p as PhotoRow));
}

export async function dbFindClientByPhone(phone: string): Promise<Client | null> {
  const norm = normalizePhoneDigits(phone);
  if (!norm) return null;
  const c = requireClient();
  const { data: row, error } = await c
    .from('clients')
    .select('*')
    .eq('phone_normalized', norm)
    .maybeSingle();
  if (error) throw error;
  if (!row) return null;
  const { data: photos } = await c.from('client_photos').select('*').eq('client_id', (row as ClientRow).id);
  const mapped = (photos ?? []).map((p) => mapPhotoRow(p as PhotoRow));
  return mapClientRow(row as ClientRow, mapped);
}

export async function dbInsertClient(data: {
  name: string;
  phone: string;
  notes?: string;
}): Promise<Client> {
  const c = requireClient();
  const phone_normalized = normalizePhoneDigits(data.phone);
  const id = crypto.randomUUID();
  const { error } = await c
    .from('clients')
    .insert({
      id,
      name: data.name,
      phone: data.phone,
      phone_normalized,
      notes: data.notes ?? null,
    });
  if (error) throw error;
  return {
    id,
    name: data.name,
    phone: data.phone,
    createdAt: new Date().toISOString(),
    notes: data.notes,
    photos: []
  };
}

export async function dbUpdateClient(
  id: string,
  patch: Partial<{ name: string; phone: string; notes?: string }>
): Promise<void> {
  const c = requireClient();
  const row: Record<string, unknown> = {};
  if (patch.name !== undefined) row.name = patch.name;
  if (patch.phone !== undefined) {
    row.phone = patch.phone;
    row.phone_normalized = normalizePhoneDigits(patch.phone);
  }
  if (patch.notes !== undefined) row.notes = patch.notes ?? null;
  const { error } = await c.from('clients').update(row).eq('id', id);
  if (error) throw error;
}

export async function dbDeleteClient(id: string): Promise<void> {
  const c = requireClient();
  const { error } = await c.from('clients').delete().eq('id', id);
  if (error) throw error;
}

export async function dbInsertPhoto(params: {
  clientId: string;
  type: 'before' | 'after';
  imageData: string;
  serviceId?: string;
  date: string;
  notes?: string;
  isPublic?: boolean;
}): Promise<ClientPhoto> {
  const c = requireClient();
  const id = crypto.randomUUID();
  const ext = params.imageData.startsWith('data:image/png') ? 'png' : 'jpg';
  const path = `${params.clientId}/${id}.${ext}`;

  let uploadBody: Blob;
  if (params.imageData.startsWith('data:')) {
    const res = await fetch(params.imageData);
    uploadBody = await res.blob();
  } else {
    throw new Error('Geçersiz görüntü verisi');
  }

  const { error: upErr } = await c.storage.from(BUCKET).upload(path, uploadBody, {
    contentType: uploadBody.type || 'image/jpeg',
    upsert: true,
  });
  if (upErr) throw upErr;

  const { data: pub } = c.storage.from(BUCKET).getPublicUrl(path);
  const image_url = pub.publicUrl;

  const { data: row, error } = await c
    .from('client_photos')
    .insert({
      id,
      client_id: params.clientId,
      photo_type: params.type,
      storage_path: path,
      image_url,
      service_id: params.serviceId ?? null,
      photo_date: params.date,
      notes: params.notes ?? null,
      is_public: params.isPublic ?? false,
    })
    .select()
    .single();
  if (error) throw error;
  return mapPhotoRow(row as PhotoRow);
}

export async function dbDeletePhoto(photo: ClientPhoto): Promise<void> {
  const c = requireClient();
  if (photo.storagePath) {
    await c.storage.from(BUCKET).remove([photo.storagePath]);
  }
  const { error } = await c.from('client_photos').delete().eq('id', photo.id);
  if (error) throw error;
}

export async function dbSetPhotoPublic(photoId: string, isPublic: boolean): Promise<void> {
  const c = requireClient();
  const { error } = await c.from('client_photos').update({ is_public: isPublic }).eq('id', photoId);
  if (error) throw error;
}

export async function dbFetchAppointments(): Promise<Appointment[]> {
  const c = requireClient();
  const { data, error } = await c
    .from('appointments')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []).map((r) => mapAppointmentRow(r as AppointmentRow));
}

export async function dbInsertAppointment(
  data: Omit<Appointment, 'id' | 'createdAt'>
): Promise<Appointment> {
  const c = requireClient();
  const id = crypto.randomUUID();
  const { error } = await c
    .from('appointments')
    .insert({
      id,
      client_id: data.clientId,
      client_name: data.clientName,
      client_phone: data.clientPhone,
      service_ids: data.serviceIds,
      date: data.date,
      time_slot: data.timeSlot,
      status: data.status,
      total_price: data.totalPrice,
      notes: data.notes ?? null,
    });
  if (error) throw error;
  return {
    ...data,
    id,
    createdAt: new Date().toISOString()
  };
}

export async function dbUpdateAppointmentStatus(id: string, status: Appointment['status']): Promise<void> {
  const c = requireClient();
  const { error } = await c.from('appointments').update({ status }).eq('id', id);
  if (error) throw error;
}

export async function dbDeleteAppointment(id: string): Promise<void> {
  const c = requireClient();
  const { error } = await c.from('appointments').delete().eq('id', id);
  if (error) throw error;
}

export async function dbFetchTransactions(): Promise<Transaction[]> {
  const c = requireClient();
  const { data, error } = await c.from('transactions').select('*').order('date', { ascending: false });
  if (error) throw error;
  return (data ?? []).map((r) => mapTransactionRow(r as TransactionRow));
}

export async function dbInsertTransaction(data: Omit<Transaction, 'id'>): Promise<Transaction> {
  const c = requireClient();
  const { data: row, error } = await c
    .from('transactions')
    .insert({
      type: data.type,
      amount: data.amount,
      category: data.category,
      description: data.description,
      date: data.date,
      appointment_id: data.appointmentId ?? null,
    })
    .select()
    .single();
  if (error) throw error;
  return mapTransactionRow(row as TransactionRow);
}

export async function dbDeleteTransaction(id: string): Promise<void> {
  const c = requireClient();
  const { error } = await c.from('transactions').delete().eq('id', id);
  if (error) throw error;
}
