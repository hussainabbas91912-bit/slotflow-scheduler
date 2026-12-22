"use client";

import { useMemo, useState } from "react";
import { formatInTimeZone } from "date-fns-tz";
import { CalendarClock, XCircle } from "lucide-react";
import type { Booking } from "@/types";
import { useStore } from "@/lib/store/store-provider";
import { Modal } from "@/components/ui/modal";
import { SlotPicker } from "@/components/booking/slot-picker";
import { tzAbbr } from "@/lib/scheduling/timezones";

export function RescheduleDialog({ booking, onClose }: { booking: Booking | null; onClose(): void }) {
  if (!booking) return null;
  return <RescheduleInner key={booking.id} booking={booking} onClose={onClose} />;
}

function RescheduleInner({ booking, onClose }: { booking: Booking; onClose(): void }) {
  const { data, rescheduleBooking } = useStore();
  const [tz, setTz] = useState(data.availability.timezone);
  const [selected, setSelected] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const et = data.eventTypes.find((e) => e.id === booking.eventTypeId);
  const rules = useMemo(
    () => ({
      durationMinutes: booking.durationMinutes,
      bufferBeforeMinutes: et?.bufferBeforeMinutes ?? 0,
      bufferAfterMinutes: et?.bufferAfterMinutes ?? 0,
    }),
    [booking.durationMinutes, et],
  );
  // Every other confirmed booking blocks time; this one is being moved.
  const busy = useMemo(
    () =>
      data.bookings
        .filter((b) => b.status === "confirmed" && b.id !== booking.id)
        .map((b) => {
          const other = data.eventTypes.find((e) => e.id === b.eventTypeId);
          return {
            startTime: b.startTime,
            endTime: b.endTime,
            bufferBeforeMinutes: other?.bufferBeforeMinutes ?? 0,
            bufferAfterMinutes: other?.bufferAfterMinutes ?? 0,
          };
        }),
    [data.bookings, data.eventTypes, booking.id],
  );

  return (
    <Modal
      open
      onClose={onClose}
      title={`Reschedule with ${booking.inviteeName}`}
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>Close</button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={!selected || saving}
            onClick={async () => {
              if (!selected) return;
              setSaving(true);
              const ok = await rescheduleBooking(booking.id, selected);
              setSaving(false);
              if (ok) onClose();
            }}
          >
            <CalendarClock className="size-4" /> Confirm new time
          </button>
        </>
      }
    >
      <p className="mb-4 text-sm text-muted">
        Currently {formatInTimeZone(new Date(booking.startTime), tz, "EEE d MMM, h:mm a")} ({tzAbbr(tz)}). Pick a new slot:
      </p>
      <SlotPicker
        compact
        availability={data.availability}
        rules={rules}
        busy={busy}
        timezone={tz}
        onTimezoneChange={setTz}
        selected={selected}
        onSelect={setSelected}
      />
      {selected && (
        <p className="mt-4 rounded-lg border border-accent bg-accent-soft px-3 py-2 text-sm text-ink-strong">
          New time: {formatInTimeZone(new Date(selected), tz, "EEEE d MMMM, h:mm a")} ({tzAbbr(tz)})
        </p>
      )}
    </Modal>
  );
}

export function CancelDialog({ booking, onClose }: { booking: Booking | null; onClose(): void }) {
  if (!booking) return null;
  return <CancelInner key={booking.id} booking={booking} onClose={onClose} />;
}

function CancelInner({ booking, onClose }: { booking: Booking; onClose(): void }) {
  const { cancelBooking } = useStore();
  const [reason, setReason] = useState("");
  return (
    <Modal
      open
      onClose={onClose}
      title="Cancel this meeting?"
      footer={
        <>
          <button type="button" className="btn btn-secondary" onClick={onClose}>Keep meeting</button>
          <button
            type="button"
            className="btn btn-danger"
            onClick={async () => {
              if (await cancelBooking(booking.id, reason)) onClose();
            }}
          >
            <XCircle className="size-4" /> Cancel meeting
          </button>
        </>
      }
    >
      <p className="text-sm text-ink">
        <strong>{booking.eventTitle}</strong> with <strong>{booking.inviteeName}</strong> will be cancelled and {booking.inviteeName.split(" ")[0]} will be notified.
      </p>
      <label htmlFor="cancel-reason" className="label mt-4">Reason (optional, shared with the invitee)</label>
      <textarea id="cancel-reason" rows={3} className="input resize-y" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Sorry, something came up. Please pick another time." />
    </Modal>
  );
}
