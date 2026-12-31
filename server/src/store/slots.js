import {availabilitySchema} from '../routes/admin.schemas.js';

// Times are local IST clock readings. A window ending after midnight belongs to its opening day.
export function withinHours(service,booking){
  const schedule=availabilitySchema.safeParse(service?.availability);
  const duration=booking.durationMinutes;
  if(!schedule.success||!Number.isInteger(duration)||duration<1||duration>1440||
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(booking.timeSlot))return false;
  const minutes=value=>Number(value.slice(0,2))*60+Number(value.slice(3));
  const {days,opens,closes}=schedule.data;
  const day=new Date(booking.eventDate+'T00:00:00Z').getUTCDay();
  const start=minutes(opens),end=minutes(closes)+(closes<opens?1440:0);
  const time=minutes(booking.timeSlot);
  return [0,1].some(offset=>days.includes((day+7-offset)%7)&&
    time+1440*offset>=start&&time+1440*offset+duration<=end);
}

const start = b => Date.parse(b.eventDate+'T'+b.timeSlot+':00+05:30');
export function unavailable(db, booking) {
  const time=start(booking);
  if (!Number.isFinite(time) || time<=Date.now() ||
      db.prepare('SELECT 1 FROM unavailable_dates WHERE date=?').get(booking.eventDate)) return true;
  const rows=db.prepare(`SELECT data FROM appointments WHERE service=? AND id<>?
    AND json_extract(data,'$.status') IN ('Pending','Confirmed')`).all(booking.serviceId,booking.id);
  return overlaps(booking,rows.map(row=>JSON.parse(row.data)));
}
export function overlaps(booking,rows,reservePending=false){
  const time=start(booking);
  return rows.some(other=>{
    const then=start(other);
    // Pending preferences reject exact duplicates. Only confirmations reserve the full interval.
    if(!reservePending&&other.status==='Pending')return time===then;
    // No approved duration means the service cannot safely share a day.
    if (!other.durationMinutes || !booking.durationMinutes)
      return booking.eventDate===other.eventDate || Math.abs(time-then)<60000*(other.durationMinutes||booking.durationMinutes||0);
    return time<then+60000*other.durationMinutes && then<time+60000*booking.durationMinutes;
  });
}

export function saveAppointment(db, booking) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const row=db.prepare('SELECT service,data FROM appointments WHERE id=?').get(booking.id);
    if (!row) return false;
    const previous=JSON.parse(row.data);
    if (!allowedBookingChange(previous.status,booking.status)) return false;
    booking.serviceId=row.service;
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(booking.timeSlot) && booking.status==='Confirmed') return false;
    if (['Confirmed','Pending'].includes(booking.status)) {
      const service=JSON.parse(db.prepare('SELECT data FROM styling WHERE id=?').get(row.service).data);
      booking.durationMinutes ??= service.durationMinutes ?? null;
      if (!service.isActive || unavailable(db,booking)) return false;
    }
    const result=db.prepare('UPDATE OR IGNORE appointments SET data=? WHERE id=?').run(JSON.stringify(booking),booking.id);
    db.exec('COMMIT');
    return !!result.changes;
  } finally { if (db.isTransaction) db.exec('ROLLBACK'); }
}

export function allowedBookingChange(from,to){
  return from===to || (from==='Pending' && ['Confirmed','Cancelled'].includes(to)) ||
    (from==='Confirmed' && ['Completed','Cancelled'].includes(to));
}
