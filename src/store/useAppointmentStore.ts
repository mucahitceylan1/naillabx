// src/store/useAppointmentStore.ts
import { create, type StateCreator } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import * as ops from '../api/supabase/ops';
import { isSupabaseConfigured } from '../lib/supabase';
import type { Appointment, TimeSlot } from '../types';
import { generateId, getToday, getStartOfWeek, getStartOfMonth, getEndOfMonth } from '../utils/formatters';
import { addCalendarDaysYmd } from '../utils/studioTime';
import { encrypt, decrypt } from '../utils/crypto';

interface AppointmentStore {
  appointments: Appointment[];
  hydrateFromServer: (rows: Appointment[]) => void;
  reset: () => void;
  addAppointment: (data: Omit<Appointment, 'id' | 'createdAt'>) => Promise<Appointment>;
  updateStatus: (id: string, status: Appointment['status']) => Promise<void>;
  deleteAppointment: (id: string) => Promise<void>;
  getByDate: (date: string) => Appointment[];
  getByClient: (clientId: string) => Appointment[];
  isSlotTaken: (date: string, slot: TimeSlot) => boolean;
  getTodayAppointments: () => Appointment[];
  getUpcomingAppointments: (days?: number) => Appointment[];
  getTodayRevenue: () => number;
  getWeekRevenue: () => number;
  getMonthRevenue: () => number;
}

const appointmentSlice: StateCreator<AppointmentStore> = (set, get) => ({
  appointments: [],

  hydrateFromServer: (appointments) => set({ appointments }),

  reset: () => set({ appointments: [] }),

  addAppointment: async (data) => {
    if (isSupabaseConfigured()) {
      const row = await ops.dbInsertAppointment(data);
      set((state) => ({ appointments: [...state.appointments, row] }));
      return row;
    }
    const newAppointment: Appointment = {
      ...data,
      id: generateId(),
      createdAt: new Date().toISOString(),
    };
    set((state) => ({
      appointments: [...state.appointments, newAppointment],
    }));
    return newAppointment;
  },

  updateStatus: async (id, status) => {
    if (isSupabaseConfigured()) {
      await ops.dbUpdateAppointmentStatus(id, status);
    }
    set((state) => ({
      appointments: state.appointments.map((a) => (a.id === id ? { ...a, status } : a)),
    }));
  },

  deleteAppointment: async (id) => {
    if (isSupabaseConfigured()) {
      await ops.dbDeleteAppointment(id);
    }
    set((state) => ({
      appointments: state.appointments.filter((a) => a.id !== id),
    }));
  },

  getByDate: (date) => get().appointments.filter((a) => a.date === date),

  getByClient: (clientId) => get().appointments.filter((a) => a.clientId === clientId),

  isSlotTaken: (date, slot) =>
    get().appointments.some(
      (a) => a.date === date && a.timeSlot === slot && a.status !== 'cancelled'
    ),

  getTodayAppointments: () => {
    const today = getToday();
    return get()
      .appointments.filter((a) => a.date === today)
      .sort((a, b) => a.timeSlot.localeCompare(b.timeSlot));
  },

  getUpcomingAppointments: (days = 7) => {
    const today = getToday();
    const futureDateStr = addCalendarDaysYmd(today, days);

    return get()
      .appointments.filter((a) => a.date >= today && a.date <= futureDateStr && a.status !== 'cancelled')
      .sort((a, b) => {
        if (a.date !== b.date) return a.date.localeCompare(b.date);
        return a.timeSlot.localeCompare(b.timeSlot);
      });
  },

  getTodayRevenue: () => {
    const today = getToday();
    return get()
      .appointments.filter((a) => a.date === today && a.status === 'completed')
      .reduce((sum, a) => sum + a.totalPrice, 0);
  },

  getWeekRevenue: () => {
    const today = getToday();
    const weekStart = getStartOfWeek(today);
    return get()
      .appointments.filter(
        (a) => a.date >= weekStart && a.date <= today && a.status === 'completed'
      )
      .reduce((sum, a) => sum + a.totalPrice, 0);
  },

  getMonthRevenue: () => {
    const today = getToday();
    const monthStart = getStartOfMonth(today);
    const monthEnd = getEndOfMonth(today);
    return get()
      .appointments.filter(
        (a) =>
          a.date >= monthStart && a.date <= monthEnd && a.status === 'completed'
      )
      .reduce((sum, a) => sum + a.totalPrice, 0);
  },
});

export const useAppointmentStore = isSupabaseConfigured()
  ? create<AppointmentStore>()(appointmentSlice)
  : create<AppointmentStore>()(
      persist(appointmentSlice, {
        name: 'naillab_appointments',
        storage: createJSONStorage(() => ({
          getItem: (name) => {
            const val = localStorage.getItem(name);
            return val ? decrypt(val) : null;
          },
          setItem: (name, val) => localStorage.setItem(name, encrypt(val)),
          removeItem: (name) => localStorage.removeItem(name),
        })),
      })
    );
