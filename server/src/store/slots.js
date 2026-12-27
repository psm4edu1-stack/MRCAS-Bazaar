const start = b => Date.parse(b.eventDate+'T'+b.timeSlot+':00+05:30');
export function unavailable(db, booking) {
  const time=start(booking);
  if (!Number.isFinite(time) || time<=Date.now() ||
      db.prepare('SELECT 1 FROM unavailable_dates WHERE date=?').get(booking.eventDate)) return true;
  const rows=db.prepare(`SELECT data FROM appointments WHERE service=? AND id<>?
    AND json_extract(data,'$.status')='Confirmed'`).all(booking.serviceId,booking.id);
  return rows.some(({data})=>{
    const other=JSON.parse(data), then=start(other);
    // No approved duration means the service cannot safely share a day.
    if (!other.durationMinutes || !booking.durationMinutes)
      return booking.eventDate===other.eventDate || Math.abs(time-then)<60000*(other.durationMinutes||booking.durationMinutes||0);
    return time<then+60000*other.durationMinutes && then<time+60000*booking.durationMinutes;
  });
}

export function saveAppointment(db, booking) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const row=db.prepare('SELECT service FROM appointments WHERE id=?').get(booking.id);
    if (!row) return false;
    booking.serviceId=row.service;
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(booking.timeSlot) && booking.status==='Confirmed') return false;
    if (booking.status==='Confirmed') {
      const service=JSON.parse(db.prepare('SELECT data FROM styling WHERE id=?').get(row.service).data);
      booking.durationMinutes ??= service.durationMinutes ?? null;
      if (!service.isActive || unavailable(db,booking)) return false;
    }
    const result=db.prepare('UPDATE OR IGNORE appointments SET data=? WHERE id=?').run(JSON.stringify(booking),booking.id);
    db.exec('COMMIT');
    return !!result.changes;
  } finally { if (db.isTransaction) db.exec('ROLLBACK'); }
}
